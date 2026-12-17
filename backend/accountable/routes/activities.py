from datetime import datetime
from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, select, update

from .. import clock
from ..db import Conn, get_row
from ..errors import Conflict, Invalid
from ..schemas import Activity, ActivityCreate, ActivityUpdate
from ..tables import activities, contacts, deals
from ..timeline import AUTOMATIC

router = APIRouter(prefix="/activities", tags=["activities"])


def _aware(value: datetime) -> datetime:
    """A time without a zone is taken as the computer's local time."""
    return value if value.tzinfo is not None else value.astimezone()


def activity_reply(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = get_row(conn, activities, activity_id, "activity")
    return dict(row) | {"automatic": row["type"] in AUTOMATIC}


@router.post("", response_model=Activity, status_code=201)
def create_activity(conn: Conn, body: ActivityCreate):
    """Log a note, call or email on a contact or on a deal. The server writes the automatic
    entries itself, so `type` only allows the three manual kinds."""
    if (body.contact_id is None) == (body.deal_id is None):
        raise Invalid({"record": "Log it on either a contact or a deal."})
    if body.contact_id is not None:
        if conn.scalar(select(contacts.c.id).where(contacts.c.id == body.contact_id)) is None:
            raise Invalid({"contact_id": "That contact doesn't exist."})
    elif conn.scalar(select(deals.c.id).where(deals.c.id == body.deal_id)) is None:
        raise Invalid({"deal_id": "That deal doesn't exist."})
    now = clock.now()
    new_id = conn.execute(
        activities.insert().values(
            type=body.type,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=_aware(body.occurred_at) if body.occurred_at else now,
            follow_up_date=body.follow_up_date,
            done=body.done,
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    return activity_reply(conn, new_id)


def _manual(conn: Connection, activity_id: int, action: str) -> None:
    row = get_row(conn, activities, activity_id, "activity")
    if row["type"] in AUTOMATIC:
        raise Conflict(f"Automatic entries can't be {action}.")  # R10


@router.patch("/{activity_id}", response_model=Activity)
def update_activity(conn: Conn, activity_id: int, body: ActivityUpdate):
    """Edit, or mark done."""
    _manual(conn, activity_id, "edited")
    fields = body.model_dump(exclude_unset=True)
    for required in ("type", "description", "occurred_at", "done"):
        if required in fields and fields[required] is None:
            raise Invalid({required: "Required"})
    if "occurred_at" in fields:
        fields["occurred_at"] = _aware(fields["occurred_at"])
    if fields:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**fields, updated_at=clock.now())
        )
    return activity_reply(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(conn: Conn, activity_id: int):
    _manual(conn, activity_id, "deleted")
    conn.execute(activities.delete().where(activities.c.id == activity_id))
    return Response(status_code=204)
