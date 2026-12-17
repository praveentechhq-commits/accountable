"""Fill a database to the size in spec section 11, to check speed: 1,000 organizations,
1,000 contacts, 1,000 deals and 10,000 activities.

It won't run unless ACCOUNTABLE_DB is set to a file other than the real database, so it can't
fill the real one by accident.
Run it with ACCOUNTABLE_DB pointing at a spare file, then `python -m accountable.bulk`.
"""

import os
import random
import sys
from datetime import timedelta

from sqlalchemy import Connection

from . import clock, config, db, tables
from .rules import PROBABILITY, STAGE_NAMES, STAGES

SIZES = {"organizations": 1000, "contacts": 1000, "deals": 1000, "activities": 10_000}
INDUSTRIES = [
    "Healthcare",
    "Manufacturing",
    "Retail",
    "Logistics",
    "Financial services",
    "Education",
]
WORDS = ["North", "Blue", "Cedar", "Iron", "Summit", "River", "Granite", "Maple", "Harbor", "Lark"]
NOUNS = ["Health", "Freight", "Foods", "Labs", "Capital", "Schools", "Tooling", "Home", "Bank"]


def fill(conn: Connection, seed: int = 1) -> None:
    rng = random.Random(seed)
    today, now = clock.today(), clock.now()
    stamp = {"created_at": now, "updated_at": now}
    orgs = [
        {
            "id": i,
            "name": f"{rng.choice(WORDS)} {rng.choice(NOUNS)} {i}",
            "industry": rng.choice(INDUSTRIES),
            "website": f"org{i}.example",
            "notes": None,
        }
        | stamp
        for i in range(1, SIZES["organizations"] + 1)
    ]
    contacts = [
        {
            "id": i,
            "name": f"Person {i}",
            "email": f"person{i}@example.com",
            "phone": f"312-555-01{i % 100:02d}",
            "job_title": "Manager",
            "organization_id": i,
            "status": rng.choice(["lead", "qualified", "customer"]),
        }
        | stamp
        for i in range(1, SIZES["contacts"] + 1)
    ]
    deals = []
    positions = dict.fromkeys(STAGES, 0)
    for i in range(1, SIZES["deals"] + 1):
        contact = rng.choice(contacts)
        stage = rng.choice(STAGES)
        closed = stage in ("won", "lost")
        deals.append(
            {
                "id": i,
                "name": f"Deal {i}",
                "organization_id": contact["organization_id"],
                "contact_id": contact["id"],
                "stage": stage,
                "value": rng.randrange(5_000, 150_001, 500),
                "probability": PROBABILITY[stage],
                "close_date": today
                + timedelta(days=rng.randint(-360 if closed else -20, 0 if closed else 120)),
                "position": positions[stage],
            }
            | stamp
        )
        positions[stage] += 1
    activities = []
    for i in range(1, SIZES["activities"] + 1):
        on_deal = rng.random() < 0.6
        kind = rng.choice(["note", "call", "email", "stage_change"]) if on_deal else "note"
        follow_up = today + timedelta(days=rng.randint(-10, 30)) if rng.random() < 0.1 else None
        activities.append(
            {
                "id": i,
                "type": kind,
                "contact_id": None if on_deal else rng.choice(contacts)["id"],
                "deal_id": rng.choice(deals)["id"] if on_deal else None,
                "description": (
                    f"Moved from {STAGE_NAMES['new']} to {STAGE_NAMES['qualified']}"
                    if kind == "stage_change"
                    else f"Activity {i}"
                ),
                "occurred_at": now - timedelta(minutes=rng.randint(1, 60 * 24 * 365)),
                "follow_up_date": None if kind == "stage_change" else follow_up,
                "done": False,
            }
            | stamp
        )
    for name, rows in (
        ("organizations", orgs),
        ("contacts", contacts),
        ("deals", deals),
        ("activities", activities),
    ):
        conn.execute(tables.metadata.tables[name].insert(), rows)


def main() -> None:
    if not os.environ.get("ACCOUNTABLE_DB"):
        sys.exit(
            "Set ACCOUNTABLE_DB to a spare database file first. This never fills the real one."
        )
    path = config.db_path()
    if path.resolve() == config.DEFAULT_DB.resolve():
        sys.exit("ACCOUNTABLE_DB points at the real database. Point it at a spare file.")
    config.ensure_folder(path)
    engine = db.make_engine(path)
    with engine.begin() as conn:
        tables.metadata.drop_all(conn)
        tables.metadata.create_all(conn)
        fill(conn)
    engine.dispose()
    print(f"Filled {path.name}: {SIZES}")


if __name__ == "__main__":
    main()
