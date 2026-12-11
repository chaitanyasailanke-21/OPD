"""
ml_model.py — Gradient-boosting ML model.

Inputs:  feature dict from text_features.extract() + vitals numeric features
Target:  triage_level 1–5 (from train_labels.csv)
Backend: LightGBM → XGBoost → scikit-learn GradientBoosting (auto-selected)

Sample weights:
  missed_emergency (true 1/2, pred ≥3) costs 20×
  → emergency cases weighted 20×, near-emergency 4×, others 1×

The ML model is a SUGGESTION layer only.
rules_engine.py sets the hard floor; ML cannot raise it (make less urgent).
"""
from __future__ import annotations
import os, pickle
from typing import Optional, Any

import numpy as np
import pandas as pd

from ..utils.vitals import CleanVitals, clean, _age_years
from ..utils.text_features import extract, feature_names

MODEL_PATH = os.path.join(os.path.dirname(__file__), "h1_lgbm.pkl")
ABSTAIN_THRESHOLD = 0.40   # ML confidence below this → defer to rules/ABSTAIN


# ─── Vitals → numeric features ───────────────────────────────────────────────

def _vitals_feats(cv: CleanVitals, age: float) -> dict[str, float]:
    return {
        "v_sbp":          cv.sbp   if cv.sbp   is not None else -1.0,
        "v_dbp":          cv.dbp   if cv.dbp   is not None else -1.0,
        "v_hr":           cv.hr    if cv.hr    is not None else -1.0,
        "v_temp":         cv.temp  if cv.temp  is not None else -1.0,
        "v_spo2":         cv.spo2  if cv.spo2  is not None else -1.0,
        "v_n_usable":     float(cv.n_usable),
        "v_sbp_missing":  0.0 if cv.sbp  is not None else 1.0,
        "v_hr_missing":   0.0 if cv.hr   is not None else 1.0,
        "v_temp_missing": 0.0 if cv.temp is not None else 1.0,
        "v_spo2_missing": 0.0 if cv.spo2 is not None else 1.0,
    }


def build_feature_row(row: dict) -> dict[str, float]:
    """Build one feature dict from a raw data row dict."""
    age = _age_years(row.get("age_years", row.get("age_years_col", 0)),
                     row.get("age_months"))
    cv = clean(
        bp_systolic  = row.get("bp_systolic"),
        bp_diastolic = row.get("bp_diastolic"),
        pulse_bpm    = row.get("pulse_bpm"),
        temp_c       = row.get("temp_c"),
        spo2_pct     = row.get("spo2_pct"),
    )
    text_feat = extract(
        chief_complaint    = row.get("chief_complaint"),
        known_conditions   = row.get("known_conditions"),
        current_medications= row.get("current_medications"),
        age_years          = float(row.get("age_years", 0) or 0),
        age_months         = row.get("age_months"),
        sex                = str(row.get("sex", "")),
        pregnant           = str(row.get("pregnant", "")),
    )
    # Arrival features
    arr_hour, arr_dow = -1, -1
    try:
        import pandas as pd_
        ts = pd_.to_datetime(row.get("arrival_ts"), errors="coerce")
        if pd_.notna(ts):
            arr_hour = ts.hour
            arr_dow  = ts.dayofweek
    except Exception:
        pass

    arrival_feat = {
        "arrival_hour": float(arr_hour),
        "arrival_dow":  float(arr_dow),
    }

    return {**_vitals_feats(cv, age), **text_feat, **arrival_feat}


def build_feature_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    rows = [build_feature_row(r) for _, r in df.iterrows()]
    return pd.DataFrame(rows).fillna(-1.0)


# ─── Sample weights ───────────────────────────────────────────────────────────

def under_triage_weights(y: np.ndarray) -> np.ndarray:
    w = np.ones(len(y), dtype=float)
    w[y == 1] = 20.0
    w[y == 2] = 10.0
    w[y == 3] =  3.0
    return w


# ─── Model wrapper ────────────────────────────────────────────────────────────

class TriageModel:

    def __init__(self, estimator: Any = None):
        self.estimator = estimator
        self._backend = "none"
        self._classes = np.array([1, 2, 3, 4, 5])

    # ── Backend selection ────────────────────────────────────────────────

    @staticmethod
    def _make_estimator(n_estimators: int = 400, lr: float = 0.06) -> tuple[Any, str]:
        try:
            import lightgbm as lgb
            return lgb.LGBMClassifier(
                n_estimators=n_estimators, learning_rate=lr,
                num_leaves=63, min_child_samples=20,
                class_weight="balanced",
                n_jobs=-1, verbosity=-1,
            ), "lightgbm"
        except ImportError:
            pass
        try:
            import xgboost as xgb
            return xgb.XGBClassifier(
                n_estimators=n_estimators, learning_rate=lr,
                max_depth=6, eval_metric="mlogloss", n_jobs=-1,
            ), "xgboost"
        except ImportError:
            pass
        from sklearn.ensemble import GradientBoostingClassifier
        return GradientBoostingClassifier(
            n_estimators=min(n_estimators, 150), learning_rate=lr, max_depth=5,
        ), "sklearn"

    # ── Training ─────────────────────────────────────────────────────────

    def fit(self, X: pd.DataFrame, y: np.ndarray,
            sample_weight: Optional[np.ndarray] = None) -> "TriageModel":
        self.estimator, self._backend = self._make_estimator()
        print(f"[TriageModel] backend={self._backend}  X={X.shape}  classes={np.unique(y)}")
        sw = sample_weight if sample_weight is not None else under_triage_weights(y)
        if self._backend == "xgboost":
            self.estimator.fit(X, y - 1, sample_weight=sw)
        else:
            self.estimator.fit(X, y, sample_weight=sw)
        self._classes = np.array([1, 2, 3, 4, 5])
        return self

    # ── Prediction ───────────────────────────────────────────────────────

    def predict(self, X: pd.DataFrame,
                rules_floor: Optional[np.ndarray] = None,
                return_proba: bool = False):
        if self.estimator is None:
            raise RuntimeError("Model not trained.")
        proba = self.estimator.predict_proba(X)   # (N, 5)
        raw   = np.argmax(proba, axis=1)
        levels = raw + 1   # 1-indexed

        # Apply rules floor (more urgent wins)
        if rules_floor is not None:
            rf = np.asarray(rules_floor, dtype=float)
            valid = ~np.isnan(rf) & (rf >= 1) & (rf <= 5)
            levels[valid] = np.minimum(levels[valid], rf[valid].astype(int))

        if return_proba:
            return levels, proba
        return levels

    # ── Persistence ──────────────────────────────────────────────────────

    def save(self, path: str = MODEL_PATH) -> None:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with open(path, "wb") as f:
            pickle.dump({"estimator": self.estimator, "backend": self._backend}, f)
        print(f"[TriageModel] saved → {path}")

    @classmethod
    def load(cls, path: str = MODEL_PATH) -> "TriageModel":
        with open(path, "rb") as f:
            obj = pickle.load(f)
        m = cls(obj["estimator"])
        m._backend = obj["backend"]
        print(f"[TriageModel] loaded ← {path}  (backend={m._backend})")
        return m

    @property
    def is_trained(self) -> bool:
        return self.estimator is not None


_model: Optional[TriageModel] = None

def get_model(auto_load: bool = True) -> TriageModel:
    global _model
    if _model is None or not _model.is_trained:
        if auto_load and os.path.exists(MODEL_PATH):
            _model = TriageModel.load()
        else:
            _model = TriageModel()
    return _model
