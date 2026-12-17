"""The deal and contact timelines (R12). Each entry carries `automatic` and `overdue`."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, Select, or_, select

from .tables import activities, contacts, deals

AUTOMATIC = ("stage_change", "status_change")


def _select() -> Select:
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )


def is_overdue(follow_up_date: date | None, done: bool, today: date) -> bool:
    return follow_up_date is not None and not done and follow_up_date < today


def entry(row: Any, today: date) -> dict[str, Any]:
    return {
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "done": row.done,
        "automatic": row.type in AUTOMATIC,
        "overdue": is_overdue(row.follow_up_date, row.done, today),
        "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id else None,
        "deal": {"id": row.deal_id, "name": row.deal_name} if row.deal_id else None,
    }


def deal_timeline(conn: Connection, deal_id: int, today: date) -> list[dict[str, Any]]:
    """The deal's own activities, newest first."""
    rows = conn.execute(_select().where(activities.c.deal_id == deal_id))
    return [entry(row, today) for row in rows]


def contact_timeline(conn: Connection, contact_id: int, today: date) -> list[dict[str, Any]]:
    """The contact's own activities plus those of every deal where they're the main contact
    now, newest first. Each deal entry carries the deal's name and id."""
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    rows = conn.execute(
        _select().where(
            or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
        )
    )
    return [entry(row, today) for row in rows]
