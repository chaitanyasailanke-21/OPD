# Arundathi Institute of Medical Sciences & Hospital (AIMS)

Emergency coordination and clinical operations platform for hospital staff (prototype demonstration with 100% synthetic data).

## Staff Authentication & Roles

Staff routes (`/staff/*`) require authentication via `httpOnly`, `SameSite` session cookies (`30`-minute short-lived access tokens) and enforce role-based access control (`require_role(...)` on the FastAPI backend and `ProtectedRoute` + scoped navigation on the frontend).

- **Account lockout**: Accounts are locked for **10 minutes** after **5** consecutive failed login attempts.
- **Idle session timeout**: Active staff sessions warn after 14 minutes of inactivity with a **60-second countdown** before automatically signing out at **15 minutes**.
- **Audit logging**: Login successes, failed login attempts, lockouts, password changes, and logouts are written to the audit log.
- **Production SSO**: Password-based accounts seeded below are for **demo mode only**. Production deployments would use the hospital's single sign-on (SSO, such as SAML 2.0 or OpenID Connect) with `DEMO_MODE=false`.

### Demo Staff Accounts (`DEMO_MODE=true` only)

When `DEMO_MODE` is enabled, one synthetic account per staff role is seeded and displayed on `/staff/login`. Set `DEMO_MODE=false` to disable seeding and hide demo credentials on the login page.

| Role | Email | Demo Password | Scoped Access |
| :--- | :--- | :--- | :--- |
| `Emergency Desk` | `emergency.desk@aims.demo` | `Demo@Emergency1` | Overview, Patients, Triage, Queues, Transfers, Alerts |
| `Doctor` | `doctor@aims.demo` | `Demo@Doctor1` | Clinical Operations, Beds, Labs, Transfers, Analytics |
| `Nurse` | `nurse@aims.demo` | `Demo@Nurse1` | Clinical Operations, Beds, Labs, Transfers, Alerts |
| `Bed Manager` | `bed.manager@aims.demo` | `Demo@BedMgr1` | Overview, Bed Board, Bed Finder, Partners, Transfers, Alerts, Analytics |
| `Lab Technician` | `lab.tech@aims.demo` | `Demo@LabTech1` | Queues, Lab Workflow, Alerts |
| `Admin` | `admin@aims.demo` | `Demo@Admin1` | Full Access including Audit Log & Settings |

## Running Locally

### Frontend (Port 3000)

```bash
npm install
npm run dev
npm run lint
npm run build
npx tsx --test src/services/*.test.ts
```

### Backend (Port 8000)

```bash
cd backend
pip install -r requirements.txt
python seed.py
pytest -v
uvicorn app.main:app --reload --port 8000
```


## Diagnostic Assistant (Sytora Integration)

AIMS integrates the Sytora symptom-disease classification system to provide AI-powered diagnostic predictions alongside emergency triage.

### UMLS License Requirement

**IMPORTANT:** The diagnostic assistant uses medical knowledge from the **Unified Medical Language System (UMLS)** Metathesaurus.

- ✅ **UMLS license is FREE** for research and clinical use
- 🔗 **Obtain your license at:** https://uts.nlm.nih.gov/uts/
- 📋 **License agreement:** Required before using UMLS data
- 🚫 **UMLS data NOT included** in this repository (must be downloaded separately)

### Data Conversion

After obtaining your UMLS license and downloading Sytora dataset:

```bash
cd backend
python scripts/convert_sytora_to_sqlite.py ./path/to/sytora_data
```

**Expected files:**
- `diseases.csv` - Disease entities with CUI codes
- `symptoms.csv` - Symptom entities with CUI codes  
- `disease_symptoms.csv` - Disease-symptom associations
- `cui2vec.txt` - CUI2Vec embeddings (optional, 108MB)

**Output:**
- SQLite database: `diseases`, `symptoms`, `disease_symptoms` tables
- Embedding file: `backend/data/cui2vec_embeddings.bin` (if cui2vec.txt provided)

### API Endpoints

- `POST /api/diagnostic/predict` - Generate disease predictions from symptom CUIs
- `GET /api/diagnostic/predictions/{patient_id}` - Retrieve stored predictions

### Frontend Integration

Diagnostic predictions appear automatically in the Patient Drawer after triage, displaying:
- Top 5 diseases ranked by confidence score
- Color-coded confidence levels (high ≥50%, medium ≥30%, low ≥15%)
- Advisory disclaimer emphasizing clinical judgment
- UMLS CUI codes for reference

### Configuration

Environment variables in `backend/.env`:

```env
DIAGNOSTIC_ENABLED=true
CUI2VEC_PATH=data/cui2vec_embeddings.bin
PREDICTION_TIMEOUT_SECONDS=2
CONFIDENCE_THRESHOLD=15.0
MAX_PREDICTIONS=5
```
