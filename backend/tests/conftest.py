"""Each test gets its own database in a temp folder, with today fixed at Thursday, Dec 17, 2026."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, time
from itertools import count
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db, tables
from accountable.main import create_app

TODAY = date(2026, 12, 17)
_names = count(1)


def set_today(monkeypatch: pytest.MonkeyPatch, day: date, hour: int = 15) -> None:
    """Fix the clock: today is `day`, and now is `hour` o'clock local time on that day."""
    monkeypatch.setattr(clock, "today", lambda: day)
    monkeypatch.setattr(clock, "now", lambda: datetime.combine(day, time(hour)).astimezone(UTC))


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    set_today(monkeypatch, TODAY)
    # Belt and braces: nothing in a test may fall back to the real database.
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "fallback.db"))


def make_empty_db(path: Path) -> Path:
    """A database with its tables but no records, so start-up won't seed it."""
    engine = db.make_engine(path)
    tables.metadata.create_all(engine)
    engine.dispose()
    return path


def open_client(path: Path) -> Iterator[TestClient]:
    app = create_app(path)
    # The app only answers requests for 127.0.0.1 or localhost, not TestClient's "testserver".
    with TestClient(app, base_url="http://127.0.0.1") as test_client:
        yield test_client
    app.state.engine.dispose()


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return make_empty_db(tmp_path / "test.db")


@pytest.fixture
def client(db_path: Path) -> Iterator[TestClient]:
    yield from open_client(db_path)


@pytest.fixture
def seeded_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from open_client(tmp_path / "seeded.db")


def unique(prefix: str) -> str:
    return f"{prefix} {next(_names)}"


def ok(response, status: int = 200) -> dict:
    assert response.status_code == status, response.text
    return response.json()


def make_org(client: TestClient, **fields) -> dict:
    body = {"name": unique("Org")} | fields
    return ok(client.post("/api/organizations", json=body), 201)


def make_contact(client: TestClient, org: dict | None = None, **fields) -> dict:
    org = org or make_org(client)
    body = {"name": unique("Contact"), "organization_id": org["id"]} | fields
    return ok(client.post("/api/contacts", json=body), 201)


def make_deal(client: TestClient, contact: dict | None = None, **fields) -> dict:
    contact = contact or make_contact(client)
    body = {
        "name": unique("Deal"),
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
    } | fields
    return ok(client.post("/api/deals", json=body), 201)


def make_activity(client: TestClient, **fields) -> dict:
    body = {"type": "note", "description": unique("Note")} | fields
    return ok(client.post("/api/activities", json=body), 201)
