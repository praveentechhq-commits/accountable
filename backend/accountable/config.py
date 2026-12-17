"""Where the database lives."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    """`ACCOUNTABLE_DB` if it's set, otherwise `data/accountable.db` at the repo root."""
    raw = os.environ.get("ACCOUNTABLE_DB")
    return Path(raw) if raw else DEFAULT_DB


def ensure_folder(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
