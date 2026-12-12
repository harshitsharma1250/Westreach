import json

import pytest

from app import create_app
from app.modules.world.generation import new_world
from app.modules.world.schema import validate_state
from app.storage import JsonFileRepository, StorageError


def repo(path):
    return JsonFileRepository(path, validate_state)


def test_missing_file_loads_none(tmp_path):
    assert repo(tmp_path / "w.json").load() is None


def test_round_trip_and_no_temp_files_left(tmp_path):
    r = repo(tmp_path / "data" / "w.json")
    s = new_world(1)
    r.save(s)
    assert r.load() == s
    assert [p.name for p in (tmp_path / "data").iterdir()] == ["w.json"]


def test_corrupt_json_reported_and_not_overwritten(tmp_path):
    p = tmp_path / "w.json"
    p.write_text("{not json", encoding="utf-8")
    with pytest.raises(StorageError):
        create_app(data_file=p)
    assert p.read_text(encoding="utf-8") == "{not json"


def test_invalid_or_old_schema_rejected(tmp_path):
    s = new_world(1)
    s["schema_version"] = 99
    p = tmp_path / "w.json"
    p.write_text(json.dumps(s), encoding="utf-8")
    with pytest.raises(StorageError, match="schema_version"):
        repo(p).load()


@pytest.mark.parametrize("mutate", [
    lambda s: s["cities"][0]["sectors"].update(industry=101),
    lambda s: s.update(treasury=-1),
    lambda s: s.update(treasury=s["treasury"] + 1),  # ledger mismatch
    lambda s: s["cities"][0].pop("population"),
    lambda s: s.update(history=[]),
])
def test_tampered_state_rejected_on_load_and_save(tmp_path, mutate):
    s = new_world(1)
    mutate(s)
    with pytest.raises(StorageError):
        repo(tmp_path / "w.json").save(s)
    p = tmp_path / "bad.json"
    p.write_text(json.dumps(s), encoding="utf-8")
    with pytest.raises(StorageError):
        repo(p).load()


def test_failed_replace_keeps_old_file_and_cleans_temp(tmp_path, monkeypatch):
    r = repo(tmp_path / "w.json")
    r.save(new_world(1))
    original = (tmp_path / "w.json").read_text(encoding="utf-8")

    def boom(*a, **k):
        raise OSError("disk full")
    monkeypatch.setattr("app.storage.os.replace", boom)
    with pytest.raises(StorageError):
        r.save(new_world(2))
    monkeypatch.undo()
    assert (tmp_path / "w.json").read_text(encoding="utf-8") == original
    assert [p.name for p in tmp_path.iterdir()] == ["w.json"]
