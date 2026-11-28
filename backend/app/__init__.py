import logging
from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from app.config import Config
from app.middleware.auth import limiter
from app.routes.api_v1 import api_v1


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
        resources={r"/api/*": {"origins": Config.CORS_ORIGINS}},
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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
        return response

    @app.errorhandler(HTTPException)
    def handle_http_error(err):
        return jsonify({"error": err.description or "Request error."}), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(_err):
        app.logger.exception("Unhandled server error")
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app
