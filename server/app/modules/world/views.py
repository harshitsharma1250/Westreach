"""Shape state into API responses. Derived values come from the model, never from the client."""
from app import config as C
from app.modules.economy import model


def city_view(city, state) -> dict:
    dev = model.development(city)
    monthly = city["inflation"]
    return {
        "id": city["id"], "name": city["name"], "x": city["x"], "y": city["y"],
        "population": city["population"], "labour_force": model.labour_force(city),
        "output": city["output"], "unemployment": city["unemployment"],
        "price_index": city["price_index"], "inflation_monthly": monthly,
        "inflation_annualised": ((1 + monthly / 100) ** 12 - 1) * 100,
        "sectors": city["sectors"], "development": dev, "stage": model.stage(dev),
        "invested_total": city["invested_total"],
        "pending_effect": sum(i["remaining"] for i in state["investments"] if i["city_id"] == city["id"]),
    }


def world_view(state) -> dict:
    nat = model.national_totals(state["cities"])
    monthly = state["national"]["inflation"]
    return {
        "seed": state["seed"],
        "date": {"year": state["year"], "month": state["month"], "step": state["step"]},
        "max_months": C.MAX_MONTHS, "treasury": state["treasury"],
        "revenue_total": state["revenue_total"], "invested_total": state["invested_total"],
        "money_unit": C.MONEY_UNIT, "sectors": list(C.SECTORS),
        "national": {**nat, "price_index": state["national"]["price_index"], "inflation_monthly": monthly,
                     "inflation_annualised": ((1 + monthly / 100) ** 12 - 1) * 100},
        "cities": [city_view(c, state) for c in state["cities"]],
        "roads": state["roads"],
    }
