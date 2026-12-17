"""The SQLite engine, the per-request transaction and a UTC timestamp column type."""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Connection, DateTime, Engine, create_engine, event
from sqlalchemy.types import TypeDecorator

from .errors import NotFound


def make_engine(path: Path) -> Engine:
    engine = create_engine(
        f"sqlite:///{path.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request. Used with scope="function", so it commits before the reply,
    and rolls back if the route raises."""
    with request.app.state.engine.begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_conn, scope="function")]


def get_row(conn: Connection, table, row_id: int, what: str = "record"):
    """The row's mapping, or a 404."""
    row = conn.execute(table.select().where(table.c.id == row_id)).mappings().first()
    if row is None:
        raise NotFound(f"That {what} doesn't exist.")
    return row


class UTCDateTime(TypeDecorator):
    """Stores aware datetimes as naive UTC, and gives them back as aware UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Timestamps must carry a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None
