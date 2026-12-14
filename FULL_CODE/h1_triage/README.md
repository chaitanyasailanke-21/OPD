# H1 OPD Triage Assistant

**TalentAP Mega Hackathon 2026**  
**Institution:** Chandrapuri District Hospital *(fictional demo institution)*  
**Task:** Predict 5-level triage severity + ABSTAIN for OPD patient intake data

---

## Problem Summary

Given patient vitals, chief complaint (multilingual), demographics, and arrival metadata,
predict the triage level (1–5 or ABSTAIN) that minimises under-triage of emergency cases.

| Scoring component | Weight |
|---|---|
| Safety (no under-triage) | 60% |
| Emergency recall (Levels 1–2 not missed) | 20% |
| Department accuracy | 10% |
| Red-flag F1 | 10% |

**Critical asymmetry:** Under-triaging a true emergency costs **20×** more than over-triaging.  
**ABSTAIN** on a true emergency costs **0** (safe, clinician will re-assess).

---

## Architecture

```
h1_triage/
├── utils/
│   ├── vitals.py           Hard-coded Section 8 vital escalation rules
│   ├── text_features.py    Multilingual complaint parser (EN / Hinglish / Hindi / Telugu)
│   └── red_flags.py        30 red-flag code detectors (RFC-01 … RFC-30)
├── models/
│   ├── rules_engine.py     Deterministic triage floor + department routing
│   └── ml_model.py         LightGBM gradient-boosting model (XGBoost / sklearn fallback)
├── train.py                CLI training script
├── predict.py              CLI prediction / submission script
├── notebook/
│   └── H1_analysis.ipynb   Jupyter analysis notebook
└── README.md               ← this file
```

### Pipeline Execution Order

```
Vitals → sanitise() → hard-coded escalation rules (Section 8)
                            ↓
Complaint text → extract_text() → evaluate_red_flags()
                            ↓
              rules_evaluate() → deterministic level FLOOR
                            ↓ (this is a hard escalation floor)
              calibrated probabilities → expected-cost action (respect floor)
                            ↓
              Output: triage_level, department, red_flag_codes
```

### Section 8 authority

The supplied `data/triage_primer.md` is the clinical rubric and the sole source for Section 8 thresholds. The complete table is shown in the web app Rules page; this README intentionally does not duplicate thresholds. A Section 8 result is a hard floor: a model decision may increase urgency but cannot reduce it. The Python Section 8 implementation is unchanged.

---

## Data Files (place in `data/`)

| File | Description |
|------|-------------|
| `intake_train.csv` | 21,455 labelled patient records |
| `train_labels.csv` | Ground-truth triage levels |
| `intake_test.csv` | 8,872 unlabelled test records |
| `arrival_log.csv` | Prior-visit lookup (optional) |
| `departments.csv` | Department reference (optional) |
| `red_flag_codes.csv` | Official red-flag code list |

**Data directory is git-ignored. Never commit patient data.**

---

## Quickstart

```bash
cd FULL_CODE

# 1. Install dependencies
pip install -r h1_triage/requirements.txt

# 2. Train
python -m h1_triage.train --data-dir ../data

# 3. Predict (generates submission CSV)
python -m h1_triage.predict \
    --data-dir ../data \
    --out      ../submission/H1_predictions.csv \
    --team-id  TEAM_PLACEHOLDER      # replace with your team ID

# 4. Interactive single-patient triage (CLI)
python -m h1_triage.predict --interactive

# 5. Open notebook
jupyter notebook h1_triage/notebook/H1_analysis.ipynb
```

---

## Web Interface

The web app lives in FULL_CODE/web/ and its current triage route is /staff/triage. Setup, workflows, security limits and hosting instructions are in the root README.md and FULL_CODE/web/docs/.

---

## Important Notices

> **Advisory only.** All outputs are suggestions for qualified clinical staff. No AI output
> should autonomously admit, discharge, transfer, or delay patient care.

> **Team ID:** Insert your registered hackathon team ID in `--team-id` before submitting.
> The placeholder `TEAM_PLACEHOLDER` will be rejected by the evaluation system.
