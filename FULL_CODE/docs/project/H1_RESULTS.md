# H1 validation results

Numbers below are copied from [`reports/RESULTS_TABLE.md`](../reports/RESULTS_TABLE.md) and [`reports/validation.json`](../reports/validation.json). The training window was 2026-08-03 through 2026-08-22; the untouched validation window was 2026-08-23 through 2026-08-29 (5,533 visits, including 215 true emergencies). The organizer's official evaluator produced the results.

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

The Level 1/2 and ABSTAIN workload is about 89, 153, and 242 visits per 800-patient day respectively (rounded from the validation counts).

## Limits

These results use synthetic data and a simplified implementation of the hackathon primer, not a clinically validated protocol. ABSTAIN accounted for 19.07% of validation visits, and over-triage cost was 2,176.0 under the official score table. Small subgroups make fairness estimates uncertain. This prototype is not for clinical use; a clinician must assess every patient.
