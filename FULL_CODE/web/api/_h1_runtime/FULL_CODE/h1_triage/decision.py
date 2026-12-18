"""
decision.py — Expected-cost action selection + calibration + final policy application.

Cost table mirrors evaluate.py exactly:
    missed emergency (true 1/2, pred 3-5)      : 20
    non-emergency under-triage (pred > true)    : 2 * (p - t)
    over-triage (pred < true)                  : 1 * (t - p), capped 4
    ABSTAIN on unassessable or true emergency  : 0
    ABSTAIN otherwise (nurse time)              : 1.5

An action is one of levels 1..5 or ABSTAIN. We pick the action with the
lowest EXPECTED cost under calibrated level probabilities q[1..5] and an
assessed P(assessable) prior. Hard vital-rule floors (Primer Section 8)
are applied AFTER selection and can only make the action more urgent;
they are never weakened here.
"""
from __future__ import annotations
import pickle
from typing import Optional

import numpy as np
import pandas as pd

ABSTAIN = "ABSTAIN"

C_MISSED_EMERGENCY = 20.0
C_UNDER_PER_LEVEL = 2.0
C_OVER_PER_LEVEL = 1.0
C_OVER_CAP = 4.0
C_ABSTAIN_ASSESSABLE = 1.5


class EstimatorWrapper:
    """Stable, pickleable adapter for estimators stored in the H1 bundle."""

    def __init__(self, estimator):
        self.estimator = estimator


# ── Cost of a single (true_level, action_level) pair ─────────────────────────

def pair_cost(t: int, action: int) -> float:
    """t in 1..5 (truth). action in 1..5 (predicted level)."""
    if t <= 2:                       # true emergency
        return 0.0 if action <= 2 else C_MISSED_EMERGENCY
    if action > t:
        return C_UNDER_PER_LEVEL * (action - t)
    if action < t:
        return min(C_OVER_PER_LEVEL * (t - action), C_OVER_CAP)
    return 0.0


def expected_cost(action, q: np.ndarray, p_assess: float,
                  abstain_penalty: Optional[float] = None) -> float:
    """
    action: int 1..5 or 'ABSTAIN'.
    q: calibrated probabilities for true levels 1..5 (sum ~= 1).
    p_assess: P(case is assessable).
    """
    if action == ABSTAIN or action == 0:
        p_nonem = float(1.0 - (q[0] + q[1]))
        penalty = C_ABSTAIN_ASSESSABLE if abstain_penalty is None else float(abstain_penalty)
        return penalty * p_nonem * p_assess
    c = 0.0
    for t in range(1, 6):
        pt = float(q[t - 1])
        if pt > 0:
            c += pt * pair_cost(t, int(action))
    return c


def choose_action(q: np.ndarray, p_assess: float,
                  floor_level: Optional[int] = None,
                  abstain_penalty: Optional[float] = None) -> int:
    """
    Return the cost-minimising action as int 1..5 (ABSTAIN represented by 0).
    Tie-break towards the more urgent (lower) level.
    floor_level: 1, 2, or 3 from the hard rules layer; applied after selection.
    """
    best_a, best_c = 0, expected_cost(ABSTAIN, q, p_assess, abstain_penalty)
    for a in range(1, 6):
        c = expected_cost(a, q, p_assess, abstain_penalty)
        if c < best_c - 1e-12 or (abs(c - best_c) <= 1e-12 and a < best_a):
            best_a, best_c = a, c
    if floor_level is not None and floor_level in (1, 2, 3):
        # ABSTAIN sends an uncertain case to immediate nurse review and is never
        # a downgrade from a vital-rule floor. Apply the floor only to numeric levels.
        if best_a != 0 and best_a > floor_level:
            best_a = floor_level
    return best_a


