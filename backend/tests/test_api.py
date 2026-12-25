import io
import os
import sys
from datetime import datetime, timedelta, timezone
import jwt
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

os.environ["SUPABASE_JWT_SECRET"] = "test-super-secret-jwt-key-32-bytes-long!"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"
os.environ["SUPABASE_SERVICE_KEY"] = "test-service-key"
os.environ["GEMINI_API_KEY"] = "test-gemini-key"

from app import create_app
from app.schemas.plan_schemas import GeneratePlanRequest, sanitize_text
from app.services.share_service import generate_share_token, is_share_link_active


def make_token(user_id="physio-1", role="physio", expired=False):
    exp = datetime.now(timezone.utc) + (timedelta(minutes=-5) if expired else timedelta(hours=1))
    return jwt.encode(
        {
            "sub": user_id,
            "aud": "authenticated",
            "exp": exp,
            "email": "user@example.com",
            "user_metadata": {"role": role},
        },
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def test_health(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert "commit" in data
    assert "model" in data


def test_sanitize_and_schema_validation():
    dirty = "<script>alert(1)</script>javascript:evil()  Heel slides  "
    clean = sanitize_text(dirty)
    assert "<script>" not in clean
    assert "javascript:" not in clean.lower()

    req = GeneratePlanRequest(
        patient_name="Ali Khan",
        body_area="INVALID_AREA",
        instructions="Do heel slides 3 sets of 10 gently every morning.",
    )
    assert req.body_area == "general"

    with pytest.raises(Exception):
        GeneratePlanRequest(patient_name="A", body_area="knee", instructions="short")


def test_auth_required_and_role_enforcement(client):
    res = client.post("/api/v1/plans/generate", json={})
    assert res.status_code == 401

    expired = make_token(role="physio", expired=True)
    res = client.post("/api/v1/plans/generate", headers={"Authorization": f"Bearer {expired}"}, json={})
    assert res.status_code == 401

    patient_tok = make_token(user_id="pat-1", role="patient")
    res = client.post(
        "/api/v1/plans/generate",
        headers={"Authorization": f"Bearer {patient_tok}"},
        json={"patient_name": "Ali", "body_area": "knee", "instructions": "Heel slides 10 reps"},
    )
    assert res.status_code == 403


def test_share_token_security_rules():
    tok = generate_share_token()
    assert len(tok) >= 40  # 32 bytes base64url is 43 chars

    future = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    past = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()

    ok, _ = is_share_link_active({"expires_at": future, "revoked_at": None}, {"status": "approved"})
    assert ok is True

    ok, _ = is_share_link_active({"expires_at": future, "revoked_at": None}, {"status": "draft"})
    assert ok is False

    ok, _ = is_share_link_active({"expires_at": past, "revoked_at": None}, {"status": "approved"})
    assert ok is False

    ok, _ = is_share_link_active({"expires_at": future, "revoked_at": future}, {"status": "approved"})
    assert ok is False


def test_transcribe_validation(client):
    tok = make_token(role="physio")
    # Missing file
    res = client.post("/api/v1/transcribe", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 400

    # Unsupported mime
    res = client.post(
        "/api/v1/transcribe",
        headers={"Authorization": f"Bearer {tok}"},
        data={"audio": (io.BytesIO(b"abc"), "test.txt", "text/plain")},
        content_type="multipart/form-data",
    )
    assert res.status_code == 400

    # Duration > 120s
    res = client.post(
        "/api/v1/transcribe",
        headers={"Authorization": f"Bearer {tok}"},
        data={"duration_seconds": "180", "audio": (io.BytesIO(b"abc"), "voice.m4a", "audio/mp4")},
        content_type="multipart/form-data",
    )
    assert res.status_code == 400


def test_end_to_end_flow_with_mocked_db_and_ai(client, monkeypatch):
    store = {"profiles": [], "patients": [], "plans": [], "plan_exercises": [], "share_links": [], "completions": []}

    class FakeDB:
        def select(self, table, params=None):
            rows = list(store[table])
            for k, v in (params or {}).items():
                if k in ("select", "order", "limit"):
                    continue
                if isinstance(v, str) and v.startswith("eq."):
                    val = v[3:]
                    rows = [r for r in rows if str(r.get(k)) == val]
                elif isinstance(v, str) and v.startswith("in.("):
                    vals = set(v[4:-1].split(","))
                    rows = [r for r in rows if str(r.get(k)) in vals]
            return rows

        def insert(self, table, payload):
            items = payload if isinstance(payload, list) else [payload]
            out = []
            for idx, item in enumerate(items):
                rec = dict(item)
                rec.setdefault("id", f"{table}-{len(store[table]) + idx + 1}-0000000000")
                store[table].append(rec)
                out.append(rec)
            return out

        def update(self, table, filters, payload):
            matched = self.select(table, filters)
            for r in matched:
                r.update(payload)
            return matched

        def upsert(self, table, payload, on_conflict):
            return self.insert(table, payload)

        def delete(self, table, filters):
            matched = self.select(table, filters)
            for r in matched:
                store[table].remove(r)
            return matched

    from app.routes import api_v1 as routes_mod
    monkeypatch.setattr(routes_mod, "db", FakeDB())

    from app.schemas.plan_schemas import AIPlanOutputSchema
    fake_ai = AIPlanOutputSchema(
        urdu_simple="آرام سے ایڑی سرکائیں۔ اگر درد ہو تو رک جائیں۔",
        english_simple="Slide your heel gently. Stop if pain increases.",
        precautions_urdu="یہ تشخیص نہیں ہے۔ تیز درد پر رک جائیں۔",
        precautions_english="Not a diagnosis. Stop if sharp pain occurs.",
        exercises=[{
            "sort_order": 0,
            "title": "Heel Slides",
            "title_ur": "ایڑی سرکانا",
            "steps_en": "Lie flat and slide heel slowly toward hip.",
            "steps_ur": "سیدھے لیٹ کر آہستہ ایڑی کو اوپر سرکائیں۔",
            "sets": 3,
            "reps": 10,
            "hold_seconds": 5,
            "time_of_day": "Morning",
            "pain_warning_en": "Stop if sharp knee pain.",
            "pain_warning_ur": "تیز درد ہو تو فوراً رک جائیں۔",
            "exercise_slug": "heel-slides",
        }],
        schedule=[{"day": "Day 1", "label": "Mon", "exercises": "Heel Slides", "duration": "15 min"}],
    )
    monkeypatch.setattr(routes_mod, "generate_rehab_plan", lambda *a, **kw: fake_ai)

    tok = make_token(user_id="physio-1", role="physio")
    headers = {"Authorization": f"Bearer {tok}"}

    # 1. Generate draft plan
    res = client.post(
        "/api/v1/plans/generate",
        headers=headers,
        json={"patient_name": "Aslam", "body_area": "knee", "instructions": "Do heel slides 3x10 gently"},
    )
    assert res.status_code == 201
    plan_id = res.get_json()["plan"]["id"]
    ex_id = res.get_json()["plan"]["exercises"][0]["id"]

    # 2. Cannot share draft plan
    res = client.post(f"/api/v1/plans/{plan_id}/share", headers=headers, json={})
    assert res.status_code == 400

    # 3. Approve plan
    res = client.post(f"/api/v1/plans/{plan_id}/approve", headers=headers)
    assert res.status_code == 200
    assert res.get_json()["plan"]["status"] == "approved"

    # 4. Share plan
    res = client.post(f"/api/v1/plans/{plan_id}/share", headers=headers, json={})
    assert res.status_code == 201
    share_token = res.get_json()["token"]

    # 5. Patient opens link
    res = client.get(f"/api/v1/share/{share_token}")
    assert res.status_code == 200
    assert res.get_json()["plan"]["patient_name"] == "Aslam"

    # 6. Patient marks exercise completed via share token
    res = client.post(
        "/api/v1/completions",
        json={"plan_id": plan_id, "plan_exercise_id": ex_id, "pain_level": "none", "share_token": share_token},
    )
    assert res.status_code == 200
    assert res.get_json()["completed"] is True

    # 7. Physio revokes link -> subsequent open fails 403
    res = client.delete(f"/api/v1/share/{share_token}", headers=headers)
    assert res.status_code == 200
    res = client.get(f"/api/v1/share/{share_token}")
    assert res.status_code == 403


def test_gemini_flash_lite_fallback(monkeypatch):
    from app.services import gemini_service

    called_urls = []

    class FakeResp:
        def __init__(self, status_code, payload):
            self.status_code = status_code
            self.ok = 200 <= status_code < 300
            self._payload = payload
            self.text = str(payload)

        def json(self):
            return self._payload

    def fake_post(url, headers=None, json=None, timeout=60):
        called_urls.append(url)
        if "gemini-2.5-flash-lite" in url:
            return FakeResp(200, {"candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}, "finishReason": "STOP"}]})
        return FakeResp(429, {})

    monkeypatch.setattr(gemini_service.Config, "GEMINI_API_KEY", "AIza-fake-key")
    monkeypatch.setattr(gemini_service.Config, "GEMINI_MODEL", "gemini-2.5-flash")
    monkeypatch.setattr(gemini_service.requests, "post", fake_post)
    monkeypatch.setattr(gemini_service.time, "sleep", lambda _: None)

    result = gemini_service._call_gemini([{"text": "hello"}])
    assert result == '{"ok": true}'
    assert any("gemini-2.5-flash-lite" in u for u in called_urls)


def test_patient_plan_profile_crud_and_isolation(client, monkeypatch):
    store = {"profiles": [], "patients": [], "plans": [], "plan_exercises": [], "share_links": [], "completions": [], "callback_requests": []}
    deleted_auth_users = []

    class FakeDB:
        def select(self, table, params=None):
            rows = list(store[table])
            for k, v in (params or {}).items():
                if k in ("select", "order", "limit"):
                    continue
                if isinstance(v, str) and v.startswith("eq."):
                    val = v[3:]
                    rows = [r for r in rows if str(r.get(k)) == val]
                elif isinstance(v, str) and v.startswith("gte."):
                    val = v[4:]
                    rows = [r for r in rows if str(r.get(k) or "") >= val]
                elif isinstance(v, str) and v.startswith("in.("):
                    vals = set(v[4:-1].split(","))
                    rows = [r for r in rows if str(r.get(k)) in vals]
            return rows

        def insert(self, table, payload):
            items = payload if isinstance(payload, list) else [payload]
            out = []
            for idx, item in enumerate(items):
                rec = dict(item)
                rec.setdefault("id", f"{table}-{len(store[table]) + idx + 1}-0000000000")
                store[table].append(rec)
                out.append(rec)
            return out

        def update(self, table, filters, payload):
            matched = self.select(table, filters)
            for r in matched:
                r.update(payload)
            return matched

        def upsert(self, table, payload, on_conflict):
            return self.insert(table, payload)

        def delete(self, table, filters):
            matched = self.select(table, filters)
            for r in matched:
                store[table].remove(r)
            return matched

        def upload_public_object(self, bucket, object_path, file_bytes, mime_type):
            return f"https://example.supabase.co/storage/v1/object/public/{bucket}/{object_path}"

        def delete_auth_user(self, user_id):
            deleted_auth_users.append(user_id)

    from app.routes import api_v1 as routes_mod
    monkeypatch.setattr(routes_mod, "db", FakeDB())

    h1 = {"Authorization": f"Bearer {make_token(user_id='physio-1', role='physio')}"}
    h2 = {"Authorization": f"Bearer {make_token(user_id='physio-2', role='physio')}"}

    # 1. Create two patients under physio-1
    r1 = client.post("/api/v1/patients", headers=h1, json={
        "full_name": "Bilal Ahmed",
        "age": 48,
        "phone": "03001234567",
        "body_area": "knee",
        "notes": "Post-op week 2",
    })
    assert r1.status_code == 201
    p1 = r1.get_json()["patient"]
    assert p1["plans_count"] == 0
    assert p1["latest_plan_status"] is None
    assert p1["active_share_token"] is None

    r2 = client.post("/api/v1/patients", headers=h1, json={"full_name": "Zainab Bibi", "body_area": "shoulder"})
    assert r2.status_code == 201
    p2_id = r2.get_json()["patient"]["id"]

    # 2. Cross-physio isolation: physio-2 cannot view, edit, archive or delete physio-1's patient
    assert client.get(f"/api/v1/patients/{p1['id']}", headers=h2).status_code == 404
    assert client.patch(f"/api/v1/patients/{p1['id']}", headers=h2, json={"full_name": "Hacked"}).status_code == 404
    assert client.post(f"/api/v1/patients/{p1['id']}/archive", headers=h2).status_code == 404
    assert client.delete(f"/api/v1/patients/{p1['id']}", headers=h2).status_code == 404

    # 3. Update patient, archive, undo restore
    up = client.patch(f"/api/v1/patients/{p1['id']}", headers=h1, json={"age": 49, "notes": "Doing well"})
    assert up.status_code == 200
    assert up.get_json()["patient"]["age"] == 49

    arch = client.post(f"/api/v1/patients/{p1['id']}/archive", headers=h1)
    assert arch.status_code == 200
    assert len(client.get("/api/v1/patients", headers=h1).get_json()["patients"]) == 1
    assert len(client.get("/api/v1/patients?archived=true", headers=h1).get_json()["patients"]) == 1

    rest = client.post(f"/api/v1/patients/{p1['id']}/restore", headers=h1)
    assert rest.status_code == 200
    assert len(client.get("/api/v1/patients", headers=h1).get_json()["patients"]) == 2

    # 4. Seed plan + exercise -> approve -> share -> extend-share -> duplicate to Zainab
    seeded = FakeDB().insert("plans", {
        "physio_id": "physio-1",
        "patient_id": p1["id"],
        "body_area": "knee",
        "original_instructions": "Heel slides 3x10",
        "urdu_simple": "ایڑی سرکائیں",
        "english_simple": "Slide heel slowly.",
        "precautions_urdu": "درد میں روک دیں",
        "precautions_english": "Stop if sharp pain",
        "schedule": [{"day": "Day 1", "label": "Mon", "exercises": "Heel Slides", "duration": "10m"}],
        "status": "approved",
        "approved_at": "2026-12-01T00:00:00+00:00",
    })[0]
    FakeDB().insert("plan_exercises", {
        "plan_id": seeded["id"],
        "sort_order": 0,
        "title": "Heel Slides",
        "title_ur": "ایڑی سرکانا",
        "steps_en": "Lie flat and bend knee.",
        "steps_ur": "گھٹنا آہستہ موڑیں۔",
        "sets": 3,
        "reps": 10,
        "hold_seconds": 5,
        "time_of_day": "Morning",
        "pain_warning_en": "Stop on sharp pain.",
        "pain_warning_ur": "تیز درد پر رک جائیں۔",
    })

    # Verify progress reports real plans_count == 1 (fixing 0 plans bug)
    prog = client.get("/api/v1/progress", headers=h1).get_json()
    bilal_card = next(x for x in prog["patients"] if x["id"] == p1["id"])
    assert bilal_card["plans_count"] == 1
    assert bilal_card["latest_plan_status"] == "approved"

    # Extend share creates/extends share link
    ext = client.post(f"/api/v1/plans/{seeded['id']}/extend-share", headers=h1, json={"days": 14})
    assert ext.status_code == 200
    assert "token" in ext.get_json()

    # Duplicate plan to p2_id
    dup = client.post(f"/api/v1/plans/{seeded['id']}/duplicate", headers=h1, json={"target_patient_id": p2_id})
    assert dup.status_code == 201
    dup_plan = dup.get_json()["plan"]
    assert dup_plan["status"] == "draft"
    assert dup_plan["patient_name"] == "Zainab Bibi"
    assert len(dup_plan["exercises"]) == 1

    # Cross-physio isolation on duplicate & delete plan
    assert client.post(f"/api/v1/plans/{seeded['id']}/duplicate", headers=h2, json={"target_patient_id": p2_id}).status_code == 404
    assert client.delete(f"/api/v1/plans/{seeded['id']}", headers=h2).status_code == 404

    # 5. Profile PATCH + Photo Upload
    pr_upd = client.patch("/api/v1/profile", headers=h1, json={
        "full_name": "Dr. Sana Tariq",
        "clinic_name": "Lahore Rehab",
        "specialization": "Orthopedic",
        "registration_number": "PPTA-9012",
        "default_language": "ur",
        "whatsapp_template": "Hi {patient_name}: {url}",
    })
    assert pr_upd.status_code == 200
    assert pr_upd.get_json()["profile"]["clinic_name"] == "Lahore Rehab"

    photo_res = client.post(
        "/api/v1/profile/photo",
        headers=h1,
        data={"photo": (io.BytesIO(b"\xff\xd8\xff\xe0fakejpg"), "avatar.jpg", "image/jpeg")},
        content_type="multipart/form-data",
    )
    assert photo_res.status_code == 200
    assert "avatars/physio-1/avatar.jpg" in photo_res.get_json()["avatar_url"]

    # 6. Delete patient removes their plans & completions forever
    del_pt = client.delete(f"/api/v1/patients/{p1['id']}", headers=h1)
    assert del_pt.status_code == 200
    assert len([p for p in store["plans"] if p["patient_id"] == p1["id"]]) == 0

    # 7. Delete account cleans all data & deletes auth user
    del_acc = client.delete("/api/v1/profile", headers=h1)
    assert del_acc.status_code == 200
    assert "physio-1" in deleted_auth_users
    assert len(store["patients"]) == 0
    assert len(store["plans"]) == 0


def test_cors_headers_on_errors_and_migration_error(monkeypatch):
    from app.config import Config
    from app.services.db import MigrationRequiredError, db

    monkeypatch.setattr(Config, "ALLOW_LOCALHOST_CORS", True)
    monkeypatch.setattr(Config, "CORS_ORIGINS", ["https://patient-web-sand.vercel.app"])
    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    # Preflight OPTIONS for PATCH on localhost:19006 & localhost:8081 must succeed with PATCH allowed
    for dev_origin in ("http://localhost:8081", "http://localhost:19006"):
        pre = client.open(
            "/api/v1/profile",
            method="OPTIONS",
            headers={
                "Origin": dev_origin,
                "Access-Control-Request-Method": "PATCH",
                "Access-Control-Request-Headers": "Authorization,Content-Type",
            },
        )
        assert pre.status_code in (200, 204)
        assert pre.headers.get("Access-Control-Allow-Origin") == dev_origin
        assert "PATCH" in (pre.headers.get("Access-Control-Allow-Methods") or "")

    # Error responses (401 & 404) must still carry CORS headers for allowed origins
    unauth = client.get("/api/v1/patients", headers={"Origin": "http://localhost:19006"})
    assert unauth.status_code == 401
    assert unauth.headers.get("Access-Control-Allow-Origin") == "http://localhost:19006"

    not_found = client.get("/api/v1/does-not-exist", headers={"Origin": "https://patient-web-sand.vercel.app"})
    assert not_found.status_code == 404
    assert not_found.headers.get("Access-Control-Allow-Origin") == "https://patient-web-sand.vercel.app"

    # Strict production blocks localhost when ALLOW_LOCALHOST_CORS is False at app startup
    monkeypatch.setattr(Config, "ALLOW_LOCALHOST_CORS", False)
    strict_app = create_app()
    strict_app.config["TESTING"] = True
    strict_client = strict_app.test_client()
    blocked = strict_client.get("/api/v1/patients", headers={"Origin": "http://localhost:19006"})
    assert blocked.status_code == 401
    assert blocked.headers.get("Access-Control-Allow-Origin") is None

    # Missing migration returns explicit 503 DB_MIGRATION_REQUIRED with CORS headers
    monkeypatch.setattr(Config, "ALLOW_LOCALHOST_CORS", True)
    def _raise_mig(*_args, **_kwargs):
        raise MigrationRequiredError("Database migration 002 is required.")

    monkeypatch.setattr(db, "select", _raise_mig)
    token = make_token("physio-1", "physio")
    mig_res = client.get(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {token}", "Origin": "http://localhost:8081"},
    )
    assert mig_res.status_code == 503
    assert mig_res.get_json()["code"] == "DB_MIGRATION_REQUIRED"
    assert mig_res.headers.get("Access-Control-Allow-Origin") == "http://localhost:8081"


def test_whatsapp_template_newline_normalization():
    from app.routes.api_v1 import _normalize_profile

    prof = _normalize_profile({
        "id": "p1",
        "whatsapp_template": "Assalam-o-Alaikum {patient_name}, plan:\\n{url}\\n\\nNote: {precautions}",
    })
    assert "\\n" not in prof["whatsapp_template"]
    assert "\n{url}\n\nNote:" in prof["whatsapp_template"]


def test_pain_analytics_and_callbacks(client, monkeypatch):
    from datetime import date, timedelta

    store = {
        "profiles": [{"id": "physio-1", "role": "physio", "full_name": "Dr. Sana"}],
        "patients": [{"id": "pt-1111111111", "physio_id": "physio-1", "full_name": "Ali Raza", "body_area": "knee", "phone": "03001112233"}],
        "plans": [{
            "id": "plan-1111111111",
            "physio_id": "physio-1",
            "patient_id": "pt-1111111111",
            "body_area": "knee",
            "status": "approved",
            "approved_at": "2026-12-01T00:00:00+00:00",
        }],
        "plan_exercises": [
            {"id": "ex-1111111111", "plan_id": "plan-1111111111"},
            {"id": "ex-2222222222", "plan_id": "plan-1111111111"},
        ],
        "share_links": [{
            "id": "sl-1",
            "plan_id": "plan-1111111111",
            "physio_id": "physio-1",
            "token": "a" * 32,
            "expires_at": "2099-01-01T00:00:00+00:00",
            "revoked_at": None,
        }],
        "completions": [
            {"plan_id": "plan-1111111111", "plan_exercise_id": "ex-1111111111", "patient_id": "pt-1111111111", "completed_date": date.today().isoformat(), "pain_level": "sharp"},
            {"plan_id": "plan-1111111111", "plan_exercise_id": "ex-2222222222", "patient_id": "pt-1111111111", "completed_date": (date.today() - timedelta(days=1)).isoformat(), "pain_level": "mild"},
        ],
        "callback_requests": [],
    }

    class FakeDB:
        def select(self, table, params=None):
            rows = list(store[table])
            for k, v in (params or {}).items():
                if k in ("select", "order", "limit"):
                    continue
                if isinstance(v, str) and v.startswith("eq."):
                    rows = [r for r in rows if str(r.get(k)) == v[3:]]
                elif isinstance(v, str) and v.startswith("gte."):
                    rows = [r for r in rows if str(r.get(k) or "") >= v[4:]]
                elif isinstance(v, str) and v.startswith("in.("):
                    vals = set(v[4:-1].split(","))
                    rows = [r for r in rows if str(r.get(k)) in vals]
            return rows

        def insert(self, table, payload):
            rec = dict(payload)
            rec.setdefault("id", f"{table}-{len(store[table]) + 1}-0000000000")
            rec.setdefault("created_at", "2026-12-12T00:00:00+00:00")
            store[table].append(rec)
            return [rec]

        def update(self, table, filters, payload):
            matched = self.select(table, filters)
            for r in matched:
                r.update(payload)
            return matched

    from app.routes import api_v1 as routes_mod
    monkeypatch.setattr(routes_mod, "db", FakeDB())

    h1 = {"Authorization": f"Bearer {make_token(user_id='physio-1', role='physio')}"}
    h2 = {"Authorization": f"Bearer {make_token(user_id='physio-2', role='physio')}"}

    cb_res = client.post("/api/v1/callbacks", json={
        "share_token": "a" * 32,
        "pain_level": "sharp",
        "note": "Knee hurts while bending in step 2.",
    })
    assert cb_res.status_code == 201
    cb_id = cb_res.get_json()["callback"]["id"]

    det = client.get("/api/v1/patients/pt-1111111111", headers=h1)
    assert det.status_code == 200
    pt_data = det.get_json()["patient"]
    assert len(pt_data["analytics_30d"]) == 30
    assert pt_data["pain_summary"]["sharp"] == 1
    assert pt_data["pain_summary"]["mild"] == 1
    assert len(pt_data["callbacks"]) == 1

    prog = client.get("/api/v1/progress", headers=h1).get_json()
    assert prog["open_callbacks_count"] == 1
    assert prog["sharp_pain_alerts"] == 1
    assert len(prog["pain_alerts_list"]) == 2

    assert client.patch(f"/api/v1/callbacks/{cb_id}/resolve", headers=h2).status_code == 404
    res_ok = client.patch(f"/api/v1/callbacks/{cb_id}/resolve", headers=h1)
    assert res_ok.status_code == 200
    assert res_ok.get_json()["callback"]["status"] == "resolved"

    # 5. If callback_requests raises 403/DatabaseError (missing GRANT), /progress and patient detail still load cleanly
    orig_select = FakeDB.select

    def select_with_cb_403(self, table, params=None):
        if table == "callback_requests":
            from app.services.db import DatabaseError
            raise DatabaseError("Database read failed (403).")
        return orig_select(self, table, params)

    monkeypatch.setattr(FakeDB, "select", select_with_cb_403)
    res_degraded = client.get("/api/v1/progress", headers=h1)
    assert res_degraded.status_code == 200
    assert res_degraded.get_json()["callbacks"] == []
    assert res_degraded.get_json()["callback_migration_ready"] is False


def test_owasp_security_guards(client, monkeypatch):
    future = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    today_str = datetime.now(timezone.utc).date().isoformat()
    store = {
        "profiles": [{"id": "pat-real", "role": "patient", "full_name": "Real Patient"}],
        "patients": [
            {"id": "patient-a", "physio_id": "physio-1", "user_id": "pat-real", "full_name": "Patient A"},
            {"id": "patient-b", "physio_id": "physio-2", "user_id": "pat-other", "full_name": "Patient B"},
        ],
        "plans": [
            {"id": "plan-a-0000000001", "patient_id": "patient-a", "physio_id": "physio-1", "status": "approved"},
            {"id": "plan-b-0000000002", "patient_id": "patient-b", "physio_id": "physio-2", "status": "approved"},
        ],
        "plan_exercises": [
            {"id": "ex-a-0000000001", "plan_id": "plan-a-0000000001", "title": "Heel Slides"},
            {"id": "ex-b-0000000002", "plan_id": "plan-b-0000000002", "title": "Quad Sets"},
        ],
        "share_links": [
            {"id": "link-a", "plan_id": "plan-a-0000000001", "token": "tok-plan-a-valid-1234567890", "expires_at": future, "revoked_at": None},
        ],
        "completions": [
            {"id": "comp-b", "plan_id": "plan-b-0000000002", "plan_exercise_id": "ex-b-0000000002", "patient_id": "patient-b", "completed_date": today_str},
        ],
        "callback_requests": [],
    }

    class GuardDB:
        def select(self, table, params=None):
            rows = list(store[table])
            for k, v in (params or {}).items():
                if k in ("select", "order", "limit"):
                    continue
                if isinstance(v, str) and v.startswith("eq."):
                    val = v[3:]
                    rows = [r for r in rows if str(r.get(k)) == val]
                elif isinstance(v, str) and v.startswith("in.("):
                    vals = set(v[4:-1].split(","))
                    rows = [r for r in rows if str(r.get(k)) in vals]
            return rows

        def insert(self, table, payload):
            items = payload if isinstance(payload, list) else [payload]
            out = []
            for idx, item in enumerate(items):
                rec = dict(item)
                rec.setdefault("id", f"{table}-{len(store[table]) + idx + 1}")
                store[table].append(rec)
                out.append(rec)
            return out

        def update(self, table, filters, payload):
            matched = self.select(table, filters)
            for r in matched:
                r.update(payload)
            return matched

        def upsert(self, table, payload, on_conflict):
            return self.insert(table, payload)

        def delete(self, table, filters):
            matched = self.select(table, filters)
            for r in matched:
                store[table].remove(r)
            return matched

    from app.routes import api_v1 as routes_mod
    monkeypatch.setattr(routes_mod, "db", GuardDB())

    physio_hdr = {"Authorization": f"Bearer {make_token(user_id='physio-1', role='physio')}"}

    # 1. Malformed / PostgREST-injection path identifier must return 400 cleanly
    res_bad_id = client.get("/api/v1/patients/bad.id,drop", headers=physio_hdr)
    assert res_bad_id.status_code == 400

    res_bad_cb = client.patch("/api/v1/callbacks/bad.id,drop/resolve", headers=physio_hdr)
    assert res_bad_cb.status_code == 400

    # 2. BOLA check on POST /completions: Plan A share_token must NOT affect Plan B exercise/completion
    res_bola_comp = client.post(
        "/api/v1/completions",
        json={
            "share_token": "tok-plan-a-valid-1234567890",
            "plan_id": "plan-a-0000000001",
            "plan_exercise_id": "ex-b-0000000002",
            "completed": False,
        },
    )
    assert res_bola_comp.status_code == 404
    assert len(store["completions"]) == 1  # Plan B's completion stays intact

    # 3. Role tampering / privilege escalation: JWT claims physio, but DB profile says patient -> 403
    forged_physio_hdr = {"Authorization": f"Bearer {make_token(user_id='pat-real', role='physio')}"}
    res_priv = client.get("/api/v1/progress", headers=forged_physio_hdr)
    assert res_priv.status_code == 403

    # 4. BOLA check on POST /callbacks: patient JWT for patient-a cannot attach callback to plan-b
    pat_hdr = {"Authorization": f"Bearer {make_token(user_id='pat-real', role='patient')}"}
    res_bola_cb = client.post(
        "/api/v1/callbacks",
        headers=pat_hdr,
        json={"plan_id": "plan-b-0000000002", "pain_level": "sharp", "note": "Need help"},
    )
    assert res_bola_cb.status_code == 403


def test_openrouter_timeout_failover_and_504(monkeypatch):
    import requests as req_mod
    from app.services import gemini_service

    tried_models = []

    class FakeResp:
        def __init__(self, status_code=200, data=None, text=""):
            self.status_code = status_code
            self.ok = 200 <= status_code < 300
            self._data = data or {}
            self.text = text

        def json(self):
            return self._data

    def fake_post_timeout_then_ok(url, headers=None, json=None, timeout=None):
        model = (json or {}).get("model")
        tried_models.append(model)
        if len(tried_models) == 1:
            raise req_mod.ReadTimeout("upstream slow")
        return FakeResp(
            200,
            {
                "model": model,
                "choices": [{"finish_reason": "stop", "message": {"content": '{"needs_clarification": false}'}}],
            },
        )

    monkeypatch.setattr(gemini_service.Config, "GEMINI_API_KEY", "sk-or-test-key")
    monkeypatch.setattr(gemini_service.requests, "post", fake_post_timeout_then_ok)
    monkeypatch.setattr(gemini_service.time, "sleep", lambda _: None)

    out = gemini_service._call_gemini([{"text": "Chin tucks 3x10"}])
    assert '"needs_clarification": false' in out
    assert len(tried_models) == 2

    def fake_post_all_timeout(url, headers=None, json=None, timeout=None):
        raise req_mod.ReadTimeout("upstream slow")

    monkeypatch.setattr(gemini_service.requests, "post", fake_post_all_timeout)
    with pytest.raises(gemini_service.AIServiceError) as exc_info:
        gemini_service._call_gemini([{"text": "Chin tucks 3x10"}])
    assert exc_info.value.status_code == 504
    assert exc_info.value.code == "AI_TIMEOUT"
