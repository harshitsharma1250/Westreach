"""Investment validation and recording. Pure: operates on a state dict."""
from app import config as C
from app.errors import AppError


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def make_investment(state, body: dict) -> dict:
    """Validate `body` and record the investment, debiting the treasury exactly once."""
    city_id, sector, amount = body.get("city_id"), body.get("sector"), body.get("amount")
    city = next((c for c in state["cities"] if c["id"] == city_id), None) if _is_int(city_id) else None
    if city is None:
        raise AppError("validation_error", "city_id must be the id of an existing city", 400, {"field": "city_id"})
    if sector not in C.SECTORS:
        raise AppError("validation_error", f"sector must be one of: {', '.join(C.SECTORS)}", 400, {"field": "sector"})
    if not _is_int(amount) or amount <= 0:
        raise AppError("validation_error", "amount must be a positive integer (minor units)", 400, {"field": "amount"})
    if amount > state["treasury"]:
        raise AppError("insufficient_treasury", "Amount exceeds the available treasury.", 409,
                       {"treasury": state["treasury"]})

    inv = {
        "id": state["next_investment_id"], "city_id": city_id, "sector": sector, "amount": amount,
        "remaining": amount, "months_left": C.EFFECT_MONTHS,
        "year": state["year"], "month": state["month"], "step": state["step"],
    }
    state["next_investment_id"] += 1
    state["investments"].append(inv)
    state["treasury"] -= amount
    state["invested_total"] += amount
    city["invested_total"] += amount
    return inv
