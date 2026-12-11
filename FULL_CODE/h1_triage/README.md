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
                            ↓ (level cannot increase from here)
              ML model → suggest level → merge (take min)
                            ↓
              Output: triage_level, department, red_flag_codes
```

### Hard-coded Escalation Rules (Section 8 — cannot be overridden by ML)

| Rule | Trigger | Level |
|------|---------|-------|
| RULE-V1 | SpO₂ < 90% | 1 |
| RULE-V2a | Pulse < 40 bpm | 1 |
| RULE-V2b | Pulse > 150 bpm | 1 |
| RULE-V3 | Systolic BP < 70 mmHg | 1 |
| RULE-V4 | Systolic BP > 220 mmHg | 1 |
| RULE-V5 | Temperature < 35 °C | 1 |
| RULE-V6 | Temperature > 40 °C | 1 |
| RULE-V7 | Diastolic BP > 130 mmHg | 1 |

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

The triage assistant is also available as a React page inside the Government Hospital TriageIQ staff portal:

**Route:** `/staff/triage-assistant`

Features:
- Live vital-sign entry with colour-coded warnings
- Real-time Section 8 escalation rule display
- 30 red-flag code results with level indicators
- 5-level triage meter with ABSTAIN support
- Department routing output
- Full decision reasoning trace
- Multilingual complaint input (English / Hinglish / Hindi / Telugu)
- Dark mode · Keyboard navigation · `prefers-reduced-motion`

---

## Important Notices

> **Advisory only.** All outputs are suggestions for qualified clinical staff. No AI output
> should autonomously admit, discharge, transfer, or delay patient care.

> **Team ID:** Insert your registered hackathon team ID in `--team-id` before submitting.
> The placeholder `TEAM_PLACEHOLDER` will be rejected by the evaluation system.
