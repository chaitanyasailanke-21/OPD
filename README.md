# OPD Triage Assistant

An emergency coordination prototype with a locally run H1 triage pipeline and a staff-facing web interface. The project is clinician-assisting decision support; clinicians remain responsible for assessment and care. All examples and shipped replay records are synthetic. Do not enter real patient information.

## H1 validation

The model was trained on visits dated 2026-08-03 through 2026-08-22 and evaluated with the official `evaluate.py` pipeline on the untouched 2026-08-23 through 2026-08-29 holdout (5,533 visits).

| Measure | Holdout result |
|---|---:|
| Primary score | 0.5683 |
| Emergency recall | 0.9116 (196/215) |
| Normalised safety | 0.4281 |
| Department accuracy | 0.6596 |
| Red-flag micro-F1 | 0.6311 |

The predicted Level 1–2 share is 16.4%, compared with 3.9% true emergencies. This remains substantial over-triage. The holdout includes 19 missed emergencies, and multiple age/sex/language subgroups have recall gaps greater than 0.05 from the best group. See [`FULL_CODE/web/docs/H1_RESULTS.md`](FULL_CODE/web/docs/H1_RESULTS.md) for score parts, fairness results, limitations and wait estimates. Historical training scores are explicitly labelled in-sample and are not a generalisation estimate.

## Python pipeline

The `data/` directory is intentionally absent from the package and Git. Obtain the approved synthetic H1 data pack and place the required files in `data/`: `intake_train.csv`, `train_labels.csv`, `intake_test.csv`, and optionally `arrival_log.csv`. Never add data CSVs or trained model files to Git.

From the repository root:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r FULL_CODE/h1_triage/requirements.txt
cd FULL_CODE
python -m h1_triage.train --data-dir ../data
python -m h1_triage.predict --data-dir ../data --out ../submission/H1_predictions.csv --team-id TEAM_PLACEHOLDER
python -m h1_triage.evaluate --submission ../submission/H1_predictions.csv --truth ../data/train_labels.csv
```

Keep `TEAM_PLACEHOLDER` until the team ID is provided. The final format check is also documented in [`FULL_CODE/h1_triage/README.md`](FULL_CODE/h1_triage/README.md).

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
