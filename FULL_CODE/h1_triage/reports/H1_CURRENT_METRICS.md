# Current H1 model metrics

Generated: 2026-12-19T06:38:13.637604+05:30
Git commit: `0ba49111d4f48088f862baf72934873dd9a124b7` (working tree dirty: True)
Command: `python -m FULL_CODE.h1_triage.honest_eval` with `--data-dir <organizer-data>`
Training window: through 2026-08-22 (15922 rows); validation: 2026-08-23 to 2026-08-29 (5533 rows)
Test predictions: 8872 rows; test labels were not read.

## Validation result (official scoring implementation)

- Primary score: **0.571363**
- Safety: 0.464246; cost 4383.000 / reference 8181.000
- Strict emergency recall (explicit Level 1/2 only): **0.720930** (155/215)
- ABSTAIN-inclusive emergency recall: **0.827907** (178/215)
- Explicit Level 1/2 precision: 0.159959 (155/969)
- ABSTAIN: 276 total; 99 unassessable; 177 assessable under frozen expected-cost policy.
- Section 7 forced referrals: 99; forced-referral vs label unassessable mismatches: 0.
- Department accuracy: 0.668252; red-flag micro-F1: 0.604082; missed emergencies: 37.
- Baseline strict recall: 0.525581; baseline ABSTAIN-inclusive recall: 0.539535; baseline explicit Level 1/2 precision: 0.567839.

## Model and data identity

- Validation-scored portable model SHA-256: `915a62a61f9729bbf6eaeb2baa4b12f277c1bc82a36f583394cff977aee2197b`
- Submission CSV SHA-256: `2bcd050eac2feaa0dae00b0b1d4588285f4e20f87db0801721a3d9ffddcaa872`
- Validation recipe SHA-256: `08571684a188309fc6a3c53c19c8879c0ea2482e6c28894c27630bb31fbb4dd2`
- Data file SHA-256 values: `{"intake_test.csv": "b870b1711fddfc82d22935d8c131d4aec834f28719e5cacbf288cf7f4d91071d", "intake_train.csv": "6e7e8c0bdcc94d7ce9b3418e4a0d3aa4c1dc02e2aabc927c4a9cf05d68d4f40a", "train_labels.csv": "76931d1a4bad04783d726774206185d3025411b51dc519d753ed17f361d560a8"}`
- Model package versions: `{"lightgbm": "4.7.0", "numpy": "2.5.2", "pandas": "3.0.5", "scikit-learn": "1.9.0", "scipy": "1.18.1"}`; Python `3.13.17`.
- The deployed demo API and the batch submission both call `predict_portable.predict_frame` with this same artifact directory.
- The model was fit on the earlier training window only; the same model scored validation and generated test predictions. No validation labels were used to fit it.

## Local inference timing

- Validation batch: 128654.438 ms total; 23.2522 ms/visit.
- Test batch: 206500.526 ms total; 23.2755 ms/visit.
- This is local batch prediction time, not HTTP or browser response latency.

## Limits

All data is synthetic. This is advisory decision support, not a clinical device. The validation interval has been used in prior reports and is therefore a retrospective time split, not a newly untouched holdout. The hidden test labels are unavailable.
