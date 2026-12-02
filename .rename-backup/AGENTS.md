# AGENTS.md — Arundhathi Institute of Medical Sciences & Hospital

> This file is the single source of truth for every AI tool (Kiro, Copilot, Cursor, etc.) working in this repository.
> An identical copy lives at `.kiro/steering/project.md`.

---

## Project Context

**Arundhathi Institute of Medical Sciences & Hospital (AIMS)** is an emergency coordination and
hospital operations platform for clinical staff. It is a *hospital product only* — not the medical
college website. The official hospital website is <https://www.aims.ac.in> (spelling: "Arundathi").

The frontend is **React 19 + TypeScript + Vite + Tailwind CSS v4** using `lucide-react` and
`motion` for animation. Global state lives in `src/context/HospitalContext.tsx`. The backend is
**FastAPI + SQLAlchemy + SQLite**.

---

## Folder Map

```
arundhathi-hospital-main/
├── AGENTS.md                        ← this file
├── .kiro/
│   └── steering/
│       └── project.md               ← identical copy of this file
├── .env.example                     ← root-level env template (never commit real .env)
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
│
├── public/                          ← static assets served as-is
│
├── src/
│   ├── App.tsx                      ← router / layout root
│   ├── main.tsx                     ← Vite entry point
│   ├── index.css                    ← Tailwind base imports
│   ├── assets/                      ← images, fonts
│   ├── context/
│   │   └── HospitalContext.tsx      ← shared app state
│   ├── data/
│   │   └── mockData.ts              ← DEMO DATA only (fictional names)
│   ├── types/
│   │   └── index.ts                 ← all TypeScript types / interfaces
│   ├── services/
│   │   ├── apiClient.ts             ← Axios/fetch wrapper
│   │   ├── bedService.ts            ← bed availability logic
│   │   ├── bedService.test.ts
│   │   ├── hospitalLogic.ts         ← shared clinical-flow helpers
│   │   ├── hospitalLogic.test.ts
│   │   ├── patientService.ts
│   │   ├── patientService.test.ts
│   │   ├── queueService.ts
│   │   └── queueService.test.ts
│   └── components/
│       ├── brand/                   ← brand identity components
│       │   ├── Intro.tsx
│       │   └── Logo.tsx
│       ├── common/                  ← shared UI primitives
│       │   ├── ConfirmationModal.tsx
│       │   ├── DisclaimerBanner.tsx
│       │   ├── Header.tsx
│       │   ├── PatientDrawer.tsx
│       │   ├── Sidebar.tsx
│       │   └── ToastContainer.tsx
│       ├── charts/                  ← reusable chart components
│       └── views/                   ← one file per staff view (14 total)
│           ├── AlertsPage.tsx
│           ├── AnalyticsPage.tsx
│           ├── AuditLogPage.tsx
│           ├── BedBoardPage.tsx
│           ├── BedFinderPage.tsx
│           ├── LabWorkflowPage.tsx
│           ├── OverviewPage.tsx
│           ├── PartnerHospitalsPage.tsx
│           ├── PatientsPage.tsx
│           ├── QueuesPage.tsx
│           ├── SettingsPage.tsx
│           ├── TransfersPage.tsx
│           ├── TriagePage.tsx
│           └── WaitingDisplayPage.tsx
│
└── backend/
    ├── .env.example                 ← backend env template
    ├── requirements.txt
    ├── seed.py                      ← populates DB with demo data
    ├── tests/
    │   ├── conftest.py
    │   ├── test_health.py
    │   └── test_patients.py
    └── app/
        ├── main.py                  ← FastAPI application factory
        ├── config.py
        ├── database.py              ← SQLAlchemy engine / session
        ├── api/                     ← route handlers
        │   ├── api.py               ← router aggregator
        │   ├── alerts.py
        │   ├── audit.py
        │   ├── beds.py
        │   ├── health.py
        │   ├── inflow.py
        │   ├── labs.py
        │   ├── patients.py
        │   ├── queues.py
        │   └── transfers.py
        ├── models/                  ← SQLAlchemy ORM models
        │   ├── __init__.py
        │   ├── alert.py
        │   ├── audit.py
        │   ├── bed.py
        │   ├── inflow.py
        │   ├── lab.py
        │   ├── patient.py
        │   ├── queue.py
        │   ├── transfer.py
        │   └── triage.py
        └── schemas/                 ← Pydantic request/response schemas
            ├── __init__.py
            ├── alert.py
            ├── audit.py
            ├── bed.py
            ├── common.py
            ├── inflow.py
            ├── lab.py
            ├── patient.py
            ├── queue.py
            ├── transfer.py
            └── triage.py
```

---

## How to Run

### Frontend

```bash
npm install
npm run dev        # development server (Vite HMR)
npm run lint       # ESLint check
npm run build      # production build
```

### Backend

```bash
cd backend
python -m venv .venv
# Windows:   .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python seed.py                                      # seed demo data
uvicorn app.main:app --reload --port 8000           # dev server → http://localhost:8000
```

---

## Active Branch

```
redesign/v3
```

All work for the current redesign cycle happens on this branch. Never push directly to `main`.

---

## Commit Message Style

| Prefix | Use for |
|-----------|----------------------------------------------|
| `feat:` | New feature or user-facing behaviour |
| `fix:` | Bug fix |
| `chore:` | Build, tooling, deps, config, docs |
| `refactor:` | Code restructure with no behaviour change |

Examples:
```
feat: add dark-mode toggle to Header
fix: correct bed-count off-by-one in bedService
chore: update Tailwind to v4.1
refactor: extract PatientCard into common/
```

---

## Rules for All AI Tools

1. **Keep the services layer, types and backend.** Refactor only what the current task requires.
2. **All people, ambulances and partner hospitals are DEMO DATA.** Never use real brand names for
   fictional partners, patients, or vehicles.
3. **AI and self-reported severity are advisory only.** Qualified staff make all clinical decisions.
   Never autonomously admit, discharge, transfer, or delay care.
4. **Never put secrets in frontend code or commit `.env` files.**
5. **Work on ONE task at a time.** Explain the files you plan to change first, run lint and build,
   and do not claim a check passed unless you actually ran it.
6. **Accessibility & responsiveness.** Support light and dark mode, keyboard navigation, mobile
   screens (`≥ 320 px`), and `prefers-reduced-motion`.
