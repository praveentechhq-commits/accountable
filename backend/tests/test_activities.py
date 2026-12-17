from datetime import UTC, datetime

import pytest

from accountable import clock

from .conftest import make_activity, make_contact, make_deal, ok


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_log_on_a_contact_or_a_deal(client, kind):
    contact = make_contact(client)
    deal = make_deal(client)
    on_contact = make_activity(client, type=kind, contact_id=contact["id"])
    on_deal = make_activity(client, type=kind, deal_id=deal["id"])
    assert on_contact["contact_id"] == contact["id"] and on_contact["deal_id"] is None
    assert on_deal["deal_id"] == deal["id"] and on_deal["automatic"] is False


def test_exactly_one_record(client):
    contact = make_contact(client)
    deal = make_deal(client)
    for body in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}):
        reply = client.post("/api/activities", json={"type": "note", "description": "x"} | body)
        assert reply.status_code == 422


def test_unknown_record_is_refused(client):
    reply = client.post(
        "/api/activities", json={"type": "note", "description": "x", "contact_id": 999}
    )
    assert reply.status_code == 422 and "contact_id" in reply.json()["errors"]


@pytest.mark.parametrize("kind", ["stage_change", "status_change"])
def test_automatic_types_cannot_be_created(client, kind):
    contact = make_contact(client)
    reply = client.post(
        "/api/activities", json={"type": kind, "description": "x", "contact_id": contact["id"]}
    )
    assert reply.status_code == 422 and "type" in reply.json()["errors"]


def test_description_required_and_defaults(client):
    contact = make_contact(client)
    reply = client.post("/api/activities", json={"type": "note", "contact_id": contact["id"]})
    assert reply.status_code == 422 and reply.json()["errors"] == {"description": "Required"}
    activity = make_activity(client, contact_id=contact["id"])
    assert datetime.fromisoformat(activity["occurred_at"]) == clock.now()
    assert activity["follow_up_date"] is None and activity["done"] is False
    with_follow_up = make_activity(
        client,
        contact_id=contact["id"],
        follow_up_date="2026-12-20",
        occurred_at="2026-12-15T09:30:00Z",
    )
    assert with_follow_up["follow_up_date"] == "2026-12-20"
    assert datetime.fromisoformat(with_follow_up["occurred_at"]) == datetime(
        2026, 12, 15, 9, 30, tzinfo=UTC
    )


def test_edit_mark_done_and_delete(client):
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], follow_up_date="2026-12-18")
    edited = ok(
        client.patch(
            f"/api/activities/{activity['id']}",
            json={"description": "Changed", "type": "call"},
        )
    )
    assert (edited["description"], edited["type"]) == ("Changed", "call")
    done = ok(client.patch(f"/api/activities/{activity['id']}", json={"done": True}))
    assert done["done"] is True
    cleared = ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": None}))
    assert cleared["follow_up_date"] is None
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_automatic_entries_cannot_be_changed(client):
    deal = make_deal(client)
    ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}))
    detail = ok(client.get(f"/api/contacts/{deal['contact_id']}"))
    for entry in detail["timeline"]:
        assert entry["automatic"] is True
        reply = client.patch(f"/api/activities/{entry['id']}", json={"description": "Edited"})
        assert reply.status_code == 409
        assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert {e["type"] for e in detail["timeline"]} == {"stage_change", "status_change"}
