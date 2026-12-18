# Phase 2 — Official-format compliance matrix

**FACT:** Checks ran against the checked-out worktree on 2026-12-18. L/S statuses below reflect `FULL_CODE/h1_triage/tools/preflight.py` output; R and D are manual/static checks with unexecuted items explicitly marked.

## Layout and submission

| ID | Status | Evidence | Exact fix |
|---|---|---|---|
| L1 | FAIL | `git ls-tree HEAD` has 12 top-level entries, including `.agents`, `.kiro`, `.vscode`, `AGENTS.md`, `docs`, `reports`, `scripts`, `src`. | Make a dedicated challenge package clone/tree with only allowed roots; preserve staff app source under `FULL_CODE/`. |
| L2 | PASS | `git ls-files submission/H1_predictions.csv` returns the path. | None. |
| L3 | PASS | `git check-ignore` returns no ignore match for prediction. | None. |
| L4 | FAIL | `.gitignore` semantically ignores data, `.env*`, `.venv/`, `node_modules/`; required `models/` entry absent. | Add explicit model ignore rule in approved fix phase. |
| L5 | FAIL | Tracked executable code exists under `scripts/` outside `FULL_CODE/`. | Relocate the competition-relevant scripts into `FULL_CODE/` and update README only after approval. |
| L6 | FAIL | Tracked `FULL_CODE/web/.env.example`; history has a 59,777,849-byte model, organizer data, and two redacted Google-key-shaped hits. Current scanner passes. `.env.local` values not read. | Review/rotate historical credential if real, sanitize history only with explicit approval; ensure clean submission history/package excludes forbidden paths. |
| L7 | PASS | Root `README.md` is project-authored. | Add reproducible runtime/model instructions (R2). |
| S1 | PASS | UTF-8 parse, no BOM, exact header. | None. |
| S2 | PASS | Exact five columns in required order. | None. |
| S3 | PASS | 8,872 rows, no duplicates, no missing/extra/empty IDs. | None. |
| S4 | PASS | Values only `1`–`5` or `ABSTAIN`. | None. |
| S5 | PASS | All non-abstain departments valid; abstain department empty; no stray whitespace. | None. |
| S6 | PASS | All red flags are unique allowed semicolon-separated codes. | None. |
| S7 | PASS | Nonempty confidence values parse finite and lie in [0,1]. | None. |
| S8 | PASS | Organizer `load_submission()` accepts current CSV. | None. |
| S9 | PASS | Official scorer executed on saved M1 validation predictions/truth; no warning. | Re-run against the reproducible repaired final pipeline after approval. |
| S10 | PASS | Distribution measured: abstain 20.30%, explicit levels 1–2 11.17%, empty flags 96.44%; department histogram in preflight output. Evaluator defines no “extreme” cutoffs. | Explain observed abstain behavior and validate against labels; no arbitrary distribution threshold. |

## Reproducibility

| ID | Status | Evidence | Exact fix |
|---|---|---|---|
| R1 | NOT RUN | No clean clone install/run was attempted; current artifact cannot load with available runtime. | After approval, run in temp clone using only README commands. |
| R2 | PARTIAL | README has setup/data placement but no pinned Python/Node versions and exact model download/regeneration runtime. | Document tested Python/Node versions, model build and inference commands, data placement, known limits. |
| R3 | NOT RUN | Current API artifact load fails before generating predictions; no deterministic output comparison. | Verify row set and output hashes in clean clone after artifact/runtime repair. |
| R4 | PARTIAL | Some seeds are set in training code; no single documented seed inventory verified across CV/vectorizer/calibration. | Enumerate and set every stochastic seed; prove repeatability. |
| R5 | PARTIAL | No absolute path evidence found in sampled entrypoints; runtime requires local model artifacts and configured external services. Full fresh-clone proof absent. | Remove hidden local prerequisites; inference should require no network and derive paths from project root. |
| R6 | FAIL | Training requirements are lower-bound/unpinned; current Python is 3.13.17, web artifact pin says sklearn 1.6.1 but available env has sklearn 1.10.0 and fails deserialization. | Pin and test one supported Python runtime and lock exact training/API dependencies. |
| R7 | NOT RUN | No end-to-end timing or peak memory measurement for final inference/training. | Measure reproducible clean run after model is loadable. |

## Mandatory demo

