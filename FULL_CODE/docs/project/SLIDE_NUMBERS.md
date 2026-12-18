# H1 numbers for slides

Use these values from [`reports/RESULTS_TABLE.md`](../reports/RESULTS_TABLE.md) and [`reports/validation.json`](../reports/validation.json); do not round them differently on a slide.

- Validation window: 2026-08-23 to 2026-08-29; 5,533 synthetic visits; 215 true emergencies.
- Primary score: 0.5502; normalised safety: 0.4196.
- Emergency recall: 84.65% counting nurse referrals (ABSTAIN); 31.16% counting only explicit Level 1 or 2 calls.
- Department accuracy: 68.06%; red-flag micro-F1: 61.05%.
- Explicit Level 1/2 workload: 617 visits (11.15%; about 89 per 800-patient day).
- ABSTAIN workload: 1,055 visits (19.07%; about 153 per 800-patient day).
- Combined Level 1/2 and ABSTAIN workload: 1,672 visits (30.22%; about 242 per 800-patient day).
- Explicit Level 1/2 precision: 10.86%; truly unassessable cases: 99.
- Cost: missed emergencies 660.0; under-triage 534.0; over-triage 2,176.0; ABSTAIN 1,378.5.

**Limits:** synthetic data, simplified primer implementation, substantial ABSTAIN and over-triage cost, small subgroups, and no clinical validation. Not for clinical use; a clinician decides.
