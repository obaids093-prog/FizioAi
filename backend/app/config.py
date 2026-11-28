import os


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "production")
    PORT = int(os.getenv("PORT", "5000"))
    MAX_CONTENT_LENGTH = 6 * 1024 * 1024  # 6 MB hard cap for multipart around 5 MB audio
    MAX_AUDIO_BYTES = 5 * 1024 * 1024     # 5 MB audio limit
    MAX_AUDIO_SECONDS = 120               # 2 minutes max

    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://localhost:8081",
        ).split(",")
        if o.strip()
    ]
    PATIENT_WEB_BASE_URL = os.getenv("PATIENT_WEB_BASE_URL", "http://localhost:3000").rstrip("/")
    SHARE_LINK_TTL_DAYS = max(1, min(365, int(os.getenv("SHARE_LINK_TTL_DAYS", "30"))))
    ENABLE_EDGE_TTS = os.getenv("ENABLE_EDGE_TTS", "false").lower() == "true"

    SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
    SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")
    SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")

    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
