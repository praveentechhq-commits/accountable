from datetime import date

import pytest
from sqlalchemy import select

from accountable.rules import STAGES
from accountable.tables import deals

from .conftest import TODAY, make_contact, make_deal, make_org, ok

OPEN = ["new", "qualified", "proposal", "negotiation"]


def patch(client, deal, **fields) -> dict:
    return ok(client.patch(f"/api/deals/{deal['id']}", json=fields))


def timeline(client, deal) -> list[str]:
    return [e["description"] for e in ok(client.get(f"/api/deals/{deal['id']}"))["timeline"]]


def test_required_fields(client):
    reply = client.post("/api/deals", json={})
    assert reply.status_code == 422
    assert reply.json()["errors"] == {
        "name": "Required",
        "organization_id": "Required",
        "contact_id": "Required",
    }


def test_blank_value_saves_as_zero(client):
    assert make_deal(client)["value"] == 0
    assert make_deal(client, value=None)["value"] == 0
    assert make_deal(client, value="")["value"] == 0


@pytest.mark.parametrize(
    "fields",
    [{"value": -1}, {"value": 100_000_001}, {"probability": 101}, {"probability": -5}],
)
def test_out_of_range_is_refused(client, fields):
    contact = make_contact(client)
    body = {
        "name": "Deal",
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
    } | fields
    reply = client.post("/api/deals", json=body)
    assert reply.status_code == 422
    assert set(reply.json()["errors"]) == set(fields)


def test_main_contact_must_work_at_the_organization(client):
    contact = make_contact(client)
    other_org = make_org(client)
    stranger = make_contact(client)
    body = {"name": "Deal", "organization_id": other_org["id"], "contact_id": contact["id"]}
    reply = client.post("/api/deals", json=body)
    assert reply.status_code == 422 and "contact_id" in reply.json()["errors"]

    deal = make_deal(client, contact)
    reply = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other_org["id"]})
    assert reply.status_code == 422 and "contact_id" in reply.json()["errors"]
    reply = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": stranger["id"]})
    assert reply.status_code == 422 and "contact_id" in reply.json()["errors"]

    colleague = make_contact(client, other_org)
    moved = patch(client, deal, organization_id=other_org["id"], contact_id=colleague["id"])
    assert (moved["organization_id"], moved["contact_id"]) == (other_org["id"], colleague["id"])


@pytest.mark.parametrize("stage,probability", [("new", 5), ("proposal", 40), ("won", 100)])
def test_new_deal_takes_its_stages_probability(client, stage, probability):
    assert make_deal(client, stage=stage)["probability"] == probability


def test_probability_follows_the_stage(client):
    deal = make_deal(client)
    assert patch(client, deal, stage="proposal")["probability"] == 40
    assert patch(client, deal, stage="negotiation", probability=55)["probability"] == 55
    # Set by hand, it lasts until the next stage change.
    assert patch(client, deal, probability=65)["probability"] == 65
    assert patch(client, deal, name="Renamed")["probability"] == 65
    assert patch(client, deal, stage="qualified")["probability"] == 20


def test_won_and_lost_are_fixed(client):
    deal = make_deal(client)
    assert patch(client, deal, stage="won")["probability"] == 100
    reply = client.patch(f"/api/deals/{deal['id']}", json={"probability": 90})
    assert reply.status_code == 422 and "probability" in reply.json()["errors"]
    assert patch(client, deal, stage="lost")["probability"] == 0
    reply = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "probability": 50})
    assert reply.status_code == 422
    assert ok(client.get(f"/api/deals/{deal['id']}"))["stage"] == "lost"


@pytest.mark.parametrize("start", STAGES)
@pytest.mark.parametrize("closed", ["won", "lost"])
def test_closing_sets_the_close_date_to_today(client, start, closed):
    if start == closed:
        return
    deal = make_deal(client, stage=start, close_date="2027-03-01")
    assert patch(client, deal, stage=closed)["close_date"] == TODAY.isoformat()


def test_closing_keeps_the_date_the_form_sent(client):
    deal = make_deal(client)
    assert patch(client, deal, stage="won", close_date="2026-12-10")["close_date"] == "2026-12-10"


def test_closed_deal_close_date_cannot_be_cleared(client):
    deal = make_deal(client, stage="won")
    assert deal["close_date"] == TODAY.isoformat()
    reply = client.patch(f"/api/deals/{deal['id']}", json={"close_date": None})
    assert reply.status_code == 422 and "close_date" in reply.json()["errors"]
    reply = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost", "close_date": None})
    assert reply.status_code == 422
    assert patch(client, deal, close_date="2026-12-01")["close_date"] == "2026-12-01"


