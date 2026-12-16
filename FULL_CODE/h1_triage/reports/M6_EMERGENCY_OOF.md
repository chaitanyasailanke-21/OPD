# M6 — Emergency model, time-forward training OOF

Training rows: 15922 (2026-08-03 to 2026-08-22). Scored OOF rows: 6608. Seed: 271828.
Library versions: python=3.13.17, lightgbm=4.7.0, scikit_learn=1.9.0, numpy=2.5.2, pandas=3.0.5, scipy=1.18.1.
Features: word and character TF-IDF over complaint, known conditions and current medications; cleaned vital values, age-specific threshold distances and missing flags; age bands and infant months; sex, pregnancy and arrival mode; the four requested clinical interactions.
Binary LightGBM: 500 trees, learning rate 0.04, 31 leaves, fixed seed; 8-day warmup followed by 3-day forward holdouts.
The first forward block was used only as calibration history. Every scored row was predicted by a model trained on earlier dates; its calibrator used earlier OOF labels only.

New binary model AUC-PR: **0.7245**; Brier 0.01832; 10-bin ECE 0.00268.
Current multiclass emergency probability AUC-PR: **0.5011**; Brier 0.02750; 10-bin ECE 0.00394.

## Recall at a fixed total Level 1/2 flag rate

| Target rate | Candidate actual rate | Candidate recall | Current actual rate | Current recall |
|---:|---:|---:|---:|---:|
| 5% | 13.98% | 0.6053 | 13.98% | 0.6053 |
| 10% | 13.98% | 0.6053 | 13.98% | 0.6053 |
| 15% | 15.00% | 0.7556 | 15.00% | 0.6729 |
| 20% | 19.99% | 0.8797 | 19.99% | 0.7481 |

## Reliability table

| Probability bin | Candidate count | Candidate mean predicted | Candidate observed | Current count | Current mean predicted | Current observed |
|---|---:|---:|---:|---:|---:|---:|
| 0.0-0.1 | 6055 | 0.0073 | 0.0073 | 6460 | 0.0252 | 0.0243 |
| 0.1-0.2 | 231 | 0.1148 | 0.1255 | 29 | 0.1339 | 0.5172 |
| 0.2-0.3 | 57 | 0.2331 | 0.2281 | 7 | 0.2349 | 0.5714 |
| 0.3-0.4 | 19 | 0.3652 | 0.3158 | 10 | 0.3401 | 0.6000 |
| 0.4-0.5 | 49 | 0.4503 | 0.4082 | 3 | 0.4452 | 0.3333 |
| 0.5-0.6 | 41 | 0.5218 | 0.4634 | 3 | 0.5489 | 0.6667 |
| 0.6-0.7 | 13 | 0.6640 | 0.7692 | 10 | 0.6621 | 0.6000 |
| 0.7-0.8 | 19 | 0.7659 | 0.5263 | 12 | 0.7652 | 0.7500 |
| 0.8-0.9 | 59 | 0.8486 | 0.8814 | 35 | 0.8683 | 0.8286 |
| 0.9-1.0 | 65 | 0.9901 | 0.9692 | 39 | 0.9093 | 0.9487 |

## Keep decision

**KEEP** under the predeclared comparison rule: new recall must be >= current at every target rate and > at one or more; both Brier and 10-bin ECE must be no worse.
Section 8 Level 1/2 floors force 13.98% of scored OOF cases, so 5% and 10% targets cannot be reached; both systems make the same forced calls there. For a model-positive case, the binary output maps to Level 2 and `combine_rule_floor` takes the more urgent numeric result, preserving a rule Level 1. Section 7 ABSTAIN remains explicit.
The binary model is retained as an OOF candidate for the next operating-point step; no live threshold was selected here. This experiment did not score validation or write a submission.
