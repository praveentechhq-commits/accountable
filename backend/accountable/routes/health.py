from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/health")
def health(request: Request) -> dict:
    """`database` is just the file name, so the end-to-end tests can check they aren't on the
    real database without the reply revealing where files live."""
    return {"ok": True, "database": request.app.state.db_path.name}
