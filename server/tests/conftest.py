import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402

from app import create_app  # noqa: E402


@pytest.fixture
def data_file(tmp_path):
    return tmp_path / "world.json"


@pytest.fixture
def client(data_file):
    return create_app(data_file=data_file, seed=42).test_client()
