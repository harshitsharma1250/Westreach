import copy

import pytest

from app import config as C
from app.modules.economy import model
from app.modules.investments.rules import make_investment
from app.modules.world.generation import new_world
from app.modules.world.schema import validate_state


def run(state, months):
    for _ in range(months):
        model.step_month(state)


def test_generation_is_deterministic():
    assert new_world(7) == new_world(7)
    assert new_world(7) != new_world(8)


def test_initial_world_shape():
    s = new_world(42)
    validate_state(s)
    assert len(s["cities"]) == 5 and (s["year"], s["month"], s["step"]) == (1, 1, 0)
    assert s["treasury"] == C.START_TREASURY and len(s["history"]) == 1
    devs = [model.development(c) for c in s["cities"]]
    assert max(devs) - min(devs) > 20  # different starting conditions
    assert len({c["population"] for c in s["cities"]}) == 5


def test_city_positions_stable_across_updates():
    s = new_world(42)
    before = [(c["x"], c["y"]) for c in s["cities"]]
    run(s, 24)
    assert [(c["x"], c["y"]) for c in s["cities"]] == before


def test_twelve_steps_equals_twelve_single_steps_from_same_state():
    a = new_world(3)
    make_investment(a, {"city_id": 2, "sector": "education", "amount": 50_000_000_00})
    b = copy.deepcopy(a)
    run(a, 12)
    for _ in range(12):
        run(b, 1)
    assert a == b


def test_investment_effect_is_gradual_and_finite():
    s = new_world(42)
    start = s["cities"][3]["sectors"]["industry"]
    make_investment(s, {"city_id": 4, "sector": "industry", "amount": 100_000_000_00})
    levels = []
    for _ in range(14):
        model.step_month(s)
        levels.append(s["cities"][3]["sectors"]["industry"])
    assert levels[0] > start - 1 and levels[5] > levels[0]  # rises over several months
    inv = s["investments"][0]
    assert inv["remaining"] == 0 and inv["months_left"] == 0  # fully released after EFFECT_MONTHS
    assert levels[-1] < levels[11] + 0.01  # no further gain once released (only upkeep decay)


def test_levels_stay_bounded_under_extreme_investment():
    s = new_world(42)
    s["treasury"] = s["initial_treasury"] = 10**15
    for _ in range(60):
        for c in s["cities"]:
            for sector in C.SECTORS:
                make_investment(s, {"city_id": c["id"], "sector": sector, "amount": 5_000_000_000_00})
        model.step_month(s)
        for c in s["cities"]:
            assert all(0 <= v <= 100 for v in c["sectors"].values())
            assert C.UNEMPLOYMENT_MIN <= c["unemployment"] <= C.UNEMPLOYMENT_MAX
            assert c["population"] <= c["capacity"]
    validate_state(s)


def test_neglect_stagnates_never_negative():
    s = new_world(42)
    run(s, 240)
    for c in s["cities"]:
        assert all(v >= 0 for v in c["sectors"].values())
    assert s["cities"][3]["sectors"]["healthcare"] < new_world(42)["cities"][3]["sectors"]["healthcare"]


def test_investment_improves_city_relative_to_neglect():
    base, boosted = new_world(42), new_world(42)
    for sector in C.SECTORS:
        make_investment(boosted, {"city_id": 4, "sector": sector, "amount": 40_000_000_00})
    run(base, 36)
    run(boosted, 36)
    b, p = base["cities"][3], boosted["cities"][3]
    assert model.development(p) > model.development(b)
    assert p["unemployment"] < b["unemployment"] and p["output"] > b["output"]


def test_national_aggregation_uses_weights_not_plain_averages():
    s = new_world(42)
    run(s, 6)
    nat = model.national_totals(s["cities"])
    assert nat["population"] == sum(c["population"] for c in s["cities"])
    assert nat["output"] == sum(c["output"] for c in s["cities"])
    plain = sum(c["unemployment"] for c in s["cities"]) / 5
    weighted = sum(model.labour_force(c) * c["unemployment"] for c in s["cities"]) / nat["labour_force"]
    assert nat["unemployment"] == pytest.approx(weighted) and abs(weighted - plain) > 1e-6


def test_inflation_is_derived_from_price_index_change():
    s = new_world(42)
    run(s, 3)
    before = [c["price_index"] for c in s["cities"]]
    model.step_month(s)
    for old, c in zip(before, s["cities"]):
        assert c["inflation"] == pytest.approx((c["price_index"] / old - 1) * 100)


def test_treasury_ledger_consistent():
    s = new_world(42)
    make_investment(s, {"city_id": 1, "sector": "healthcare", "amount": 10_000_000_00})
    run(s, 12)
    make_investment(s, {"city_id": 2, "sector": "industry", "amount": 5_000_000_00})
    run(s, 12)
    assert s["treasury"] == s["initial_treasury"] + s["revenue_total"] - s["invested_total"]
    assert s["invested_total"] == 15_000_000_00 and s["revenue_total"] > 0
    validate_state(s)


def test_date_rolls_over_and_history_has_snapshot_per_step():
    s = new_world(42)
    run(s, 13)
    assert (s["year"], s["month"]) == (2, 2) and len(s["history"]) == 14
    assert s["history"][12]["year"] == 2 and s["history"][12]["month"] == 1