def choose_actions(q_rows: np.ndarray, p_assess: float,
                   floor_levels: list[Optional[int]],
                   unassessable: np.ndarray,
                   max_abstain_rate: Optional[float] = None,
                   abstain_penalty: Optional[float] = None) -> np.ndarray:
    """Choose expected-cost actions for a batch, optionally limiting discretionary ABSTAINs.

    Section 7 unassessable rows are always referred. For remaining rows, the
    rate cap keeps the ABSTAIN decisions with the largest cost advantage over
    their cheapest allowed numeric action; displaced rows receive that numeric
    action. Stable row order breaks exact ties for reproducibility.
    """
    q_rows = np.asarray(q_rows, dtype=float)
    forced = np.asarray(unassessable, dtype=bool)
    if q_rows.ndim != 2 or q_rows.shape[1] != 5:
        raise ValueError("q_rows must have shape (n, 5)")
    if len(floor_levels) != len(q_rows) or len(forced) != len(q_rows):
        raise ValueError("floors and unassessable must match q_rows")
    if max_abstain_rate is not None and not 0 <= max_abstain_rate <= 1:
        raise ValueError("max_abstain_rate must be None or between 0 and 1")
    if abstain_penalty is not None and (not np.isfinite(abstain_penalty) or abstain_penalty < 0):
        raise ValueError("abstain_penalty must be finite and non-negative")
    p_assess_rows = np.asarray(p_assess, dtype=float)
    if p_assess_rows.ndim == 0:
        p_assess_rows = np.full(len(q_rows), float(p_assess_rows))
    if p_assess_rows.shape != (len(q_rows),) or not np.isfinite(p_assess_rows).all() \
       or np.any((p_assess_rows < 0) | (p_assess_rows > 1)):
        raise ValueError("p_assess must be a probability or one probability per row")

    actions = np.zeros(len(q_rows), dtype=int)
    advantages = np.full(len(q_rows), -np.inf, dtype=float)
    discretionary = []
    for i, q in enumerate(q_rows):
        row_p_assess = float(p_assess_rows[i])
        allowed_max = floor_levels[i] if floor_levels[i] in (1, 2, 3) else 5
        numeric = min(range(1, allowed_max + 1), key=lambda a: (expected_cost(a, q, row_p_assess, abstain_penalty), a))
        numeric_cost = expected_cost(numeric, q, row_p_assess, abstain_penalty)
        abstain_cost = expected_cost(ABSTAIN, q, row_p_assess, abstain_penalty)
        advantages[i] = numeric_cost - abstain_cost
        actions[i] = 0 if abstain_cost <= numeric_cost + 1e-12 else numeric
        if forced[i]:
            actions[i] = 0
        elif actions[i] == 0:
            discretionary.append(i)

    if max_abstain_rate is None:
        return actions
    # Forced Section 7 referrals can exceed the cap; only discretionary calls
    # compete for the remaining total-batch budget.
    slots = max(0, int(np.floor(max_abstain_rate * len(actions))) - int(forced.sum()))
    keep = set(sorted(discretionary, key=lambda i: (-advantages[i], i))[:slots])
    for i in discretionary:
        if i not in keep:
            allowed_max = floor_levels[i] if floor_levels[i] in (1, 2, 3) else 5
            actions[i] = min(range(1, allowed_max + 1),
                             key=lambda a: (expected_cost(a, q_rows[i], float(p_assess_rows[i]), abstain_penalty), a))
    return actions


# ── Per-class isotonic calibration of level probabilities ────────────────────

class LevelCalibrator:
    """Isotonic per class on out-of-fold predicted probabilities."""

    def __init__(self):
        self._iso = []
        self.classes_ = [1, 2, 3, 4, 5]

    def fit(self, probs: np.ndarray, y: np.ndarray) -> "LevelCalibrator":
        from sklearn.isotonic import IsotonicRegression
        self._iso = []
        for c in range(5):
            ir = IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0)
            ir.fit(probs[:, c], (y == (c + 1)).astype(float))
            self._iso.append(ir)
        return self

    def transform(self, probs: np.ndarray) -> np.ndarray:
        q = np.empty_like(probs, dtype=float)
        for c in range(5):
            q[:, c] = self._iso[c].transform(probs[:, c])
        q = np.clip(q, 1e-6, 1.0)
        s = q.sum(axis=1, keepdims=True)
        s[s <= 0] = 1.0
        return q / s


