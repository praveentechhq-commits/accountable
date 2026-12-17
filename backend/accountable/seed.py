"""The sample data (spec section 9): the book of a small B2B software company.

Everything comes from a fixed random seed, and no random draw depends on the date, so the
names are the same every time while the dates are worked out from today.
"""

import random
from calendar import monthrange
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection

from . import clock, config, db, tables
from .rules import PROBABILITY, STAGE_NAMES

SEED = 20261217

# (name, short name used in deal names, industry, website)
ORGANIZATIONS = [
    ("Harborview Health", "Harborview", "Healthcare", "harborview-health.example"),
    ("Cedar Point Medical", "Cedar Point", "Healthcare", "cedarpointmedical.example"),
    ("Northgate Health Partners", "Northgate", "Healthcare", "northgatehealth.example"),
    ("Copperleaf Pharmacy", "Copperleaf", "Healthcare", "copperleafrx.example"),
    ("Kestrel Manufacturing", "Kestrel", "Manufacturing", "kestrelmfg.example"),
    ("Ironvale Tooling", "Ironvale", "Manufacturing", "ironvale.example"),
    ("Halcyon Packaging", "Halcyon", "Manufacturing", "halcyonpack.example"),
    ("Juniper Labs", "Juniper", "Manufacturing", "juniperlabs.example"),
    ("Riverbend Outfitters", "Riverbend", "Retail", "riverbendoutfitters.example"),
    ("Foxglove Home", "Foxglove", "Retail", "foxglovehome.example"),
    ("Quarry Lane Foods", "Quarry Lane", "Retail", "quarrylanefoods.example"),
    ("Ashford Capital", "Ashford", "Financial services", "ashfordcapital.example"),
    ("Summit Ridge Credit Union", "Summit Ridge", "Financial services", "summitridgecu.example"),
    ("Granite Peak Bank", "Granite Peak", "Financial services", "granitepeakbank.example"),
    ("Fieldstone Claims", "Fieldstone", "Financial services", "fieldstoneclaims.example"),
    ("Brightline Logistics", "Brightline", "Logistics", "brightline.example"),
    ("Bluewater Freight", "Bluewater", "Logistics", "bluewaterfreight.example"),
    ("Tallgrass Logistics", "Tallgrass", "Logistics", "tallgrass.example"),
    ("Westgate Distribution", "Westgate", "Logistics", "westgatedist.example"),
    ("Pinecrest Schools", "Pinecrest", "Education", "pinecrestschools.example"),
    ("Larkspur Academy", "Larkspur", "Education", "larkspuracademy.example"),
    ("Meridian Learning", "Meridian", "Education", "meridianlearning.example"),
    ("Sagebrush Hotels", "Sagebrush", "Hospitality", "sagebrushhotels.example"),
    ("Lantern Bay Resorts", "Lantern Bay", "Hospitality", "lanternbay.example"),
    ("Ottoway Energy", "Ottoway", "Energy", "ottowayenergy.example"),
]
CONTACTS_PER_ORG = [4, 3, 3, 4, 3, 2, 4, 3, 3, 2, 3, 4, 5, 3, 2, 4, 3, 3, 4, 3, 2, 3, 3, 2, 5]

NOTES = {
    "Ashford Capital": "Prefers quarterly invoices. Their year ends in June.",
    "Harborview Health": "Three hospitals. IT approves every new vendor.",
    "Kestrel Manufacturing": "Plant managers make the call; head office signs.",
}

