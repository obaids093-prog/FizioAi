import secrets
from datetime import datetime, timedelta, timezone
from app.config import Config


def generate_share_token() -> str:
    """Generate a random, unguessable >= 32-byte URL-safe token."""
    return secrets.token_urlsafe(32)


def compute_expiry(days: int | None = None) -> str:
    ttl = days if days is not None else Config.SHARE_LINK_TTL_DAYS
    ttl = max(1, min(365, ttl))
    return (datetime.now(timezone.utc) + timedelta(days=ttl)).isoformat()


def is_share_link_active(link_row: dict, plan_row: dict) -> tuple[bool, str]:
    if not link_row or not plan_row:
        return False, "Share link not found."
    if link_row.get("revoked_at"):
        return False, "This share link has been revoked by the physiotherapist."
    if plan_row.get("status") != "approved":
        return False, "This plan is not approved for patient viewing."

    expires_raw = link_row.get("expires_at")
    if not expires_raw:
        return False, "Share link expiry is invalid."
    expires_dt = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
    if expires_dt <= datetime.now(timezone.utc):
        return False, "This share link has expired."

    return True, ""
