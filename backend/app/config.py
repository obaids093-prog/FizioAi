import os
import re

_LOCALHOST_ORIGIN_RE = re.compile(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$")


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "production")
    PORT = int(os.getenv("PORT", "5000"))
    MAX_CONTENT_LENGTH = 6 * 1024 * 1024  # 6 MB hard cap for multipart around 5 MB audio
    MAX_AUDIO_BYTES = 5 * 1024 * 1024     # 5 MB audio limit
    MAX_AUDIO_SECONDS = 120               # 2 minutes max

    ALLOW_LOCALHOST_CORS = (
        os.getenv("ALLOW_LOCALHOST_CORS", "false").lower() == "true"
        or FLASK_ENV == "development"
    )

    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "https://patient-web-sand.vercel.app",
        ).split(",")
        if o.strip()
    ]

    @classmethod
    def get_cors_origins_config(cls):
        origins = list(cls.CORS_ORIGINS)
        if cls.ALLOW_LOCALHOST_CORS:
            origins.append(_LOCALHOST_ORIGIN_RE)
        return origins

    @classmethod
    def is_origin_allowed(cls, origin: str | None) -> bool:
        if not origin:
            return False
        if origin in cls.CORS_ORIGINS:
            return True
        if cls.ALLOW_LOCALHOST_CORS and _LOCALHOST_ORIGIN_RE.match(origin):
            return True
        return False
    PATIENT_WEB_BASE_URL = os.getenv("PATIENT_WEB_BASE_URL", "http://localhost:3000").rstrip("/")
    SHARE_LINK_TTL_DAYS = max(1, min(365, int(os.getenv("SHARE_LINK_TTL_DAYS", "30"))))
    ENABLE_EDGE_TTS = os.getenv("ENABLE_EDGE_TTS", "false").lower() == "true"

    SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
    SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")
    SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")

    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
