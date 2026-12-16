# H1 validation results

Numbers in this report are copied from the current M1 sources: [`reports/RESULTS_TABLE.md`](../../../reports/RESULTS_TABLE.md) and [`reports/validation.json`](../../../reports/validation.json). Training ran through 2026-08-22; the untouched validation window is 2026-08-23 through 2026-08-29 (5,533 synthetic visits, 215 true emergencies).

Emergency recall is **84.65% counting nurse referrals (ABSTAIN)** and **31.16% counting only explicit Level 1 or 2 calls**.

| Measure | Validation result |
|---|---:|
| Primary score | 0.5502 |
| Normalised safety | 0.4196 |
| Emergency recall, ABSTAIN-inclusive | 84.65% |
| Emergency recall, strict Level 1/2 only | 31.16% |
| Department accuracy | 68.06% |
| Red-flag micro-F1 | 61.05% |
| Level 1/2 calls | 617 / 5,533 (11.15%) |
| ABSTAIN calls | 1,055 / 5,533 (19.07%) |
| Level 1/2 plus ABSTAIN | 1,672 / 5,533 (30.22%) |
| Truly unassessable | 99 |
| Explicit Level 1/2 precision | 10.86% |
| Missed-emergency cost | 660.0 |
| Under-triage cost | 534.0 |
| Over-triage cost | 2,176.0 |
| ABSTAIN cost | 1,378.5 |

Per 800-patient day, the Level 1/2, ABSTAIN, and combined workload is about 89, 153, and 242 visits respectively. These are descriptive synthetic holdout figures, not clinical validation.

## Limits

The system uses synthetic data and a simplified implementation of the hackathon primer. ABSTAIN was 19.07% of visits and over-triage cost 2,176.0. Small subgroups make fairness estimates uncertain. This prototype is not for clinical use; every patient requires assessment by a clinician.
