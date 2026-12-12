"""Monthly update rules. Pure: no HTTP, no files. All constants come from app.config.

step_month(state) mutates `state` in place, in this fixed order:
 1. Investments: each active investment releases one equal tranche (integer money). A tranche raises
    that sector by points = tranche / (POINT_COST * city size) * (1 - level/100), capped at 100.
    The investment cost was already debited from the treasury when it was made; nothing is debited here.
 2. Upkeep: every sector loses SECTOR_DECAY points (floor 0), so neglected regions stagnate.
 3. Per city, in id order: unemployment moves 10% of the way to a target set by industry,
    infrastructure and education; population grows by a rate set by development and healthcare,
    fading to 0 near capacity; the price index grows by a rate that is higher when unemployment is
    low and lower with good infrastructure; output = population * employment share * productivity.
    Monthly inflation is the percent change of the city price index.
 4. National figures are aggregated from the cities (see national_view in world.views).
 5. Revenue = REVENUE_RATE * total output is added to the treasury and to revenue_total.
 6. The date advances one month and a snapshot is appended to history.
"""
from app import config as C


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def development(city) -> float:
    return sum(city["sectors"][s] * w for s, w in C.DEVELOPMENT_WEIGHTS.items())


def stage(dev: float) -> int:
    return 1 if dev < C.STAGE_THRESHOLDS[0] else 2 if dev < C.STAGE_THRESHOLDS[1] else 3


def labour_force(city) -> int:
    return round(city["population"] * C.LABOUR_FORCE_SHARE)


def target_unemployment(city) -> float:
    jobs = sum(city["sectors"][s] * w for s, w in C.JOB_WEIGHTS.items())
    return C.UNEMPLOYMENT_MAX - (C.UNEMPLOYMENT_MAX - C.UNEMPLOYMENT_MIN) * jobs / 100


def compute_output(city) -> int:
    productivity = C.PRODUCTIVITY_BASE + C.PRODUCTIVITY_PER_POINT * development(city)
    employed_share = 1 - city["unemployment"] / 100
    return round(city["population"] * employed_share * C.BASE_OUTPUT_PER_CAPITA * productivity)


def national_totals(cities) -> dict:
    """Population and output are sums; unemployment is weighted by labour force."""
    labour = sum(labour_force(c) for c in cities)
    unemployed = sum(labour_force(c) * c["unemployment"] / 100 for c in cities)
    return {
        "population": sum(c["population"] for c in cities),
        "output": sum(c["output"] for c in cities),
        "labour_force": labour,
        "unemployment": 100 * unemployed / labour if labour else 0.0,
    }


def snapshot(state) -> dict:
    nat = national_totals(state["cities"])
    return {
        "step": state["step"], "year": state["year"], "month": state["month"],
        "treasury": state["treasury"],
        "national": {**nat, "price_index": state["national"]["price_index"],
                     "inflation": state["national"]["inflation"]},
        "cities": {str(c["id"]): {
            "population": c["population"], "output": c["output"], "unemployment": c["unemployment"],
            "price_index": c["price_index"], "inflation": c["inflation"], "development": development(c),
        } for c in state["cities"]},
    }


def _apply_investments(state):
    cities = {c["id"]: c for c in state["cities"]}
    for inv in state["investments"]:  # id order
        if inv["months_left"] <= 0:
            continue
        tranche = inv["remaining"] if inv["months_left"] == 1 else inv["remaining"] // inv["months_left"]
        inv["remaining"] -= tranche
        inv["months_left"] -= 1
        city = cities[inv["city_id"]]
        scale = max(C.MIN_POP_SCALE, city["population"] / C.REFERENCE_POPULATION)
        points = tranche / (C.POINT_COST * scale)
        level = city["sectors"][inv["sector"]]
        city["sectors"][inv["sector"]] = min(100.0, level + points * (1 - level / 100))


def _update_city(city):
    s = city["sectors"]
    for k in s:
        s[k] = max(0.0, s[k] - C.SECTOR_DECAY)
    dev = development(city)

    city["unemployment"] = clamp(
        city["unemployment"] + C.UNEMPLOYMENT_ADJUST * (target_unemployment(city) - city["unemployment"]),
        C.UNEMPLOYMENT_MIN, C.UNEMPLOYMENT_MAX)

    growth = C.POP_GROWTH_BASE + C.POP_GROWTH_DEVELOPMENT * dev / 100 + C.POP_GROWTH_HEALTH * s["healthcare"] / 100
    if growth > 0:
        growth *= max(0.0, 1 - city["population"] / city["capacity"])
    city["population"] = max(1, round(city["population"] * (1 + growth)))

    slack = clamp((city["unemployment"] - C.UNEMPLOYMENT_MIN) / (C.UNEMPLOYMENT_MAX - C.UNEMPLOYMENT_MIN), 0, 1)
    rate = clamp(C.INFLATION_BASE + C.INFLATION_TIGHT_LABOUR * (1 - slack)
                 + C.INFLATION_INFRASTRUCTURE * s["infrastructure"] / 100, C.INFLATION_MIN, C.INFLATION_MAX)
    old = city["price_index"]
    city["price_index"] = old * (1 + rate)
    city["inflation"] = (city["price_index"] / old - 1) * 100  # monthly, percent

    city["output"] = compute_output(city)


def step_month(state) -> None:
    _apply_investments(state)
    for city in state["cities"]:
        _update_city(city)

    total_output = sum(c["output"] for c in state["cities"])
    if total_output:  # national inflation: output-weighted mean of city monthly inflation, chained index
        infl = sum(c["inflation"] * c["output"] for c in state["cities"]) / total_output
    else:
        infl = 0.0
    state["national"]["inflation"] = infl
    state["national"]["price_index"] *= 1 + infl / 100

    revenue = round(C.REVENUE_RATE * total_output)
    state["treasury"] += revenue
    state["revenue_total"] += revenue

    state["step"] += 1
    state["month"] += 1
    if state["month"] > 12:
        state["month"], state["year"] = 1, state["year"] + 1
    state["history"].append(snapshot(state))
