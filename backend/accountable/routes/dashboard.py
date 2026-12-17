"""Every figure on the dashboard, in one reply (spec section 6.4). Months are grouped in
Python rather than with SQLite's date functions, so the move to Postgres won't affect this."""

from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, and_, select

from .. import clock, rules
from ..db import Conn
from ..schemas import Dashboard
from ..tables import activities, contacts, deals
from ..timeline import AUTOMATIC

router = APIRouter(tags=["dashboard"])

FOLLOW_UP_DAYS = 7
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")


def month_start(day: date, months_back: int) -> date:
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)


def month_window(today: date) -> tuple[list[date], date, date]:
    """This month and the 11 before it: their first days, the window's first day and last day."""
    starts = [month_start(today, back) for back in range(11, -1, -1)]
    last_day = month_start(today, -1) - timedelta(days=1)
    return starts, starts[0], last_day


def _record(row: Any) -> dict[str, Any]:
    if row.contact_id is not None:
        return {"kind": "contact", "id": row.contact_id, "name": row.contact_name}
    return {"kind": "deal", "id": row.deal_id, "name": row.deal_name}


def _with_record(*columns: Any):
    return select(
        *columns,
        activities.c.contact_id,
        activities.c.deal_id,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def dashboard_reply(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    starts, window_start, window_end = month_window(today)
    this_month = starts[-1]

    open_deals = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.probability).where(
            deals.c.stage.in_(rules.OPEN_STAGES)
        )
    ).all()
    won = conn.execute(
        select(deals.c.value, deals.c.close_date).where(
            deals.c.stage == "won",
            deals.c.close_date >= window_start,
            deals.c.close_date <= window_end,
        )
    ).all()

    # Revenue and deals won by close-date month. Lost deals, and close dates outside the
    # 12 months, are left out.
    by_month = {start: [0, 0] for start in starts}
    for value, close_date in won:
        bucket = by_month[close_date.replace(day=1)]
        bucket[0] += value
        bucket[1] += 1
    months = [
        {"month": f"{start:%Y-%m}", "value": value, "count": count}
        for start, (value, count) in by_month.items()
    ]

    # Funnel (spec concern 6): deals at that stage or further along now. Open deals, plus
    # deals won in the last 12 months. Lost deals are left out.
    funnel_values = {stage: [0, 0] for stage in FUNNEL_STAGES}
    for stage, value, _ in open_deals:
        funnel_values[stage][0] += value
        funnel_values[stage][1] += 1
    funnel_values["won"] = [sum(v for v, _ in won), len(won)]
    funnel = []
    running = [0, 0]
    for stage in reversed(FUNNEL_STAGES):
        running = [running[0] + funnel_values[stage][0], running[1] + funnel_values[stage][1]]
        funnel.append({"stage": stage, "value": running[0], "count": running[1]})
    funnel.reverse()

    # Follow-ups (R13): not done, due up to 7 days ahead, oldest first.
    horizon = today + timedelta(days=FOLLOW_UP_DAYS)
    follow_up_rows = conn.execute(
        _with_record(activities.c.id, activities.c.description, activities.c.follow_up_date)
        .where(
            and_(
                activities.c.follow_up_date.is_not(None),
                activities.c.follow_up_date <= horizon,
                activities.c.done.is_(False),
            )
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    ).all()
    follow_ups = [
        {
            "id": row.id,
            "description": row.description,
            "follow_up_date": row.follow_up_date,
            "overdue": row.follow_up_date < today,
            "record": _record(row),
        }
        for row in follow_up_rows
    ]

    recent_rows = conn.execute(
        _with_record(
            activities.c.id, activities.c.type, activities.c.description, activities.c.occurred_at
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(10)
    ).all()
    recent = [
        {
            "id": row.id,
            "type": row.type,
            "description": row.description,
            "occurred_at": row.occurred_at,
            "automatic": row.type in AUTOMATIC,
            "record": _record(row),
        }
        for row in recent_rows
    ]

    won_this_month = [v for v, close_date in won if close_date >= this_month]
    overdue = sum(1 for f in follow_ups if f["overdue"])
    tiles = {
        "open_value": sum(value for _, value, _ in open_deals),
        "open_count": len(open_deals),
        "expected_revenue": rules.expected_revenue((v, p) for _, v, p in open_deals),
        "won_month_value": sum(won_this_month),
        "won_month_count": len(won_this_month),
        "overdue_count": overdue,
        "due_soon_count": len(follow_ups) - overdue,
    }
    return {
        "today": today,
        "tiles": tiles,
        "months": months,
        "funnel": funnel,
        "follow_ups": follow_ups,
        "recent": recent,
    }


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard(conn: Conn):
    return dashboard_reply(conn)
