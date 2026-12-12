import pytest

from app.errors import AppError
from app.modules.investments.rules import make_investment
from app.modules.world.generation import new_world


@pytest.mark.parametrize("body, code", [
    ({}, "validation_error"),
    ({"city_id": 99, "sector": "industry", "amount": 100}, "validation_error"),
    ({"city_id": "1", "sector": "industry", "amount": 100}, "validation_error"),
    ({"city_id": True, "sector": "industry", "amount": 100}, "validation_error"),
    ({"city_id": 1, "sector": "military", "amount": 100}, "validation_error"),
    ({"city_id": 1, "sector": "industry", "amount": 0}, "validation_error"),
    ({"city_id": 1, "sector": "industry", "amount": -5}, "validation_error"),
    ({"city_id": 1, "sector": "industry", "amount": 1.5}, "validation_error"),
    ({"city_id": 1, "sector": "industry", "amount": "100"}, "validation_error"),
    ({"city_id": 1, "sector": "industry", "amount": 10**18}, "insufficient_treasury"),
])
def test_invalid_investments_rejected_without_changes(body, code):
    s = new_world(42)
    before = new_world(42)
    with pytest.raises(AppError) as e:
        make_investment(s, body)
    assert e.value.code == code
    assert s == before


def test_exactly_full_treasury_allowed_then_nothing_left():
    s = new_world(42)
    make_investment(s, {"city_id": 1, "sector": "industry", "amount": s["treasury"]})
    assert s["treasury"] == 0
    with pytest.raises(AppError):
        make_investment(s, {"city_id": 1, "sector": "industry", "amount": 1})


def test_debits_treasury_exactly_once_and_records():
    s = new_world(42)
    t = s["treasury"]
    inv = make_investment(s, {"city_id": 2, "sector": "education", "amount": 1_000_00})
    assert s["treasury"] == t - 1_000_00
    assert inv["remaining"] == 1_000_00 and s["investments"] == [inv]
    assert s["cities"][1]["invested_total"] == 1_000_00