# ── Final policy application (shared by validation and test paths) ───────────

def apply_final(art: dict, bundle: dict) -> dict:
    """
    art   : per-row artefacts {feat_row, kw_flags, rd_level, rd_dept, rd_abstain}
    bundle: {level_model, calib, dept_model, dept_cfg, rf: {code: {...}}, p_assess}
    Returns {level, department, red_flags, confidence}.
    """
    X = pd.DataFrame([art["feat_row"]]).fillna(-1.0)
    Xdept = pd.DataFrame([art.get("dept_feat_row", art["feat_row"])]).fillna(-1.0)

    probs = bundle["level_model"].estimator.predict_proba(X)
    # align columns to classes 1..5
    classes = list(bundle["level_model"].estimator.classes_)
    if classes != [1, 2, 3, 4, 5]:
        re = np.zeros((1, 5))
        for i, c in enumerate(classes):
            re[0, int(c) - 1] = probs[0, i]
        probs = re
    q = bundle["calib"].transform(probs)[0]

    floor = None
    if art["rd_level"] in (1, 2, 3):
        floor = int(art["rd_level"])
    action = int(art["action_override"]) if "action_override" in art else choose_action(
        q, bundle["p_assess"], floor_level=floor)
    # Primer Section 7 marks genuinely unassessable intake as ABSTAIN before cost selection.
    if art.get("rd_abstain", False):
        action = 0

    # ── red flags: per-code policy selected from training OOF only ──────
    if "red_flags_override" in art:
        flags = sorted(set(art["red_flags_override"]))
    else:
        flags: list[str] = []
        rf = bundle["rf"]
        rf_vectorizer = bundle.get("rf_vectorizer")
        rf_X = rf_vectorizer.transform([art.get("rf_text", "")]) if rf_vectorizer is not None else X
        if rf:
            for code, cfg in rf.items():
                mode = cfg.get("mode", "none")
                kw = code in art["kw_flags"]
                mhit = False
                if mode in ("model", "union") and cfg.get("model") is not None:
                    p = float(cfg["model"].predict_proba(rf_X)[0, 1])
                    mhit = p >= cfg.get("thr", 0.5)
                if (mode == "rule" and kw) or (mode == "model" and mhit) \
                   or (mode == "union" and (kw or mhit)):
                    flags.append(code)
        flags = sorted(set(flags))

    # ── department ────────────────────────────────────────────────────────
    dept = art["rd_dept"] or ""
    cfg = bundle["dept_cfg"]
    if action != 0:
        dm = bundle["dept_model"]
        dprobs = dm.estimator.predict_proba(Xdept)
        dcls = list(dm.estimator.classes_)
        top = dcls[int(np.argmax(dprobs[0]))]
        topp = float(np.max(dprobs[0]))
        if cfg.get("mode") == "model" or (cfg.get("mode") == "hybrid" and topp >= cfg.get("tau", 0.3)):
            dept = str(top)
        else:
            dept = dept or str(top)
        if art["rd_level"] in (1, 2):
            dept = "Emergency/Casualty"
    else:
        dept = ""

    conf = 0.30 if action == 0 else float(q[int(action) - 1]) if 1 <= action <= 5 else 0.5
    return {
        "level": ABSTAIN if action == 0 else int(action),
        "department": dept,
        "red_flags": flags,
        "confidence": round(max(0.0, min(1.0, conf)), 3),
    }


# ── persistence ───────────────────────────────────────────────────────────────

def save_bundle(bundle: dict, path: str) -> None:
    with open(path, "wb") as f:
        pickle.dump(bundle, f)


def load_bundle(path: str) -> dict:
    with open(path, "rb") as f:
        return _BundleUnpickler(f).load()


class _BundleUnpickler(pickle.Unpickler):
    """Read the first Group 1 bundle, which stored its wrapper in __main__."""

    def find_class(self, module: str, name: str):
        if module == "__main__" and name == "_Wrap":
            return EstimatorWrapper
        return super().find_class(module, name)
