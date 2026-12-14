# H1 — Group 1 honest validation report

Generated 2026-12-14T14:48:08.748494+05:30 (synthetic data)

## Time-split
- TRAIN rows: 15922 (2026-08-03..22)
- VALID rows: 5533 (2026-08-23..29)
- P(assessable) prior: 0.9803

## VALID score (official evaluate.py)
- primary_score: 0.570597
- emergency_recall: 0.911628 (196/215)
- normalised_safety: 0.428371  team_cost=4676.5 vs ref=8181.0
- department_accuracy: 0.681345
- red_flag_micro_f1: 0.631148 (P=0.65812 R=0.606299)
- exact level accuracy: 0.554108
- missed emergencies: 19
- over-triage cost: 2115.0
- abstained: 1236 (unassessable truth: 99)

## Same-period baseline (official scorer)
- baseline primary: 0.456895 (ours 0.570597)
- baseline emergency recall: 0.539535 (ours 0.911628)
- baseline normalised safety: 0.416208 (ours 0.428371)
- baseline department accuracy: 0.643909 (ours 0.681345)
- baseline red-flag micro-F1: 0.348718 (ours 0.631148; target > 0.365)

## Rates
- predicted strict L1-2 rate: 0.1124 (11.2%)
- true emergency rate: 0.0389 (3.9%); strict predicted rate / true rate = 2.89x
- predicted L1-2-or-ABSTAIN rate: 0.3358

## Department policy (all validation rows, diagnostic)
- text + age model accuracy: 0.7331; rules routing accuracy: 0.5652; policy: model

## Red-flag policy
- training OOF micro-F1 used for policy selection: 0.6811
- VALID micro-F1 (untouched holdout): 0.6311
- per-code policy mix: rule:7, model:12, union:7, none:4

## Fairness — emergency recall and over-triage on VALID
| group | visits | emergencies | emergency recall | over-triage rate |
|---|---:|---:|---:|---:|
| age=under 2 | 223 | 17 | 1.0 | 0.6068 |
| age=2-14 | 696 | 27 | 0.963 | 0.1644 |
| age=15-59 | 3743 | 119 | 0.8908 | 0.0585 |
| age=60+ | 871 | 52 | 0.9038 | 0.138 |
| sex=M | 2572 | 107 | 0.9252 | 0.1018 |
| sex=F | 2952 | 108 | 0.8981 | 0.1086 |
| sex=Other | 0 | 0 | n/a | n/a |
| complaint_style=English | 2980 | 93 | 0.9247 | 0.1063 |
| complaint_style=Hinglish | 2290 | 107 | 0.9065 | 0.1067 |
| complaint_style=Devanagari | 263 | 15 | 0.8667 | 0.0806 |

## Historical in-sample scores (not comparable to this holdout)
- baseline.py on all training rows: primary 0.4645 / ER 0.5544 / dept 0.6492 / RF-F1 0.3653
- earlier full-fit model on its training rows: primary 0.6537 / ER 1.0000

## Final submission
- regenerated at C:\Users\chait\OneDrive\Desktop\opd\submission\H1_predictions.csv with bundle h1_bundle.pkl
- official load_submission format check: PASS


## Fairness gap review
- NOTE: age=15-59 recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: age=60+ recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: sex=M recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: sex=F recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=English recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=Hinglish recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=Devanagari recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.