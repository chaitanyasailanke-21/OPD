# Local security notes

The app stores records in SQLite at `%LOCALAPPDATA%\ChandrapuriHospital\hospital.db`. Its API listens on `127.0.0.1`; Vite is configured not to load `.env` files. Patient text and operational records stay on this computer in the local workflow.

Staff accounts are created locally with `python -m FULL_CODE.backend.seed_staff`. Passwords are hashed before storage. The browser keeps a short-lived local session token; SQLite stores its hash. Staff operations require a Nurse or Admin session, and audit-log and settings access is role-restricted. Login events are logged without passwords.

The local database is separate from any previous hosted database. This migration neither reads nor changes hosted records. The local database is empty on first setup. Keep its file and backups private.

Symptom tags do not call an external model. Road routing and traffic estimates are unavailable without local map data. Base map tiles may need internet access.

This is a prototype with no independent security audit or clinical certification. Use synthetic data only. A qualified clinician makes all clinical decisions.
