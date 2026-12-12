"""Deterministic world generation: same seed -> identical world."""
import random

from app import config as C
from app.modules.economy import model

# Fixed fictional layout (normalised map coordinates). The seed varies stats and nudges positions slightly.
CITY_TEMPLATES = [
    {"name": "Aldermoor",   "x": 0.18, "y": 0.30, "pop": 62_000,  "sectors": (25, 20, 25, 55)},
    {"name": "Brightwater", "x": 0.64, "y": 0.30, "pop": 140_000, "sectors": (55, 55, 50, 40)},
    {"name": "Corvale",     "x": 0.30, "y": 0.62, "pop": 85_000,  "sectors": (35, 35, 35, 30)},
    {"name": "Dunmarrow",   "x": 0.76, "y": 0.62, "pop": 48_000,  "sectors": (15, 18, 10, 12)},
    {"name": "Eskport",     "x": 0.60, "y": 0.80, "pop": 180_000, "sectors": (60, 35, 40, 60)},
]
ROADS = [[1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 5]]


def new_world(seed: int) -> dict:
    rng = random.Random(seed)
    cities = []
    for i, t in enumerate(CITY_TEMPLATES, start=1):
        pop = round(t["pop"] * rng.uniform(0.92, 1.08))
        levels = [round(model.clamp(v + rng.uniform(-5, 5), 5, 95), 2) for v in t["sectors"]]
        city = {
            "id": i, "name": t["name"],
            "x": round(t["x"] + rng.uniform(-0.015, 0.015), 4),
            "y": round(t["y"] + rng.uniform(-0.015, 0.015), 4),
            "population": pop, "capacity": round(pop * C.POP_CAPACITY_MULTIPLE),
            "sectors": dict(zip(C.SECTORS, levels)),
            "unemployment": 0.0, "price_index": 100.0, "inflation": 0.0,
            "output": 0, "invested_total": 0,
        }
        city["unemployment"] = round(model.clamp(
            model.target_unemployment(city) + rng.uniform(-1.5, 1.5), C.UNEMPLOYMENT_MIN, C.UNEMPLOYMENT_MAX), 2)
        city["output"] = model.compute_output(city)
        cities.append(city)

    state = {
        "schema_version": C.SCHEMA_VERSION, "seed": seed, "step": 0, "year": 1, "month": 1,
        "treasury": C.START_TREASURY, "initial_treasury": C.START_TREASURY,
        "revenue_total": 0, "invested_total": 0,
        "national": {"price_index": 100.0, "inflation": 0.0},
        "cities": cities, "roads": ROADS, "investments": [], "next_investment_id": 1, "history": [],
    }
    state["history"].append(model.snapshot(state))
    return state
