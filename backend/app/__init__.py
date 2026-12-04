import logging
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from app.config import Config
from app.middleware.auth import limiter
from app.routes.api_v1 import api_v1


def _attach_cors_headers(response):
    origin = request.headers.get("Origin")
    if Config.is_origin_allowed(origin):
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        response.headers["Vary"] = "Origin"
    return response


def create_app() -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)

    # Structured logging without personal data
    logging.basicConfig(
        level=logging.INFO,
        format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}',
    )

    CORS(
        app,
        resources={r"/api/*": {"origins": Config.get_cors_origins_config()}},
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    limiter.init_app(app)
    app.register_blueprint(api_v1)

    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        if Config.FLASK_ENV == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return _attach_cors_headers(response)

    @app.errorhandler(HTTPException)
    def handle_http_error(err):
        resp = jsonify({"error": err.description or "Request error.", "code": str(err.code or 400)})
        resp.status_code = err.code or 400
        return _attach_cors_headers(resp)

    @app.errorhandler(Exception)
    def handle_unexpected_error(_err):
        app.logger.exception("Unhandled server error")
        resp = jsonify({"error": "An unexpected server error occurred.", "code": "INTERNAL_ERROR"})
        resp.status_code = 500
        return _attach_cors_headers(resp)

    return app
