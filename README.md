# OPD Triage Assistant

An emergency coordination prototype with a locally run H1 triage pipeline and a staff-facing web interface. The project is clinician-assisting decision support; clinicians remain responsible for assessment and care. All examples and shipped replay records are synthetic. Do not enter real patient information.

## H1 validation

The model was trained on visits dated 2026-08-03 through 2026-08-22 and evaluated with the official `evaluate.py` pipeline on the untouched 2026-08-23 through 2026-08-29 holdout (5,533 visits).

| Measure | Holdout result |
|---|---:|
| Primary score | 0.5706 |
| Emergency recall | 0.9116 (196/215) |
| Normalised safety | 0.4284 |
| Department accuracy | 0.6813 |
| Red-flag micro-F1 | 0.6311 |

The predicted Level 1–2 share is 11.24%, compared with 3.89% true emergencies. This remains substantial over-triage; validation over-triage cost is 2,115.0. The holdout includes 19 missed emergencies, and multiple age/sex/language subgroups have recall gaps greater than 0.05 from the best group. Estimated emergency median wait is 21.23 minutes under FCFS and 0.33 minutes under predicted-level priority; a 0.27-minute true-label scenario is an oracle upper bound. See [`FULL_CODE/web/docs/H1_RESULTS.md`](FULL_CODE/web/docs/H1_RESULTS.md) for the full cost breakdown, fairness results, limitations and wait assumptions. Historical training scores are explicitly labelled in-sample and are not a generalisation estimate.

## Python pipeline

The `data/` directory is intentionally absent from the package and Git. Obtain the approved synthetic H1 data pack and place the required files in `data/`: `intake_train.csv`, `train_labels.csv`, `intake_test.csv`, and optionally `arrival_log.csv`. Never add data CSVs or trained model files to Git.

From the repository root:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r FULL_CODE/h1_triage/requirements.txt
cd FULL_CODE
python -m h1_triage.honest_eval
python -m h1_triage.wait_analysis
```

`honest_eval` performs the documented date split, calibrates and tunes red-flag thresholds from training-only out-of-fold predictions, reports the untouched validation week with the official scorer, retrains the final bundle on all training rows, regenerates `submission/H1_predictions.csv`, and runs the format check. It writes temporary `valid_predictions.csv`, `valid_truth.csv`, and score files at the repository root; these are ignored and excluded from packaging. `wait_analysis` consumes the temporary validation predictions and writes the reported wait estimates.

To rerun only the official validation scorer after `honest_eval`:

```bash
python -m h1_triage.evaluate --submission ../valid_predictions.csv --truth ../valid_truth.csv
```

Do not evaluate the test submission against `train_labels.csv`; their visit IDs belong to different splits. The separately documented `train.py` and `predict.py` commands are lower-level tools and do not reproduce the published holdout score by themselves. The final format check is also documented in [`FULL_CODE/h1_triage/README.md`](FULL_CODE/h1_triage/README.md).

## Web app

After the web app is at `FULL_CODE/web/`:

```bash
cd FULL_CODE/web
npm ci
```

Copy `FULL_CODE/web/.env.example` to `FULL_CODE/web/.env.local` and fill `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_HOSPITAL_LAT`, and `VITE_HOSPITAL_LNG`. Set up the Supabase schema and two owner-provisioned staff accounts using [`FULL_CODE/web/docs/SUPABASE_SETUP.md`](FULL_CODE/web/docs/SUPABASE_SETUP.md). Do not put passwords or service-role keys in `VITE_` variables. Then run:

```bash
npm run dev
npm run lint
npm test
npm run build
```

The Python training pipeline is local-only. Hosting and live Auth/Realtime verification instructions are in [`FULL_CODE/web/docs/DEPLOYMENT.md`](FULL_CODE/web/docs/DEPLOYMENT.md); those steps require owner-controlled GitHub, Vercel and Supabase accounts.

## Clinical and security limits

- Section 8 vital rules are hard escalation floors; model output cannot lower urgency.
- The project is a prototype and has not had an independent security audit, clinical safety validation or privacy assessment.
- The 416-entry condition catalog needs review by a qualified doctor before clinical use.
- There is no offline clinical write queue or PWA mode. Reconnect before staff data changes.
- Public arrivals are self-reported and unverified. No patient phone number is collected. For life-threatening emergencies, call 108 or 112 first.

Read [`FULL_CODE/web/docs/DECISIONS.md`](FULL_CODE/web/docs/DECISIONS.md), [`FULL_CODE/web/docs/SECURITY.md`](FULL_CODE/web/docs/SECURITY.md), [`FULL_CODE/web/docs/CATALOG_REVIEW.md`](FULL_CODE/web/docs/CATALOG_REVIEW.md), [`FULL_CODE/web/docs/DESIGN_SYSTEM.md`](FULL_CODE/web/docs/DESIGN_SYSTEM.md), and [`FULL_CODE/web/docs/ATTRIBUTIONS.md`](FULL_CODE/web/docs/ATTRIBUTIONS.md).

## AI tools and attributions

Kiro and Codex were used for implementation assistance; Google AI Studio and Gemini are listed as development tools for optional symptom tagging. AI output is not a clinical decision. Project data and rubric attributions are in [`FULL_CODE/web/docs/ATTRIBUTIONS.md`](FULL_CODE/web/docs/ATTRIBUTIONS.md).
