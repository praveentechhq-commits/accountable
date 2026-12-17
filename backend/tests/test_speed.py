"""Speed with the spec section 11 sizes. Marked slow; run with `uv run python -m pytest -m slow`."""

import time

import pytest

from accountable import bulk

from .conftest import ok, open_client

pytestmark = pytest.mark.slow

LIST_LIMIT = 0.5
BIG_LIMIT = 1.0


@pytest.fixture(scope="module")
def big_client(tmp_path_factory):
    path = tmp_path_factory.mktemp("speed") / "bulk.db"
    mp = pytest.MonkeyPatch()
    mp.setenv("ACCOUNTABLE_DB", str(path))
    bulk.main()
    mp.undo()
    yield from open_client(path)


def timed(client, url: str) -> float:
    ok(client.get(url))  # warm up
    start = time.perf_counter()
    ok(client.get(url))
    return time.perf_counter() - start


def test_bulk_refuses_without_the_env_var(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    with pytest.raises(SystemExit):
        bulk.main()


def test_sizes(big_client):
    assert ok(big_client.get("/api/organizations"))["total"] == 1000
    assert ok(big_client.get("/api/contacts"))["total"] == 1000
    assert ok(big_client.get("/api/deals"))["total"] == 1000


@pytest.mark.parametrize(
    "url",
    [
        "/api/organizations",
        "/api/organizations?page=40",
        "/api/organizations?q=harbor",
        "/api/organizations?sort=open_value&order=desc",
        "/api/organizations?sort=contact_count",
        "/api/contacts",
        "/api/contacts?status=customer&q=person 1",
        "/api/contacts?sort=organization&order=desc",
        "/api/deals",
        "/api/deals?q=deal 9",
        "/api/deals?sort=stage&page=20",
        "/api/deals?sort=contact",
        "/api/organizations/500",
        "/api/contacts/500",
        "/api/deals/500",
        "/api/organizations/options?q=blue",
    ],
)
def test_pages_are_quick(big_client, url):
    assert timed(big_client, url) < LIST_LIMIT, url


@pytest.mark.parametrize("url", ["/api/dashboard", "/api/pipeline"])
def test_dashboard_and_pipeline_are_quick(big_client, url):
    assert timed(big_client, url) < BIG_LIMIT, url


def test_a_move_into_a_long_column_is_quick(big_client):
    start = time.perf_counter()
    ok(big_client.post("/api/deals/1/move", json={"stage": "won", "index": 3}))
    assert time.perf_counter() - start < BIG_LIMIT
