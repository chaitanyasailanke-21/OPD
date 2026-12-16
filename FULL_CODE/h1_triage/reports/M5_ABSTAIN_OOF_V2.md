# M5 abstention cap — training OOF results

Selection rule was frozen in `docs/ABSTAIN_POLICY.md` before these metrics were computed.
Source: training split only; 3-fold out-of-fold predictions. The validation week was not used for cap selection.

| Cap | Primary | Strict recall | Inclusive recall | L1–2 precision | Share flagged | Total cost | Abstain |
|---|---:|---:|---:|---:|---:|---:|---:|
| uncapped | 0.564536 | 0.2406 | 0.7922 | 0.2441 | 0.2618 | 13261.0 | 3538 |
| 15% | 0.566707 | 0.5000 | 0.7828 | 0.2920 | 0.2188 | 13046.5 | 2388 |
| 10% | 0.557396 | 0.6031 | 0.7781 | 0.2253 | 0.2076 | 13291.5 | 1592 |
| 5% | 0.544527 | 0.6797 | 0.7766 | 0.1793 | 0.2024 | 13697.0 | 796 |

Chosen cap by the frozen rule: **0.1**.

## Judge explanation
We abstain when the calibrated expected cost of choosing a triage level is higher than referring the case to a nurse, and we always refer cases the primer says cannot be assessed. Training-only cross-validation selected a 10% total referral cap; the one-time validation referral share was 10.0%. ABSTAIN means a clinician should assess the patient promptly; it is not a diagnosis or an automated care decision.

## One-time corrected validation result

- Validation dates: 2026-08-23 through 2026-08-29; 5,533 visits.
- Primary score: 0.560278; normalized safety: 0.451351; inclusive emergency recall: 0.800000; department accuracy: 0.684146; red-flag micro-F1: 0.610526.
- Strict emergency recall (Level 1–2 only): 0.627907; inclusive recall: 0.800000; Level 1–2 precision: 0.191218.
- ABSTAIN: 553 visits (9.9946%); share flagged: 22.7544%; total cost: 4,488.5.
- Cost split: missed emergencies 860.0; under-triage 644.0; over-triage 2,239.0; ABSTAIN 745.5.
- This corrected cross-fit run was scored once after the cap was frozen. The validation score was not used to revise the cap.
