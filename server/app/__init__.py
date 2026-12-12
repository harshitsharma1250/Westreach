import logging

from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from app import config
from app.errors import AppError
from app.modules.investments.routes import bp as investments_bp
from app.modules.world.routes import bp as world_bp
from app.modules.world.schema import validate_state
from app.modules.world.service import WorldService
from app.storage import JsonFileRepository, StorageError


def error_response(code, message, status, details=None):
    body = {"error": {"code": code, "message": message}}
    if details:
        body["error"]["details"] = details
    return jsonify(body), status


def create_app(data_file=None, seed=None, repo=None) -> Flask:
    """Raises StorageError at startup if the saved world is unreadable or invalid (it is never overwritten)."""
    app = Flask(__name__)
    repo = repo or JsonFileRepository(data_file or config.DATA_FILE, validate_state)
    app.extensions["epoch_world"] = WorldService(repo, config.DEFAULT_SEED if seed is None else seed)

    for bp in (world_bp, investments_bp):
        app.register_blueprint(bp, url_prefix="/api")

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    @app.errorhandler(AppError)
    def handle_app_error(e):
        return error_response(e.code, e.message, e.status, e.details)

    @app.errorhandler(StorageError)
    def handle_storage_error(e):
        logging.getLogger(__name__).error("Persistence error: %s", e)
        return error_response("persistence_error", "Could not save the world; nothing was changed.", 500)

    @app.errorhandler(HTTPException)
    def handle_http_error(e):
        return error_response(e.name.lower().replace(" ", "_"), e.description, e.code)

    @app.errorhandler(Exception)
    def handle_unexpected(e):
        logging.getLogger(__name__).exception("Unhandled error")
        return error_response("internal_error", "Internal server error", 500)

    return app
