from fastapi import APIRouter, Response
from sqlalchemy import Connection, func, select, update

from .. import clock, rules
from ..db import Conn, get_row
from ..errors import Conflict, Invalid
from ..listing import list_page
from ..schemas import (
    DeleteCheck,
    Option,
    Organization,
    OrganizationCreate,
    OrganizationDetail,
    OrganizationPage,
    OrganizationUpdate,
)
from ..tables import contacts, deals, organizations
from .common import OrderParam, PageParam, Q, Sort

router = APIRouter(prefix="/organizations", tags=["organizations"])
o = organizations.c

contact_count = (
    select(func.count())
    .where(contacts.c.organization_id == o.id)
    .correlate(organizations)
    .scalar_subquery()
)
open_value = (
    select(func.coalesce(func.sum(deals.c.value), 0))
    .where(deals.c.organization_id == o.id, deals.c.stage.in_(rules.OPEN_STAGES))
    .correlate(organizations)
    .scalar_subquery()
)

SORTS = {
    "name": func.lower(o.name),
    "industry": func.lower(o.industry),
    "website": func.lower(o.website),
    "contact_count": contact_count,
    "open_value": open_value,
}


@router.get("", response_model=OrganizationPage)
def list_organizations(
    conn: Conn, q: Q = None, sort: Sort = None, order: OrderParam = "asc", page: PageParam = 1
):
    stmt = select(
        o.id,
        o.name,
        o.website,
        o.industry,
        contact_count.label("contact_count"),
        open_value.label("open_value"),
    )
    return list_page(
        conn,
        stmt,
        id_column=o.id,
        search=[o.name, o.industry, o.website],
        sorts=SORTS,
        q=q,
        sort=sort,
        order=order,
        page=page,
    )


@router.get("/options", response_model=list[Option])
def organization_options(conn: Conn, q: Q = None):
    stmt = select(o.id, o.name)
    if q and q.strip():
        stmt = stmt.where(o.name.icontains(q.strip(), autoescape=True))
    stmt = stmt.order_by(func.lower(o.name), o.id).limit(20)
    return [dict(row) for row in conn.execute(stmt).mappings()]


@router.get("/industries", response_model=list[str])
def industries(conn: Conn):
    """Industries already used, for the form's suggestions."""
    stmt = select(o.industry).where(o.industry.is_not(None)).distinct().order_by(o.industry)
    return list(conn.scalars(stmt))


@router.post("", response_model=Organization, status_code=201)
def create_organization(conn: Conn, body: OrganizationCreate):
    now = clock.now()
    new_id = conn.execute(
        organizations.insert().values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_row(conn, organizations, new_id)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_organization(conn: Conn, organization_id: int):
    org = get_row(conn, organizations, organization_id, "organization")
    today = clock.today()
    org_contacts = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status)
        .where(contacts.c.organization_id == organization_id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    ).mappings()
    org_deals = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(deals.c.organization_id == organization_id)
        .order_by(rules.stage_order(deals.c.stage), deals.c.position, deals.c.id)
    ).mappings()
    return dict(org) | {
        "contacts": [dict(c) for c in org_contacts],
        "deals": [
            dict(d) | {"is_late": rules.is_late(d["stage"], d["close_date"], today)}
            for d in org_deals
        ],
    }


@router.patch("/{organization_id}", response_model=Organization)
def update_organization(conn: Conn, organization_id: int, body: OrganizationUpdate):
    get_row(conn, organizations, organization_id, "organization")
    fields = body.model_dump(exclude_unset=True)
    if "name" in fields and fields["name"] is None:
        raise Invalid({"name": "Required"})
    if fields:
        conn.execute(
            update(organizations)
            .where(o.id == organization_id)
            .values(**fields, updated_at=clock.now())
        )
    return get_row(conn, organizations, organization_id)


def _blockers(conn: Connection, organization_id: int) -> list[dict]:
    found = [
        {"kind": "contact", "id": row.id, "name": row.name}
        for row in conn.execute(
            select(contacts.c.id, contacts.c.name)
            .where(contacts.c.organization_id == organization_id)
            .order_by(func.lower(contacts.c.name), contacts.c.id)
        )
    ]
    found += [
        {"kind": "deal", "id": row.id, "name": row.name}
        for row in conn.execute(
            select(deals.c.id, deals.c.name)
            .where(deals.c.organization_id == organization_id)
            .order_by(func.lower(deals.c.name), deals.c.id)
        )
    ]
    return found


@router.get("/{organization_id}/delete-check", response_model=DeleteCheck)
def organization_delete_check(conn: Conn, organization_id: int):
    get_row(conn, organizations, organization_id, "organization")
    blockers = _blockers(conn, organization_id)
    return {"can_delete": not blockers, "blockers": blockers, "activity_count": 0}


@router.delete("/{organization_id}", status_code=204)
def delete_organization(conn: Conn, organization_id: int):
    get_row(conn, organizations, organization_id, "organization")
    blockers = _blockers(conn, organization_id)
    if blockers:
        raise Conflict(
            "This organization can't be deleted while it has contacts or deals.", blockers
        )
    conn.execute(organizations.delete().where(o.id == organization_id))
    return Response(status_code=204)
