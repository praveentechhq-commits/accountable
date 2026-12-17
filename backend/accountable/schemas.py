"""Pydantic models for every request and reply, with the field limits (spec sections 3 and 5)."""

import re
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ManualType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change", "status_change"]
RecordKind = Literal["organization", "contact", "deal"]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: Any) -> Any:
    value = _strip(value)
    return None if value == "" else value


def _check_email(value: str | None) -> str | None:
    if value is not None and not EMAIL.match(value):
        raise ValueError("Enter an email address such as name@example.com.")
    return value


Name = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=200)]
Text = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=5000)]


def Optional(max_length: int):  # noqa: N802 - reads like a type
    return Annotated[
        Annotated[str, Field(max_length=max_length)] | None, BeforeValidator(_blank_to_none)
    ]


Email = Annotated[
    Annotated[str, Field(max_length=320)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_check_email),
]
# A blank value saves as $0 (spec concern 9).
Value = Annotated[
    Annotated[int, Field(ge=0, le=100_000_000)] | None, BeforeValidator(_blank_to_none)
]
Probability = Annotated[Annotated[int, Field(ge=0, le=100)] | None, BeforeValidator(_blank_to_none)]
OptionalDate = Annotated[date | None, BeforeValidator(_blank_to_none)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------- Requests ----------


class OrganizationCreate(Input):
    name: Name
    website: Optional(500) = None
    industry: Optional(100) = None
    notes: Optional(10_000) = None


class OrganizationUpdate(Input):
    name: Name | None = None
    website: Optional(500) = None
    industry: Optional(100) = None
    notes: Optional(10_000) = None


class ContactCreate(Input):
    name: Name
    organization_id: int
    email: Email = None
    phone: Optional(50) = None
    job_title: Optional(200) = None
    status: Status = "lead"


class ContactUpdate(Input):
    name: Name | None = None
    organization_id: int | None = None
    email: Email = None
    phone: Optional(50) = None
    job_title: Optional(200) = None
    status: Status | None = None


class DealCreate(Input):
    name: Name
    organization_id: int
    contact_id: int
    stage: Stage = "new"
    value: Value = None
    probability: Probability = None
    close_date: OptionalDate = None


class DealUpdate(Input):
    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value: Value = None
    probability: Probability = None
    close_date: OptionalDate = None


class DealMove(Input):
    stage: Stage
    index: int = Field(ge=0)


class ActivityCreate(Input):
    type: ManualType
    description: Text
    contact_id: int | None = None
    deal_id: int | None = None
    occurred_at: datetime | None = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityUpdate(Input):
    type: ManualType | None = None
    description: Text | None = None
    occurred_at: datetime | None = None
    follow_up_date: OptionalDate = None
    done: bool | None = None


# ---------- Replies ----------


class Ref(BaseModel):
    id: int
    name: str


class Option(Ref):
    pass


class RecordRef(Ref):
    kind: RecordKind


class Page(BaseModel):
    total: int
    page: int
    page_size: int


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class OrganizationRow(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    contact_count: int
    open_value: int


class OrganizationPage(Page):
    items: list[OrganizationRow]


class OrganizationContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: Status


class DealSummary(BaseModel):
    id: int
    name: str
    stage: Stage
    value: int
    close_date: date | None
    is_late: bool


class OrganizationDetail(Organization):
    contacts: list[OrganizationContact]
    deals: list[DealSummary]


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int
    status: Status
    created_at: datetime
    updated_at: datetime


class ContactRow(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization: Ref


class StatusCounts(BaseModel):
    all: int
    lead: int
    qualified: int
    customer: int


class ContactPage(Page):
    items: list[ContactRow]
    counts: StatusCounts


class TimelineEntry(BaseModel):
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    automatic: bool
    overdue: bool
    contact: Ref | None
    deal: Ref | None


class ContactDetail(Contact):
    organization: Ref
    deals: list[DealSummary]
    timeline: list[TimelineEntry]


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int
    contact_id: int
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    position: int
    is_late: bool
    created_at: datetime
    updated_at: datetime


class DealRow(BaseModel):
    id: int
    name: str
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    is_late: bool
    organization: Ref
    contact: Ref


class DealPage(Page):
    items: list[DealRow]


class DealDetail(Deal):
    organization: Ref
    contact: Ref
    expected_revenue: int
    timeline: list[TimelineEntry]


class DeleteCheck(BaseModel):
    can_delete: bool
    blockers: list[RecordRef]
    activity_count: int


class Card(BaseModel):
    id: int
    name: str
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    position: int
    is_late: bool
    organization: Ref
    contact: Ref


class Column(BaseModel):
    stage: Stage
    deals: list[Card]


class Pipeline(BaseModel):
    today: date
    stages: list[Column]


class Activity(BaseModel):
    id: int
    type: ActivityType
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    automatic: bool
    created_at: datetime
    updated_at: datetime


class Tiles(BaseModel):
    open_value: int
    open_count: int
    expected_revenue: int
    won_month_value: int
    won_month_count: int
    overdue_count: int
    due_soon_count: int


class Month(BaseModel):
    month: str  # "2026-12"
    value: int
    count: int


class FunnelStage(BaseModel):
    stage: Stage
    value: int
    count: int


class FollowUp(BaseModel):
    id: int
    description: str
    follow_up_date: date
    overdue: bool
    record: RecordRef


class RecentActivity(BaseModel):
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    automatic: bool
    record: RecordRef


class Dashboard(BaseModel):
    today: date
    tiles: Tiles
    months: list[Month]
    funnel: list[FunnelStage]
    follow_ups: list[FollowUp]
    recent: list[RecentActivity]
