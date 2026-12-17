"""The business rules (spec section 4). Every route that changes a deal's stage calls
`change_stage`, which applies R5, R6, R8, R9 and R11 in one place."""

from collections.abc import Iterable, Mapping
from datetime import date
from typing import Any

from sqlalchemy import ColumnElement, Connection, bindparam, case, select, update

from . import clock
from .errors import Invalid
from .tables import activities, contacts, deals, organizations

# R3 and R5: the stages in order, their usual probabilities, and which are open.
STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
PROBABILITY = {"new": 5, "qualified": 20, "proposal": 40, "negotiation": 70, "won": 100, "lost": 0}
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
STATUSES = ("lead", "qualified", "customer")

UNSET: Any = object()


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """R7: open, with a close date before today."""
    return is_open(stage) and close_date is not None and close_date < today


def expected_revenue(deals_: Iterable[tuple[int, int]]) -> int:
    """Σ value × probability ÷ 100, rounded once, on the total: (Σ v×p + 50) // 100."""
    return (sum(value * probability for value, probability in deals_) + 50) // 100


def stage_order(column: ColumnElement) -> ColumnElement:
    return case({stage: i for i, stage in enumerate(STAGES)}, value=column)


def status_order(column: ColumnElement) -> ColumnElement:
    return case({status: i for i, status in enumerate(STATUSES)}, value=column)


# ---------- Links ----------


def check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        raise Invalid({"organization_id": "Required"})
    found = conn.scalar(select(organizations.c.id).where(organizations.c.id == organization_id))
    if found is None:
        raise Invalid({"organization_id": "Choose an organization from the list."})


def check_main_contact(conn: Connection, organization_id: int, contact_id: int | None) -> None:
    """R4: the main contact works at the deal's organization."""
    if contact_id is None:
        raise Invalid({"contact_id": "Required"})
    org_of_contact = conn.scalar(
        select(contacts.c.organization_id).where(contacts.c.id == contact_id)
    )
    if org_of_contact is None:
        raise Invalid({"contact_id": "Choose a contact from the list."})
    if org_of_contact != organization_id:
        raise Invalid({"contact_id": "Choose a contact who works at this organization."})


# ---------- Probability and close date ----------


def resolve_probability(stage: str, given: int | None) -> int:
    """R5: the stage's usual probability unless one is given. Won and Lost are fixed."""
    if stage in CLOSED_STAGES:
        if given is not None and given != PROBABILITY[stage]:
            raise Invalid(
                {"probability": f"{STAGE_NAMES[stage]} deals are always {PROBABILITY[stage]}%."}
            )
        return PROBABILITY[stage]
    return PROBABILITY[stage] if given is None else given


def check_close_date(stage: str, close_date: date | None) -> None:
    """R6: a closed deal always has a close date."""
    if stage in CLOSED_STAGES and close_date is None:
        raise Invalid({"close_date": f"A {STAGE_NAMES[stage].lower()} deal needs a close date."})


# ---------- Pipeline order (R11) ----------


def column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    stmt = select(deals.c.id).where(deals.c.stage == stage)
    if exclude is not None:
        stmt = stmt.where(deals.c.id != exclude)
    return list(conn.scalars(stmt.order_by(deals.c.position, deals.c.id)))


def renumber(conn: Connection, stage: str, ids: list[int] | None = None) -> None:
    """Number the column from 0 with no gaps, in the given order or its current one."""
    if ids is None:
        ids = column_ids(conn, stage)
    rows = conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids)))
    current = {deal_id: position for deal_id, position in rows}
    changes = [
        {"row_id": deal_id, "new_position": i}
        for i, deal_id in enumerate(ids)
        if current.get(deal_id) != i
    ]
    if changes:
        conn.execute(
            update(deals)
            .where(deals.c.id == bindparam("row_id"))
            .values(position=bindparam("new_position")),
            changes,
        )


def place_in_column(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    """Put the deal at `index` in its column (past the end means last), then renumber."""
    ids = column_ids(conn, stage, exclude=deal_id)
    ids.insert(max(0, min(index, len(ids))), deal_id)
    renumber(conn, stage, ids)


# ---------- Automatic entries (R8, R9, R10) ----------


def add_activity(conn: Connection, **fields: Any) -> int:
    now = clock.now()
    values = {"done": False, "created_at": now, "updated_at": now} | fields
    return conn.execute(activities.insert().values(**values)).inserted_primary_key[0]


def make_customer(conn: Connection, contact_id: int, deal_name: str) -> None:
    """R9: a main contact who isn't a customer becomes one when the deal is won."""
    status = conn.scalar(select(contacts.c.status).where(contacts.c.id == contact_id))
    if status == "customer":
        return
    now = clock.now()
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", updated_at=now)
    )
    add_activity(
        conn,
        type="status_change",
        contact_id=contact_id,
        description=f"Became a customer when {deal_name} was won",
        occurred_at=now,
    )


def change_stage(
    conn: Connection,
    deal: Mapping[str, Any],
    new_stage: str,
    *,
    index: int = 0,
    probability: int | None = None,
    close_date: date | None = UNSET,
) -> None:
    """The one place a deal's stage is written. Sets the probability (R5) and the close date
    (R6), adds the timeline entry (R8), makes the main contact a customer (R9) and places the
    card in its column (R11). A move passes only the stage and index; a form may also pass its
    own probability and close date."""
    old_stage = deal["stage"]
    if new_stage != old_stage:
        new_probability = resolve_probability(new_stage, probability)
        if close_date is UNSET or (close_date is None and new_stage in CLOSED_STAGES):
            new_close = clock.today() if new_stage in CLOSED_STAGES else deal["close_date"]
        else:
            new_close = close_date
        conn.execute(
            update(deals)
            .where(deals.c.id == deal["id"])
            .values(
                stage=new_stage,
                probability=new_probability,
                close_date=new_close,
                updated_at=clock.now(),
            )
        )
        add_activity(
            conn,
            type="stage_change",
            deal_id=deal["id"],
            description=f"Moved from {STAGE_NAMES[old_stage]} to {STAGE_NAMES[new_stage]}",
            occurred_at=clock.now(),
        )
        if new_stage == "won":
            make_customer(conn, deal["contact_id"], deal["name"])
    place_in_column(conn, deal["id"], new_stage, index)
    if new_stage != old_stage:
        renumber(conn, old_stage)
