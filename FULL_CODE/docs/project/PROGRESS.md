# Project progress

## Local application

The web app's data adapter targets the local FastAPI service at `127.0.0.1:8000`. Vite proxies `/api` to that service and does not read `.env` files. SQLite is stored at `%LOCALAPPDATA%\ChandrapuriHospital\hospital.db`.

The browser SDK and database credentials were removed from the web package. Hosted SQL migrations and serverless handlers were removed. Historical prompt notes remain as records of earlier project decisions; they are not used by the app.

## Verification

- `npm run lint`: PASS.
- `npm test -- --pool=threads --maxWorkers=1`: PASS, 23 files / 177 tests.
- `npm run build`: PASS, including the secret scan.
- Python syntax compilation: PASS.
- Local API startup, login, SQLite CRUD through the browser, and phone tracking: UNVERIFIED because FastAPI and SQLAlchemy are not installed in this environment and no browser session was run.
- Hosted records were not read, migrated, or changed.
