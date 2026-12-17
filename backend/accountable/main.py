"""The app factory. There's no `app` at module level, so importing this file can't open the
real database. uvicorn starts it with `--factory accountable.main:create_app`."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import inspect

from . import config, db, errors, seed, tables
from .routes import activities, contacts, dashboard, deals, health, organizations, pipeline

ALLOWED_HOSTS = ["127.0.0.1", "localhost"]


def create_app(db_path: Path | str | None = None) -> FastAPI:
    path = Path(db_path) if db_path is not None else config.db_path()
    config.ensure_folder(path)
    engine = db.make_engine(path)

    # A new file (no tables yet) gets the tables and the sample data. A database that already
    # has its tables is never seeded here, even if every record was deleted (spec section 2).
    is_new = not inspect(engine).get_table_names()
    with engine.begin() as conn:
        tables.metadata.create_all(conn)
        if is_new:
            seed.load(conn)

    app = FastAPI(title="Accountable", docs_url="/api/docs", openapi_url="/api/openapi.json")
    # Only requests addressed to this computer, so a web page can't reach the API by pointing
    # its own domain at 127.0.0.1 (DNS rebinding).
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.state.engine = engine
    app.state.db_path = path
    errors.install(app)
    for module in (health, organizations, contacts, deals, pipeline, activities, dashboard):
        app.include_router(module.router, prefix="/api")
    return app
