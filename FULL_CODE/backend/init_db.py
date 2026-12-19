"""Create the local SQLite database outside the source repository."""
from __future__ import annotations

import os
import sqlite3
from pathlib import Path


def database_path() -> Path:
    """Keep patient records in the current Windows user's app-data folder."""
    base = os.environ.get("LOCALAPPDATA")
    if not base:
        raise RuntimeError("LOCALAPPDATA is not set; run this setup on Windows.")
    return Path(base) / "ChandrapuriHospital" / "hospital.db"


SCHEMA = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY, staff_id TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('nurse','admin')), created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY, visit_code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
  display_name TEXT, age_years INTEGER, age_months INTEGER, sex TEXT, pregnant TEXT,
  arrival_mode TEXT, vitals TEXT NOT NULL DEFAULT '{}', complaint TEXT NOT NULL DEFAULT '',
  known_conditions TEXT NOT NULL DEFAULT '', current_medications TEXT NOT NULL DEFAULT '[]',
  tags TEXT NOT NULL DEFAULT '[]',
  level TEXT, department TEXT, red_flags TEXT NOT NULL DEFAULT '[]', reasons TEXT NOT NULL DEFAULT '[]',
  rule_ids TEXT NOT NULL DEFAULT '[]', stage TEXT NOT NULL DEFAULT 'waiting',
  stage_changed_at TEXT NOT NULL, stage_changed_by_name TEXT, visit_notes TEXT NOT NULL DEFAULT '',
  overridden INTEGER NOT NULL DEFAULT 0, override_reason TEXT, provisional INTEGER NOT NULL DEFAULT 0,
  bed_id TEXT, doctor_slot_id INTEGER
);
CREATE TABLE IF NOT EXISTS beds (
  id TEXT PRIMARY KEY, ward TEXT NOT NULL, row_label TEXT, label TEXT NOT NULL,
  care_level TEXT NOT NULL DEFAULT 'general', equipment TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'free'
    CHECK(status IN ('free','held','occupied','cleaning')),
  held_by TEXT, held_by_name TEXT, held_until TEXT, visit_id TEXT,
  UNIQUE(ward,label), FOREIGN KEY(visit_id) REFERENCES visits(id)
);
CREATE TABLE IF NOT EXISTS ambulance_trips (
  id TEXT PRIMARY KEY, ambulance_no TEXT NOT NULL, patient_ref TEXT NOT NULL DEFAULT 'Unknown patient',
  status TEXT NOT NULL DEFAULT 'requested', lat REAL, lng REAL, updated_at TEXT NOT NULL,
  token_hash TEXT NOT NULL, expires_at TEXT NOT NULL, created_by TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pre_arrival (
  id TEXT PRIMARY KEY, case_code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, name TEXT NOT NULL,
  age INTEGER, sex TEXT, travel_mode TEXT, emergency_types TEXT NOT NULL DEFAULT '[]',
  description TEXT, self_sbp INTEGER, self_dbp INTEGER, self_hr INTEGER, transfer_note TEXT,
  lat REAL, lng REAL, manual_address TEXT, provisional_level TEXT,
  stage TEXT NOT NULL DEFAULT 'received', arrived INTEGER NOT NULL DEFAULT 0,
  tracking_hash TEXT, location_updated_at TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT, actor_name TEXT,
  action TEXT NOT NULL, target TEXT, details TEXT
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, name TEXT, topic TEXT, message TEXT
);
CREATE TABLE IF NOT EXISTS transfer_requests (
  id TEXT PRIMARY KEY, reference_no TEXT NOT NULL UNIQUE, visit_id TEXT NOT NULL,
  visit_code TEXT NOT NULL, patient_name TEXT NOT NULL, patient_age INTEGER, patient_sex TEXT,
  chief_complaint TEXT, red_flags TEXT NOT NULL DEFAULT '[]', triage_level INTEGER NOT NULL,
  origin_hospital TEXT NOT NULL, target_hospital TEXT NOT NULL, clinical_indication TEXT NOT NULL,
  transport_mode TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending_review',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, exited_at TEXT, created_by TEXT,
  updated_by_name TEXT, FOREIGN KEY(visit_id) REFERENCES visits(id)
);
CREATE TABLE IF NOT EXISTS visit_exit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, visit_id TEXT NOT NULL, visit_code TEXT NOT NULL,
  patient_name TEXT NOT NULL, patient_age INTEGER, patient_sex TEXT, triage_level TEXT,
  department TEXT, chief_complaint TEXT, red_flags TEXT NOT NULL DEFAULT '[]',
  arrival_at TEXT NOT NULL, exit_at TEXT NOT NULL, disposition TEXT NOT NULL,
  destination_hospital TEXT, recorded_by TEXT, FOREIGN KEY(visit_id) REFERENCES visits(id)
);
CREATE INDEX IF NOT EXISTS visits_stage_created ON visits(stage,created_at);
CREATE INDEX IF NOT EXISTS trips_expiry ON ambulance_trips(expires_at);
CREATE INDEX IF NOT EXISTS prearrival_created ON pre_arrival(arrived,created_at);
CREATE INDEX IF NOT EXISTS transfers_priority_created ON transfer_requests(triage_level,created_at);
"""

STANDARD_WARDS = (
    ("Ward A", "A", "general"),
    ("Ward B", "B", "general"),
    ("ICU", "ICU", "icu"),
    ("Emergency Ward", "EW", "emergency"),
)


def ensure_standard_beds(connection: sqlite3.Connection) -> None:
    """Create 25 assignable slots per requested ward without disturbing active care."""
    for ward, prefix, care_level in STANDARD_WARDS:
        for number in range(1, 26):
            row_label = chr(ord("A") + (number - 1) // 5)
            label = f"{prefix}-{number:02d}"
            bed_id = f"standard-{prefix.lower()}-{number:02d}"
            connection.execute(
                """INSERT INTO beds(id,ward,row_label,label,care_level,equipment,enabled,status)
                   VALUES(?,?,?,?,?,'[]',1,'free')
                   ON CONFLICT(ward,label) DO UPDATE SET
                     id=CASE WHEN beds.id IS NULL OR trim(beds.id)='' THEN excluded.id ELSE beds.id END,
                     enabled=1,status='free'
                   WHERE beds.enabled=0 AND beds.status='cleaning'
                     AND beds.visit_id IS NULL AND beds.held_by IS NULL""",
                (bed_id, ward, row_label, label, care_level),
            )


def initialize() -> Path:
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path) as connection:
        connection.executescript(SCHEMA)
        # Older bed setup inserts could omit IDs; those rows cannot be held or assigned.
        connection.execute("UPDATE beds SET id='bed-' || lower(hex(randomblob(16))) WHERE id IS NULL OR trim(id)=''")
        # Add fields required by the current app without discarding existing visits.
        visit_columns = {row[1] for row in connection.execute("PRAGMA table_info(visits)")}
        if "tags" not in visit_columns:
            connection.execute("ALTER TABLE visits ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'")
        if "visit_code" not in visit_columns:
            connection.execute("ALTER TABLE visits ADD COLUMN visit_code TEXT")
            # Use the opaque row ID; this migration does not read patient content.
            connection.execute("UPDATE visits SET visit_code='OPD-' || upper(replace(id, '-', '')) WHERE visit_code IS NULL OR trim(visit_code)=''")
            connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS visits_visit_code_unique ON visits(visit_code)")
        if "doctor_slot_id" not in visit_columns:
            connection.execute("ALTER TABLE visits ADD COLUMN doctor_slot_id INTEGER")
        ensure_standard_beds(connection)
    return path


if __name__ == "__main__":
    print(f"Local database initialized: {initialize()}")
