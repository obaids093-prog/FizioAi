from functools import wraps
from flask import g, jsonify, request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import jwt
from app.config import Config


def get_rate_limit_key():
    user_id = getattr(g, "user_id", None)
    if user_id:
        return f"user:{user_id}"
    return get_remote_address()


limiter = Limiter(
    key_func=get_rate_limit_key,
    default_limits=["120 per minute"],
    storage_uri="memory://",
)


_jwks_client = None


def _get_jwks_client():
    global _jwks_client
    if _jwks_client is None and Config.SUPABASE_URL:
        _jwks_client = jwt.PyJWKClient(
            f"{Config.SUPABASE_URL}/auth/v1/.well-known/jwks.json",
            cache_keys=True,
        )
    return _jwks_client


def decode_supabase_jwt(token: str) -> dict:
    header = jwt.get_unverified_header(token)
    alg = header.get("alg", "HS256")

    if alg != "HS256":
        client = _get_jwks_client()
        if not client:
            raise ValueError("Server Supabase URL configuration missing.")
        signing_key = client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=[alg],
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )

    secret = Config.SUPABASE_JWT_SECRET
    if not secret:
        raise ValueError("Server JWT configuration missing.")
    return jwt.decode(
        token,
        secret,
        algorithms=["HS256"],
        audience="authenticated",
        options={"require": ["exp", "sub"]},
    )


def require_auth(roles=None):
    """Verify Supabase Bearer JWT on every protected endpoint."""
    allowed_roles = set(roles) if roles else None

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication required."}), 401

            token = auth_header.split(" ", 1)[1].strip()
            if not token:
                return jsonify({"error": "Authentication required."}), 401

            try:
                claims = decode_supabase_jwt(token)
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Session expired. Please log in again."}), 401
            except jwt.InvalidTokenError:
                return jsonify({"error": "Invalid authentication token."}), 401
            except ValueError:
                return jsonify({"error": "Server authentication is not configured."}), 500

            g.user_id = claims.get("sub")
            g.user_email = claims.get("email", "")
            user_meta = claims.get("user_metadata") or {}
            g.user_role = user_meta.get("role")

            if allowed_roles and g.user_role not in allowed_roles:
                return jsonify({"error": "You do not have permission for this action."}), 403

            return fn(*args, **kwargs)

        return wrapper

    return decorator
