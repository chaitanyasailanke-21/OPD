# Phase 4 data profile

**FACT:** Read-only inspection of the supplied synthetic CSV files. No data was modified or hidden test labels accessed.

## `intake_train.csv`

**MEASUREMENT:** 21,455 rows, 15 columns, 3,218,972 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `visit_id` | `str` | 0 | 0.00% |
| `arrival_ts` | `str` | 0 | 0.00% |
| `age_years` | `int64` | 0 | 0.00% |
| `age_months` | `float64` | 20657 | 96.28% |
| `sex` | `str` | 0 | 0.00% |
| `pregnant` | `str` | 14839 | 69.16% |
| `arrival_mode` | `str` | 0 | 0.00% |
| `bp_systolic` | `float64` | 4532 | 21.12% |
| `bp_diastolic` | `float64` | 4532 | 21.12% |
| `pulse_bpm` | `float64` | 2122 | 9.89% |
| `temp_c` | `float64` | 2354 | 10.97% |
| `spo2_pct` | `float64` | 2558 | 11.92% |
| `chief_complaint` | `str` | 125 | 0.58% |
| `known_conditions` | `str` | 10386 | 48.41% |
| `current_medications` | `str` | 7451 | 34.73% |

**MEASUREMENT:** duplicate visit_id rows=0; empty IDs=0.
**MEASUREMENT:** arrival dates 2026-08-03 08:00:51 through 2026-08-29 13:58:02; parse errors=0.
**MEASUREMENT:** `age<0` rows=0.
**MEASUREMENT:** `age>120` rows=0.
**MEASUREMENT:** `SBP=0` rows=271.
**MEASUREMENT:** `DBP=0` rows=271.
**MEASUREMENT:** `temperature 86-113 (likely Fahrenheit entry per brief)` rows=836.
**MEASUREMENT:** `temperature<=0` rows=0.
**MEASUREMENT:** `temperature>45` rows=897.
**MEASUREMENT:** `SpO2>100` rows=208.
**MEASUREMENT:** `pulse>250` rows=69.
## `train_labels.csv`

**MEASUREMENT:** 21,455 rows, 6 columns, 785,038 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `visit_id` | `str` | 0 | 0.00% |
| `triage_level` | `int64` | 0 | 0.00% |
| `department` | `str` | 0 | 0.00% |
| `true_emergency` | `int64` | 0 | 0.00% |
| `red_flags` | `str` | 20669 | 96.34% |
| `assessable` | `int64` | 0 | 0.00% |

**MEASUREMENT:** duplicate visit_id rows=0; empty IDs=0.

**MEASUREMENT:** triage label counts:
- Level 1: 89
- Level 2: 766
- Level 3: 3,959
- Level 4: 9,677
- Level 5: 6,964
**MEASUREMENT:** `department` counts: `{'General Medicine': 8915, 'General Surgery': 2358, 'Paediatrics': 2016, 'Orthopaedics': 1753, 'Obstetrics & Gynaecology': 1198, 'Pulmonology/Chest & TB': 1007, 'Emergency/Casualty': 855, 'Ophthalmology': 817, 'Dermatology': 700, 'ENT': 695, 'Dental': 682, 'Psychiatry': 283, 'Cardiology': 176}`.
**MEASUREMENT:** `true_emergency` counts: `{0: 20600, 1: 855}`.
**MEASUREMENT:** `assessable` counts: `{1: 21042, 0: 413}`.
## `intake_test.csv`

**MEASUREMENT:** 8,872 rows, 15 columns, 1,329,260 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `visit_id` | `str` | 0 | 0.00% |
| `arrival_ts` | `str` | 0 | 0.00% |
| `age_years` | `int64` | 0 | 0.00% |
| `age_months` | `float64` | 8562 | 96.51% |
| `sex` | `str` | 0 | 0.00% |
| `pregnant` | `str` | 6107 | 68.83% |
| `arrival_mode` | `str` | 0 | 0.00% |
| `bp_systolic` | `float64` | 1882 | 21.21% |
| `bp_diastolic` | `float64` | 1882 | 21.21% |
| `pulse_bpm` | `float64` | 833 | 9.39% |
| `temp_c` | `float64` | 941 | 10.61% |
| `spo2_pct` | `float64` | 1057 | 11.91% |
| `chief_complaint` | `str` | 51 | 0.57% |
| `known_conditions` | `str` | 4384 | 49.41% |
| `current_medications` | `str` | 3121 | 35.18% |

**MEASUREMENT:** duplicate visit_id rows=0; empty IDs=0.
## `arrival_log.csv`

**MEASUREMENT:** 30,327 rows, 6 columns, 2,180,376 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `visit_id` | `str` | 0 | 0.00% |
| `opd_date` | `str` | 0 | 0.00% |
| `token_no` | `int64` | 0 | 0.00% |
| `arrival_ts` | `str` | 0 | 0.00% |
| `consult_minutes` | `float64` | 0 | 0.00% |
| `fcfs_consult_start_ts` | `str` | 0 | 0.00% |

**MEASUREMENT:** duplicate visit_id rows=0; empty IDs=0.
## `red_flag_codes.csv`

**MEASUREMENT:** 30 rows, 2 columns, 4,549 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `code` | `str` | 0 | 0.00% |
| `definition` | `str` | 0 | 0.00% |
**MEASUREMENT:** unique allowed values in first column=30.
## `departments.csv`

**MEASUREMENT:** 13 rows, 2 columns, 1,857 bytes.

| Column | dtype | missing n | missing % |
|---|---|---:|---:|
| `department` | `str` | 0 | 0.00% |
| `typical_complaints` | `str` | 0 | 0.00% |
**MEASUREMENT:** unique allowed values in first column=13.

## Join checks

**MEASUREMENT:** train IDs=21,455; label IDs=21,455; train-only=0; labels-only=0.
**MEASUREMENT:** train/test ID overlap=0.
**MEASUREMENT:** arrival log IDs=30,327; intake train/test IDs=30,327; unmatched arrival IDs=0.
