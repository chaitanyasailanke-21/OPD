# Arundathi Hospital — Backend Service (Demo)

> **Clinical Disclaimer & Notice**: This system is a **prototype demonstration** for hospital patient flow coordination and capacity management. All records, patient names, medical record numbers, beds, and partner hospital data are **100% synthetic**. This system is **NOT production ready** and **NOT intended for clinical diagnosis or real healthcare operations**. Real clinical decisions must always be made by qualified medical personnel.

---

## Architecture Overview

The backend is built with **Python**, **FastAPI**, **SQLAlchemy ORM**, and **SQLite**.

* **Runtime**: Python 3.10+
* **Framework**: FastAPI (Asynchronous REST API, OpenAPI/Swagger Docs)
* **ORM**: SQLAlchemy 2.0
* **Database**: Local SQLite (`hospital.db` file)
* **Data Validation**: Pydantic v2
* **Testing**: Pytest + FastAPI TestClient

---

## Directory Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── config.py             # Environment configuration (Pydantic BaseSettings)
│   ├── database.py           # SQLAlchemy engine & session factory
│   ├── main.py               # FastAPI application entrypoint, CORS, exception handlers
│   ├── api/                  # REST API routers
│   │   ├── __init__.py
│   │   ├── api.py            # Consolidated /api router
│   │   ├── auth.py           # Staff login, logout, session, password change, demo accounts
│   │   ├── health.py         # GET /api/health
│   │   ├── patients.py       # GET, POST /api/patients
│   │   ├── beds.py           # GET /api/beds, /api/wards, PATCH status, POST reserve
│   │   ├── queues.py         # GET, POST /api/queues, PATCH stage, POST actions
│   │   ├── labs.py           # GET /api/labs, PATCH /api/labs/{id}/stage
│   │   ├── transfers.py      # GET, POST /api/transfers, GET /api/partner-hospitals
│   │   ├── alerts.py         # GET, POST /api/alerts (acknowledge, assign, resolve)
│   │   ├── audit.py          # GET, POST /api/audit-logs
│   │   ├── emergency.py      # Public emergency intake/tracking & protected staff dispatch
│   │   └── inflow.py         # GET /api/inflow, GET /api/forecast
│   ├── core/
│   │   └── security.py       # bcrypt hashing, 30-min httpOnly tokens, require_role RBAC
│   ├── models/               # SQLAlchemy ORM database models
│   │   ├── patient.py        # Patient, Encounter, VitalSigns
│   │   ├── triage.py         # TriageAssessment
│   │   ├── bed.py            # Ward, Bed, BedStatusEvent
│   │   ├── queue.py          # QueueItem
│   │   ├── lab.py            # LabOrder
│   │   ├── transfer.py       # PartnerHospital, TransferRequest
│   │   ├── alert.py          # Alert
│   │   ├── audit.py          # AuditEvent
│   │   └── inflow.py         # HourlyInflow
│   └── schemas/              # Pydantic validation and serialization schemas
│       ├── common.py
│       ├── patient.py
│       ├── triage.py
│       ├── bed.py
│       ├── queue.py
│       ├── lab.py
│       ├── transfer.py
│       ├── alert.py
│       ├── audit.py
│       └── inflow.py
├── tests/                    # Automated unit tests
│   ├── __init__.py
│   ├── conftest.py           # In-memory SQLite test fixtures
│   ├── test_health.py        # Health endpoint tests
│   └── test_patients.py      # Patient CRUD & vital validation tests
├── .env.example              # Template configuration
├── requirements.txt          # Python dependencies
├── seed.py                   # Synthetic baseline seeding script
└── README.md                 # This file
```

---

## Exact Windows Terminal Commands

To run the complete demo on Windows, open **two separate terminal windows** (PowerShell or Command Prompt).

### Terminal 1: Python Backend (Port 8000)

```powershell
# 1. Navigate to the project backend folder
cd backend

# 2. Create a Python virtual environment (named venv)
python -m venv venv

# 3. Activate the virtual environment
# In PowerShell:
.\venv\Scripts\Activate.ps1
# (Or in standard Command Prompt cmd.exe):
# .\venv\Scripts\activate.bat

# 4. Install the required dependencies
pip install -r requirements.txt

# 5. Copy environment template to .env
copy .env.example .env

# 6. Seed the SQLite database with synthetic demo data
python seed.py

# 7. Start the FastAPI development server with hot-reload
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

