# Validation and runtime status

This is the current status record. Older score claims and blockers in prior audit documents describe earlier artifacts; use the model and report hashes below for the current run.

## Current model and submission

- Data: synthetic organizer pack; training rows through 2026-08-22; validation 2026-08-23 to 2026-08-29; test intake has 8,872 rows and no labels were read.
- Validation was scored once in this run by the organizer scoring implementation. Primary score: **0.571363**; strict emergency recall (explicit Level 1/2 only): **72.09%**; ABSTAIN-inclusive recall: **82.79%**; explicit Level 1/2 precision: **15.996%**.
- Other validation metrics: safety 0.464246; department accuracy 0.668252; red-flag micro-F1 0.604082; 37 missed emergencies; 276 ABSTAIN calls, including 99 truly unassessable and 177 assessable cases referred under the documented 5% training-OOF cap.
- The 99 Section 7 referrals matched the 99 unassessable validation labels (zero mismatch). ABSTAIN-inclusive recall must always be shown beside strict recall.
- The official loader accepted `submission/H1_predictions.csv`; the file has exactly 8,872 rows and its IDs match the organizer test intake in exact order. Portable model and submission SHA-256 values match the validation manifest.
- Validation predictions and their truth are saved as ID/label/output-only CSVs under `FULL_CODE/h1_triage/reports/`. They omit complaint text, vitals and names and allow a reviewer to rerun the official scorer.
- See [`H1_CURRENT_METRICS.md`](../h1_triage/reports/H1_CURRENT_METRICS.md), [`validation.json`](../h1_triage/reports/validation.json) and [`current_run_manifest.json`](../h1_triage/reports/current_run_manifest.json) for full metrics, runtime versions, split, hashes, policy and timing.

## Model path and leakage controls

- Submission and local API inference both use `FULL_CODE/h1_triage/predict_portable.py` with `FULL_CODE/h1_triage/models/portable/`.
- The portable model was fit on labeled training rows through 2026-08-22. The same frozen artifact generated the saved validation predictions and test CSV. The test intake was prediction-only.
- Red-flag text vocabularies are fitted separately inside each training OOF fold; the validation text does not fit vocabulary, rules, thresholds or model parameters.
- LightGBM uses fixed seed 1701, single-thread deterministic training; level OOF split seed is 7 and red-flag OOF split seed is 17. Exact runtime and code/data/model hashes are in the manifest.
- Older conflicting scores in `FULL_CODE/docs/reports/RESULTS_TABLE.md`, `FULL_CODE/docs/audit/` and previous `H1_RESULTS.md` history refer to earlier model paths. They are not current-score sources.

## Safety and API tests

- Python regression tests cover severe breathing difficulty, pesticide ingestion, unconsciousness, seizure, major bleeding, pregnancy danger signs, negated text and historical mentions.
- The HTTP test exercises the actual local `/api/triage` endpoint using the portable model and synthetic emergency/unassessable inputs; its result is reported after it runs.
- Critical vital rules remain explicit hard floors. Model output cannot lower a Section 8 urgency floor. Staff review/override and queue handoff remain manual.
- The web app and API handle synthetic examples only in this project. This software is not clinically validated and must not be used to make care decisions without a clinician.

## Clean install and checks

The model requirements now match the environment that generated the current portable artifact. The API requires the additional packages in `FULL_CODE/backend/requirements.txt`. A clean install is VERIFIED only if a new virtual environment can install those files and the API scenario test passes.

The browser workflow, hosted deployment, real hospital use, and actual external map routing are not verified by a unit test. Mark them UNVERIFIED until manually launched and clicked on the target machine. No phone or live-location test was performed in this report.

## Final team archive

`FULL_CODE/h1_triage/package_team.py` creates a ZIP containing root `README.md`, root `.gitignore`, `FULL_CODE/` and `submission/H1_predictions.csv`. It verifies the official loader, exact test-ID order, validation pair alignment, and model/submission hashes; excludes `.git`, data packs, environment files, local databases, caches and unused legacy `FULL_CODE/web/model_artifacts/`. The archive has not been uploaded to the organizer portal; upload is a separate manual step.
