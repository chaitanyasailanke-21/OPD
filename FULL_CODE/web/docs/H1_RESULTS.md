# H1 — Group 1 honest validation report

Generated 2026-12-19T06:38:12.995872+05:30 (synthetic data)

## Time-split
- TRAIN rows: 15922 (2026-08-03..22)
- VALID rows: 5533 (2026-08-23..29)
- P(assessable) prior: 0.9803

## VALID score (official evaluate.py)
- primary_score: 0.571363
- inclusive emergency recall: 0.827907 (178/215)
- strict emergency recall (explicit Level 1/2 only): 0.720930 (155/215)
- explicit Level 1/2 precision: 0.159959 (155/969)
- normalised_safety: 0.464246  team_cost=4383.0 vs ref=8181.0
- department_accuracy: 0.668252
- red_flag_micro_f1: 0.604082 (P=0.627119 R=0.582677)
- exact level accuracy: 0.537189
- missed emergencies: 37
- over-triage cost: 2728.0
- abstained: 276 (unassessable: 99; assessable: 177)

## Same-period baseline (official scorer)
- baseline primary: 0.456895 (ours 0.571363)
- baseline emergency recall: 0.539535 (ours 0.827907)
- baseline normalised safety: 0.416208 (ours 0.464246)
- baseline department accuracy: 0.643909 (ours 0.668252)
- baseline red-flag micro-F1: 0.348718 (ours 0.604082; target > 0.365)

## Rates
- predicted strict L1-2 rate: 0.1751 (17.5%)
- true emergency rate: 0.0389 (3.9%); strict predicted rate / true rate = 4.51x
- predicted L1-2-or-ABSTAIN rate: 0.2250

## Department policy (all validation rows, diagnostic)
- text + age model accuracy: 0.7329; rules routing accuracy: 0.5727; policy: model

## Red-flag policy
- training OOF micro-F1 used for policy selection: 0.6342
- VALID micro-F1 (single retrospective time-split result): 0.6041
- per-code policy mix: rule:7, model:12, union:7, none:4

## Fairness — emergency recall and over-triage on VALID
| group | visits | emergencies | emergency recall | over-triage rate |
|---|---:|---:|---:|---:|
| age=under 2 | 223 | 17 | 1.0 | 0.7427 |
| age=2-14 | 696 | 27 | 0.8889 | 0.2018 |
| age=15-59 | 3743 | 119 | 0.7899 | 0.1018 |
| age=60+ | 871 | 52 | 0.8269 | 0.1917 |
| sex=M | 2572 | 107 | 0.8131 | 0.1497 |
| sex=F | 2952 | 108 | 0.8426 | 0.1565 |
| sex=Other | 0 | 0 | n/a | n/a |
| complaint_style=English | 2980 | 93 | 0.8387 | 0.1434 |
| complaint_style=Hinglish | 2290 | 107 | 0.8411 | 0.1626 |
| complaint_style=Devanagari | 263 | 15 | 0.6667 | 0.1815 |

## Historical in-sample scores (not comparable to this holdout)
- baseline.py on all training rows: primary 0.4645 / ER 0.5544 / dept 0.6492 / RF-F1 0.3653
- earlier full-fit model on its training rows: primary 0.6537 / ER 1.0000

## Candidate predictions
- generated at C:\Users\chait\OneDrive\Desktop\opd\submission_candidate\H1_predictions_candidate.csv with portable artifacts in C:\Users\chait\OneDrive\Desktop\opd\FULL_CODE\h1_triage\models\portable
- official load_submission format check: PASS


## Fairness gap review
- NOTE: age=2-14 recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: age=15-59 recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: age=60+ recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: sex=M recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: sex=F recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=English recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=Hinglish recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
- NOTE: complaint_style=Devanagari recall is more than 0.05 below best group. Review limitation: subgroup recall is reported, not independently recalibrated.