* Backend API will be active at: `http://127.0.0.1:8000`
* **Interactive Swagger UI (API Docs)**: `http://127.0.0.1:8000/docs`
* **Health Check**: `http://127.0.0.1:8000/api/health`

### Terminal 2: React Frontend (Port 3000)

```powershell
# 1. Navigate to the root directory
cd ..

# 2. Install frontend dependencies (if not already installed)
npm install

# 3. Start the Vite development server
npm run dev
```

* Frontend will open at: `http://localhost:3000`

---

## Running Backend Tests

In Terminal 1 (with virtual environment activated):

```powershell
pytest -v
```

---

## API Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Authenticate staff user and set 30-min `httpOnly` cookie |
| `POST` | `/api/auth/logout` | Clear session cookie and write logout audit event |
| `GET` | `/api/auth/me` | Return currently authenticated staff user |
| `POST` | `/api/auth/change-password` | Update current user's bcrypt password hash |
| `GET` | `/api/auth/demo-accounts` | Return seeded demo credentials (only when `DEMO_MODE=True`) |
| `GET` | `/api/health` | Service health status and database connectivity check |
| `GET` | `/api/patients` | List all synthetic patients with vitals and review status |
| `POST` | `/api/patients` | Register new synthetic patient with triage intake validation |
| `GET` | `/api/patients/{id}` | Detailed patient record with journey history |
| `GET` | `/api/beds` | List ward beds with operational status and equipment tags |
| `GET` | `/api/wards` | List wards, care levels, and specialties |
| `PATCH`| `/api/beds/{id}/status` | Update bed state (`Available`, `Cleaning`, `Occupied`, etc.) |
| `POST` | `/api/beds/{id}/reserve` | Reserve a bed for an incoming patient |
| `GET` | `/api/queues` | List queue items across OPD, Lab, and Admission streams |
| `POST` | `/api/queues` | Generate a new walk-in queue token |
| `POST` | `/api/queues/{id}/action` | Advance queue (`call_next`, `complete`, etc.) |
| `GET` | `/api/labs` | Track diagnostic samples across collection/processing/reporting |
| `PATCH`| `/api/labs/{id}/stage` | Advance specimen stage and log turnaround times |
| `GET` | `/api/partner-hospitals` | Regional hospital network bed availability & distances |
| `GET` | `/api/transfers` | Transfer requests and authorization states |
| `POST` | `/api/transfers` | Create a new inter-hospital transfer request |
| `PATCH`| `/api/transfers/{id}/status` | Authorize, accept, or decline a transfer request |
| `GET` | `/api/alerts` | Active operational alerts with severity tags |
| `POST` | `/api/alerts/{id}/acknowledge`| Acknowledge an active alert |
| `POST` | `/api/alerts/{id}/resolve`| Resolve an alert with notes |
| `GET` | `/api/audit-logs` | Immutable audit log of all system mutations (Admin only) |
| `GET` | `/api/inflow` | 24-hour historical patient arrivals, admissions, discharges |
| `GET` | `/api/forecast` | Synthetic predictive inflow points with confidence bands |

---

## Staff Authentication, Demo Accounts & Production SSO

> **Production Note**: In a live clinical deployment, password-based demo accounts are disabled (`DEMO_MODE=false`) and staff authentication would use the hospital's single sign-on (SSO, e.g., SAML 2.0 / OpenID Connect).

When `DEMO_MODE=true`, `python seed.py` seeds one synthetic staff account per role (passwords hashed with `bcrypt`, 30-minute `httpOnly` `SameSite` cookie tokens, 10-minute lockout after 5 failed attempts):

| Role | Email | Demo Password |
| :--- | :--- | :--- |
| Emergency Desk | `emergency.desk@aims.demo` | `Demo@Emergency1` |
| Doctor | `doctor@aims.demo` | `Demo@Doctor1` |
| Nurse | `nurse@aims.demo` | `Demo@Nurse1` |
| Bed Manager | `bed.manager@aims.demo` | `Demo@BedMgr1` |
| Lab Technician | `lab.tech@aims.demo` | `Demo@LabTech1` |
| Admin | `admin@aims.demo` | `Demo@Admin1` |

---

## Database Management & Reset

If you need to reset the database back to clean baseline data at any time:
```powershell
python seed.py
```
This drops the tables, recreates them, and re-seeds all synthetic records (including demo staff accounts only when `DEMO_MODE=true`).
