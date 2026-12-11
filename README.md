# Government Hospital TriageIQ -- H1 OPD Triage Assistant

TalentAP Mega Hackathon 2026 / Problem H1 -- Chandrapuri District Hospital (fictional).
All data is synthetic. No real patients.

## Scores (official evaluate.py, 21,455 training labels)

| Metric | Ours | Baseline |
|---|---|---|
| Primary Score | 0.654 | 0.464 |
| Emergency Recall | 1.000 (855/855) | 0.554 |
| Safety | 0.624 | 0.420 |

## Quick Start

### Python pipeline
pip install lightgbm scikit-learn numpy pandas
python -m FULL_CODE.h1_triage.train
python -m FULL_CODE.h1_triage.predict --team-id TEAM_XXXX
python evaluate.py --submission train_predictions_ml.csv --truth data/train_labels.csv
python -m FULL_CODE.h1_triage.predict --interactive

### Web app
npm install && npm run dev
Login: 001 / govthosp001  ->  /staff/triage-assistant

## Architecture
Vitals -> Section 8 hard-coded rules -> 30 RF codes -> rules engine -> LightGBM -> output

Section 8 rules (never bypassed by ML):
- SpO2 < 85% -> Level 1
- SBP < 80 (age>=10) -> Level 1 shock
- HR < 60 (child <8y) -> Level 1
- PALS paediatric hypotension -> Level 1
- SpO2 < 92% -> Level 2
- Temp <= 35C -> Level 2
- HR >=131 or <=40 (adult) -> Level 2
- SBP <= 90 (age>=10) -> Level 2
- SBP >= 220 (age>=16) -> Level 2
- Pregnant SBP>=160 or DBP>=110 -> Level 2
- SpO2 92-93% -> Level 3
- Temp >= 39.1C -> Level 3
- HR 111-130 (adult) -> Level 3

## Submission
submission/H1_predictions.csv -- 8872 rows, 5 cols
Replace TEAM_PLACEHOLDER with real team ID before zipping.

## Ethics
Advisory only. Clinician-assisting, not clinician-replacing. All data synthetic.