FIRST = [
    "Priya",
    "Marcus",
    "Elena",
    "Samuel",
    "Grace",
    "Hannah",
    "Daniel",
    "Olivia",
    "Tomas",
    "Aisha",
    "Ben",
    "Chloe",
    "David",
    "Fatima",
    "George",
    "Irene",
    "Jamal",
    "Keiko",
    "Liam",
    "Maya",
    "Noah",
    "Rosa",
    "Owen",
    "Wei",
    "Zara",
    "Victor",
    "Nina",
    "Hugo",
    "Leah",
    "Ravi",
]
LAST = [
    "Raman",
    "Bell",
    "Ortiz",
    "Okafor",
    "Liu",
    "Kerr",
    "Novak",
    "Brennan",
    "Silva",
    "Haddad",
    "Fischer",
    "Moreau",
    "Tanaka",
    "Walsh",
    "Adeyemi",
    "Kowalski",
    "Lindqvist",
    "Patel",
    "Reyes",
    "Sato",
    "Turner",
    "Vance",
    "Whitaker",
    "Yilmaz",
    "Zhou",
    "Abbott",
    "Castillo",
]
TITLES = [
    "Chief Financial Officer",
    "Head of Operations",
    "IT Director",
    "Procurement Manager",
    "VP of Sales",
    "Operations Manager",
    "Finance Manager",
    "Chief Operating Officer",
    "Office Manager",
    "Head of People",
    "Controller",
    "Project Lead",
]
AREA_CODES = ["312", "415", "617", "206", "512", "303"]

SUBSCRIPTIONS = [
    "Annual Plan",
    "Enterprise Plan",
    "Team Plan",
    "Expansion Seats",
    "Analytics Add-on",
]
PROJECTS = ["Implementation", "Data Migration", "Pilot", "Rollout", "Training Program"]

# Deals won in each month, this month first, then the 11 before it (2 to 4 each).
WON_PER_MONTH = [2, 3, 4, 3, 2, 4, 3, 3, 2, 4, 3, 3]
# How many months back each lost deal closed.
LOST_MONTHS_BACK = [0, 1, 1, 2, 3, 4, 6, 7, 9, 11]
OPEN_DEALS = {"new": 9, "qualified": 8, "proposal": 7, "negotiation": 6}
LATE = {"qualified": 1, "proposal": 1, "negotiation": 2}

CALLS = [
    "Walked through the pricing tiers with their CFO",
    "Intro call with the head of operations",
    "Discussed rollout timing with IT",
    "Reviewed the pilot results together",
    "Answered questions about user permissions",
    "Talked through the contract terms",
    "Check-in call about onboarding",
]
EMAILS = [
    "Sent the order form and data processing agreement",
    "Shared the security overview",
    "Sent the case study from a similar customer",
    "Followed up with the implementation plan",
    "Sent a summary of the demo",
    "Shared references from two customers",
]
NOTES_TEXT = [
    "Procurement wants a three-year term with yearly billing",
    "Budget is confirmed for the first quarter",
    "They're also talking to one other vendor",
    "Decision expected after their board meeting",
    "Legal has the contract and is reviewing it",
    "Keen on the reporting features; less on the integrations",
    "New finance lead started this month",
]
# Follow-ups, by days from today. The last five are done.
FOLLOW_UPS = [
    (-5, "Send revised quote for 40 extra seats", False),
    (-3, "Chase the signed order form", False),
    (-2, "Call back about the security questionnaire", False),
    (-1, "Ask for feedback on the pilot", False),
    (0, "Confirm the kickoff date with IT", False),
    (0, "Send the healthcare case study", False),
    (1, "Book a demo for the finance team", False),
    (4, "Check on budget approval", False),
    (5, "Share the implementation timeline", False),
    (6, "Renewal check-in call", False),
    (7, "Send year-end pricing", False),
    (12, "Plan the quarterly review", False),
    (20, "Ask about the second site", False),
    (33, "Check whether the new budget is approved", False),
    (-9, "Send the draft statement of work", True),
    (-6, "Confirm the number of seats", True),
    (-4, "Introduce the onboarding team", True),
    (-2, "Send the meeting notes", True),
    (0, "Reply about the invoice address", True),
]
MANUAL_ACTIVITIES = 70


def _month_start(day: date, months_back: int) -> date:
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)


