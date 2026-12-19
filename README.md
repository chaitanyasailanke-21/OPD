# OPD Triage Assistant

**Zenith 2K26 · Use case H1**

This project combines an H1 triage submission with a local hospital staff app. The app helps staff record an intake, view a triage suggestion, manage the visit queue and beds, and keep local visit and exit logs.

> The project uses synthetic hackathon data. It is a prototype, not clinically validated. A qualified clinician makes every care decision. Do not use it for real patients.

## What it does

- Collects patient age, sex, pregnancy status, symptoms, history, medicines and vital signs.
- Shows a suggested triage level, department, red flags and reasons when the local H1 model is available.
- Applies visible vital-sign safety rules and sends unassessable or unavailable cases for nurse review.
- Lets staff manage queues, doctor availability, beds, ambulance trip records, transfers, patients and logs.
- Includes a validated 8,872-row `submission/H1_predictions.csv` and the portable model used to generate it.

The app's triage model is advisory. It cannot diagnose or independently admit, discharge, transfer or delay care.

## How the project is organized

```text
FULL_CODE/web/       React and TypeScript staff app
FULL_CODE/backend/   Local FastAPI service and SQLite database setup
FULL_CODE/h1_triage/ Python H1 training, inference and evaluation code
submission/          H1 predictions submission directory
```

The browser talks to FastAPI on this computer. FastAPI stores operational records in SQLite at:

```text
%LOCALAPPDATA%\ChandrapuriHospital\hospital.db
```

The local workflow does not use Supabase or send complaint text to an external AI service. The app can show map tiles when internet access is available, but local road routing and live traffic estimates are not configured.

## Run the staff app on Windows

Supported and observed local toolchain: Python 3.13.17 and Node.js 24.18.0 with npm 12.2.2. Install those versions (or newer compatible patch releases), then extract the organizer-provided `H1_OPD_Triage_Assistant.zip`. The archive contains synthetic data and the organizer evaluator; keep it out of Git. From the project root, for example:

```powershell
Expand-Archive "$env:USERPROFILE\Downloads\H1_OPD_Triage_Assistant.zip" -DestinationPath .\challenge-pack -Force
$packRoot = (Resolve-Path .\challenge-pack\H1_OPD_Triage_Assistant).Path
$dataDir = Join-Path $packRoot 'data'
```

The extracted data folder must contain `intake_train.csv`, `train_labels.csv`, `intake_test.csv`, `departments.csv`, and `red_flag_codes.csv`. If the archive extracts to a differently named top-level directory, set `$dataDir` to that directory's `data` folder.

Install the pinned model dependencies into the Python environment used by the local API, train the portable model, and create the candidate CSV. The train command also writes a chronological validation prediction/report in the project root; do this in a clean working copy if you need to preserve earlier report artifacts.

```powershell
python -m venv .venv-h1
.\.venv-h1\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r FULL_CODE\backend\requirements.txt
python -m FULL_CODE.h1_triage.train_portable --data-dir $dataDir
```

The portable model files are under `FULL_CODE/h1_triage/models/portable/`. Training uses only labeled training visits; the test intake is prediction-only. It writes a candidate and, when explicitly requested, updates `submission/H1_predictions.csv`.

For a clean candidate format check, run from the project root:

```powershell
python -c "from FULL_CODE.h1_triage.official_evaluate import load_submission; print(load_submission('submission_candidate/H1_predictions_candidate.csv').shape)"
```

To validate the chronological prediction produced by training, use the official `evaluate.py` from the extracted organizer pack and the generated `valid_predictions.csv` / `valid_truth.csv` files:

```powershell
python (Join-Path $packRoot 'evaluate.py') --submission valid_predictions.csv --truth valid_truth.csv --out validation_candidate_report.json
```

Adjust the evaluator path to the actual extraction location. This is a labeled historical validation, not hidden-test performance and not clinical validation.

With the model present and the same Python environment active, start both local services from the project root:

```powershell
cd FULL_CODE/web
npm ci
cd ../..
./FULL_CODE/run-local.ps1
```

Open <http://127.0.0.1:3000>. The local API uses <http://127.0.0.1:8000>. The launcher initializes the SQLite database and starts both services. Press **Ctrl+C** to stop the frontend; the launcher stops its API process when it exits.

On the staff access page, choose **Continue as Nurse** or **Continue as Admin**. This passwordless role choice is for a synthetic local demo only. The app binds to this computer and is not configured as a shared hospital deployment.

### Triage model availability

The API loads portable artifacts from `FULL_CODE/h1_triage/models/portable/`. They are included in the generated team ZIP but are ignored by Git; a clean source clone must restore or retrain them before demoing the model. If they are absent or cannot load, the app clearly reports that the model is unavailable; that fallback is not a model prediction.

## Rebuild the model and predictions

Keep the organizer-provided synthetic data in the git-ignored `data/` folder. Training uses the labeled training files; the hidden test intake is for prediction only. Never use hidden test labels or put the data pack in Git.

