import requests
from typing import Any, Dict, List, Optional
from app.config import Config


class DatabaseError(Exception):
    code = "DATABASE_ERROR"
    status_code = 500


class MigrationRequiredError(DatabaseError):
    code = "DB_MIGRATION_REQUIRED"
    status_code = 503


class InvalidIdentifierError(DatabaseError):
    code = "INVALID_ID"
    status_code = 400


class RoleForbiddenError(DatabaseError):
    code = "FORBIDDEN"
    status_code = 403


def _raise_postgrest_error(res: requests.Response, op_label: str) -> None:
    try:
        payload = res.json() if res.content else {}
    except Exception:
        payload = {}
    pg_code = str(payload.get("code") or "")
    pg_msg = str(payload.get("message") or "")
    low_msg = pg_msg.lower()
    if pg_code == "22P02" or "invalid input syntax for type uuid" in low_msg:
        raise InvalidIdentifierError("Invalid resource identifier.")
    if pg_code in ("42703", "42P01", "42501", "PGRST204", "PGRST205") or "does not exist" in low_msg or "could not find the" in low_msg or "permission denied" in low_msg:
        raise MigrationRequiredError(
            "Database migration or table privileges are required. Run the latest backend/migrations SQL scripts in Supabase SQL Editor."
        )
    raise DatabaseError(f"{op_label} failed ({res.status_code}).")


class SupabaseService:
    def __init__(self, base_url: Optional[str] = None, service_key: Optional[str] = None):
        self.base_url = (base_url or Config.SUPABASE_URL).rstrip("/")
        self.service_key = service_key or Config.SUPABASE_SERVICE_KEY

    def _headers(self, prefer: str = "return=representation") -> Dict[str, str]:
        if not self.base_url or not self.service_key:
            raise DatabaseError("Supabase environment variables are not configured.")
        headers = {
            "apikey": self.service_key,
            "Content-Type": "application/json",
            "Prefer": prefer,
        }
        if not self.service_key.startswith("sb_secret_"):
            headers["Authorization"] = f"Bearer {self.service_key}"
        return headers

    def select(self, table: str, params: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.get(url, headers=self._headers(), params=params or {}, timeout=15)
        if not res.ok:
            _raise_postgrest_error(res, "Database read")
        return res.json()

    def insert(self, table: str, payload: Any) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.post(url, headers=self._headers(), json=payload, timeout=15)
        if not res.ok:
            _raise_postgrest_error(res, "Database write")
        return res.json()

    def upsert(self, table: str, payload: Any, on_conflict: str) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        headers = self._headers("resolution=merge-duplicates,return=representation")
        res = requests.post(url, headers=headers, params={"on_conflict": on_conflict}, json=payload, timeout=15)
        if not res.ok:
            _raise_postgrest_error(res, "Database upsert")
        return res.json()

    def update(self, table: str, filters: Dict[str, str], payload: Dict[str, Any]) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.patch(url, headers=self._headers(), params=filters, json=payload, timeout=15)
        if not res.ok:
            _raise_postgrest_error(res, "Database update")
        return res.json()

    def delete(self, table: str, filters: Dict[str, str]) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.delete(url, headers=self._headers(), params=filters, timeout=15)
        if not res.ok:
            _raise_postgrest_error(res, "Database delete")
        return res.json()

    def ensure_bucket(self, bucket: str = "avatars") -> None:
        if not self.base_url or not self.service_key:
            raise DatabaseError("Supabase environment variables are not configured.")
        res = requests.post(
            f"{self.base_url}/storage/v1/bucket",
            headers=self._headers(),
            json={
                "id": bucket,
                "name": bucket,
                "public": True,
                "file_size_limit": 3 * 1024 * 1024,
                "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"],
            },
            timeout=15,
        )
        # 200/201 created, 409 already exists
        if res.status_code not in (200, 201, 409):
            raise DatabaseError(f"Storage bucket setup failed ({res.status_code}).")

    def upload_public_object(self, bucket: str, object_path: str, file_bytes: bytes, mime_type: str) -> str:
        self.ensure_bucket(bucket)
        headers = self._headers()
        headers["Content-Type"] = mime_type
        headers["x-upsert"] = "true"
        url = f"{self.base_url}/storage/v1/object/{bucket}/{object_path}"
        res = requests.post(url, headers=headers, data=file_bytes, timeout=20)
        if not res.ok:
            raise DatabaseError(f"Storage upload failed ({res.status_code}).")
        return f"{self.base_url}/storage/v1/object/public/{bucket}/{object_path}"

    def delete_auth_user(self, user_id: str) -> None:
        if not self.base_url or not self.service_key:
            raise DatabaseError("Supabase environment variables are not configured.")
        res = requests.delete(
            f"{self.base_url}/auth/v1/admin/users/{user_id}",
            headers=self._headers(),
            timeout=15,
        )
        if res.status_code not in (200, 204, 404):
            raise DatabaseError(f"Auth user delete failed ({res.status_code}).")


db = SupabaseService()
