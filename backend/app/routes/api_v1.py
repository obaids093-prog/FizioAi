import os
import re
import subprocess
from datetime import date, datetime, timedelta, timezone
from flask import Blueprint, g, jsonify, request
from pydantic import ValidationError
from app.config import Config
from app.middleware.auth import limiter, require_auth
from app.schemas.plan_schemas import (
    CallbackRequestCreate,
    CompletionRequest,
    DuplicatePlanRequest,
    ExtendShareRequest,
    GeneratePlanRequest,
    PatientCreateRequest,
    PatientUpdateRequest,
    ProfileUpdateRequest,
    UpdatePlanRequest,
)
from app.services.db import DatabaseError, MigrationRequiredError, RoleForbiddenError, db
from app.services.gemini_service import AIServiceError, generate_rehab_plan, transcribe_audio
from app.services.share_service import compute_expiry, generate_share_token, is_share_link_active

api_v1 = Blueprint("api_v1", __name__, url_prefix="/api/v1")

PLAN_NOT_FOUND_MSG = "Plan not found."
PATIENT_NOT_FOUND_MSG = "Patient not found."
CREATED_AT_DESC = "created_at.desc"
SORT_ORDER_ASC = "sort_order.asc"

DEFAULT_WHATSAPP_TEMPLATE = (
    "Assalam-o-Alaikum {patient_name}, here is your FizioAI home exercise plan:\n\n"
    "{url}\n\n"
    "Note: {precautions}"
)


def _normalize_profile(prof: dict) -> dict:
    tmpl = prof.get("whatsapp_template")
    if isinstance(tmpl, str):
        fixed = tmpl.replace("\\n", "\n").strip()
        # Ensure {url} is separated from surrounding text by newlines so WhatsApp keeps full domain clickable
        if "{url}" in fixed:
            fixed = fixed.replace(":{url}", ":\n\n{url}")
        prof["whatsapp_template"] = fixed or DEFAULT_WHATSAPP_TEMPLATE
    else:
        prof["whatsapp_template"] = DEFAULT_WHATSAPP_TEMPLATE
    return prof

ALLOWED_AUDIO_MIMES = {
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/webm",
    "audio/ogg",
    "audio/3gpp",
    "audio/aac",
}

ALLOWED_IMAGE_MIMES = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{2,64}$")


def _is_safe_id(val: str | None) -> bool:
    return isinstance(val, str) and bool(_SAFE_ID_RE.match(val))


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _db_error_response(exc: DatabaseError):
    code = getattr(exc, "code", "DATABASE_ERROR")
    status = getattr(exc, "status_code", 500)
    return jsonify({"error": str(exc), "code": code}), status


def _is_link_valid_for_plan(link: dict, plan: dict) -> bool:
    ok, _ = is_share_link_active(link, plan)
    return ok


PAIN_RANK = {"none": 1, "mild": 2, "sharp": 3}


def _max_pain_for_rows(rows: list) -> str | None:
    best = None
    best_rank = 0
    for row in rows:
        lvl = row.get("pain_level")
        rank = PAIN_RANK.get(lvl, 0)
        if rank > best_rank:
            best_rank = rank
            best = lvl
    return best


def _build_analytics_series(completions: list, ex_count: int, days: int = 7) -> list:
    series = []
    for offset in range(days - 1, -1, -1):
        d = date.today() - timedelta(days=offset)
        d_str = d.isoformat()
        day_rows = [c for c in completions if c.get("completed_date") == d_str]
        cnt = len(day_rows)
        pct = min(100, round((cnt / ex_count) * 100)) if ex_count > 0 else 0
        series.append({
            "date": d_str,
            "label": d.strftime("%a") if days <= 7 else d.strftime("%d %b"),
            "count": cnt,
            "total": max(ex_count, 0),
            "adherence_pct": pct,
            "pain_level": _max_pain_for_rows(day_rows),
        })
    return series


def _build_weekly_series(completions: list, ex_count: int) -> list:
    return _build_analytics_series(completions, ex_count, days=7)


def _summarize_analytics(series_30d: list, completions_30d: list) -> dict:
    pain_summary = {"none": 0, "mild": 0, "sharp": 0}
    for row in completions_30d:
        lvl = row.get("pain_level")
        if lvl in pain_summary:
            pain_summary[lvl] += 1

    last_7 = series_30d[-7:] if len(series_30d) >= 7 else series_30d
    avg_7 = round(sum(d["adherence_pct"] for d in last_7) / len(last_7)) if last_7 else 0
    avg_30 = round(sum(d["adherence_pct"] for d in series_30d) / len(series_30d)) if series_30d else 0
    return {
        "adherence_7d_pct": avg_7,
        "adherence_30d_pct": avg_30,
        "pain_summary": pain_summary,
    }


def _safe_list_callbacks(filters: dict) -> tuple[list, bool]:
    try:
        return db.select("callback_requests", filters), True
    except DatabaseError:
        return [], False


def _calculate_streak(dates_set: set[str]) -> int:
    if not dates_set:
        return 0
    today = date.today()
    streak = 0
    cursor = today if today.isoformat() in dates_set else today - timedelta(days=1)
    while cursor.isoformat() in dates_set:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _get_git_commit() -> str:
    env_commit = (os.getenv("RENDER_GIT_COMMIT") or "").strip()
    if env_commit:
        return env_commit[:7]
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except Exception:
        return "unknown"


COMMIT_HASH = _get_git_commit()


