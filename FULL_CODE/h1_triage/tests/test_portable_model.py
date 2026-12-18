from __future__ import annotations

import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion

from FULL_CODE.h1_triage.decision import EstimatorWrapper, LevelCalibrator
from FULL_CODE.h1_triage.portable_model import export_bundle, load_bundle


def _fitted_bundle():
    rng = np.random.default_rng(1701)
    X = pd.DataFrame(rng.normal(size=(120, 4)), columns=["a", "b", "c", "d"])
    y_level = np.tile(np.arange(1, 6), 24)
    y_dept = np.tile(np.array(["General Medicine", "Paediatrics", "Dental"]), 40)
    level = LGBMClassifier(n_estimators=8, num_leaves=5, random_state=27, n_jobs=1, verbosity=-1)
    dept = LGBMClassifier(n_estimators=8, num_leaves=5, random_state=27, n_jobs=1, verbosity=-1)
    level.fit(X, y_level)
    dept.fit(X, y_dept)

    texts = ["chest pain sweating", "mild fever cough", "tooth pain", "saans nahi aa rahi"] * 12
    vectorizer = FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True,
                                 strip_accents="unicode")),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), min_df=1,
                                 sublinear_tf=True, dtype=np.float32)),
    ])
    text_X = vectorizer.fit_transform(texts)
    y_flag = np.tile(np.array([0, 1]), len(texts) // 2)
    redflag = LogisticRegression(solver="liblinear", random_state=27).fit(text_X, y_flag)
    calibration = LevelCalibrator()
    calibration._iso = []
    for column in range(5):
        curve = IsotonicRegression(out_of_bounds="clip").fit(
            np.linspace(0.01, 0.99, 30), np.tile([0.0, 1.0], 15)
        )
        calibration._iso.append(curve)
    return {
        "level_model": EstimatorWrapper(level),
        "dept_model": EstimatorWrapper(dept),
        "calib": calibration,
        "rf_vectorizer": vectorizer,
        "rf": {"RF_CHEST_PAIN_CARDIAC": {"mode": "model", "thr": 0.5, "model": redflag}},
        "dept_cfg": {"mode": "model", "tau": 0.0},
        "p_assess": 0.98,
        "max_abstain_rate": None,
    }, X, texts


def test_portable_round_trip_has_no_pickle_dependency(tmp_path):
    source, X, texts = _fitted_bundle()
    export_bundle(source, tmp_path, source_versions={"scikit-learn": "test"})
    assert {"model.json", "triage_level.txt", "department.txt", "redflag_coefficients.npz"} <= {
        path.name for path in tmp_path.iterdir()
    }
    assert not list(tmp_path.glob("*.pkl"))

    loaded = load_bundle(tmp_path)
    np.testing.assert_allclose(
        source["level_model"].estimator.predict_proba(X),
        loaded["level_model"].estimator.predict_proba(X), atol=1e-12,
    )
    np.testing.assert_allclose(
        source["dept_model"].estimator.predict_proba(X),
        loaded["dept_model"].estimator.predict_proba(X), atol=1e-12,
    )
    old_text = source["rf_vectorizer"].transform(texts)
    new_text = loaded["rf_vectorizer"].transform(texts)
    np.testing.assert_allclose(old_text.toarray(), new_text.toarray(), atol=2e-7)
    old_rf = source["rf"]["RF_CHEST_PAIN_CARDIAC"]["model"].predict_proba(old_text)
    new_rf = loaded["rf"]["RF_CHEST_PAIN_CARDIAC"]["model"].predict_proba(new_text)
    np.testing.assert_allclose(old_rf, new_rf, atol=2e-7)
    probabilities = source["level_model"].estimator.predict_proba(X)
    np.testing.assert_allclose(source["calib"].transform(probabilities),
                               loaded["calib"].transform(probabilities), atol=1e-12)
