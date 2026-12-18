# Chandrapuri Hospital Triage

This project contains an H1 triage submission and a hospital staff demo. The model suggests urgency, department and red flags from an intake. A nurse or clinician makes every care decision.

**Team:** ZE26H31\
**Use case:** H1 — OPD Triage Assistant\
**Required archive name:** `ZE26H31_H1.zip`

## Challenge entry

The organizer asks for one zip named `<teamID>_H1.zip`. It must include three required parts: this `README.md`, `submission/H1_predictions.csv`, and the complete `FULL_CODE/` folder. Keep `.gitignore` at the root too. The CSV is already committed; do not substitute a validation file for it.

The time split is fixed by the data pack: labelled training visits are 2026-08-03 to 2026-08-29; hidden test visits are 2026-08-30 to 2026-09-09. Do not use hidden test labels or tune on test rows. The scorer weights safety 60%, emergency recall 20%, department accuracy 10%, and red-flag F1 10%. It penalizes a missed emergency much more than over-triage.

The CSV must have these columns: `visit_id`, `triage_level`, `department`, `red_flags`, `confidence`. It needs one unique row per test visit. Levels are 1–5 or `ABSTAIN`; department is one of the 13 official names and may be blank only for ABSTAIN. Red flags are official `RF_` codes separated by semicolons. Confidence is between 0 and 1.

Check the output format with the official loader from the repository root:

```powershell
python -c "from FULL_CODE.h1_triage.official_evaluate import load_submission; print(load_submission('submission/H1_predictions.csv').shape)"
```

Do not score against hidden test labels. Use only the organizer’s allowed development/validation procedure. Current model provenance and conflicting historical validation reports are documented in `FULL_CODE/h1_triage/MODEL_PROVENANCE.md`; do not quote a score until those reports have been reconciled.

## Rebuild the local triage model

The model bundle is intentionally not part of the source package. The local API returns an explicit “model unavailable” response until the portable model exists. Copy the organizer-provided H1 data pack into the local, git-ignored `data/` directory, including `intake_train.csv`, `train_labels.csv`, `intake_test.csv`, `departments.csv`, and `red_flag_codes.csv`, then build the portable model:

```powershell
python -m venv .venv-h1
.\.venv-h1\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r FULL_CODE/h1_triage/requirements.txt
python -m FULL_CODE.h1_triage.train_portable --data-dir data
```

This writes portable model artifacts under `FULL_CODE/h1_triage/models/portable/` and candidate predictions under `submission_candidate/`. It does not replace the committed submission. Training is CPU intensive; do it before the demo. Never use hidden test labels.

## Run the staff demo on Windows

Use Python 3.13 and Node.js 22 or newer. From a fresh clone, first run `npm ci` once; then the local launcher installs the Python API dependencies into the per-user app-data environment, initializes SQLite, starts FastAPI, and serves Vite:

```powershell
cd FULL_CODE/web
npm ci
cd ../..
./FULL_CODE/run-local.ps1
```

The browser app, FastAPI service, model inference, and SQLite database run on this computer. The SQLite file is stored at `%LOCALAPPDATA%\ChandrapuriHospital\hospital.db`. The model must be built first using the previous section. The local web server binds to loopback; it is not reachable from outside this computer. The app currently has no required `.env` variables. Keep organizer data under the repository’s git-ignored `data/` folder; do not include it in the ZIP.

To create or reset local staff accounts, use a second PowerShell window at the project root:

```powershell
& "$env:LOCALAPPDATA\ChandrapuriHospital\python\Scripts\python.exe" -m FULL_CODE.backend.seed_staff
```

For detailed model training/reproduction instructions and limitations, see `FULL_CODE/h1_triage/README.md`. The prediction generator writes to a candidate path; check its command options before running so the committed submission stays unchanged.

## Build the required ZIP from a fresh clone

Commit and push the reviewed submission to `main` first. Then run the packager from the repository root; it clones `main`, stages only `README.md`, `.gitignore`, `FULL_CODE/`, and the required prediction file, and creates the correctly named archive:

```powershell
.\FULL_CODE\web\scripts\package_submission.ps1 `
  -RepositoryUrl "https://github.com/chaitanyasailanke-21/OPD.git" `
  -TeamId "ZE26H31" `
  -Branch "main"
```

The archive is `ZE26H31_H1.zip`. Review the printed file list before submitting. It excludes datasets, environment files, installed dependencies, build outputs, model artifacts, and scratch reports. Do not submit the archive until the fresh-clone and format checks pass.

## Tests

```powershell
cd FULL_CODE/web
npm run lint
npm test
npm run build
cd ../..
python -m pytest FULL_CODE/h1_triage/tests
```

The web checks cover TypeScript, unit tests and the production bundle. Python tests require the packages in `FULL_CODE/h1_triage/requirements.txt` and `pytest`.

To prepare the Python checks in a clean environment, install the H1 packages and pytest first:

```powershell
python -m pip install -r FULL_CODE/h1_triage/requirements.txt
python -m pip install pytest
```

The full training, candidate prediction and evaluation notes are in `FULL_CODE/h1_triage/README.md`. Training and prediction use organizer data from `data/`; generated predictions go to `submission_candidate/` so they do not silently replace the committed entry.

## How the code is organized

- `FULL_CODE/web/`: React and TypeScript user interface.
- `FULL_CODE/backend/`: local FastAPI service and SQLite schema.
- `FULL_CODE/h1_triage/`: Python training, inference and evaluation code for the challenge.
- `submission/H1_predictions.csv`: the challenge output.

The app sends local intake to the local API, stores visits on the same computer, and runs the triage model locally. Public arrival forms are for synthetic demonstration only. See [`FULL_CODE/docs/project/EVALUATION_READINESS.md`](FULL_CODE/docs/project/EVALUATION_READINESS.md) for the page map and final checklist.

H1 model setup, the fixed time split, local prediction flow and score limitations are described in [`FULL_CODE/web/docs/H1_TRIAGE_INTEGRATION.md`](FULL_CODE/web/docs/H1_TRIAGE_INTEGRATION.md).

## Tools, code and credits

The project uses TypeScript, Python, SQLite and CSS/Tailwind. Coding and review assistance included Codex, Kiro, Kilo AI and Claude. The H1 data pack, primer, official evaluator and department/red-flag lists came from the organizers. Third-party libraries and assets are listed in `FULL_CODE/web/docs/ATTRIBUTIONS.md` and retain their own licenses.

Only code written for this hackathon, declared open-source libraries/templates, and declared AI assistance should be included in the final entry. Do not include code copied from another team or application code from an earlier project. Confirm this declaration against your team’s actual contributions before submitting.

## Limits

This is a synthetic-data prototype, not a clinically validated product. It has no independent clinical or security audit. Do not enter real patient information or use its output to make care decisions. The local database is not shared across computers. Road routing and live traffic are not configured; map tiles may need internet access. In a life-threatening emergency, call 108 or 112 first.