class _Builder:
    def __init__(self, today: date, now: datetime):
        self.today = today
        self.now = now
        self.rng = random.Random(SEED)
        self.orgs: list[dict[str, Any]] = []
        self.contacts: list[dict[str, Any]] = []
        self.deals: list[dict[str, Any]] = []
        self.activities: list[dict[str, Any]] = []

    # ---- time ----

    def at(self, day: date, minutes: int) -> datetime:
        """A local time on `day` (`minutes` after 8:30 AM), in UTC, never after now."""
        local = datetime.combine(day, time(8, 30)) + timedelta(minutes=minutes)
        moment = local.astimezone()
        if moment > self.now:
            # Earlier today instead: between 20 minutes and 6 hours ago.
            moment = self.now - timedelta(minutes=20 + minutes % 340)
        return moment.astimezone(self.now.tzinfo)

    def stamp(self, row: dict[str, Any], moment: datetime) -> dict[str, Any]:
        return row | {"created_at": moment, "updated_at": moment}

    # ---- records ----

    def build_organizations(self) -> None:
        for i, (name, short, industry, website) in enumerate(ORGANIZATIONS, start=1):
            days_ago = 200 + self.rng.randint(0, 400)
            moment = self.at(self.today - timedelta(days=days_ago), 60)
            self.orgs.append(
                self.stamp(
                    {
                        "id": i,
                        "name": name,
                        "short": short,
                        "industry": industry,
                        "website": website,
                        "notes": NOTES.get(name),
                    },
                    moment,
                )
            )

    def build_contacts(self) -> None:
        names = [(f, la) for f in FIRST for la in LAST]
        self.rng.shuffle(names)
        n = 0
        for org, count in zip(self.orgs, CONTACTS_PER_ORG, strict=True):
            for _ in range(count):
                first, last = names[n]
                n += 1
                status = self.rng.choices(["lead", "qualified", "customer"], [45, 35, 20])[0]
                self.contacts.append(
                    self.stamp(
                        {
                            "id": n,
                            "name": f"{first} {last}",
                            "email": f"{first}.{last}@example.com".lower(),
                            "phone": f"{self.rng.choice(AREA_CODES)}-555-01{n % 100:02d}",
                            "job_title": self.rng.choice(TITLES),
                            "organization_id": org["id"],
                            "status": status,
                        },
                        org["created_at"],
                    )
                )

    def _new_deal(self, stage: str, used: set[str]) -> dict[str, Any]:
        while True:
            org = self.rng.choice(self.orgs)
            subscription = self.rng.random() < 0.6
            product = self.rng.choice(SUBSCRIPTIONS if subscription else PROJECTS)
            name = f"{org['short']} {product}"
            if name not in used:
                used.add(name)
                break
        value = (
            self.rng.randrange(12_000, 150_001, 500)
            if subscription
            else self.rng.randrange(5_000, 60_001, 500)
        )
        team = [c for c in self.contacts if c["organization_id"] == org["id"]]
        contact = self.rng.choice(team)
        return {
            "id": len(self.deals) + 1,
            "name": name,
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "stage": stage,
            "value": value,
            "probability": PROBABILITY[stage],
        }

    def _path(self, end: str, skip_qualified: bool, lost_from: str | None = None) -> list[str]:
        order = ["new", "qualified", "proposal", "negotiation"]
        if end == "lost":
            path = order[: order.index(lost_from) + 1] + ["lost"]
        elif end == "won":
            path = order + ["won"]
        else:
            path = order[: order.index(end) + 1]
        if skip_qualified and "qualified" in path and path[-1] != "qualified" and path[0] == "new":
            path.remove("qualified")
        return path

    def _history(self, deal: dict[str, Any], path: list[str], start: date, end: date) -> None:
        """A stage-change entry for each stage the deal passed through, spread from its
        start to `end`."""
        span = max((end - start).days, len(path))
        self.deals.append(deal)
        deal_start = self.at(start, self.rng.randint(0, 480))
        deal.update(created_at=deal_start, updated_at=deal_start)
        for i in range(1, len(path)):
            day = start + timedelta(days=round(span * i / (len(path) - 1)))
            day = min(day, end)
            moment = self.at(day, self.rng.randint(0, 480))
            self.activities.append(
                self.stamp(
                    {
                        "type": "stage_change",
                        "deal_id": deal["id"],
                        "description": f"Moved from {STAGE_NAMES[path[i - 1]]} to "
                        f"{STAGE_NAMES[path[i]]}",
                        "occurred_at": moment,
                    },
                    moment,
                )
            )
            deal["updated_at"] = moment

    def _close_in_month(self, months_back: int, fraction: float) -> date:
        """A day in the month `months_back` ago, never after today."""
        first = _month_start(self.today, months_back)
        last_day = self.today.day if months_back == 0 else monthrange(first.year, first.month)[1]
        return first + timedelta(days=int(fraction * last_day))

    def build_deals(self) -> None:
        used: set[str] = set()
        for months_back, count in enumerate(WON_PER_MONTH):
            for _ in range(count):
                deal = self._new_deal("won", used)
                close = self._close_in_month(months_back, self.rng.random())
                length = self.rng.randint(25, 110)
                skip = self.rng.random() < 0.4
                deal["close_date"] = close
                self._history(deal, self._path("won", skip), close - timedelta(days=length), close)
        for months_back in LOST_MONTHS_BACK:
            deal = self._new_deal("lost", used)
            close = self._close_in_month(months_back, self.rng.random())
            length = self.rng.randint(20, 90)
            lost_from = self.rng.choice(["new", "qualified", "proposal", "negotiation"])
            deal["close_date"] = close
            path = self._path("lost", False, lost_from)
            self._history(deal, path, close - timedelta(days=length), close)
        for stage, count in OPEN_DEALS.items():
            late = LATE.get(stage, 0)
            for i in range(count):
                deal = self._new_deal(stage, used)
                age = self.rng.randint(12, 110)
                ahead = self.rng.randint(3, 118)
                lateness = self.rng.randint(2, 18)
                skip = self.rng.random() < 0.4
                if i < late:
                    deal["close_date"] = self.today - timedelta(days=lateness)
                    age = max(age, lateness + 10)
                else:
                    deal["close_date"] = self.today + timedelta(days=ahead)
                last_move = self.today - timedelta(days=self.rng.randint(0, 6))
                self._history(
                    deal, self._path(stage, skip), self.today - timedelta(days=age), last_move
                )

    def build_positions(self) -> None:
        for stage in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
            column = [d for d in self.deals if d["stage"] == stage]
            if stage in ("won", "lost"):
                column.sort(key=lambda d: (d["close_date"], d["id"]), reverse=True)
            else:
                column.sort(key=lambda d: (d["close_date"], d["id"]))
            for position, deal in enumerate(column):
                deal["position"] = position

    def build_customers(self) -> None:
        """Every Won deal's main contact is a customer, with a status-change entry for the
        first deal that made them one."""
        won = sorted(
            (d for d in self.deals if d["stage"] == "won"), key=lambda d: (d["close_date"], d["id"])
        )
        made: set[int] = set()
        by_id = {c["id"]: c for c in self.contacts}
        for deal in won:
            contact = by_id[deal["contact_id"]]
            contact["status"] = "customer"
            if contact["id"] in made:
                continue
            made.add(contact["id"])
            moment = self.at(deal["close_date"], 470)
            self.activities.append(
                self.stamp(
                    {
                        "type": "status_change",
                        "contact_id": contact["id"],
                        "description": f"Became a customer when {deal['name']} was won",
                        "occurred_at": moment,
                    },
                    moment,
                )
            )
        # Main contacts of open deals who haven't bought yet are at least qualified sometimes;
        # leave the random statuses, but make sure every status is used.
        for status in ("lead", "qualified"):
            if not any(c["status"] == status for c in self.contacts):
                spare = next(c for c in self.contacts if c["id"] not in made)
                spare["status"] = status

    def _manual(self, *, kind: str | None = None) -> dict[str, Any]:
        kind = kind or self.rng.choices(["note", "call", "email"], [3, 4, 4])[0]
        text = self.rng.choice({"note": NOTES_TEXT, "call": CALLS, "email": EMAILS}[kind])
        return {"type": kind, "description": text}

    def build_activities(self) -> None:
        open_deals = [d for d in self.deals if d["stage"] not in ("won", "lost")]
        active = open_deals + [d for d in self.deals if d["stage"] == "won"][:12]
        for _ in range(MANUAL_ACTIVITIES):
            entry = self._manual()
            days_ago = int(self.rng.random() ** 2 * 150)
            minutes = self.rng.randint(0, 540)
            if self.rng.random() < 0.6:
                deal = self.rng.choice(active)
                end = min(deal.get("close_date") or self.today, self.today)
                if deal["stage"] not in ("won", "lost"):
                    end = self.today
                day = max(end - timedelta(days=days_ago), deal["created_at"].date())
                entry["deal_id"] = deal["id"]
            else:
                contact = self.rng.choice(self.contacts)
                day = self.today - timedelta(days=days_ago)
                entry["contact_id"] = contact["id"]
            moment = self.at(min(day, self.today), minutes)
            self.activities.append(self.stamp(entry | {"occurred_at": moment}, moment))

        for offset, text, done in FOLLOW_UPS:
            due = self.today + timedelta(days=offset)
            entry = {"type": self.rng.choice(["note", "call", "email"]), "description": text}
            if self.rng.random() < 0.65:
                entry["deal_id"] = self.rng.choice(open_deals)["id"]
            else:
                entry["contact_id"] = self.rng.choice(self.contacts)["id"]
            logged = min(due, self.today) - timedelta(days=self.rng.randint(1, 8))
            moment = self.at(logged, self.rng.randint(0, 480))
            self.activities.append(
                self.stamp(
                    entry | {"occurred_at": moment, "follow_up_date": due, "done": done}, moment
                )
            )

    def build(self) -> None:
        self.build_organizations()
        self.build_contacts()
        self.build_deals()
        self.build_positions()
        self.build_customers()
        self.build_activities()


