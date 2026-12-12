import json
import threading

import pytest

from app import create_app
from app.storage import StorageError

INVEST = {"city_id": 4, "sector": "healthcare", "amount": 20_000_000_00}


def advance(c, months, **extra):
    return c.post("/api/world/advance", json={"months": months, **extra})


def test_world_endpoint_initial_state(client):
    w = client.get("/api/world").get_json()
    assert w["date"] == {"year": 1, "month": 1, "step": 0}
    assert len(w["cities"]) == 5 and w["sectors"] == ["infrastructure", "education", "healthcare", "industry"]
    assert w["national"]["population"] == sum(c["population"] for c in w["cities"])
    assert w["max_months"] >= 120
    assert {c["stage"] for c in w["cities"]} <= {1, 2, 3}


def test_city_endpoint_and_404(client):
    c = client.get("/api/cities/2").get_json()
    assert c["name"] == "Brightwater" and c["investments"] == []
    r = client.get("/api/cities/99")
    assert r.status_code == 404 and r.get_json()["error"]["code"] == "not_found"


def test_invest_then_advance_flow(client):
    t0 = client.get("/api/world").get_json()["treasury"]
    r = client.post("/api/investments", json=INVEST)
    assert r.status_code == 201 and r.get_json()["treasury"] == t0 - INVEST["amount"]
    assert client.get("/api/world").get_json()["treasury"] == t0 - INVEST["amount"]
    w = advance(client, 1).get_json()
    assert w["date"] == {"year": 1, "month": 2, "step": 1}
    assert w["treasury"] > t0 - INVEST["amount"]  # revenue only; spending not charged again
    h = client.get("/api/history").get_json()
    assert len(h["snapshots"]) == 2 and len(h["investments"]) == 1
    assert client.get("/api/cities/4").get_json()["investments"][0]["amount"] == INVEST["amount"]


@pytest.mark.parametrize("body", [{}, {"months": 2}, {"months": "1"}, {"months": True}, {"months": 0}, {"months": 12.0}])
def test_advance_rejects_bad_months(client, body):
    r = client.post("/api/world/advance", json=body)
    assert r.status_code == 400 and r.get_json()["error"]["code"] == "validation_error"


def test_invalid_investment_via_api(client):
    r = client.post("/api/investments", json={**INVEST, "amount": 10**18})
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "insufficient_treasury"
    assert client.post("/api/investments", json={**INVEST, "amount": -1}).status_code == 400
    assert client.post("/api/investments", data="not json", content_type="application/json").status_code == 400
    assert client.get("/api/history").get_json()["investments"] == []


def test_stale_expected_step_rejected(client):
    assert advance(client, 1, expected_step=0).status_code == 200
    r = advance(client, 1, expected_step=0)
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "stale_step"
    assert client.get("/api/world").get_json()["date"]["step"] == 1


def test_horizon_limit(client):
    for _ in range(20):
        assert advance(client, 12).status_code == 200
    r = advance(client, 1)
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "horizon_reached"
    assert client.get("/api/world").get_json()["date"]["step"] == 240


def test_twelve_months_equals_twelve_single_months_over_api(tmp_path):
    def play(chunks):
        c = create_app(data_file=tmp_path / f"w{chunks}.json", seed=5).test_client()
        c.post("/api/investments", json=INVEST)
        for _ in range(12 // chunks):
            advance(c, chunks)
        return c.get("/api/world").get_json(), c.get("/api/history").get_json()
    assert play(12) == play(1)


def test_state_survives_restart(data_file):
    a = create_app(data_file=data_file, seed=42).test_client()
    a.post("/api/investments", json=INVEST)
    advance(a, 12)
    before = (a.get("/api/world").get_json(), a.get("/api/history").get_json())
    b = create_app(data_file=data_file, seed=999).test_client()  # new process, ignores seed: file wins
    assert (b.get("/api/world").get_json(), b.get("/api/history").get_json()) == before


def test_same_seed_same_world_different_seed_differs(tmp_path):
    def world(seed):
        return create_app(data_file=tmp_path / f"s{seed}.json", seed=seed).test_client().get("/api/world").get_json()
    assert world(1) == world(1) and world(1) != world(2)


def test_concurrent_investments_cannot_overspend(client):
    treasury = client.get("/api/world").get_json()["treasury"]
    amount = treasury // 2 + 1  # any two together would exceed the treasury
    statuses, barrier = [], threading.Barrier(6)

    def worker():
        barrier.wait()
        statuses.append(client.post("/api/investments", json={**INVEST, "amount": amount}).status_code)
    threads = [threading.Thread(target=worker) for _ in range(6)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sorted(statuses) == [201, 409, 409, 409, 409, 409]
    assert client.get("/api/world").get_json()["treasury"] == treasury - amount


def test_concurrent_advances_apply_once(client):
    statuses, barrier = [], threading.Barrier(5)

    def worker():
        barrier.wait()
        statuses.append(advance(client, 1, expected_step=0).status_code)
    threads = [threading.Thread(target=worker) for _ in range(5)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sorted(statuses) == [200, 409, 409, 409, 409]
    assert client.get("/api/world").get_json()["date"]["step"] == 1


def test_failed_save_changes_nothing_and_is_reported(data_file, monkeypatch):
    app = create_app(data_file=data_file, seed=42)
    c = app.test_client()
    before = (c.get("/api/world").get_json(), data_file.read_text(encoding="utf-8"))

    def boom(self, state):
        raise StorageError("disk full")
    monkeypatch.setattr("app.storage.JsonFileRepository.save", boom)
    for r in (c.post("/api/investments", json=INVEST), advance(c, 1)):
        assert r.status_code == 500 and r.get_json()["error"]["code"] == "persistence_error"
    monkeypatch.undo()
    assert (c.get("/api/world").get_json(), data_file.read_text(encoding="utf-8")) == before
    assert json.loads(before[1])["investments"] == []


def test_unknown_route_uses_error_format(client):
    r = client.get("/api/nope")
    assert r.status_code == 404 and "error" in r.get_json()
