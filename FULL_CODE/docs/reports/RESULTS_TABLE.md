# Current validation results

- Date: 2026-12-19
- Run commit: `0ba49111d4f48088f862baf72934873dd9a124b7` (working tree was dirty)
- Command: `H1_DATA_DIR=<temporary organizer data> H1_CANDIDATE_OUT=submission_candidate/H1_predictions_candidate.csv python -m FULL_CODE.h1_triage.honest_eval`
- Validation: 2026-08-23 to 2026-08-29 (5,533 rows; one score in this run)
- Model hash: `915a62a61f9729bbf6eaeb2baa4b12f277c1bc82a36f583394cff977aee2197b`
- Submission hash: `2bcd050eac2feaa0dae00b0b1d4588285f4e20f87db0801721a3d9ffddcaa872`

| Metric | Current model | Same-period baseline |
|---|---:|---:|
| Primary score | 0.571363 | 0.456895 |
| Safety component | 0.464246 | 0.416208 |
| Emergency recall (ABSTAIN-inclusive) | 0.827907 | 0.539535 |
| Strict emergency recall (explicit Level 1/2 only) | 0.720930 | 0.525581 |
| Precision of explicit Level 1/2 calls | 0.159959 | 0.567839 |
| Department accuracy | 0.668252 | 0.643909 |
| Red-flag micro-F1 | 0.604082 | 0.348718 |
| Missed emergency cost | 740.000 | 1980.000 |
| Under-triage cost | 678.000 | 1342.000 |
| Over-triage cost | 2728.000 | 1454.000 |
| ABSTAIN cost | 237.000 | 0.000 |
| Level 1 or 2 calls | 969 | 199 |
| ABSTAIN calls | 276 | 73 |
| Truly unassessable cases | 99 | 99 |

The current model raises strict recall, but its 16.0% explicit-call precision shows substantial over-triage. The validation period appeared in older reports and is retrospective, not a fresh untouched holdout. The saved prediction/truth pair, hashes and runtime are in `FULL_CODE/h1_triage/reports/`.

## Historical result (superseded)

- Date: 2026-12-15
- Git commit: `3428e81ff9241222829d3e1792fc8753a3764321`
- Command: `python scripts/reproduce.py baseline-valid && python scripts/reproduce.py mine-valid`
- Validation: 2026-08-23 to 2026-08-29 (5533 rows)
- Scorer: organizer-supplied `FULL_CODE/h1_triage/official_evaluate.py`.

| Metric | Mine | Baseline |
|---|---:|---:|
| Primary score | 0.5502 | 0.4569 |
| Safety component | 0.4196 | 0.4162 |
| Emergency recall (ABSTAIN-inclusive scorer component) | 0.8465 | 0.5395 |
| Department accuracy | 0.6806 | 0.6439 |
| Red-flag micro-F1 | 0.6105 | 0.3487 |
| Missed emergency cost | 660.0000 | 1980.0000 |
| Under-triage cost | 534.0000 | 1342.0000 |
| Over-triage cost | 2176.0000 | 1454.0000 |
| ABSTAIN cost | 1378.5000 | 0.0000 |
| Level 1 or 2 calls | 617 | 199 |
| ABSTAIN calls | 1055 | 73 |
| Truly unassessable cases | 99 | 99 |
| Strict emergency recall (Level 1 or 2 only) | 0.3116 | 0.5256 |
| ABSTAIN-inclusive emergency recall | 0.8465 | 0.5395 |
| Precision of explicit Level 1 or 2 calls | 0.1086 | 0.5678 |

Cost weights follow the official evaluator. Results are descriptive of this split and are not clinical validation.
