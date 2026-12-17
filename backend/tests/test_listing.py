"""The shared list query, run for organizations, contacts and deals in turn."""

import pytest
from sqlalchemy import select
from sqlalchemy.dialects import postgresql, sqlite

from accountable.listing import search_clause
from accountable.tables import organizations

from .conftest import make_contact, make_deal, make_org, ok

KINDS = ["organizations", "contacts", "deals"]
SORTS = {
    "organizations": ["name", "industry", "website", "contact_count", "open_value"],
    "contacts": ["name", "organization", "job_title", "email", "phone", "status"],
    "deals": ["name", "organization", "contact", "stage", "value", "probability", "close_date"],
}


def make(client, kind: str, name: str, **fields) -> dict:
    if kind == "organizations":
        return make_org(client, name=name, **fields)
    if kind == "contacts":
        return make_contact(client, name=name, **fields)
    return make_deal(client, name=name, **fields)


def names(reply: dict) -> list[str]:
    return [item["name"] for item in reply["items"]]


@pytest.mark.parametrize("kind", KINDS)
def test_pages_of_25(client, kind):
    for i in range(30):
        make(client, kind, f"Row {i:02d}")
    first = ok(client.get(f"/api/{kind}"))
    assert (first["total"], first["page"], first["page_size"]) == (30, 1, 25)
    assert names(first) == [f"Row {i:02d}" for i in range(25)]
    second = ok(client.get(f"/api/{kind}?page=2"))
    assert names(second) == [f"Row {i:02d}" for i in range(25, 30)]
    past = ok(client.get(f"/api/{kind}?page=3"))
    assert past["items"] == [] and past["total"] == 30


@pytest.mark.parametrize("kind", KINDS)
def test_search_ignores_case_and_matches_any_part(client, kind):
    make(client, kind, "Harborview Health")
    make(client, kind, "Northgate")
    for q in ("harbor", "VIEW HEA", "Health"):
        assert names(ok(client.get(f"/api/{kind}", params={"q": q}))) == ["Harborview Health"]


@pytest.mark.parametrize("kind", KINDS)
def test_percent_and_underscore_are_plain_characters(client, kind):
    make(client, kind, "100% Growth")
    make(client, kind, "100 Growth")
    make(client, kind, "a_b Labs")
    make(client, kind, "axb Labs")
    assert names(ok(client.get(f"/api/{kind}", params={"q": "100%"}))) == ["100% Growth"]
    assert names(ok(client.get(f"/api/{kind}", params={"q": "a_b"}))) == ["a_b Labs"]


def test_search_is_built_with_icontains():
    clause = search_clause([organizations.c.name], "Acme")
    on_sqlite = str(select(organizations.c.id).where(clause).compile(dialect=sqlite.dialect()))
    on_postgres = str(
        select(organizations.c.id).where(clause).compile(dialect=postgresql.dialect())
    )
    assert "lower(" in on_sqlite and "ESCAPE" in on_sqlite
    assert "ILIKE" in on_postgres


@pytest.mark.parametrize("kind", KINDS)
def test_every_sortable_column_sorts_both_ways(client, kind):
    for i in range(4):
        make(client, kind, f"Same {i}")
    for key in SORTS[kind]:
        up = ok(client.get(f"/api/{kind}", params={"sort": key, "order": "asc"}))
        down = ok(client.get(f"/api/{kind}", params={"sort": key, "order": "desc"}))
        assert len(up["items"]) == 4 and len(down["items"]) == 4
        # Ties keep a stable order: id breaks them, so the same call gives the same order.
        again = ok(client.get(f"/api/{kind}", params={"sort": key, "order": "asc"}))
        assert [i["id"] for i in again["items"]] == [i["id"] for i in up["items"]]


@pytest.mark.parametrize("kind", KINDS)
def test_sort_by_name_both_ways_and_default(client, kind):
    for name in ("beta", "Alpha", "Gamma"):
        make(client, kind, name)
    assert names(ok(client.get(f"/api/{kind}"))) == ["Alpha", "beta", "Gamma"]
    reply = ok(client.get(f"/api/{kind}", params={"sort": "name", "order": "desc"}))
    assert names(reply) == ["Gamma", "beta", "Alpha"]


@pytest.mark.parametrize("kind", KINDS)
def test_unknown_sort_key_is_refused(client, kind):
    reply = client.get(f"/api/{kind}", params={"sort": "secret"})
    assert reply.status_code == 422
    assert "sort" in reply.json()["errors"]


def test_ties_are_broken_by_id(client):
    first = make_org(client, name="Twin", industry="Retail")
    second = make_org(client, name="Twin", industry="Retail")
    for order in ("asc", "desc"):
        reply = ok(client.get("/api/organizations", params={"sort": "industry", "order": order}))
        assert [i["id"] for i in reply["items"]] == [first["id"], second["id"]]


def test_numbers_sort_as_numbers(client):
    low = make_deal(client, name="Low", value=900)
    high = make_deal(client, name="High", value=12000)
    reply = ok(client.get("/api/deals", params={"sort": "value", "order": "desc"}))
    assert [i["id"] for i in reply["items"]] == [high["id"], low["id"]]
