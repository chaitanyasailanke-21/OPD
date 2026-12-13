# Government Hospital TriageIQ -- H1 OPD Triage Assistant

TalentAP Mega Hackathon 2026 / Problem H1 -- Chandrapuri District Hospital (fictional).
All data is synthetic. No real patients.

## Scores

The primary result below is the saved time-split validation run, evaluated with
the official `evaluate.py` scorer on 5,533 held-out visits (Aug 23–29). It is a
better estimate of later-period performance than scoring the same rows used to
fit the model.

| Metric | Model | Same-period baseline |
|---|---:|---:|
| Primary Score | 0.5683 | 0.4569 |
| Emergency Recall | 0.9116 (196/215) | 0.5395 |
| Normalised Safety | 0.4281 | 0.4162 |
| Department Accuracy | 0.6596 | 0.6439 |
| Red-flag micro-F1 | 0.6311 | 0.3487 |

The strict Level 1–2 prediction rate was 16.4%, compared with a 3.9% true
emergency rate. The elevated rate reflects the scorer's 20-point penalty for a
missed emergency. On this split, total cost was 4,678.5 versus 4,775.7 for the
baseline (4,776.0) and 8,181.0 for the all-Level-4 reference. Over-triage contributed
2,375.0 cost points and abstentions contributed 1,333.5.

An earlier full-training evaluation scored 0.6537 with 1.000 emergency recall
(855/855). That is an in-sample result and should not be read as expected
generalisation performance. The baseline's 0.4645 full-training score is also
in-sample; the table uses the baseline rerun on the same held-out week.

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
