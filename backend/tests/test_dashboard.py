"""Checked against figures worked out by hand. Today is Thursday, Dec 17, 2026."""

from datetime import date

from .conftest import (
    make_activity,
    make_contact,
    make_deal,
    make_empty_db,
    ok,
    open_client,
    set_today,
)


def dashboard(client) -> dict:
    return ok(client.get("/api/dashboard"))


def won(client, contact, value, close_date):
    return make_deal(client, contact, value=value, stage="won", close_date=close_date)


def test_tiles(client):
    contact = make_contact(client)
    make_deal(client, contact, value=10_000, stage="new")  # 5%: 500
    make_deal(client, contact, value=20_001, stage="proposal")  # 40%: 8000.4
    make_deal(client, contact, value=3_333, stage="negotiation")  # 70%: 2333.1
    make_deal(client, contact, value=99_999, stage="lost", close_date="2026-12-02")
    won(client, contact, 12_000, "2026-12-01")
    won(client, contact, 8_000, "2026-12-17")
    won(client, contact, 50_000, "2026-11-30")
    tiles = dashboard(client)["tiles"]
    assert tiles["open_value"] == 33_334
    assert tiles["open_count"] == 3
    assert tiles["expected_revenue"] == 10_834  # 10833.5 rounds up, once, on the total
    assert (tiles["won_month_value"], tiles["won_month_count"]) == (20_000, 2)


def test_follow_up_tiles_and_list(client):
    contact = make_contact(client)
    deal = make_deal(client, contact, name="Acme Plan")
    rows = [
        ("Third", "2026-12-24", False, {"contact_id": contact["id"]}),  # 7 days ahead: in
        ("Too late", "2026-12-25", False, {"contact_id": contact["id"]}),  # 8 days: out
        ("Oldest", "2026-12-10", False, {"deal_id": deal["id"]}),
        ("Done", "2026-12-12", True, {"contact_id": contact["id"]}),
        ("Today", "2026-12-17", False, {"contact_id": contact["id"]}),
        ("Overdue", "2026-12-16", False, {"contact_id": contact["id"]}),
    ]
    for description, due, done, record in rows:
        make_activity(client, description=description, follow_up_date=due, done=done, **record)
    make_activity(client, contact_id=contact["id"], description="No date")
    reply = dashboard(client)
    assert [f["description"] for f in reply["follow_ups"]] == [
        "Oldest",
        "Overdue",
        "Today",
        "Third",
    ]
    assert [f["overdue"] for f in reply["follow_ups"]] == [True, True, False, False]
    assert reply["follow_ups"][0]["record"] == {
        "kind": "deal",
        "id": deal["id"],
        "name": "Acme Plan",
    }
    assert reply["follow_ups"][1]["record"]["kind"] == "contact"
    assert (reply["tiles"]["overdue_count"], reply["tiles"]["due_soon_count"]) == (2, 2)


def test_twelve_months(client):
    contact = make_contact(client)
    won(client, contact, 1_000, "2026-12-03")
    won(client, contact, 2_000, "2026-12-10")
    won(client, contact, 4_000, "2026-01-31")  # the first of the 12 months
    won(client, contact, 8_000, "2025-12-31")  # before the 12 months: out
    won(client, contact, 16_000, "2027-01-02")  # after this month: out
    make_deal(client, contact, value=32_000, stage="lost", close_date="2026-06-15")  # lost: out
    months = dashboard(client)["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    assert months[-1] == {"month": "2026-12", "value": 3_000, "count": 2}
    assert months[0] == {"month": "2026-01", "value": 4_000, "count": 1}
    assert sum(m["count"] for m in months) == 3


def test_funnel(client):
    contact = make_contact(client)
    make_deal(client, contact, value=100, stage="new")
    make_deal(client, contact, value=200, stage="qualified")
    make_deal(client, contact, value=400, stage="proposal")
    make_deal(client, contact, value=800, stage="negotiation")
    won(client, contact, 1_600, "2026-03-01")
    won(client, contact, 3_200, "2025-11-30")  # older than 12 months: out
    make_deal(client, contact, value=6_400, stage="lost", close_date="2026-12-01")
    funnel = dashboard(client)["funnel"]
    assert funnel == [
        {"stage": "new", "value": 3_100, "count": 5},
        {"stage": "qualified", "value": 3_000, "count": 4},
        {"stage": "proposal", "value": 2_800, "count": 3},
        {"stage": "negotiation", "value": 2_400, "count": 2},
        {"stage": "won", "value": 1_600, "count": 1},
    ]


def test_recent_activity(client):
    contact = make_contact(client)
    deal = make_deal(client, contact, name="Acme Plan")
    for i in range(12):
        make_activity(
            client,
            contact_id=contact["id"],
            description=f"Note {i}",
            occurred_at=f"2026-12-{i + 1:02d}T10:00:00Z",
        )
    ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}))
    recent = dashboard(client)["recent"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert recent[0]["automatic"] is True
    assert recent[0]["record"] == {"kind": "deal", "id": deal["id"], "name": "Acme Plan"}
    assert [r["description"] for r in recent[1:]] == [f"Note {i}" for i in range(11, 2, -1)]


def _months_on(monkeypatch, tmp_path, day: date) -> list[str]:
    set_today(monkeypatch, day)
    for client in open_client(make_empty_db(tmp_path / f"{day}.db")):
        reply = dashboard(client)
        assert reply["today"] == day.isoformat()
        return [m["month"] for m in reply["months"]]
    raise AssertionError


def test_month_window_on_jan_1(monkeypatch, tmp_path):
    months = _months_on(monkeypatch, tmp_path, date(2027, 1, 1))
    assert months[0] == "2026-02" and months[-1] == "2027-01" and len(months) == 12


def test_month_window_on_feb_29(monkeypatch, tmp_path):
    months = _months_on(monkeypatch, tmp_path, date(2028, 2, 29))
    assert months[0] == "2027-03" and months[-1] == "2028-02" and len(months) == 12


def test_a_deal_moved_to_won_shows_up(client):
    contact = make_contact(client)
    deal = make_deal(client, contact, value=7_000, stage="negotiation")
    before = dashboard(client)
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}))
    after = dashboard(client)
    assert after["tiles"]["won_month_value"] == before["tiles"]["won_month_value"] + 7_000
    assert after["tiles"]["won_month_count"] == before["tiles"]["won_month_count"] + 1
    assert after["months"][-1]["value"] == before["months"][-1]["value"] + 7_000
    assert after["funnel"][-1] == {"stage": "won", "value": 7_000, "count": 1}
    assert after["tiles"]["open_value"] == before["tiles"]["open_value"] - 7_000
