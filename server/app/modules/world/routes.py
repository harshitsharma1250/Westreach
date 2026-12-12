from flask import Blueprint, current_app, jsonify, request

bp = Blueprint("world", __name__)


def svc():
    return current_app.extensions["epoch_world"]


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


@bp.get("/world")
def world():
    return jsonify(svc().get_world())


@bp.get("/cities/<int:city_id>")
def city(city_id):
    return jsonify(svc().get_city(city_id))


@bp.get("/history")
def history():
    return jsonify(svc().get_history())


@bp.post("/world/advance")
def advance():
    data = body()
    return jsonify(svc().advance(data.get("months"), data.get("expected_step")))
