# Known limits

- The local API requires FastAPI and SQLAlchemy. The setup script installs the backend requirements on first run.
- SQLite is stored on one Windows computer at `%LOCALAPPDATA%\ChandrapuriHospital\hospital.db`; it is not shared with phones or other computers.
- Existing hosted records are not copied, read, or changed by this app.
- Ambulance location requires a device that can reach the local API. The current loopback configuration does not support a phone connecting over the network.
- Map tiles may need internet. Local road routes and live traffic are not configured; the app does not show a fabricated road route.
- Browser workflows and actual local API CRUD have not yet been verified in this environment.
- This is a synthetic-data prototype, not for clinical use. A clinician decides.
