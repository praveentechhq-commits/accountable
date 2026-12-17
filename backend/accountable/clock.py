"""The only place the backend reads the clock, so tests can fix it.

Call these as `clock.today()` and `clock.now()`, never import the functions directly,
or a test that replaces them won't reach your code.
"""

from datetime import UTC, date, datetime


def today() -> date:
    """The computer's local date."""
    return date.today()


def now() -> datetime:
    """The current time in UTC."""
    return datetime.now(UTC)
