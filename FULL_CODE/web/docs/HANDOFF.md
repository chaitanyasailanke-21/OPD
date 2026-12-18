# Handoff

## Current local setup

The staff UI uses a FastAPI API and SQLite on the same Windows computer. Run `npm ci` in `FULL_CODE/web`, then run `./run-local.ps1` from the repository root. The local database file is `%LOCALAPPDATA%\ChandrapuriHospital\hospital.db`. Create or reset staff accounts with:

```powershell
& "$env:LOCALAPPDATA\ChandrapuriHospital\python\Scripts\python.exe" -m FULL_CODE.backend.seed_staff
```

Old hosted records are separate and were not read, copied, or deleted. The phone-location flow is not available through loopback from another device. Maps may need internet tiles; road routing and traffic are unavailable.

## Checks in this session

- `npm run lint`: PASS.
- `npm test -- --pool=threads --maxWorkers=1`: PASS (23 files / 177 tests).
- `npm run build`: PASS; bundle secret scan passed.
- `python -m py_compile FULL_CODE/backend/init_db.py FULL_CODE/backend/app/main.py FULL_CODE/backend/seed_staff.py`: PASS.
- Live local API and browser CRUD: UNVERIFIED; FastAPI and SQLAlchemy are not installed in the current runtime.

The app is a synthetic-data prototype. Do not enter real patient information or use it for clinical decisions.
