"""The list query every table uses: search, sort and 25 rows a page (spec sections 5 and 6.2)."""

from collections.abc import Mapping, Sequence
from typing import Any, Literal

from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from .errors import Invalid

PAGE_SIZE = 25
Order = Literal["asc", "desc"]


def search_clause(columns: Sequence[ColumnElement], q: str) -> ColumnElement[bool]:
    """Matches any part of any of the columns, ignoring case. `icontains` with `autoescape`
    treats `%` and `_` as plain characters, and keeps ignoring case on Postgres (as `ILIKE`)."""
    return or_(*(column.icontains(q, autoescape=True) for column in columns))


def apply_search(stmt: Select, columns: Sequence[ColumnElement], q: str | None) -> Select:
    q = (q or "").strip()
    return stmt.where(search_clause(columns, q)) if q else stmt


def sort_key(sorts: Mapping[str, ColumnElement], sort: str | None, default: str) -> ColumnElement:
    key = sort or default
    if key not in sorts:
        raise Invalid({"sort": f"Sort by one of: {', '.join(sorts)}."})
    return sorts[key]


def list_page(
    conn: Connection,
    stmt: Select,
    *,
    id_column: ColumnElement,
    search: Sequence[ColumnElement],
    sorts: Mapping[str, ColumnElement],
    q: str | None,
    sort: str | None,
    order: Order,
    page: int,
    default_sort: str = "name",
) -> dict[str, Any]:
    """Sorts by an allowed key, with `id` breaking ties, and returns
    `{items, total, page, page_size}`."""
    key = sort_key(sorts, sort, default_sort)
    stmt = apply_search(stmt, search, q)
    total = conn.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    direction = key.desc() if order == "desc" else key.asc()
    stmt = (
        stmt.order_by(direction.nulls_last(), id_column.asc())
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    )
    items = [dict(row) for row in conn.execute(stmt).mappings()]
    return {"items": items, "total": total or 0, "page": page, "page_size": PAGE_SIZE}
