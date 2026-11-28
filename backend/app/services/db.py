import requests
from typing import Any, Dict, List, Optional
from app.config import Config


class DatabaseError(Exception):
    pass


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
            raise DatabaseError(f"Database read failed ({res.status_code}).")
        return res.json()

    def insert(self, table: str, payload: Any) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.post(url, headers=self._headers(), json=payload, timeout=15)
        if not res.ok:
            raise DatabaseError(f"Database write failed ({res.status_code}).")
        return res.json()

    def upsert(self, table: str, payload: Any, on_conflict: str) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        headers = self._headers("resolution=merge-duplicates,return=representation")
        res = requests.post(url, headers=headers, params={"on_conflict": on_conflict}, json=payload, timeout=15)
        if not res.ok:
            raise DatabaseError(f"Database upsert failed ({res.status_code}).")
        return res.json()

    def update(self, table: str, filters: Dict[str, str], payload: Dict[str, Any]) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.patch(url, headers=self._headers(), params=filters, json=payload, timeout=15)
        if not res.ok:
            raise DatabaseError(f"Database update failed ({res.status_code}).")
        return res.json()

    def delete(self, table: str, filters: Dict[str, str]) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/rest/v1/{table}"
        res = requests.delete(url, headers=self._headers(), params=filters, timeout=15)
        if not res.ok:
            raise DatabaseError(f"Database delete failed ({res.status_code}).")
        return res.json()


db = SupabaseService()
