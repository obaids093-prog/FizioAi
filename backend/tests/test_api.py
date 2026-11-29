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
