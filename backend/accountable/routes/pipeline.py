from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, select

from .. import clock, rules
from ..db import Conn
from ..schemas import Pipeline
from ..tables import contacts, deals, organizations

router = APIRouter(tags=["pipeline"])


def pipeline_reply(conn: Connection) -> dict[str, Any]:
    """Every deal with the fields a card needs, by stage, in column order."""
    today = clock.today()
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            deals.c.position,
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
            contacts.c.id.label("contact_id"),
            contacts.c.name.label("contact_name"),
        )
        .select_from(
            deals.join(organizations, deals.c.organization_id == organizations.c.id).join(
                contacts, deals.c.contact_id == contacts.c.id
            )
        )
        .order_by(deals.c.position, deals.c.id)
    ).mappings()
    columns: dict[str, list[dict[str, Any]]] = {stage: [] for stage in rules.STAGES}
    for row in rows:
        columns[row["stage"]].append(
            {
                "id": row["id"],
                "name": row["name"],
                "stage": row["stage"],
                "value": row["value"],
                "probability": row["probability"],
                "close_date": row["close_date"],
                "position": row["position"],
                "is_late": rules.is_late(row["stage"], row["close_date"], today),
                "organization": {"id": row["organization_id"], "name": row["organization_name"]},
                "contact": {"id": row["contact_id"], "name": row["contact_name"]},
            }
        )
    return {
        "today": today,
        "stages": [{"stage": stage, "deals": columns[stage]} for stage in rules.STAGES],
    }


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline(conn: Conn):
    return pipeline_reply(conn)