Create a Python environment and install the pinned H1 requirements:

```powershell
python -m venv .venv-h1
.\.venv-h1\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r FULL_CODE/h1_triage/requirements.txt
```

Train the portable model, score the fixed validation window once, and create test predictions:

```powershell
python -m FULL_CODE.h1_triage.train_portable --data-dir data
```

The model is written to `FULL_CODE/h1_triage/models/portable/`; test predictions go to `submission_candidate/H1_predictions_candidate.csv`. The default leaves the tracked submission unchanged. To intentionally replace it after review, set `$env:H1_WRITE_SUBMISSION='1'` before running the command. The current committed candidate was generated with that explicit approval and passed the official loader and exact test-ID-order check.

`FULL_CODE/backend/requirements.txt` includes `FULL_CODE/web/requirements.txt`, which pins the H1 model dependencies. The launcher creates its own environment under `%LOCALAPPDATA%\ChandrapuriHospital\python`; it installs these same pinned runtime dependencies when creating that environment. The model directory itself is shared by the trainer and API.

## H1 submission

The required output file is `submission/H1_predictions.csv`. The expected columns are:

```text
visit_id,triage_level,department,red_flags,confidence
```

The official format loader is available in `FULL_CODE/h1_triage/official_evaluate.py`. For format checks, use the organizer's loader; do not score against hidden test labels. Candidate predictions are kept separate until reviewed and explicitly approved for submission.

The current validation score is tied to the portable model, submission, source files and synthetic data hashes in [`current_run_manifest.json`](FULL_CODE/h1_triage/reports/current_run_manifest.json). On the 2026-08-23 to 2026-08-29 time split, primary score was 0.571363; strict emergency recall was 72.1%, while recall counting ABSTAIN was 82.8%. Explicit Level 1/2 precision was 16.0%, so the model still over-refers many non-emergency cases. This is a retrospective validation result, not clinical validation. [`H1_CURRENT_METRICS.md`](FULL_CODE/h1_triage/reports/H1_CURRENT_METRICS.md) contains the full comparison and limitations; prior score files are historical.

See [`VALIDATION_AND_RUNTIME_STATUS.md`](FULL_CODE/docs/VALIDATION_AND_RUNTIME_STATUS.md) for current executed test results, blocked API/browser checks, and the validation-independence correction. The previously reported Aug 23–29 window has already been exposed in aggregate reports; Aug 27–29 cannot be presented as a fresh untouched holdout.

The organizer's scoring components are safety (60%), emergency recall (20%), department accuracy (10%) and red-flag F1 (10%). The scorer penalizes missed emergencies much more heavily than over-triage.

## Tests and checks

From `FULL_CODE/web/`:

```powershell
npm run lint
npm test
npm run build
```

From the repository root, after installing the H1 requirements:

```powershell
python -m pytest FULL_CODE/h1_triage/tests
```

These commands check code and test cases. They do not verify the app in a real hospital, the map's road routing, or clinical safety.

## Main staff pages

- **Triage:** enter an intake and review the recommendation.
- **Queue:** follow visits through the care stages and manage doctor capacity.
- **Bed Board / Bed Setup:** view beds, hold a free bed and manage ward inventory.
- **Ambulances:** create and view trip records. Road routes and live traffic estimates are unavailable.
- **Transfers:** record and review hospital transfer requests; a clinician decides whether to transfer.
- **Patients / Logs:** look up saved visits and review arrival and exit records.
- **Rules / Metrics / Analytics:** view rule guidance and available project summaries.
- **Audit Log / Settings:** staff administration pages with role restrictions.

The current route list is in [`App.tsx`](FULL_CODE/web/src/App.tsx). See [`EVALUATION_READINESS.md`](FULL_CODE/docs/project/EVALUATION_READINESS.md) for the broader page guide and demo checklist.

## Technology and credits

The project uses React, TypeScript, Vite, Tailwind CSS, Python, FastAPI, SQLAlchemy, SQLite, pandas, scikit-learn, LightGBM, Vitest and Leaflet.

Coding assistants used during development included Codex, Kiro, Kilo AI and Claude. The H1 data pack, triage primer, official scorer and department and red-flag lists come from the organizers. No external inspiration repository is documented in the attribution file; check and add any source or license details required by the team before submission.

## Limits

- Synthetic data only; no independent clinical validation or security audit has been completed.
- The app requires a clinician to review and decide. It is not for clinical use.
- The model-backed app requires local portable artifacts and matching Python packages. Missing artifacts result in the fallback described above.
- SQLite is on one computer; records are not synchronized to another device.
- Live road routing, traffic estimates and phone-based driver tracking are not configured for the loopback-only setup.
- Validation reports disagree and the submitted model artifact cannot be reproduced exactly from the current checkout. No validation score is claimed here.
- The passwordless Nurse/Admin role selector is for local synthetic demonstrations, not production security.

Use fictional data only. In an emergency, call 108 or 112.