| ID | Status | Evidence | Exact fix |
|---|---|---|---|
| D1 | PARTIAL | Active triage UI renders Section 8 fired rule IDs; live interaction was not browser-tested. | Demonstrate rules on live entered vital values and record fired IDs. |
| D2 | PARTIAL | Metrics page has strict and ABSTAIN-inclusive recall fields but reads a saved `/validation.json`; current payload is stale M1. | Recompute from the same final model/validation artifact and visually label strict versus scorer recall. |
| D3 | FAIL | Submission generation uses Python API artifacts; active demo invokes TypeScript rule engine plus an advanced inference path. Exact visit-level parity unverified; artifacts fail local Python load. | One shared inference implementation; compare demo and candidate submission for matching IDs. |
| D4 | FAIL | Stretch goal not found as implemented/documented in checked paths. | Mark explicitly absent or implement wait-time analysis from arrival log (optional). |
| D5 | PARTIAL | UI presents staff-assisted workflow and escalation, but API outage behavior and clinician override with reason were not verified. | Show explicit nurse review/override audit path and fail-safe API outage behavior. |

## Preflight output

**FACT:** Executed command: `python FULL_CODE/h1_triage/tools/preflight.py`. Output:

```text
FAIL L1: tracked top-level entries=['.agents', '.gitignore', '.kiro', '.vscode', 'AGENTS.md', 'FULL_CODE', 'README.md', 'docs', 'reports', 'scripts', 'src', 'submission']; allowed=['.gitignore', 'FULL_CODE', 'LICENSE', 'README.md', 'submission']
PASS L2: submission prediction is tracked
PASS L3: .gitignore does not exclude submission/H1_predictions.csv
FAIL L4: missing required ignore entries=['models/']
FAIL L5: code paths outside FULL_CODE=['scripts/cost_breakdown.py', 'scripts/m5_abstain.py', 'scripts/m6_emergency_model.py', 'scripts/m7_operating_curve.py', 'scripts/m8_department_model.py', 'scripts/make_zip.ps1', 'scripts/reproduce.py']
FAIL L6: tracked env paths=['FULL_CODE/web/.env.example']; tracked data/ paths=False; large current files=[]; historical large paths=[{'bytes': 59777849, 'path': 'FULL_CODE/h1_triage/models/h1_bundle.pkl'}]; historical dataset/model paths=['FULL_CODE/h1_triage/models/h1_bundle.pkl', 'H1_OPD_Triage_Assistant/data/arrival_log.csv', 'H1_OPD_Triage_Assistant/data/departments.csv', 'H1_OPD_Triage_Assistant/data/intake_test.csv', 'H1_OPD_Triage_Assistant/data/intake_train.csv', 'H1_OPD_Triage_Assistant/data/red_flag_codes.csv', 'H1_OPD_Triage_Assistant/data/train_labels.csv']; current secret scan=PASS; history secret scan=FAIL (2 key-shaped finding(s)); history inventory=PASS
PASS L7: root README is project-authored
PASS S1: UTF-8 CSV parsed; BOM=absent; header=['visit_id', 'triage_level', 'department', 'red_flags', 'confidence']
PASS S2: columns=['visit_id', 'triage_level', 'department', 'red_flags', 'confidence']
PASS S3: rows=8872/8872; duplicates=0; missing=0; extras=0; empty_ids=0
PASS S4: invalid values=[]; counts={'4': 4078, 'ABSTAIN': 1801, '3': 1075, '2': 976, '5': 927, '1': 15}
PASS S5: invalid departments=0; ABSTAIN with department=0
PASS S6: invalid red-flag rows=0; allowed codes=30
PASS S7: invalid nonempty confidence cells=0
PASS S8: organizer loader accepted submission
PASS S9: official scorer ran on saved M1 validation predictions/truth; not the hidden test
PASS S10: measured distribution={"abstain_share": 0.202998, "department_histogram": {"": 1801, "Cardiology": 6, "Dental": 227, "Dermatology": 203, "ENT": 205, "Emergency/Casualty": 831, "General Medicine": 3694, "General Surgery": 451, "Obstetrics & Gynaecology": 283, "Ophthalmology": 176, "Orthopaedics": 336, "Paediatrics": 424, "Psychiatry": 37, "Pulmonology/Chest & TB": 198}, "empty_red_flags_share": 0.964382, "level_1_2_share": 0.1117}; no organizer threshold is defined for 'extreme'
PREFLIGHT FAIL: 4 failed check(s); checks may still be incomplete if source files are missing
```
