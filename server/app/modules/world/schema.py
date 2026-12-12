"""Validation of a loaded or about-to-be-saved world state."""
from app import config
from app.storage import StorageError


def _fail(msg):
    raise StorageError(f"Invalid world state: {msg}")


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def validate_state(state) -> None:
    if not isinstance(state, dict):
        _fail("not an object")
    version = state.get("schema_version")
    if version != config.SCHEMA_VERSION:
        _fail(f"unsupported schema_version {version!r} (expected {config.SCHEMA_VERSION})")
    for key in ("seed", "step", "year", "month", "treasury", "initial_treasury", "revenue_total",
                "invested_total", "next_investment_id"):
        if not _is_int(state.get(key)):
            _fail(f"{key} must be an integer")
    if state["treasury"] < 0:
        _fail("treasury is negative")
    if not 1 <= state["month"] <= 12 or state["year"] < 1 or not 0 <= state["step"] <= config.MAX_MONTHS:
        _fail("date or step out of range")
    if state["treasury"] != state["initial_treasury"] + state["revenue_total"] - state["invested_total"]:
        _fail("treasury does not match revenue and investment records")

    nat = state.get("national")
    if not isinstance(nat, dict) or not _is_num(nat.get("price_index")) or not _is_num(nat.get("inflation")):
        _fail("national must hold price_index and inflation")

    cities = state.get("cities")
    if not isinstance(cities, list) or not cities:
        _fail("cities must be a non-empty list")
    ids = set()
    for c in cities:
        if not isinstance(c, dict) or not _is_int(c.get("id")) or c["id"] in ids:
            _fail("city ids must be unique integers")
        ids.add(c["id"])
        if not isinstance(c.get("name"), str):
            _fail(f"city {c['id']} name")
        for k in ("x", "y", "unemployment", "price_index", "inflation"):
            if not _is_num(c.get(k)):
                _fail(f"city {c['id']} {k}")
        for k in ("population", "capacity", "output", "invested_total"):
            if not _is_int(c.get(k)) or c[k] < 0:
                _fail(f"city {c['id']} {k}")
        if not 0 <= c["unemployment"] <= 100 or c["price_index"] <= 0:
            _fail(f"city {c['id']} indicator out of range")
        sectors = c.get("sectors")
        if not isinstance(sectors, dict) or set(sectors) != set(config.SECTORS):
            _fail(f"city {c['id']} sectors")
        if any(not _is_num(v) or not 0 <= v <= 100 for v in sectors.values()):
            _fail(f"city {c['id']} sector level outside 0-100")

    roads = state.get("roads")
    if not isinstance(roads, list) or any(
            not isinstance(r, list) or len(r) != 2 or r[0] not in ids or r[1] not in ids for r in roads):
        _fail("roads must be pairs of valid city ids")

    investments = state.get("investments")
    if not isinstance(investments, list):
        _fail("investments must be a list")
    for inv in investments:
        if (not isinstance(inv, dict) or inv.get("city_id") not in ids or inv.get("sector") not in config.SECTORS
                or any(not _is_int(inv.get(k)) for k in ("id", "amount", "remaining", "months_left", "year", "month", "step"))
                or inv["amount"] <= 0 or not 0 <= inv["remaining"] <= inv["amount"] or inv["months_left"] < 0):
            _fail("malformed investment record")
    if state["invested_total"] != sum(i["amount"] for i in investments):
        _fail("invested_total does not match investment records")

    history = state.get("history")
    if not isinstance(history, list) or len(history) != state["step"] + 1:
        _fail("history must hold one snapshot per step, including step 0")
