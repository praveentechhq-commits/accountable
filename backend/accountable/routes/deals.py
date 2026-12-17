from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, func, select, update

from .. import clock, rules
from ..db import Conn, get_row
from ..errors import Invalid
from ..listing import list_page
from ..schemas import (
    Deal,
    DealCreate,
    DealDetail,
    DealMove,
    DealPage,
    DealUpdate,
    DeleteCheck,
    Pipeline,
)
from ..tables import activities, contacts, deals, organizations
from ..timeline import deal_timeline
from .common import OrderParam, PageParam, Q, Sort
from .pipeline import pipeline_reply

router = APIRouter(prefix="/deals", tags=["deals"])
d = deals.c

SORTS = {
    "name": func.lower(d.name),
    "organization": func.lower(organizations.c.name),
    "contact": func.lower(contacts.c.name),
    "stage": rules.stage_order(d.stage),
    "value": d.value,
    "probability": d.probability,
    "close_date": d.close_date,
}
JOINED = deals.join(organizations, d.organization_id == organizations.c.id).join(
    contacts, d.contact_id == contacts.c.id
)


def deal_reply(conn: Connection, deal_id: int) -> dict[str, Any]:
    deal = get_row(conn, deals, deal_id, "deal")
    return dict(deal) | {"is_late": rules.is_late(deal["stage"], deal["close_date"], clock.today())}


@router.get("", response_model=DealPage)
def list_deals(
    conn: Conn, q: Q = None, sort: Sort = None, order: OrderParam = "asc", page: PageParam = 1
):
    stmt = select(
        d.id,
        d.name,
        d.stage,
        d.value,
        d.probability,
        d.close_date,
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
        contacts.c.id.label("contact_id"),
        contacts.c.name.label("contact_name"),
    ).select_from(JOINED)
    result = list_page(
        conn,
        stmt,
        id_column=d.id,
        search=[d.name, organizations.c.name, contacts.c.name],
        sorts=SORTS,
        q=q,
        sort=sort,
        order=order,
        page=page,
    )
    today = clock.today()
    result["items"] = [
        row
        | {
            "is_late": rules.is_late(row["stage"], row["close_date"], today),
            "organization": {"id": row["organization_id"], "name": row["organization_name"]},
            "contact": {"id": row["contact_id"], "name": row["contact_name"]},
        }
        for row in result["items"]
    ]
    return result


@router.post("", response_model=Deal, status_code=201)
def create_deal(conn: Conn, body: DealCreate):
    rules.check_organization(conn, body.organization_id)
    rules.check_main_contact(conn, body.organization_id, body.contact_id)
    probability = rules.resolve_probability(body.stage, body.probability)
    close_date = body.close_date
    if body.stage in rules.CLOSED_STAGES and close_date is None:
        close_date = clock.today()  # R6
    now = clock.now()
    new_id = conn.execute(
        deals.insert().values(
            name=body.name,
            organization_id=body.organization_id,
            contact_id=body.contact_id,
            stage=body.stage,
            value=body.value or 0,
            probability=probability,
            close_date=close_date,
            position=-1,
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    # R11: a new deal goes to the top of its column.
    rules.place_in_column(conn, new_id, body.stage, 0)
    if body.stage == "won":
        rules.make_customer(conn, body.contact_id, body.name)
    return deal_reply(conn, new_id)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(conn: Conn, deal_id: int):
    deal = deal_reply(conn, deal_id)
    org = (
        conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id == deal["organization_id"]
            )
        )
        .mappings()
        .one()
    )
    contact = (
        conn.execute(
            select(contacts.c.id, contacts.c.name).where(contacts.c.id == deal["contact_id"])
        )
        .mappings()
        .one()
    )
    return deal | {
        "organization": dict(org),
        "contact": dict(contact),
        "expected_revenue": rules.expected_revenue([(deal["value"], deal["probability"])]),
        "timeline": deal_timeline(conn, deal_id, clock.today()),
    }


@router.patch("/{deal_id}", response_model=Deal)
def update_deal(conn: Conn, deal_id: int, body: DealUpdate):
    """Applies R4 to R9. A stage change goes through `rules.change_stage`."""
    deal = get_row(conn, deals, deal_id, "deal")
    fields = body.model_dump(exclude_unset=True)
    for required in ("name", "organization_id", "contact_id", "stage"):
        if required in fields and fields[required] is None:
            raise Invalid({required: "Required"})

    organization_id = fields.get("organization_id", deal["organization_id"])
    contact_id = fields.get("contact_id", deal["contact_id"])
    if "organization_id" in fields:
        rules.check_organization(conn, organization_id)
    if "organization_id" in fields or "contact_id" in fields:
        rules.check_main_contact(conn, organization_id, contact_id)

    new_stage = fields.get("stage", deal["stage"])
    stage_changes = new_stage != deal["stage"]
    if stage_changes:
        # Checked before anything is written, so a refusal changes nothing.
        rules.resolve_probability(new_stage, fields.get("probability"))
        if "close_date" in fields:
            rules.check_close_date(new_stage, fields["close_date"])

    plain: dict[str, Any] = {
        key: fields[key] for key in ("name", "organization_id", "contact_id") if key in fields
    }
    if "value" in fields:
        plain["value"] = fields["value"] or 0  # A blank value saves as $0.
    if not stage_changes:
        if "probability" in fields:
            plain["probability"] = rules.resolve_probability(new_stage, fields["probability"])
        if "close_date" in fields:
            rules.check_close_date(new_stage, fields["close_date"])
            plain["close_date"] = fields["close_date"]
    if plain:
        conn.execute(update(deals).where(d.id == deal_id).values(**plain, updated_at=clock.now()))

    if stage_changes:
        rules.change_stage(
            conn,
            get_row(conn, deals, deal_id),
            new_stage,
            index=0,  # R11: moved from a form, it goes to the top of its new column.
            probability=fields.get("probability"),
            close_date=fields["close_date"] if "close_date" in fields else rules.UNSET,
        )
    return deal_reply(conn, deal_id)


@router.post("/{deal_id}/move", response_model=Pipeline)
def move_deal(conn: Conn, deal_id: int, body: DealMove):
    """From the pipeline: the stage's probability and, for Won and Lost, today's date.
    Replies with the whole pipeline, which replaces the board's copy."""
    deal = get_row(conn, deals, deal_id, "deal")
    rules.change_stage(conn, deal, body.stage, index=body.index)
    return pipeline_reply(conn)


@router.get("/{deal_id}/delete-check", response_model=DeleteCheck)
def deal_delete_check(conn: Conn, deal_id: int):
    get_row(conn, deals, deal_id, "deal")
    count = conn.scalar(
        select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    )
    return {"can_delete": True, "blockers": [], "activity_count": count}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(conn: Conn, deal_id: int):
    deal = get_row(conn, deals, deal_id, "deal")
    # Its activities, including its stage-change entries, go with it (ON DELETE CASCADE).
    conn.execute(deals.delete().where(d.id == deal_id))
    rules.renumber(conn, deal["stage"])
    return Response(status_code=204)
