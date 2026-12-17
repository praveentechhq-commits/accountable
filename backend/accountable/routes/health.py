from datetime import date

from fastapi import APIRouter, Request

from .. import clock

router = APIRouter()


@router.get("/health")
def health(request: Request) -> dict:
    """`database` is just the file name, so the end-to-end tests can check they aren't on the
    real database without the reply revealing where files live."""
    return {"ok": True, "database": request.app.state.db_path.name}


@router.get("/today")
def today() -> dict[str, date]:
    """The server's today, so the browser never uses its own clock for dates (plan section 2)."""
    return {"today": clock.today()}