def _build_plan_summary(plan: dict, pt: dict | None, all_exercises: list, today_completions: list, links: list) -> dict:
    p_ex_count = len([e for e in all_exercises if e["plan_id"] == plan["id"]])
    p_done_count = len([c for c in today_completions if c["plan_id"] == plan["id"]])
    p_pct = round((p_done_count / p_ex_count) * 100) if p_ex_count > 0 else 0
    active_links = [l for l in links if l["plan_id"] == plan["id"] and _is_link_valid_for_plan(l, plan)]
    p_link = active_links[0] if active_links else None
    return {
        "id": plan["id"],
        "patient_id": plan["patient_id"],
        "patient_name": pt["full_name"] if pt else "Patient",
        "patient_phone": (pt or {}).get("phone") or "",
        "body_area": plan.get("body_area") or (pt or {}).get("body_area") or "general",
        "status": plan.get("status"),
        "archived_at": plan.get("archived_at"),
        "created_at": plan.get("created_at"),
        "approved_at": plan.get("approved_at"),
        "precautions_english": plan.get("precautions_english") or "",
        "precautions_urdu": plan.get("precautions_urdu") or "",
        "exercises_count": p_ex_count,
        "today_progress_pct": p_pct,
        "active_share_token": p_link["token"] if p_link else None,
        "share_url": f"{Config.PATIENT_WEB_BASE_URL}/?token={p_link['token']}" if p_link else None,
        "share_expires_at": p_link.get("expires_at") if p_link else None,
    }


def _build_patient_card(pt: dict, plans: list, all_exercises: list, today_completions: list, recent_completions: list, links: list) -> dict:
    pt_all_plans = [p for p in plans if p["patient_id"] == pt["id"] and not p.get("archived_at")]
    plan_summaries = [
        _build_plan_summary(p, pt, all_exercises, today_completions, links)
        for p in pt_all_plans
    ]
    latest_summary = plan_summaries[0] if plan_summaries else None
    pt_comp = [c for c in recent_completions if c.get("patient_id") == pt["id"]]
    latest_ex_cnt = latest_summary["exercises_count"] if latest_summary else 0

    return {
        "id": pt["id"],
        "full_name": pt["full_name"],
        "age": pt.get("age"),
        "phone": pt.get("phone") or "",
        "body_area": pt.get("body_area") or "general",
        "notes": pt.get("notes") or "",
        "archived_at": pt.get("archived_at"),
        "created_at": pt.get("created_at"),
        "plans_count": len(plan_summaries),
        "latest_plan_id": latest_summary["id"] if latest_summary else None,
        "latest_plan_status": latest_summary["status"] if latest_summary else None,
        "today_progress_pct": latest_summary["today_progress_pct"] if latest_summary else 0,
        "active_share_token": latest_summary["active_share_token"] if latest_summary else None,
        "share_url": latest_summary["share_url"] if latest_summary else None,
        "share_expires_at": latest_summary["share_expires_at"] if latest_summary else None,
        "weekly": _build_weekly_series(pt_comp, latest_ex_cnt),
        "plans": plan_summaries,
    }


def _ensure_physio_profile(user_id: str) -> dict:
    rows = db.select("profiles", {"id": f"eq.{user_id}", "select": "*"})
    if rows:
        prof = rows[0]
        if prof.get("role") and prof["role"] != "physio":
            raise RoleForbiddenError("Physiotherapist role required.")
        return _normalize_profile(prof)
    inserted = db.insert(
        "profiles",
        {"id": user_id, "role": "physio", "full_name": "", "whatsapp_template": DEFAULT_WHATSAPP_TEMPLATE},
    )
    return _normalize_profile(
        inserted[0] if inserted else {"id": user_id, "role": "physio", "full_name": "", "whatsapp_template": DEFAULT_WHATSAPP_TEMPLATE}
    )


def _delete_plan_cascade(plan_id: str, physio_id: str) -> bool:
    existing = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{physio_id}", "select": "id"})
    if not existing:
        return False
    db.delete("share_links", {"plan_id": f"eq.{plan_id}", "physio_id": f"eq.{physio_id}"})
    db.delete("completions", {"plan_id": f"eq.{plan_id}"})
    db.delete("plan_exercises", {"plan_id": f"eq.{plan_id}"})
    deleted = db.delete("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{physio_id}"})
    return bool(deleted)


@api_v1.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "version": "1.0.0",
        "commit": COMMIT_HASH,
        "model": Config.GEMINI_MODEL or "gemini-2.5-flash",
        "edge_tts": Config.ENABLE_EDGE_TTS,
    })


@api_v1.post("/transcribe")
@require_auth(roles=["physio"])
@limiter.limit("20 per hour")
def transcribe():
    if "audio" not in request.files:
        return jsonify({"error": "Audio file is required."}), 400

    file = request.files["audio"]
    mime_type = (file.mimetype or "").split(";")[0].strip().lower()
    if mime_type not in ALLOWED_AUDIO_MIMES:
        return jsonify({"error": "Unsupported audio format."}), 400

    duration_raw = request.form.get("duration_seconds")
    if duration_raw is not None:
        try:
            dur = float(duration_raw)
            if dur <= 0 or dur > Config.MAX_AUDIO_SECONDS:
                return jsonify({"error": "Audio must be 2 minutes or shorter."}), 400
        except ValueError:
            return jsonify({"error": "Invalid audio duration."}), 400

    audio_bytes = file.read(Config.MAX_AUDIO_BYTES + 1)
    if not audio_bytes:
        return jsonify({"error": "Audio file is empty."}), 400
    if len(audio_bytes) > Config.MAX_AUDIO_BYTES:
        return jsonify({"error": "Audio file exceeds 5 MB limit."}), 413

    try:
        transcript = transcribe_audio(audio_bytes, mime_type)
        return jsonify({"transcript": transcript})
    except AIServiceError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status_code


