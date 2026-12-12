"""Storage interface and JSON-file adapter. Business logic never touches files directly."""
import json
import os
import tempfile
from pathlib import Path
from typing import Callable, Optional, Protocol


class StorageError(Exception):
    """State could not be loaded, validated or saved."""


class Repository(Protocol):
    def load(self) -> Optional[dict]: ...
    def save(self, state: dict) -> None: ...


class JsonFileRepository:
    def __init__(self, path, validate: Callable[[dict], None]):
        self.path = Path(path)
        self._validate = validate

    def load(self) -> Optional[dict]:
        """Return the saved state, or None if nothing has been saved yet."""
        if not self.path.exists():
            return None
        try:
            state = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise StorageError(f"Cannot read saved world at {self.path}: {e}") from e
        self._validate(state)
        return state

    def save(self, state: dict) -> None:
        """Write to a temp file in the same folder, then atomically replace the target."""
        self._validate(state)
        tmp_name = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            fd, tmp_name = tempfile.mkstemp(dir=self.path.parent, prefix=".world-", suffix=".tmp")
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(state, f)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp_name, self.path)
            tmp_name = None
        except OSError as e:
            raise StorageError(f"Cannot save world to {self.path}: {e}") from e
        finally:
            if tmp_name and os.path.exists(tmp_name):
                os.unlink(tmp_name)
