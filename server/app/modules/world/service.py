import copy
import threading

from app import config as C
from app.errors import AppError
from app.modules.economy import model
from app.modules.investments.rules import make_investment
from app.modules.world.generation import new_world
from app.modules.world.views import city_view, world_view


class WorldService:
    """Owns the in-memory world. Every mutation runs under one lock on a copy, is saved, and only then
    replaces the live state, so a failed save changes nothing and requests can never overlap."""

    def __init__(self, repo, seed: int):
        self._repo = repo
        self._lock = threading.Lock()
        state = repo.load()
        if state is None:
            state = new_world(seed)
            repo.save(state)
        self._state = state

    def _mutate(self, fn):
        with self._lock:
            draft = copy.deepcopy(self._state)
            result = fn(draft)
            self._repo.save(draft)
            self._state = draft
            return result

    def get_world(self):
        with self._lock:
            return world_view(self._state)

    def get_city(self, city_id: int):
        with self._lock:
            city = next((c for c in self._state["cities"] if c["id"] == city_id), None)
            if city is None:
                raise AppError("not_found", f"No city with id {city_id}.", 404)
            return {**city_view(city, self._state),
                    "investments": [i for i in self._state["investments"] if i["city_id"] == city_id][::-1]}

    def get_history(self):
        with self._lock:
            return {"snapshots": self._state["history"], "investments": self._state["investments"][::-1]}

    def invest(self, body):
        def op(state):
            inv = make_investment(state, body)
            return {"investment": inv, "treasury": state["treasury"]}
        return self._mutate(op)

    def advance(self, months, expected_step=None):
        if type(months) is not int or months not in (1, 12):
            raise AppError("validation_error", "months must be 1 or 12", 400, {"field": "months"})
        if expected_step is not None and (isinstance(expected_step, bool) or not isinstance(expected_step, int)):
            raise AppError("validation_error", "expected_step must be an integer", 400, {"field": "expected_step"})

        def op(state):
            if expected_step is not None and expected_step != state["step"]:
                raise AppError("stale_step", f"World is at step {state['step']}, not {expected_step}.", 409,
                               {"step": state["step"]})
            if state["step"] + months > C.MAX_MONTHS:
                raise AppError("horizon_reached", f"This foundation runs for {C.MAX_MONTHS} months; "
                               f"{C.MAX_MONTHS - state['step']} remain.", 409)
            for _ in range(months):
                model.step_month(state)
        self._mutate(op)
        return self.get_world()
