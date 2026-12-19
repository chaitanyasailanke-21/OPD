# H1 model provenance and reproducibility

## Current rebuilt model — 2026-12-19

The old statements below describe earlier submissions and do not apply to the current working-tree artifact. This session fit a seeded portable model on 15,922 labeled rows through 2026-08-22, scored the 5,533-row Aug 23–29 validation window once, then used that same frozen model for all 8,872 test predictions. The hidden test labels were not read.

- Validation primary score: **0.571363**; strict emergency recall: **155/215 = 0.720930**; ABSTAIN-inclusive recall: **178/215 = 0.827907**; explicit L1/L2 precision: **155/969 = 0.159959**.
- Official loader: PASS. Ordered validation IDs: 5,533/5,533; test IDs: 8,872/8,872.
- Portable model SHA-256: `915a62a61f9729bbf6eaeb2baa4b12f277c1bc82a36f583394cff977aee2197b`.
- Submission SHA-256: `2bcd050eac2feaa0dae00b0b1d4588285f4e20f87db0801721a3d9ffddcaa872`.
- Exact source, evaluator, synthetic data, run parameters and prediction hashes: [`reports/current_run_manifest.json`](reports/current_run_manifest.json). Validation predictions and truth are saved without complaint text or vitals in the same reports directory.
- Red-flag TF-IDF vocabularies are fitted inside each OOF training fold. The same `predict_portable.predict_frame` inference path is used by the submission generator and local API.
- The reported 16.0% explicit precision means over-triage remains a substantial limitation. The validation interval is retrospective because it was reported in earlier work; this score must not be described as a fresh untouched holdout or clinical validation.

The historical statements below are preserved for audit trail only.

## What produced the committed submission

**FACT:** `git log -1 --format="%H %ad %s" --date=iso-strict -- submission/H1_predictions.csv` identifies commit `2a4f58bf7ee341d98c7d3412380741a9f4006131` (`fix: finalize H1 validation and reports`, 2026-12-14 15:38:13 +05:30) as the last commit changing the protected submission.

**FACT:** At that commit, `FULL_CODE/web/docs/H1_GROUP1_REPORT.md` records generation at 2026-12-14 14:48 with `FULL_CODE/h1_triage/honest_eval.py` and an `h1_bundle.pkl`. The training code fits the final level LightGBM model, isotonic calibration, 30 red-flag policies using TF-IDF/logistic-regression components, and a department LightGBM model, then writes predictions. This is evidence for the training code path and artifact type.

**FACT:** The fit-specific `h1_bundle.pkl` used by that run is not tracked at the submission-changing commit and is absent from the current working tree. Therefore its exact byte hash and exact historical package lock cannot be proven. A separate 59,777,849-byte `h1_bundle.pkl` exists in earlier Git history at blob `a5150154da26a3f6166f0d51deb483cba9c79132` (`ec54259^:FULL_CODE/h1_triage/models/h1_bundle.pkl`). It was used to test portable export. There is no saved checksum linking that older blob to the fit-specific bundle that generated the committed submission; do not claim they are identical.

## Why the reported scores differ

**FACT:** `reports/validation.json` reports **0.550157**, says it was generated 2026-12-15, and records command `python scripts/reproduce.py baseline-valid && python scripts/reproduce.py mine-valid` with run commit `3428e81ff9241222829d3e1792fc8753a3764321`. Its paired `reports/validation_predictions.csv` scores **0.550157** when passed to the organizer evaluator.

**FACT:** `FULL_CODE/h1_triage/reports/validation.json` reports **0.570597** on the same date range and 5,533-row validation window. The submission-changing commit's report says it came from the `honest_eval.py` run at 14:48 on Dec 14. These are different training/evaluation paths and prediction artifacts; the raw validation predictions for the 0.570597 run are not present in this checkout.

**FACT:** The difference is **0.020440 primary-score points**. It is not explained by a different validation date window or a different row count. The metric JSONs show different outcomes: 0.550157 has 1,055 abstentions and 33 missed emergencies; 0.570597 has 1,236 abstentions and 19 missed emergencies. The two reports cannot be reconciled to one prediction file with the available evidence. Neither score is a score of the current API model artifact path.

## Historical version evidence and new rebuild pins

**FACT:** Scikit-learn estimator serialization in the older historical bundle emits the recorded estimator version **1.10.0**. The embedded LightGBM model text reports format marker `version=v4`, which is not the LightGBM package version. Python, LightGBM package, NumPy and pandas versions at that historical fit are not stored in the bundle. Their exact historical versions are **unknown**.

**MEASUREMENT:** The exact rebuild/export environment now pinned in `requirements.txt` and loaded in an isolated Python 3.13.17 venv is: LightGBM 4.7.0, NumPy 2.5.5, pandas 3.1.2, scikit-learn 1.10.0, SciPy 1.18.1, joblib 1.6.0, narwhals 2.31.0, python-dateutil 4.0.0, threadpoolctl 3.8.0, tzdata 2026.6, cloudpickle 3.1.3. This is the reproducible rebuild environment, not a claim about every historical fit dependency.

## Portable artifact format

**FACT:** `portable_model.py` exports LightGBM model text files, JSON metadata/vocabularies/IDF/calibration/policies, and an NPZ containing numeric logistic coefficients. `load_bundle()` reads these formats and does not call pickle/joblib deserialization. `test_portable_model.py` verifies a trained test bundle round-trip. The isolated venv load check loaded the local 70-feature level model, 77-feature department model, 41,167 text features and 30 red-flag policies.

**FACT:** The current local portable artifact directory was generated by converting the earlier historical Git bundle solely to exercise this export/load path. Run `python -m FULL_CODE.h1_triage.train_portable --data-dir data` to retrain from organizer training files and regenerate the portable artifacts plus a candidate prediction file under `submission_candidate/`. The current submission remains untouched.

**LIMITATION:** The complete retraining command was not completed during this integration. In a later session, the official scorer was run once on the current portable artifacts and the fixed 5,533-row 2026-08-23–29 window. It returned primary score 0.826308, emergency recall 1.000000, department accuracy 0.961446, red-flag micro-F1 0.837383, cost 2,094 and 553 ABSTAINs. Because the artifact was converted from the historical bundle and its training-row provenance is unknown, this apparent validation score may include leakage and must not be claimed as a valid held-out score. The earlier 80-row engine parity check had zero output mismatches, LightGBM probability differences of 0.0, and maximum TF-IDF value difference `1.44e-8` against the historical source bundle.