def sample_data(today: date, now: datetime) -> dict[str, list[dict[str, Any]]]:
    builder = _Builder(today, now)
    builder.build()
    activities = sorted(builder.activities, key=lambda a: a["occurred_at"])
    for i, activity in enumerate(activities, start=1):
        activity.setdefault("contact_id", None)
        activity.setdefault("deal_id", None)
        activity.setdefault("follow_up_date", None)
        activity.setdefault("done", False)
        activity["id"] = i
    return {
        "organizations": [{k: v for k, v in o.items() if k != "short"} for o in builder.orgs],
        "contacts": builder.contacts,
        "deals": builder.deals,
        "activities": activities,
    }


def load(conn: Connection) -> None:
    """Fill empty tables with the sample data, dated from today."""
    data = sample_data(clock.today(), clock.now())
    for name in ("organizations", "contacts", "deals", "activities"):
        conn.execute(tables.metadata.tables[name].insert(), data[name])


def main() -> None:
    """`npm run seed`: drop and recreate the tables in the open database, then load the sample
    data. It doesn't delete the file, which Windows may have locked."""
    path = config.db_path()
    config.ensure_folder(path)
    engine = db.make_engine(path)
    with engine.begin() as conn:
        tables.metadata.drop_all(conn)
        tables.metadata.create_all(conn)
        load(conn)
    engine.dispose()
    print(f"Sample data loaded into {path.name}. Refresh the browser to see it.")


if __name__ == "__main__":
    main()