# ==========================================
# PATIENTS CRUD, ARCHIVE / RESTORE, DELETE
# ==========================================
@api_v1.get("/patients")
@require_auth(roles=["physio"])
def list_patients():
    include_archived = (request.args.get("include_archived") or "false").lower() == "true"
    only_archived = (request.args.get("archived") or "").lower() == "true"
    query = (request.args.get("q") or "").strip().lower()

    try:
        patients = db.select("patients", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        plans = db.select("plans", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        links = db.select("share_links", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})

        plan_ids = [p["id"] for p in plans]
        all_exercises = db.select("plan_exercises", {"plan_id": f"in.({','.join(plan_ids)})"}) if plan_ids else []
        today_str = date.today().isoformat()
        since = (date.today() - timedelta(days=6)).isoformat()
        recent_completions = (
            db.select("completions", {"plan_id": f"in.({','.join(plan_ids)})", "completed_date": f"gte.{since}"})
            if plan_ids
            else []
        )
        today_completions = [c for c in recent_completions if c.get("completed_date") == today_str]

        filtered = []
        for pt in patients:
            is_arch = bool(pt.get("archived_at"))
            if only_archived and not is_arch:
                continue
            if not only_archived and not include_archived and is_arch:
                continue
            if query:
                hay = f"{pt.get('full_name', '')} {pt.get('body_area', '')} {pt.get('phone', '')}".lower()
                if query not in hay:
                    continue
            filtered.append(pt)

        cards = [
            _build_patient_card(pt, plans, all_exercises, today_completions, recent_completions, links)
            for pt in filtered
        ]
        return jsonify({"patients": cards})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/patients")
@require_auth(roles=["physio"])
@limiter.limit("30 per hour")
def create_patient():
    body = request.get_json(silent=True) or {}
    try:
        req = PatientCreateRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid patient details.", "details": exc.errors(include_url=False)}), 400

    try:
        _ensure_physio_profile(g.user_id)
        payload = {
            "physio_id": g.user_id,
            "full_name": req.full_name,
            "body_area": req.body_area,
            "phone": req.phone,
            "notes": req.notes,
        }
        if req.age is not None:
            payload["age"] = req.age
        rows = db.insert("patients", payload)
        pt = rows[0]
        card = _build_patient_card(pt, [], [], [], [], [])
        return jsonify({"patient": card}), 201
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.get("/patients/<patient_id>")
@require_auth(roles=["physio"])
def get_patient(patient_id: str):
    if not _is_safe_id(patient_id):
        return jsonify({"error": "Invalid patient ID."}), 400
    try:
        rows = db.select("patients", {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "select": "*"})
        if not rows:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        pt = rows[0]
        plans = db.select("plans", {"patient_id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        links = db.select("share_links", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        plan_ids = [p["id"] for p in plans]
        all_exercises = db.select("plan_exercises", {"plan_id": f"in.({','.join(plan_ids)})"}) if plan_ids else []
        today_str = date.today().isoformat()
        since = (date.today() - timedelta(days=29)).isoformat()
        recent_completions = (
            db.select("completions", {"plan_id": f"in.({','.join(plan_ids)})", "completed_date": f"gte.{since}"})
            if plan_ids
            else []
        )
        today_completions = [c for c in recent_completions if c.get("completed_date") == today_str]
        card = _build_patient_card(pt, plans, all_exercises, today_completions, recent_completions, links)
        latest_ex_cnt = len([e for e in all_exercises if e["plan_id"] == card["latest_plan_id"]]) if card.get("latest_plan_id") else 0
        series_30d = _build_analytics_series(recent_completions, latest_ex_cnt, days=30)
        summary = _summarize_analytics(series_30d, recent_completions)
        pt_callbacks, cb_ready = _safe_list_callbacks(
            {"patient_id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC, "limit": "20"}
        )
        card["analytics_30d"] = series_30d
        card["adherence_7d_pct"] = summary["adherence_7d_pct"]
        card["adherence_30d_pct"] = summary["adherence_30d_pct"]
        card["pain_summary"] = summary["pain_summary"]
        card["callbacks"] = pt_callbacks
        card["callback_migration_ready"] = cb_ready
        return jsonify({"patient": card})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.patch("/patients/<patient_id>")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def update_patient(patient_id: str):
    body = request.get_json(silent=True) or {}
    try:
        req = PatientUpdateRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid patient update.", "details": exc.errors(include_url=False)}), 400

    patch = {}
    if req.full_name is not None:
        patch["full_name"] = req.full_name
    if "age" in body:
        patch["age"] = req.age
    if req.phone is not None:
        patch["phone"] = req.phone
    if req.body_area is not None:
        patch["body_area"] = req.body_area
    if req.notes is not None:
        patch["notes"] = req.notes

    if not patch:
        return jsonify({"error": "No patient fields supplied to update."}), 400

    try:
        updated = db.update("patients", {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}"}, patch)
        if not updated:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        return jsonify({"patient": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/patients/<patient_id>/archive")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def archive_patient(patient_id: str):
    try:
        updated = db.update(
            "patients",
            {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}"},
            {"archived_at": _now_iso()},
        )
        if not updated:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        return jsonify({"archived": True, "patient": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/patients/<patient_id>/restore")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def restore_patient(patient_id: str):
    try:
        updated = db.update(
            "patients",
            {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}"},
            {"archived_at": None},
        )
        if not updated:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        return jsonify({"restored": True, "patient": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.delete("/patients/<patient_id>")
@require_auth(roles=["physio"])
@limiter.limit("20 per hour")
def delete_patient(patient_id: str):
    try:
        rows = db.select("patients", {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "select": "id"})
        if not rows:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404

        plans = db.select("plans", {"patient_id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "select": "id"})
        for p in plans:
            _delete_plan_cascade(p["id"], g.user_id)
        db.delete("completions", {"patient_id": f"eq.{patient_id}"})
        deleted = db.delete("patients", {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}"})
        if not deleted:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        return jsonify({"deleted": True, "id": patient_id})
    except DatabaseError as exc:
        return _db_error_response(exc)


# ==========================================
# PROFILE & PHOTO UPLOAD
# ==========================================
@api_v1.get("/profile")
@require_auth()
def get_profile():
    try:
        prof = _ensure_physio_profile(g.user_id)
        prof["email"] = g.user_email or ""
        return jsonify({"profile": prof})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.patch("/profile")
@require_auth()
@limiter.limit("30 per hour")
def update_profile():
    body = request.get_json(silent=True) or {}
    try:
        req = ProfileUpdateRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid profile details.", "details": exc.errors(include_url=False)}), 400

    patch = {}
    for field in (
        "full_name",
        "clinic_name",
        "phone",
        "specialization",
        "registration_number",
        "default_language",
        "whatsapp_template",
    ):
        val = getattr(req, field)
        if val is not None:
            patch[field] = val

    if "whatsapp_template" in patch and isinstance(patch["whatsapp_template"], str):
        patch["whatsapp_template"] = patch["whatsapp_template"].replace("\\n", "\n").strip()

    if not patch:
        return jsonify({"error": "No profile fields supplied to update."}), 400

    try:
        _ensure_physio_profile(g.user_id)
        updated = db.update("profiles", {"id": f"eq.{g.user_id}"}, patch)
        prof = _normalize_profile(updated[0] if updated else {})
        prof["email"] = g.user_email or ""
        return jsonify({"profile": prof})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/profile/photo")
@require_auth(roles=["physio"])
@limiter.limit("15 per hour")
def upload_profile_photo():
    file = request.files.get("photo") or request.files.get("file")
    if not file:
        return jsonify({"error": "Image file is required."}), 400

    mime_type = (file.mimetype or "").split(";")[0].strip().lower()
    ext = ALLOWED_IMAGE_MIMES.get(mime_type)
    if not ext:
        return jsonify({"error": "Unsupported image format. Use JPG, PNG, or WEBP."}), 400

    img_bytes = file.read(3 * 1024 * 1024 + 1)
    if not img_bytes:
        return jsonify({"error": "Image file is empty."}), 400
    if len(img_bytes) > 3 * 1024 * 1024:
        return jsonify({"error": "Image exceeds 3 MB limit."}), 413

    try:
        _ensure_physio_profile(g.user_id)
        object_path = f"{g.user_id}/avatar.{ext}"
        public_url = db.upload_public_object("avatars", object_path, img_bytes, mime_type)
        cache_busted_url = f"{public_url}?v={int(datetime.now(timezone.utc).timestamp())}"
        updated = db.update("profiles", {"id": f"eq.{g.user_id}"}, {"avatar_url": cache_busted_url})
        prof = updated[0] if updated else {"id": g.user_id, "avatar_url": cache_busted_url}
        prof["email"] = g.user_email or ""
        return jsonify({"avatar_url": cache_busted_url, "profile": prof})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.delete("/profile")
@require_auth()
@limiter.limit("5 per hour")
def delete_account():
    try:
        if g.user_role == "physio":
            plans = db.select("plans", {"physio_id": f"eq.{g.user_id}", "select": "id"})
            for p in plans:
                _delete_plan_cascade(p["id"], g.user_id)
            db.delete("patients", {"physio_id": f"eq.{g.user_id}"})
        db.delete("profiles", {"id": f"eq.{g.user_id}"})
        db.delete_auth_user(g.user_id)
        return jsonify({"deleted": True})
    except DatabaseError as exc:
        return _db_error_response(exc)


# ==========================================
# PLANS CRUD, LIST, DUPLICATE, SHARE
# ==========================================
@api_v1.get("/plans")
@require_auth(roles=["physio"])
def list_plans():
    try:
        plans = db.select("plans", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        patients = db.select("patients", {"physio_id": f"eq.{g.user_id}", "select": "id,full_name,phone,body_area"})
        links = db.select("share_links", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        plan_ids = [p["id"] for p in plans]
        all_exercises = db.select("plan_exercises", {"plan_id": f"in.({','.join(plan_ids)})"}) if plan_ids else []
        today_str = date.today().isoformat()
        today_completions = (
            db.select("completions", {"plan_id": f"in.({','.join(plan_ids)})", "completed_date": f"eq.{today_str}"})
            if plan_ids
            else []
        )
        pt_map = {pt["id"]: pt for pt in patients}
        summaries = [
            _build_plan_summary(p, pt_map.get(p["patient_id"]), all_exercises, today_completions, links)
            for p in plans
        ]
        return jsonify({"plans": summaries})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/generate")
@require_auth(roles=["physio"])
@limiter.limit("30 per hour")
def generate_plan():
    body = request.get_json(silent=True) or {}
    try:
        req = GeneratePlanRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid input.", "details": exc.errors(include_url=False)}), 400

    try:
        ai_plan = generate_rehab_plan(req.patient_name, req.body_area, req.instructions)
    except AIServiceError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status_code

    try:
        _ensure_physio_profile(g.user_id)

        patient_id = req.patient_id
        patient_name = req.patient_name
        if patient_id:
            existing_patients = db.select(
                "patients",
                {"id": f"eq.{patient_id}", "physio_id": f"eq.{g.user_id}", "select": "*"},
            )
            if not existing_patients:
                return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
            patient_name = existing_patients[0]["full_name"]
        else:
            # Prevent accidental duplicate patient creation for identical name
            all_pts = db.select("patients", {"physio_id": f"eq.{g.user_id}", "select": "*"})
            matched = next(
                (pt for pt in all_pts if not pt.get("archived_at") and pt["full_name"].strip().lower() == req.patient_name.strip().lower()),
                None,
            )
            if matched:
                patient_id = matched["id"]
                patient_name = matched["full_name"]
            else:
                inserted_patient = db.insert(
                    "patients",
                    {
                        "physio_id": g.user_id,
                        "full_name": req.patient_name,
                        "body_area": req.body_area,
                    },
                )
                patient_id = inserted_patient[0]["id"]

        plan_rows = db.insert(
            "plans",
            {
                "physio_id": g.user_id,
                "patient_id": patient_id,
                "body_area": req.body_area,
                "original_instructions": req.instructions,
                "urdu_simple": ai_plan.urdu_simple,
                "english_simple": ai_plan.english_simple,
                "precautions_urdu": ai_plan.precautions_urdu,
                "precautions_english": ai_plan.precautions_english,
                "schedule": [s.model_dump() for s in ai_plan.schedule],
                "status": "draft",
            },
        )
        plan = plan_rows[0]

        ex_payload = [
            {
                "plan_id": plan["id"],
                "sort_order": idx,
                "title": ex.title,
                "title_ur": ex.title_ur,
                "steps_en": ex.steps_en,
                "steps_ur": ex.steps_ur,
                "sets": ex.sets,
                "reps": ex.reps,
                "hold_seconds": ex.hold_seconds,
                "time_of_day": ex.time_of_day,
                "pain_warning_en": ex.pain_warning_en,
                "pain_warning_ur": ex.pain_warning_ur,
                "image_url": ex.image_url,
                "exercise_slug": ex.exercise_slug,
            }
            for idx, ex in enumerate(ai_plan.exercises)
        ]
        exercises = db.insert("plan_exercises", ex_payload)
        plan["exercises"] = exercises
        plan["patient_name"] = patient_name
        return jsonify({"plan": plan}), 201
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.get("/plans/<plan_id>")
@require_auth(roles=["physio"])
def get_plan(plan_id: str):
    try:
        plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "*"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        plan = plans[0]
        exercises = db.select("plan_exercises", {"plan_id": f"eq.{plan_id}", "order": SORT_ORDER_ASC})
        patients = db.select("patients", {"id": f"eq.{plan['patient_id']}", "select": "full_name,body_area,phone"})
        links = db.select("share_links", {"plan_id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
        active_links = [l for l in links if _is_link_valid_for_plan(l, plan)]
        active_link = active_links[0] if active_links else None

        plan["exercises"] = exercises
        plan["patient_name"] = patients[0]["full_name"] if patients else ""
        plan["patient_phone"] = patients[0].get("phone", "") if patients else ""
        plan["active_share_token"] = active_link["token"] if active_link else None
        plan["share_url"] = f"{Config.PATIENT_WEB_BASE_URL}/?token={active_link['token']}" if active_link else None
        plan["share_expires_at"] = active_link.get("expires_at") if active_link else None
        return jsonify({"plan": plan})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.put("/plans/<plan_id>")
@require_auth(roles=["physio"])
def update_plan(plan_id: str):
    body = request.get_json(silent=True) or {}
    try:
        req = UpdatePlanRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid plan data.", "details": exc.errors(include_url=False)}), 400

    try:
        plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "id"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404

        updated_rows = db.update(
            "plans",
            {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}"},
            {
                "urdu_simple": req.urdu_simple,
                "english_simple": req.english_simple,
                "precautions_urdu": req.precautions_urdu,
                "precautions_english": req.precautions_english,
                "schedule": [s.model_dump() for s in req.schedule],
                "updated_at": _now_iso(),
            },
        )
        db.delete("plan_exercises", {"plan_id": f"eq.{plan_id}"})
        ex_payload = [
            {
                "plan_id": plan_id,
                "sort_order": idx,
                "title": ex.title,
                "title_ur": ex.title_ur,
                "steps_en": ex.steps_en,
                "steps_ur": ex.steps_ur,
                "sets": ex.sets,
                "reps": ex.reps,
                "hold_seconds": ex.hold_seconds,
                "time_of_day": ex.time_of_day,
                "pain_warning_en": ex.pain_warning_en,
                "pain_warning_ur": ex.pain_warning_ur,
                "image_url": ex.image_url,
                "exercise_slug": ex.exercise_slug,
            }
            for idx, ex in enumerate(req.exercises)
        ]
        exercises = db.insert("plan_exercises", ex_payload)
        plan = updated_rows[0]
        plan["exercises"] = exercises
        return jsonify({"plan": plan})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.delete("/plans/<plan_id>")
@require_auth(roles=["physio"])
def delete_plan(plan_id: str):
    try:
        deleted = _delete_plan_cascade(plan_id, g.user_id)
        if not deleted:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        return jsonify({"deleted": True, "id": plan_id})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/archive")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def archive_plan(plan_id: str):
    try:
        updated = db.update(
            "plans",
            {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}"},
            {"archived_at": _now_iso(), "updated_at": _now_iso()},
        )
        if not updated:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        return jsonify({"archived": True, "plan": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/restore")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def restore_plan(plan_id: str):
    try:
        updated = db.update(
            "plans",
            {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}"},
            {"archived_at": None, "updated_at": _now_iso()},
        )
        if not updated:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        return jsonify({"restored": True, "plan": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/duplicate")
@require_auth(roles=["physio"])
@limiter.limit("30 per hour")
def duplicate_plan(plan_id: str):
    body = request.get_json(silent=True) or {}
    try:
        req = DuplicatePlanRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid target patient.", "details": exc.errors(include_url=False)}), 400

    try:
        src_plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "*"})
        if not src_plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        src = src_plans[0]

        target_pts = db.select(
            "patients",
            {"id": f"eq.{req.target_patient_id}", "physio_id": f"eq.{g.user_id}", "select": "*"},
        )
        if not target_pts:
            return jsonify({"error": PATIENT_NOT_FOUND_MSG}), 404
        target_pt = target_pts[0]

        new_plan_rows = db.insert(
            "plans",
            {
                "physio_id": g.user_id,
                "patient_id": target_pt["id"],
                "body_area": src.get("body_area") or target_pt.get("body_area") or "general",
                "original_instructions": src.get("original_instructions") or "",
                "urdu_simple": src.get("urdu_simple") or "",
                "english_simple": src.get("english_simple") or "",
                "precautions_urdu": src.get("precautions_urdu") or "",
                "precautions_english": src.get("precautions_english") or "",
                "schedule": src.get("schedule") or [],
                "status": "draft",
            },
        )
        new_plan = new_plan_rows[0]

        src_ex = db.select("plan_exercises", {"plan_id": f"eq.{plan_id}", "order": SORT_ORDER_ASC})
        ex_payload = [
            {
                "plan_id": new_plan["id"],
                "sort_order": idx,
                "title": ex["title"],
                "title_ur": ex["title_ur"],
                "steps_en": ex["steps_en"],
                "steps_ur": ex["steps_ur"],
                "sets": ex["sets"],
                "reps": ex["reps"],
                "hold_seconds": ex["hold_seconds"],
                "time_of_day": ex["time_of_day"],
                "pain_warning_en": ex["pain_warning_en"],
                "pain_warning_ur": ex["pain_warning_ur"],
                "image_url": ex.get("image_url", ""),
                "exercise_slug": ex.get("exercise_slug", ""),
            }
            for idx, ex in enumerate(src_ex)
        ]
        new_ex = db.insert("plan_exercises", ex_payload) if ex_payload else []
        new_plan["exercises"] = new_ex
        new_plan["patient_name"] = target_pt["full_name"]
        return jsonify({"plan": new_plan}), 201
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/approve")
@require_auth(roles=["physio"])
def approve_plan(plan_id: str):
    try:
        plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "id"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        updated = db.update(
            "plans",
            {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}"},
            {"status": "approved", "approved_at": _now_iso(), "updated_at": _now_iso()},
        )
        return jsonify({"plan": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/share")
@require_auth(roles=["physio"])
def share_plan(plan_id: str):
    body = request.get_json(silent=True) or {}
    ttl_days = body.get("expires_in_days")
    if ttl_days is not None:
        try:
            ttl_days = int(ttl_days)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid expiration days."}), 400

    try:
        plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "id,status"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        if plans[0].get("status") != "approved":
            return jsonify({"error": "Plan must be approved by the physiotherapist before sharing."}), 400

        token = generate_share_token()
        expires_at = compute_expiry(ttl_days)
        rows = db.insert(
            "share_links",
            {
                "plan_id": plan_id,
                "physio_id": g.user_id,
                "token": token,
                "expires_at": expires_at,
            },
        )
        link = rows[0]
        share_url = f"{Config.PATIENT_WEB_BASE_URL}/?token={token}"
        return jsonify({"token": link["token"], "url": share_url, "expires_at": link["expires_at"]}), 201
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/plans/<plan_id>/extend-share")
@require_auth(roles=["physio"])
@limiter.limit("30 per hour")
def extend_share(plan_id: str):
    body = request.get_json(silent=True) or {}
    try:
        req = ExtendShareRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid extension days.", "details": exc.errors(include_url=False)}), 400

    try:
        plans = db.select("plans", {"id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "select": "id,status"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        if plans[0].get("status") != "approved":
            return jsonify({"error": "Plan must be approved before extending share link."}), 400

        links = db.select(
            "share_links",
            {"plan_id": f"eq.{plan_id}", "physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC},
        )
        non_revoked = [l for l in links if not l.get("revoked_at")]
        now = datetime.now(timezone.utc)

        if non_revoked:
            link = non_revoked[0]
            try:
                cur_exp = datetime.fromisoformat(link["expires_at"].replace("Z", "+00:00"))
            except Exception:
                cur_exp = now
            base_dt = cur_exp if cur_exp > now else now
            new_exp = (base_dt + timedelta(days=req.days)).isoformat()
            updated = db.update(
                "share_links",
                {"id": f"eq.{link['id']}", "physio_id": f"eq.{g.user_id}"},
                {"expires_at": new_exp},
            )
            row = updated[0] if updated else {**link, "expires_at": new_exp}
        else:
            token = generate_share_token()
            new_exp = compute_expiry(req.days)
            inserted = db.insert(
                "share_links",
                {"plan_id": plan_id, "physio_id": g.user_id, "token": token, "expires_at": new_exp},
            )
            row = inserted[0]

        share_url = f"{Config.PATIENT_WEB_BASE_URL}/?token={row['token']}"
        return jsonify({"token": row["token"], "url": share_url, "expires_at": row["expires_at"]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.delete("/share/<token>")
@require_auth(roles=["physio"])
def revoke_share(token: str):
    try:
        updated = db.update(
            "share_links",
            {"token": f"eq.{token}", "physio_id": f"eq.{g.user_id}"},
            {"revoked_at": _now_iso()},
        )
        if not updated:
            return jsonify({"error": "Share link not found."}), 404
        return jsonify({"revoked": True, "token": token})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.get("/share/<token>")
@limiter.limit("60 per minute")
def get_shared_plan(token: str):
    if not token or len(token) < 20:
        return jsonify({"error": "Invalid share link."}), 400
    try:
        links = db.select("share_links", {"token": f"eq.{token}", "select": "*"})
        if not links:
            return jsonify({"error": "Share link not found."}), 404
        link = links[0]

        plans = db.select("plans", {"id": f"eq.{link['plan_id']}", "select": "*"})
        if not plans:
            return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
        plan = plans[0]

        ok, reason = is_share_link_active(link, plan)
        if not ok:
            return jsonify({"error": reason}), 403

        exercises = db.select("plan_exercises", {"plan_id": f"eq.{plan['id']}", "order": SORT_ORDER_ASC})
        patients = db.select("patients", {"id": f"eq.{plan['patient_id']}", "select": "full_name,body_area"})
        today_str = date.today().isoformat()
        completions = db.select(
            "completions",
            {"plan_id": f"eq.{plan['id']}", "completed_date": f"eq.{today_str}", "select": "plan_exercise_id,pain_level"},
        )

        return jsonify({
            "plan": {
                "id": plan["id"],
                "patient_name": patients[0]["full_name"] if patients else "Patient",
                "body_area": plan["body_area"],
                "urdu_simple": plan["urdu_simple"],
                "english_simple": plan["english_simple"],
                "precautions_urdu": plan["precautions_urdu"],
                "precautions_english": plan["precautions_english"],
                "schedule": plan["schedule"],
                "approved_at": plan["approved_at"],
                "exercises": exercises,
                "today_completions": completions,
                "disclaimer": "This is home exercise guidance, not a medical diagnosis. Stop immediately if pain increases.",
            }
        })
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/completions")
@limiter.limit("60 per minute")
def record_completion():
    body = request.get_json(silent=True) or {}
    try:
        req = CompletionRequest.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid completion payload.", "details": exc.errors(include_url=False)}), 400

    today_str = date.today().isoformat()

    try:
        if req.share_token:
            links = db.select("share_links", {"token": f"eq.{req.share_token}", "select": "*"})
            if not links:
                return jsonify({"error": "Invalid share link."}), 403
            plans = db.select("plans", {"id": f"eq.{req.plan_id}", "select": "*"})
            if not plans or plans[0]["id"] != links[0]["plan_id"]:
                return jsonify({"error": "Plan does not match share link."}), 403
            ok, reason = is_share_link_active(links[0], plans[0])
            if not ok:
                return jsonify({"error": reason}), 403
            patient_id = plans[0]["patient_id"]
        else:
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication or valid share token required."}), 401
            from app.middleware.auth import decode_supabase_jwt
            try:
                claims = decode_supabase_jwt(auth_header.split(" ", 1)[1].strip())
                uid = claims["sub"]
            except Exception:
                return jsonify({"error": "Invalid session."}), 401

            plans = db.select("plans", {"id": f"eq.{req.plan_id}", "select": "id,patient_id,status"})
            if not plans or plans[0]["status"] != "approved":
                return jsonify({"error": "Approved plan not found."}), 404
            patient_id = plans[0]["patient_id"]
            patients = db.select("patients", {"id": f"eq.{patient_id}", "user_id": f"eq.{uid}", "select": "id"})
            if not patients:
                return jsonify({"error": "You are not assigned to this plan."}), 403

        ex_match = db.select(
            "plan_exercises",
            {"id": f"eq.{req.plan_exercise_id}", "plan_id": f"eq.{req.plan_id}", "select": "id"},
        )
        if not ex_match:
            return jsonify({"error": "Exercise does not belong to this plan."}), 404

        if not req.completed:
            db.delete(
                "completions",
                {
                    "plan_id": f"eq.{req.plan_id}",
                    "plan_exercise_id": f"eq.{req.plan_exercise_id}",
                    "completed_date": f"eq.{today_str}",
                },
            )
            return jsonify({"completed": False, "plan_exercise_id": req.plan_exercise_id})

        row = db.upsert(
            "completions",
            {
                "plan_id": req.plan_id,
                "plan_exercise_id": req.plan_exercise_id,
                "patient_id": patient_id,
                "completed_date": today_str,
                "pain_level": req.pain_level,
            },
            on_conflict="plan_exercise_id,completed_date",
        )
        return jsonify({"completed": True, "completion": row[0] if row else {}})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/callbacks")
@limiter.limit("20 per hour")
def create_callback_request():
    body = request.get_json(silent=True) or {}
    try:
        req = CallbackRequestCreate.model_validate(body)
    except ValidationError as exc:
        return jsonify({"error": "Invalid callback request.", "details": exc.errors(include_url=False)}), 400

    try:
        if req.share_token:
            links = db.select("share_links", {"token": f"eq.{req.share_token}", "select": "*"})
            if not links:
                return jsonify({"error": "Invalid share link."}), 403
            link = links[0]
            plans = db.select("plans", {"id": f"eq.{link['plan_id']}", "select": "*"})
            if not plans:
                return jsonify({"error": PLAN_NOT_FOUND_MSG}), 404
            ok, reason = is_share_link_active(link, plans[0])
            if not ok:
                return jsonify({"error": reason}), 403
            plan = plans[0]
            patient_id = plan["patient_id"]
            physio_id = plan["physio_id"]
            plan_id = plan["id"]
        else:
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication or valid share token required."}), 401
            from app.middleware.auth import decode_supabase_jwt
            try:
                claims = decode_supabase_jwt(auth_header.split(" ", 1)[1].strip())
                uid = claims["sub"]
            except Exception:
                return jsonify({"error": "Invalid session."}), 401

            patients = db.select("patients", {"user_id": f"eq.{uid}", "select": "id,physio_id"})
            if not patients:
                return jsonify({"error": "Patient profile not linked yet."}), 404
            patient_id = patients[0]["id"]
            physio_id = patients[0]["physio_id"]
            plan_id = req.plan_id
            if plan_id:
                owned_plans = db.select(
                    "plans",
                    {"id": f"eq.{plan_id}", "patient_id": f"eq.{patient_id}", "select": "id"},
                )
                if not owned_plans:
                    return jsonify({"error": "You are not assigned to this plan."}), 403

        try:
            rows = db.insert(
                "callback_requests",
                {
                    "patient_id": patient_id,
                    "plan_id": plan_id,
                    "physio_id": physio_id,
                    "pain_level": req.pain_level,
                    "note": req.note,
                    "status": "open",
                },
            )
        except MigrationRequiredError:
            return jsonify({
                "error": "Database migration 003 is required. Run backend/migrations/003_analytics_callbacks.sql in Supabase SQL Editor.",
                "code": "DB_MIGRATION_REQUIRED",
            }), 503

        return jsonify({"callback": rows[0] if rows else {}}), 201
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.patch("/callbacks/<callback_id>/resolve")
@require_auth(roles=["physio"])
@limiter.limit("60 per hour")
def resolve_callback_request(callback_id: str):
    if not _is_safe_id(callback_id):
        return jsonify({"error": "Invalid callback ID."}), 400
    try:
        try:
            updated = db.update(
                "callback_requests",
                {"id": f"eq.{callback_id}", "physio_id": f"eq.{g.user_id}"},
                {"status": "resolved", "resolved_at": _now_iso()},
            )
        except MigrationRequiredError:
            return jsonify({
                "error": "Database migration 003 is required. Run backend/migrations/003_analytics_callbacks.sql in Supabase SQL Editor.",
                "code": "DB_MIGRATION_REQUIRED",
            }), 503
        if not updated:
            return jsonify({"error": "Callback request not found."}), 404
        return jsonify({"callback": updated[0]})
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.get("/progress")
@require_auth()
def get_progress():
    try:
        role = g.user_role
        today_str = date.today().isoformat()

        if role == "physio":
            profile = _ensure_physio_profile(g.user_id)
            profile["email"] = g.user_email or ""
            patients = db.select("patients", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
            plans = db.select("plans", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})
            links = db.select("share_links", {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC})

            plan_ids = [p["id"] for p in plans]
            all_exercises = db.select("plan_exercises", {"plan_id": f"in.({','.join(plan_ids)})"}) if plan_ids else []
            since = (date.today() - timedelta(days=6)).isoformat()
            recent_completions = (
                db.select("completions", {"plan_id": f"in.({','.join(plan_ids)})", "completed_date": f"gte.{since}"})
                if plan_ids
                else []
            )
            today_completions = [c for c in recent_completions if c.get("completed_date") == today_str]

            active_pts = [pt for pt in patients if not pt.get("archived_at")]
            archived_pts = [pt for pt in patients if pt.get("archived_at")]
            patient_map = {pt["id"]: pt for pt in patients}

            active_cards = [
                _build_patient_card(pt, plans, all_exercises, today_completions, recent_completions, links)
                for pt in active_pts
            ]
            archived_cards = [
                _build_patient_card(pt, plans, all_exercises, today_completions, recent_completions, links)
                for pt in archived_pts
            ]

            all_plan_summaries = [
                _build_plan_summary(p, patient_map.get(p["patient_id"]), all_exercises, today_completions, links)
                for p in plans
            ]
            active_plans = [p for p in all_plan_summaries if not p.get("archived_at")]
            recent_plans = active_plans[:5]
            sharp_alerts = len([c for c in today_completions if c.get("pain_level") == "sharp"])
            raw_callbacks, cb_ready = _safe_list_callbacks(
                {"physio_id": f"eq.{g.user_id}", "order": CREATED_AT_DESC, "limit": "25"}
            )
            enriched_callbacks = []
            for cb in raw_callbacks:
                pt = patient_map.get(cb.get("patient_id")) or {}
                enriched_callbacks.append({
                    **cb,
                    "patient_name": pt.get("full_name") or "Patient",
                    "patient_phone": pt.get("phone") or "",
                    "body_area": pt.get("body_area") or "general",
                })

            pain_alerts_list = []
            for comp in recent_completions:
                if comp.get("pain_level") in ("sharp", "mild"):
                    pt = patient_map.get(comp.get("patient_id")) or {}
                    pain_alerts_list.append({
                        "patient_id": comp.get("patient_id"),
                        "patient_name": pt.get("full_name") or "Patient",
                        "body_area": pt.get("body_area") or "general",
                        "pain_level": comp.get("pain_level"),
                        "completed_date": comp.get("completed_date"),
                    })
            pain_alerts_list.sort(
                key=lambda item: (item.get("completed_date") or "", PAIN_RANK.get(item.get("pain_level"), 0)),
                reverse=True,
            )

            return jsonify({
                "role": "physio",
                "profile": profile,
                "total_patients": len(active_cards),
                "total_plans": len(active_plans),
                "sharp_pain_alerts": sharp_alerts,
                "open_callbacks_count": len([c for c in enriched_callbacks if c.get("status") == "open"]),
                "callbacks": enriched_callbacks,
                "callback_migration_ready": cb_ready,
                "pain_alerts_list": pain_alerts_list[:15],
                "patients": active_cards,
                "patient_cards": active_cards,
                "archived_patients": archived_cards,
                "plans": all_plan_summaries,
                "recent_plans": recent_plans,
            })

        # Patient role
        patients = db.select("patients", {"user_id": f"eq.{g.user_id}", "select": "*"})
        if not patients:
            return jsonify({
                "role": "patient",
                "plan": None,
                "today_completed_ids": [],
                "streak": 0,
                "weekly": [],
            })

        pt_ids = [p["id"] for p in patients]
        plans = db.select(
            "plans",
            {"patient_id": f"in.({','.join(pt_ids)})", "status": "eq.approved", "order": "approved_at.desc", "limit": "1"},
        )
        if not plans:
            return jsonify({
                "role": "patient",
                "plan": None,
                "today_completed_ids": [],
                "streak": 0,
                "weekly": [],
            })

        plan = plans[0]
        exercises = db.select("plan_exercises", {"plan_id": f"eq.{plan['id']}", "order": SORT_ORDER_ASC})
        plan["exercises"] = exercises
        plan["patient_name"] = patients[0]["full_name"]

        since = (date.today() - timedelta(days=30)).isoformat()
        completions = db.select(
            "completions",
            {"plan_id": f"eq.{plan['id']}", "completed_date": f"gte.{since}", "select": "plan_exercise_id,completed_date,pain_level"},
        )
        today_ids = [c["plan_exercise_id"] for c in completions if c["completed_date"] == today_str]
        dates_set = {c["completed_date"] for c in completions}
        streak = _calculate_streak(dates_set)
        weekly = _build_weekly_series(completions, len(exercises))

        return jsonify({
            "role": "patient",
            "plan": plan,
            "today_completed_ids": today_ids,
            "streak": streak,
            "weekly": weekly,
        })
    except DatabaseError as exc:
        return _db_error_response(exc)


@api_v1.post("/tts")
@require_auth()
@limiter.limit("30 per hour")
def tts_endpoint():
    if not Config.ENABLE_EDGE_TTS:
        return jsonify({"error": "Server TTS is disabled. Use device speech."}), 501
    return jsonify({"error": "Edge TTS requires optional edge-tts package."}), 501
