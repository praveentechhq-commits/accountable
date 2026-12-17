from fastapi import APIRouter, Response
from sqlalchemy import Connection, func, select, update

from .. import clock, rules
from ..db import Conn, get_row
from ..errors import Conflict, Invalid
from ..listing import apply_search, list_page
from ..schemas import (
    Contact,
    ContactCreate,
    ContactDetail,
    ContactPage,
    ContactUpdate,
    DeleteCheck,
    Option,
    Status,
)
from ..tables import activities, contacts, deals, organizations
from ..timeline import contact_timeline
from .common import OrderParam, PageParam, Q, Sort

router = APIRouter(prefix="/contacts", tags=["contacts"])
c = contacts.c

SEARCH = [c.name, c.email, c.phone, c.job_title, organizations.c.name]
SORTS = {
    "name": func.lower(c.name),
    "organization": func.lower(organizations.c.name),
    "job_title": func.lower(c.job_title),
    "email": func.lower(c.email),
    "phone": c.phone,
    "status": rules.status_order(c.status),
}
JOINED = contacts.join(organizations, c.organization_id == organizations.c.id)


@router.get("", response_model=ContactPage)
def list_contacts(
    conn: Conn,
    q: Q = None,
    sort: Sort = None,
    order: OrderParam = "asc",
    page: PageParam = 1,
    status: Status | None = None,
):
    stmt = select(
        c.id,
        c.name,
        c.email,
        c.phone,
        c.job_title,
        c.status,
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
    ).select_from(JOINED)
    if status:
        stmt = stmt.where(c.status == status)
    result = list_page(
        conn,
        stmt,
        id_column=c.id,
        search=SEARCH,
        sorts=SORTS,
        q=q,
        sort=sort,
        order=order,
        page=page,
    )
    result["items"] = [
        row | {"organization": {"id": row["organization_id"], "name": row["organization_name"]}}
        for row in result["items"]
    ]
    # The count for each status follows the search but ignores the status filter.
    counted = apply_search(select(c.status, func.count()).select_from(JOINED), SEARCH, q)
    by_status = {s: n for s, n in conn.execute(counted.group_by(c.status))}
    result["counts"] = {s: by_status.get(s, 0) for s in rules.STATUSES} | {
        "all": sum(by_status.values())
    }
    return result


@router.get("/options", response_model=list[Option])
def contact_options(conn: Conn, organization_id: int | None = None, q: Q = None):
    stmt = select(c.id, c.name)
    if organization_id is not None:
        stmt = stmt.where(c.organization_id == organization_id)
    if q and q.strip():
        stmt = stmt.where(c.name.icontains(q.strip(), autoescape=True))
    stmt = stmt.order_by(func.lower(c.name), c.id).limit(20)
    return [dict(row) for row in conn.execute(stmt).mappings()]


@router.post("", response_model=Contact, status_code=201)
def create_contact(conn: Conn, body: ContactCreate):
    rules.check_organization(conn, body.organization_id)
    now = clock.now()
    new_id = conn.execute(
        contacts.insert().values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_row(conn, contacts, new_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(conn: Conn, contact_id: int):
    contact = get_row(conn, contacts, contact_id, "contact")
    today = clock.today()
    org = (
        conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id == contact["organization_id"]
            )
        )
        .mappings()
        .one()
    )
    their_deals = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(deals.c.contact_id == contact_id)
        .order_by(rules.stage_order(deals.c.stage), deals.c.position, deals.c.id)
    ).mappings()
    return dict(contact) | {
        "organization": dict(org),
        "deals": [
            dict(d) | {"is_late": rules.is_late(d["stage"], d["close_date"], today)}
            for d in their_deals
        ],
        "timeline": contact_timeline(conn, contact_id, today),
    }


@router.patch("/{contact_id}", response_model=Contact)
def update_contact(conn: Conn, contact_id: int, body: ContactUpdate):
    get_row(conn, contacts, contact_id, "contact")
    fields = body.model_dump(exclude_unset=True)
    for required in ("name", "organization_id", "status"):
        if required in fields and fields[required] is None:
            raise Invalid({required: "Required"})
    if "organization_id" in fields:
        # R4: changing a contact's organization leaves their deals as they are.
        rules.check_organization(conn, fields["organization_id"])
    if fields:
        # A status changed by hand adds no entry, and may go down (R9).
        conn.execute(
            update(contacts).where(c.id == contact_id).values(**fields, updated_at=clock.now())
        )
    return get_row(conn, contacts, contact_id)


def _blockers(conn: Connection, contact_id: int) -> list[dict]:
    rows = conn.execute(
        select(deals.c.id, deals.c.name)
        .where(deals.c.contact_id == contact_id)
        .order_by(func.lower(deals.c.name), deals.c.id)
    )
    return [{"kind": "deal", "id": row.id, "name": row.name} for row in rows]


@router.get("/{contact_id}/delete-check", response_model=DeleteCheck)
def contact_delete_check(conn: Conn, contact_id: int):
    get_row(conn, contacts, contact_id, "contact")
    blockers = _blockers(conn, contact_id)
    count = conn.scalar(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    )
    return {"can_delete": not blockers, "blockers": blockers, "activity_count": count}


@router.delete("/{contact_id}", status_code=204)
def delete_contact(conn: Conn, contact_id: int):
    get_row(conn, contacts, contact_id, "contact")
    blockers = _blockers(conn, contact_id)
    if blockers:
        raise Conflict(
            "This contact can't be deleted while they're the main contact of a deal.", blockers
        )
    # Their activities go with them (ON DELETE CASCADE).
    conn.execute(contacts.delete().where(c.id == contact_id))
    return Response(status_code=204)
