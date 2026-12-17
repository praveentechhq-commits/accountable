"""Error replies: 404 `{detail}`, 409 `{detail, blockers}` and 422 `{detail, errors}`."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class NotFound(Exception):
    def __init__(self, detail: str = "That record doesn't exist."):
        self.detail = detail


class Conflict(Exception):
    def __init__(self, detail: str, blockers: list[dict[str, Any]] | None = None):
        self.detail = detail
        self.blockers = blockers or []


class Invalid(Exception):
    """Field errors found by the rules, after the request's shape was accepted."""

    def __init__(self, errors: dict[str, str], detail: str = "Some fields need attention."):
        self.errors = errors
        self.detail = detail


def _message(error: dict[str, Any]) -> str:
    kind = error.get("type", "")
    ctx = error.get("ctx") or {}
    if kind == "missing":
        return "Required"
    if kind in ("string_too_short", "too_short") and ctx.get("min_length") == 1:
        return "Required"
    if kind in ("string_too_long", "too_long"):
        return f"Use {ctx['max_length']} characters or fewer."
    if kind in ("int_parsing", "int_type", "int_from_float"):
        return "Enter a whole number."
    if kind == "greater_than_equal":
        return f"Enter {ctx['ge']:,} or more."
    if kind == "less_than_equal":
        return f"Enter {ctx['le']:,} or less."
    if kind in ("date_parsing", "date_from_datetime_parsing", "date_type"):
        return "Enter a date."
    if kind in ("datetime_parsing", "datetime_from_date_parsing", "datetime_type"):
        return "Enter a date and time."
    if kind in ("literal_error", "enum"):
        return f"Choose one of: {ctx.get('expected', '')}."
    if kind == "bool_parsing":
        return "Choose yes or no."
    if kind == "value_error":
        return str(ctx.get("error", error.get("msg", "Check this value.")))
    if kind == "extra_forbidden":
        return "This field can't be set."
    return str(error.get("msg", "Check this value."))


def _field(loc: tuple[Any, ...]) -> str:
    parts = [str(p) for p in loc if p not in ("body", "query", "path")]
    return ".".join(parts) or "body"


def invalid_response(errors: dict[str, str], detail: str = "Some fields need attention."):
    return JSONResponse(status_code=422, content={"detail": detail, "errors": errors})


def install(app: FastAPI) -> None:
    @app.exception_handler(NotFound)
    async def _not_found(_: Request, exc: NotFound):
        return JSONResponse(status_code=404, content={"detail": exc.detail})

    @app.exception_handler(Conflict)
    async def _conflict(_: Request, exc: Conflict):
        return JSONResponse(
            status_code=409, content={"detail": exc.detail, "blockers": exc.blockers}
        )

    @app.exception_handler(Invalid)
    async def _invalid(_: Request, exc: Invalid):
        return invalid_response(exc.errors, exc.detail)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for error in exc.errors():
            errors.setdefault(_field(tuple(error.get("loc", ()))), _message(error))
        return invalid_response(errors)
