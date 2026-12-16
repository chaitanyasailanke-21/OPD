# M5 abstention cap — training OOF results

> **Superseded.** This initial run evaluated the calibration model on its own fitting rows. Use `M5_ABSTAIN_OOF_V2.md`, which cross-fits calibration, for the selected cap and final metrics.

Selection rule was frozen in `docs/ABSTAIN_POLICY.md` before these metrics were computed.
Source: training split only; 3-fold out-of-fold predictions. The validation week was not used for cap selection.

| Cap | Primary | Strict recall | Inclusive recall | L1–2 precision | Share flagged | Total cost | Abstain |
|---|---:|---:|---:|---:|---:|---:|---:|
| uncapped | 0.569854 | 0.2266 | 0.7984 | 0.2397 | 0.2616 | 13103.5 | 3560 |
| 15% | 0.569465 | 0.4969 | 0.7828 | 0.2989 | 0.2168 | 12940.0 | 2388 |
| 10% | 0.560429 | 0.6031 | 0.7781 | 0.2307 | 0.2051 | 13172.5 | 1592 |
| 5% | 0.547605 | 0.6781 | 0.7766 | 0.1824 | 0.1995 | 13575.5 | 796 |

Chosen cap by the frozen rule: **0.1**.

## Judge explanation
We abstain when the calibrated expected cost of choosing a triage level is higher than referring the case to a nurse, and we always refer cases the primer says cannot be assessed. Training-only cross-validation selected a 10% total referral cap; the one-time validation referral share was 10.0%. ABSTAIN means a clinician should assess the patient promptly; it is not a diagnosis or an automated care decision.

## One-time validation result

- Validation dates: 2026-08-23 through 2026-08-29; 5,533 visits.
- Primary score: 0.560278; normalized safety: 0.451351; emergency recall including ABSTAIN: 0.800000; department accuracy: 0.684146; red-flag micro-F1: 0.610526.
- Strict emergency recall (explicit Level 1–2 only): 0.627907; inclusive recall: 0.800000; Level 1–2 precision: 0.191218.
- ABSTAIN: 553 visits (9.9946%); share flagged (Level 1–2 or ABSTAIN): 22.7544%; total cost: 4,488.5.
- Cost components: missed emergencies 860.0; under-triage 644.0; over-triage 2,239.0; ABSTAIN 745.5.
- Result recorded once after the selected cap was frozen. It was not used to tune the cap.
