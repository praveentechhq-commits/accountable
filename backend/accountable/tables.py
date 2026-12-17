"""The four tables (spec section 3), in SQLAlchemy Core."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

from .db import UTCDateTime

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime, nullable=False),
        Column("updated_at", UTCDateTime, nullable=False),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
    Index("ix_organizations_name", "name"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
    Index("ix_contacts_name", "name"),
    Index("ix_contacts_organization_id", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="RESTRICT"), nullable=False),
    Column("stage", String(20), nullable=False, default="new"),
    Column("value", Integer, nullable=False, default=0),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    *_timestamps(),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="ck_deals_stage",
    ),
    CheckConstraint("value BETWEEN 0 AND 100000000", name="ck_deals_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    Index("ix_deals_name", "name"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_timestamps(),
    CheckConstraint(
        "type IN ('note', 'call', 'email', 'stage_change', 'status_change')",
        name="ck_activities_type",
    ),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activities_one_record"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_occurred_at", "occurred_at"),
    Index("ix_activities_follow_up", "follow_up_date", "done"),
)