def test_reopening_keeps_the_date(client):
    deal = make_deal(client, stage="won", close_date="2026-12-05")
    reopened = patch(client, deal, stage="proposal")
    assert reopened["close_date"] == "2026-12-05"
    assert reopened["probability"] == 40


def test_late(client):
    late = make_deal(client, close_date="2026-12-16")
    due_today = make_deal(client, close_date=TODAY.isoformat())
    no_date = make_deal(client)
    closed = make_deal(client, stage="lost", close_date="2026-11-01")
    assert ok(client.get(f"/api/deals/{late['id']}"))["is_late"] is True
    for deal in (due_today, no_date, closed):
        assert ok(client.get(f"/api/deals/{deal['id']}"))["is_late"] is False
    rows = {d["id"]: d["is_late"] for d in ok(client.get("/api/deals"))["items"]}
    assert rows[late["id"]] is True and rows[due_today["id"]] is False


def test_stage_change_adds_an_entry(client):
    deal = make_deal(client, stage="proposal")
    patch(client, deal, stage="negotiation")
    assert timeline(client, deal) == ["Moved from Proposal to Negotiation"]
    patch(client, deal, name="Renamed", value=900)
    assert timeline(client, deal) == ["Moved from Proposal to Negotiation"]
    entry = ok(client.get(f"/api/deals/{deal['id']}"))["timeline"][0]
    assert entry["automatic"] is True and entry["type"] == "stage_change"


def test_won_makes_the_main_contact_a_customer(client):
    for status in ("lead", "qualified"):
        contact = make_contact(client, status=status)
        deal = make_deal(client, contact, name=f"Acme Annual Plan {status}")
        patch(client, deal, stage="won")
        detail = ok(client.get(f"/api/contacts/{contact['id']}"))
        assert detail["status"] == "customer"
        own = [e for e in detail["timeline"] if e["type"] == "status_change"]
        assert [e["description"] for e in own] == [
            f"Became a customer when Acme Annual Plan {status} was won"
        ]
        # Reopening doesn't lower the status.
        patch(client, deal, stage="proposal")
        assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "customer"


def test_customer_gets_no_entry(client):
    contact = make_contact(client, status="customer")
    deal = make_deal(client, contact)
    patch(client, deal, stage="won")
    entries = ok(client.get(f"/api/contacts/{contact['id']}"))["timeline"]
    assert [e["type"] for e in entries] == ["stage_change"]


def _column(client, stage: str) -> list[tuple[int, int]]:
    engine = client.app.state.engine
    with engine.connect() as conn:
        rows = conn.execute(
            select(deals.c.id, deals.c.position)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position)
        )
        return [(r.id, r.position) for r in rows]


def test_new_deals_and_form_moves_go_to_the_top(client):
    contact = make_contact(client)
    first = make_deal(client, contact)
    second = make_deal(client, contact)
    assert [i for i, _ in _column(client, "new")] == [second["id"], first["id"]]
    target = make_deal(client, contact, stage="proposal")
    patch(client, first, stage="proposal")
    assert _column(client, "proposal") == [(first["id"], 0), (target["id"], 1)]
    assert _column(client, "new") == [(second["id"], 0)]


def test_delete_counts_and_removes_activities(client):
    deal = make_deal(client)
    patch(client, deal, stage="qualified")
    ok(
        client.post(
            "/api/activities", json={"type": "call", "description": "Hi", "deal_id": deal["id"]}
        ),
        201,
    )
    check = ok(client.get(f"/api/deals/{deal['id']}/delete-check"))
    assert check == {"can_delete": True, "blockers": [], "activity_count": 2}
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    with client.app.state.engine.connect() as conn:
        from accountable.tables import activities

        left = conn.execute(select(activities.c.id).where(activities.c.deal_id == deal["id"]))
        assert left.all() == []


def test_list_searches_and_sorts_stages_in_order(client):
    org = make_org(client, name="Harborview Health")
    contact = make_contact(client, org, name="Priya Raman")
    make_deal(client, contact, name="Zeta", stage="won")
    make_deal(client, contact, name="Alpha", stage="proposal")
    make_deal(client, name="Unrelated")
    for q in ("harborview", "priya"):
        found = ok(client.get("/api/deals", params={"q": q}))["items"]
        assert {d["name"] for d in found} == {"Zeta", "Alpha"}
    by_stage = ok(client.get("/api/deals", params={"sort": "stage"}))["items"]
    assert [d["stage"] for d in by_stage] == ["new", "proposal", "won"]


def test_expected_revenue_on_the_deal(client):
    deal = make_deal(client, value=12_345, stage="proposal")
    assert ok(client.get(f"/api/deals/{deal['id']}"))["expected_revenue"] == 4938


def test_today_is_fixed():
    assert TODAY == date(2026, 12, 17)
