from pathlib import Path

import pytest
from sqlalchemy import func, select

from accountable import bulk, config, tables
from accountable.main import create_app

from .conftest import make_empty_db, ok, open_client


def _count(app, table) -> int:
    with app.state.engine.connect() as conn:
        return conn.scalar(select(func.count()).select_from(table))


def test_new_file_gets_tables(tmp_path: Path):
    app = create_app(tmp_path / "new.db")
    with app.state.engine.connect() as conn:
        names = set(tables.metadata.tables)
        assert names <= set(conn.dialect.get_table_names(conn))
    app.state.engine.dispose()


def test_foreign_keys_are_on(tmp_path: Path):
    app = create_app(make_empty_db(tmp_path / "fk.db"))
    with app.state.engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    app.state.engine.dispose()


def test_env_var_sets_the_path(monkeypatch, tmp_path: Path):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "chosen.db"))
    assert config.db_path() == tmp_path / "chosen.db"


def test_default_path_without_env_var(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    # Checked without opening the file.
    assert config.db_path() == config.REPO_ROOT / "data" / "accountable.db"
    assert config.db_path().relative_to(config.REPO_ROOT).as_posix() == "data/accountable.db"


def test_health_names_the_database_file(tmp_path: Path):
    for client in open_client(make_empty_db(tmp_path / "health-check.db")):
        assert ok(client.get("/api/health")) == {"ok": True, "database": "health-check.db"}


def test_today_is_the_servers_date(client):
    assert ok(client.get("/api/today")) == {"today": "2026-12-17"}


def test_requests_for_other_hosts_are_refused(client):
    """A page whose domain was pointed at 127.0.0.1 (DNS rebinding) can't reach the API."""
    for host in ("evil.example", "testserver"):
        assert client.get("/api/health", headers={"Host": host}).status_code == 400
    for host in ("127.0.0.1:8000", "localhost:5173"):
        ok(client.get("/api/health", headers={"Host": host}))


def test_bulk_refuses_the_real_database(monkeypatch, tmp_path: Path):
    # A stand-in for data/accountable.db, so a broken guard can't touch the real file.
    stand_in = tmp_path / "data" / "accountable.db"
    monkeypatch.setattr(config, "DEFAULT_DB", stand_in)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(stand_in))
    with pytest.raises(SystemExit, match="real database"):
        bulk.main()
    assert not stand_in.exists()


def test_new_file_gets_the_sample_data(tmp_path: Path):
    app = create_app(tmp_path / "fresh.db")
    assert _count(app, tables.organizations) == 25
    assert _count(app, tables.deals) > 60
    app.state.engine.dispose()


def test_a_database_with_data_is_not_seeded_again(tmp_path: Path):
    path = make_empty_db(tmp_path / "kept.db")
    for client in open_client(path):
        ok(client.post("/api/organizations", json={"name": "Only one"}), 201)
    app = create_app(path)
    assert _count(app, tables.organizations) == 1
    app.state.engine.dispose()


def test_deleting_everything_stays_deleted_after_restart(tmp_path: Path):
    path = tmp_path / "emptied.db"
    app = create_app(path)  # new: seeded
    with app.state.engine.begin() as conn:
        for table in reversed(tables.metadata.sorted_tables):
            conn.execute(table.delete())
    app.state.engine.dispose()
    app = create_app(path)
    for table in tables.metadata.sorted_tables:
        assert _count(app, table) == 0
    app.state.engine.dispose()


def test_a_change_survives_a_restart(tmp_path: Path):
    path = make_empty_db(tmp_path / "restart.db")
    for client in open_client(path):
        org = ok(client.post("/api/organizations", json={"name": "Before"}), 201)
        ok(client.patch(f"/api/organizations/{org['id']}", json={"name": "After"}))
    for client in open_client(path):
        assert ok(client.get(f"/api/organizations/{org['id']}"))["name"] == "After"


def test_count_helper_counts(tmp_path: Path):
    app = create_app(make_empty_db(tmp_path / "count.db"))
    with app.state.engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(tables.deals)) == 0
    app.state.engine.dispose()
