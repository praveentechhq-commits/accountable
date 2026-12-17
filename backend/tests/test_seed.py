import re
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta

import pytest

from accountable import seed
from accountable.seed import sample_data

from .conftest import TODAY, ok, open_client, set_today

STAGE_ORDER = ["New", "Qualified", "Proposal", "Negotiation"]


def data_on(day: date, hour: int = 15) -> dict:
    return sample_data(day, datetime.combine(day, time(hour)).astimezone(UTC))


@pytest.fixture(scope="module")
def data() -> dict:
    return data_on(TODAY)


def test_sizes(data):
    orgs, contacts, deals, activities = (
        data[k] for k in ("organizations", "contacts", "deals", "activities")
    )
    assert 22 <= len(orgs) <= 28
    assert len({o["industry"] for o in orgs}) >= 6
    per_org = Counter(c["organization_id"] for c in contacts)
    assert set(per_org) == {o["id"] for o in orgs}
    assert all(2 <= n <= 5 for n in per_org.values())
    assert 70 <= len(contacts) <= 90
    assert {c["status"] for c in contacts} == {"lead", "qualified", "customer"}
    assert 65 <= len(deals) <= 80
    assert 270 <= len(activities) <= 330


def test_deals_won_lost_and_open(data):
    deals = data["deals"]
    won_by_month = Counter(
        (d["close_date"].year, d["close_date"].month) for d in deals if d["stage"] == "won"
    )
    months = {
        ((TODAY.year * 12 + TODAY.month - 1 - back) // 12, (TODAY.month - 1 - back) % 12 + 1)
        for back in range(12)
    }
    assert set(won_by_month) == months
    assert all(2 <= n <= 4 for n in won_by_month.values())
    lost = [d for d in deals if d["stage"] == "lost"]
    assert 8 <= len(lost) <= 12
    open_deals = [d for d in deals if d["stage"] in ("new", "qualified", "proposal", "negotiation")]
    assert 27 <= len(open_deals) <= 33
    assert {d["stage"] for d in open_deals} == {"new", "qualified", "proposal", "negotiation"}
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) == 4
    assert all(d["close_date"] <= TODAY + timedelta(days=123) for d in open_deals)
    assert all(5_000 <= d["value"] <= 150_000 for d in deals)


def test_won_main_contacts_are_customers_with_an_entry(data):
    contacts = {c["id"]: c for c in data["contacts"]}
    entries = {a["contact_id"] for a in data["activities"] if a["type"] == "status_change"}
    for deal in (d for d in data["deals"] if d["stage"] == "won"):
        assert contacts[deal["contact_id"]]["status"] == "customer"
        assert deal["contact_id"] in entries


def test_main_contacts_work_at_the_deals_organization(data):
    contacts = {c["id"]: c for c in data["contacts"]}
    for deal in data["deals"]:
        assert contacts[deal["contact_id"]]["organization_id"] == deal["organization_id"]


def test_stage_entries_trace_each_deals_path(data):
    by_deal: dict[int, list[dict]] = {}
    for a in sorted(data["activities"], key=lambda a: (a["occurred_at"], a["id"])):
        if a["type"] == "stage_change":
            by_deal.setdefault(a["deal_id"], []).append(a)
    pattern = re.compile(r"^Moved from (\w+) to (\w+)$")
    for deal in data["deals"]:
        entries = by_deal.get(deal["id"], [])
        if deal["stage"] == "new":
            assert entries == []
            continue
        steps = [pattern.match(e["description"]).groups() for e in entries]
        assert steps[0][0] == "New"
        assert steps[-1][1] == deal["stage"].capitalize()
        for (_, to), (frm, _) in zip(steps, steps[1:], strict=False):
            assert to == frm
        if deal["stage"] == "won":
            assert steps[-1] == ("Negotiation", "Won")
        assert all(
            STAGE_ORDER.index(a) < STAGE_ORDER.index(b) for a, b in steps if b in STAGE_ORDER
        )


def test_follow_ups(data):
    pending = [a for a in data["activities"] if a["follow_up_date"] and not a["done"]]
    overdue = [a for a in pending if a["follow_up_date"] < TODAY]
    today = [a for a in pending if a["follow_up_date"] == TODAY]
    soon = [a for a in pending if TODAY < a["follow_up_date"] <= TODAY + timedelta(days=7)]
    later = [a for a in pending if a["follow_up_date"] > TODAY + timedelta(days=7)]
    done = [a for a in data["activities"] if a["follow_up_date"] and a["done"]]
    assert 3 <= len(overdue) <= 4
    assert len(today) == 2
    assert 4 <= len(soon) <= 6
    assert later and done
    assert all(a["type"] in ("note", "call", "email") for a in pending + done)


def test_contact_details_are_invented(data):
    for contact in data["contacts"]:
        assert contact["email"].endswith("@example.com")
        assert re.fullmatch(r"\d{3}-555-01\d\d", contact["phone"])


def test_nothing_happens_after_now(data):
    now = datetime.combine(TODAY, time(15)).astimezone(UTC)
    assert all(a["occurred_at"] <= now for a in data["activities"])
    assert all(d["close_date"] <= TODAY for d in data["deals"] if d["stage"] in ("won", "lost"))


def test_names_stay_the_same_and_dates_move_with_today(data):
    later = data_on(TODAY + timedelta(days=40))
    for key in ("organizations", "contacts", "deals"):
        assert [r["name"] for r in later[key]] == [r["name"] for r in data[key]]
    assert [
        a["description"] for a in sorted(later["activities"], key=lambda a: a["description"])
    ] == [a["description"] for a in sorted(data["activities"], key=lambda a: a["description"])]
    late_then = sorted(d["close_date"] for d in data["deals"] if d["stage"] == "proposal")
    late_now = sorted(d["close_date"] for d in later["deals"] if d["stage"] == "proposal")
    assert [d + timedelta(days=40) for d in late_then] == late_now


@pytest.mark.parametrize(
    "day", [date(2026, 12, 1), date(2026, 12, 31), date(2027, 1, 1), date(2028, 2, 29)]
)
def test_valid_on_awkward_dates(day):
    data = data_on(day, hour=8)
    now = datetime.combine(day, time(8)).astimezone(UTC)
    for deal in data["deals"]:
        if deal["stage"] in ("won", "lost"):
            assert deal["close_date"] <= day
    assert all(a["occurred_at"] <= now for a in data["activities"])
    this_month = [
        d
        for d in data["deals"]
        if d["stage"] == "won" and d["close_date"].replace(day=1) == day.replace(day=1)
    ]
    assert len(this_month) == 2


def test_main_resets_a_changed_database(monkeypatch, tmp_path):
    path = tmp_path / "reset.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    set_today(monkeypatch, TODAY)
    seed.main()
    for client in open_client(path):
        first = ok(client.get("/api/organizations"))["items"][0]
        ok(client.patch(f"/api/organizations/{first['id']}", json={"name": "Changed"}))
        made = ok(client.post("/api/organizations", json={"name": "Extra"}), 201)
    seed.main()
    for client in open_client(path):
        assert client.get(f"/api/organizations/{made['id']}").status_code == 404
        names = [o["name"] for o in ok(client.get("/api/organizations?q=Changed"))["items"]]
        assert names == []
        assert ok(client.get("/api/organizations"))["total"] == len(seed.ORGANIZATIONS)
