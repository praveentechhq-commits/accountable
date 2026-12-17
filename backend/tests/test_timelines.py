from .conftest import make_activity, make_contact, make_deal, ok


def at(hour: int) -> str:
    return f"2026-12-1{hour % 10}T{hour:02d}:00:00Z"


def test_deal_timeline_is_its_own_activities_newest_first(client):
    deal = make_deal(client)
    other = make_deal(client)
    old = make_activity(client, deal_id=deal["id"], occurred_at="2026-12-10T09:00:00Z")
    new = make_activity(client, deal_id=deal["id"], occurred_at="2026-12-12T09:00:00Z")
    make_activity(client, deal_id=other["id"])
    entries = ok(client.get(f"/api/deals/{deal['id']}"))["timeline"]
    assert [e["id"] for e in entries] == [new["id"], old["id"]]


def test_contact_timeline_adds_their_deals(client):
    contact = make_contact(client)
    deal = make_deal(client, contact, name="Acme Annual Plan")
    own = make_activity(client, contact_id=contact["id"], occurred_at="2026-12-10T09:00:00Z")
    on_deal = make_activity(client, deal_id=deal["id"], occurred_at="2026-12-11T09:00:00Z")
    entries = ok(client.get(f"/api/contacts/{contact['id']}"))["timeline"]
    assert [e["id"] for e in entries] == [on_deal["id"], own["id"]]
    assert entries[0]["deal"] == {"id": deal["id"], "name": "Acme Annual Plan"}
    assert entries[1]["deal"] is None


def test_changing_main_contact_moves_the_entries(client):
    first = make_contact(client)
    deal = make_deal(client, first)
    second = make_contact(client, {"id": first["organization_id"]})
    entry = make_activity(client, deal_id=deal["id"])
    ok(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]}))
    assert ok(client.get(f"/api/contacts/{first['id']}"))["timeline"] == []
    moved = ok(client.get(f"/api/contacts/{second['id']}"))["timeline"]
    assert [e["id"] for e in moved] == [entry["id"]]


def test_overdue_follow_ups(client):
    contact = make_contact(client)
    cases = {
        "late": ("2026-12-16", False, True),
        "today": ("2026-12-17", False, False),
        "later": ("2026-12-20", False, False),
        "done": ("2026-12-01", True, False),
    }
    ids = {}
    for name, (due, done, _) in cases.items():
        ids[name] = make_activity(
            client, contact_id=contact["id"], description=name, follow_up_date=due, done=done
        )["id"]
    make_activity(client, contact_id=contact["id"], description="plain")
    entries = {
        e["description"]: e for e in ok(client.get(f"/api/contacts/{contact['id']}"))["timeline"]
    }
    for name, (_, _, overdue) in cases.items():
        assert entries[name]["overdue"] is overdue, name
    assert entries["plain"]["overdue"] is False
