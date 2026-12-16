# Validation results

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
