"""Keep older local SQLite files compatible with current visit saves."""
from __future__ import annotations

import sqlite3

from FULL_CODE.backend.init_db import database_path, initialize


def test_fresh_database_contains_tags_and_visit_code(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    initialize()
    with sqlite3.connect(database_path()) as connection:
        columns = {row[1] for row in connection.execute("PRAGMA table_info(visits)")}
    assert {"tags", "visit_code"} <= columns


def test_fresh_database_has_25_available_beds_in_each_standard_ward(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    initialize()
    expected_wards = {"Ward A", "Ward B", "ICU", "Emergency Ward"}
    with sqlite3.connect(database_path()) as connection:
        counts = dict(connection.execute("SELECT ward, COUNT(*) FROM beds GROUP BY ward"))
        unavailable = connection.execute(
            "SELECT COUNT(*) FROM beds WHERE enabled=0 OR status!='free'"
        ).fetchone()[0]
    assert {ward: counts.get(ward) for ward in expected_wards} == {ward: 25 for ward in expected_wards}
    assert unavailable == 0


def test_standard_bed_setup_is_idempotent_and_preserves_occupied_beds(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    initialize()
    with sqlite3.connect(database_path()) as connection:
        connection.execute("UPDATE beds SET enabled=0,status='cleaning' WHERE ward='Ward A' AND label='A-01'")
        connection.execute("UPDATE beds SET status='occupied',visit_id='visit-1' WHERE ward='Ward B' AND label='B-01'")

    initialize()

    with sqlite3.connect(database_path()) as connection:
        count = connection.execute("SELECT COUNT(*) FROM beds").fetchone()[0]
        reactivated = connection.execute("SELECT enabled,status FROM beds WHERE ward='Ward A' AND label='A-01'").fetchone()
        occupied = connection.execute("SELECT enabled,status,visit_id FROM beds WHERE ward='Ward B' AND label='B-01'").fetchone()
    assert count == 100
    assert reactivated == (1, "free")
    assert occupied == (1, "occupied", "visit-1")


def test_existing_bed_rows_without_ids_get_assignable_ids(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    initialize()
    with sqlite3.connect(database_path()) as connection:
        connection.execute("DELETE FROM beds WHERE ward='Ward A' AND label='A-01'")
        connection.execute(
            "INSERT INTO beds(id,ward,row_label,label,care_level,equipment,enabled,status) VALUES(NULL,'Ward A','A','A-01','general','[]',0,'cleaning')"
        )

    initialize()

    with sqlite3.connect(database_path()) as connection:
        row = connection.execute("SELECT id,enabled,status FROM beds WHERE ward='Ward A' AND label='A-01'").fetchone()
    assert row is not None and row[0]
    assert row[1:] == (1, "free")


def test_existing_database_gets_missing_visit_columns(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    path = database_path()
    path.parent.mkdir(parents=True)
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE visits (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'waiting')")
        connection.execute("INSERT INTO visits(id, created_at) VALUES('row-123', '2026-01-01T00:00:00Z')")

    initialize()

    with sqlite3.connect(path) as connection:
        columns = {row[1] for row in connection.execute("PRAGMA table_info(visits)")}
        migrated = connection.execute("SELECT visit_code, tags FROM visits WHERE id='row-123'").fetchone()
    assert {"tags", "visit_code", "doctor_slot_id"} <= columns
    assert migrated == ("OPD-ROW123", "[]")
