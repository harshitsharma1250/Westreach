from flask import Blueprint, current_app, jsonify, request

bp = Blueprint("investments", __name__)


@bp.post("/investments")
def create_investment():
    data = request.get_json(silent=True)
    result = current_app.extensions["epoch_world"].invest(data if isinstance(data, dict) else {})
    return jsonify(result), 201
