"""
honest_eval.py — Group 1 honest time-split validation + artifact rebuild.

Steps
  a) Split: TRAIN = arrival_ts <= 2026-08-22, VALID = 2026-08-23..2026-08-29.
     Run the FULL pipeline (rules floors + calibrated level model + expected-cost
     action + tuned red-flag policies + department policy) on VALID and score
     with the official evaluate.py against VALID truth.
  b) Actions chosen by lowest expected cost (decision.py) — not argmax level.
  c) Per-code red-flag classifiers with per-code mode/threshold tuned for F1.
  d) Department policy is frozen before VALID; VALID accuracy is diagnostic only.
  e) Keep the validation-scored, earlier-date model frozen for test prediction;
     record fairness and model/data hashes alongside both recall definitions.
Writes FULL_CODE/web/docs/H1_GROUP1_REPORT.md.
"""
from __future__ import annotations
import hashlib, json, os, subprocess, sys
from datetime import datetime
from time import perf_counter
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage.utils.vitals import (
    clean, _age_years, level1_vital, danger_zone_vitals, amber_vitals,
)
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags, ALL_RF_CODES
from FULL_CODE.h1_triage.utils.red_flag_text import frame_keywords, row_text
from FULL_CODE.h1_triage.models.rules_engine import evaluate as rules_evaluate
from FULL_CODE.h1_triage.models.ml_model import build_feature_row
from FULL_CODE.h1_triage.utils.department_features import build_department_feature_row
from FULL_CODE.h1_triage import decision as D
from FULL_CODE.h1_triage.portable_model import export_bundle

MODELS = ROOT / "FULL_CODE" / "h1_triage" / "models"
PORTABLE_MODEL_DIR = Path(os.environ.get(
    "H1_MODEL_DIR", ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable"
)).resolve()
SUBMISSION_OUT = Path(os.environ.get(
    "H1_CANDIDATE_OUT", ROOT / "submission_candidate" / "H1_predictions_candidate.csv"
)).resolve()
DATA_DIR = Path(os.environ.get("H1_DATA_DIR", ROOT / "data"))

SPLIT_END_TRAIN = pd.Timestamp("2026-08-22 23:59:59")
VALID_END = pd.Timestamp("2026-08-29 23:59:59")


def configured_abstain_cap():
    """Read the frozen training-OOF policy; never infer a cap from validation."""
    policy_path = ROOT / "FULL_CODE" / "h1_triage" / "reports" / "abstain_policy.json"
    if not policy_path.exists():
        return None
    return json.loads(policy_path.read_text(encoding="utf-8")).get("chosen_cap")

THR_GRID = [0.05, 0.10, 0.15, 0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80]
TAU_GRID = [0.0, 0.15, 0.25, 0.35, 0.45, 0.55, 0.70, 0.90, 1.01]

ROMAN_TOKENS = [
    "bukhar", "dard", "pet", "sir", "saans", "seene", "chhati", "ulti",
    "khoon", "jhatke", "kamzori", "daant", "aankh", "kaan", "naak",
    "kamar", "ghutn", "khujli", "zukaam", "dawai", "bacha", "saanp",
    "zeher", "dast", "gabrahat", "noppi", "jwaram", "mirgi", "lakwa",
]


def classify_language(text) -> str:
    s = "" if not isinstance(text, str) else text
    if any("\u0900" <= ch <= "\u097F" for ch in s):
        return "devanagari"
    low = s.lower()
    if any(t in low for t in ROMAN_TOKENS):
        return "romanized_indic"
    return "english_or_other"


def make_level_model():
    import lightgbm as lgb
    return lgb.LGBMClassifier(
        n_estimators=500, learning_rate=0.05, num_leaves=63,
        min_child_samples=25, class_weight=None, n_jobs=1, verbosity=-1,
        random_state=1701, deterministic=True, force_col_wise=True,
    )


def level_weights(y):
    w = np.ones(len(y), dtype=float)
    w[y == 1] = 8.0
    w[y == 2] = 4.0
    w[y == 3] = 2.0
    return w


def artifacts_for(df: pd.DataFrame) -> list[dict]:
    """Per-row: feature row, keyword flags, rules decision."""
    arts = []
    total = len(df)
    for position, (_, r) in enumerate(df.iterrows(), start=1):
        row = r.to_dict()
        age = _age_years(row.get("age_years"), row.get("age_months"))
        preg = str(row.get("pregnant", "") or "")
        sex = str(row.get("sex", "") or "")
        cv = clean(
            bp_systolic=row.get("bp_systolic"), bp_diastolic=row.get("bp_diastolic"),
            pulse_bpm=row.get("pulse_bpm"), temp_c=row.get("temp_c"),
            spo2_pct=row.get("spo2_pct"),
        )
        feat = extract(
            chief_complaint=row.get("chief_complaint"),
            known_conditions=row.get("known_conditions"),
            current_medications=row.get("current_medications"),
            age_years=float(row.get("age_years", 0) or 0),
            age_months=row.get("age_months"), sex=sex, pregnant=preg,
        )
        kw = evaluate_red_flags(feat, cv, age, sex=sex, pregnant=preg)
        rd = rules_evaluate(cv, kw, feat, age, pregnant=preg,
                            resp_distress=bool(feat.get("rf_resp_distress", 0.0)))
        # Keep a live Section 8 vitals trace even when Section 7 sends the case
        # directly for nurse assessment before the normal rule engine returns.
        s8_l1 = level1_vital(cv, age, resp_distress=bool(feat.get("rf_resp_distress", 0.0)))
        if s8_l1:
            s8_vital_rules = [s8_l1]
        else:
            s8_danger = danger_zone_vitals(cv, age, pregnant=preg)
            s8_vital_rules = s8_danger if s8_danger else amber_vitals(cv, age, pregnant=preg)
        arts.append({
            "feat_row": build_feature_row(row),
            "dept_feat_row": build_department_feature_row(row),
            "rf_text": row_text(row),
            "kw_flags": set(kw),
            "rd_level": rd.triage_level,
            "rd_dept": rd.department,
            "rd_abstain": rd.is_abstain,
            "rd_vital_rules": list(s8_vital_rules),
            "rd_reasoning": list(rd.reasoning),
        })
        if position % 5000 == 0:
            print(f"[features] rule/red-flag inputs {position}/{total}", flush=True)
    return arts


def parse_flags(raw) -> list[str]:
    if not isinstance(raw, str) or not raw.strip():
        return []
    return sorted({x.strip().upper() for x in raw.replace(",", ";").split(";") if x.strip()})


def red_flag_targets(labels: pd.Series) -> np.ndarray:
    targets = np.zeros((len(labels), len(ALL_RF_CODES)), dtype=np.uint8)
    code_idx = {code: i for i, code in enumerate(ALL_RF_CODES)}
    for i, raw in enumerate(labels):
        for code in parse_flags(raw):
            if code in code_idx:
                targets[i, code_idx[code]] = 1
    return targets


def make_rf_vectorizer():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.pipeline import FeatureUnion

    return FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 2), min_df=2,
                                  max_features=50_000, sublinear_tf=True,
                                  strip_accents="unicode")),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5),
                                  min_df=3, max_features=30_000,
                                  sublinear_tf=True, dtype=np.float32)),
    ])


def _vectorize_fold(train_texts: list[str], holdout_texts: list[str]):
    """Fit text vocabulary on the fold's training rows only."""
    vectorizer = make_rf_vectorizer()
    train_matrix = vectorizer.fit_transform(train_texts)
    holdout_matrix = vectorizer.transform(holdout_texts)
    return train_matrix, holdout_matrix, vectorizer


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def sha256_frame(frame: pd.DataFrame) -> str:
    """Hash row data in memory without writing visit details into reports."""
    payload = pd.util.hash_pandas_object(frame, index=False).values.tobytes()
    return hashlib.sha256(payload).hexdigest()


def sha256_tree(folder: Path) -> str:
    digest = hashlib.sha256()
    for path in sorted(item for item in folder.rglob("*") if item.is_file()):
        digest.update(path.relative_to(folder).as_posix().encode("utf-8"))
        with path.open("rb") as source:
            for block in iter(lambda: source.read(1024 * 1024), b""):
                digest.update(block)
    return digest.hexdigest()


def f1_for(pred: np.ndarray, truth: np.ndarray) -> float:
    tp = int(np.sum(pred & truth.astype(bool)))
    fp = int(np.sum(pred & ~truth.astype(bool)))
    fn = int(np.sum(~pred & truth.astype(bool)))
    den = 2 * tp + fp + fn
    return 2 * tp / den if den else 1.0


def fit_red_flag_policies(train_texts: list[str], y_train: np.ndarray, kw_train: np.ndarray):
    """Tune from OOF predictions; each fold's text vocabulary excludes its holdout."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import precision_recall_curve
    from sklearn.model_selection import KFold

    rf_cfg: dict[str, dict] = {}
    oof_predictions = np.zeros_like(y_train, dtype=float)
    # Shared folds limit feature extraction to three fold-specific vocabularies.
    folds = []
    splitter = KFold(n_splits=3, shuffle=True, random_state=17)
    for fit_idx, hold_idx in splitter.split(np.arange(len(train_texts))):
        X_fit, X_hold, _ = _vectorize_fold(
            [train_texts[i] for i in fit_idx], [train_texts[i] for i in hold_idx]
        )
        folds.append((fit_idx, hold_idx, X_fit, X_hold))
    full_vectorizer = make_rf_vectorizer()
    X_full = full_vectorizer.fit_transform(train_texts)

    for j, code in enumerate(ALL_RF_CODES):
        y = y_train[:, j].astype(int)
        model = None
        if y.sum() >= 9 and y.sum() < len(y):
            for fit_idx, hold_idx, X_fit, X_hold in folds:
                fold = LogisticRegression(C=0.5, class_weight="balanced",
                                          solver="liblinear", max_iter=250)
                # A rare code can be absent from one fit partition; no positive
                # probability is estimated for that held-out fold.
                if np.unique(y[fit_idx]).size < 2:
                    continue
                fold.fit(X_fit, y[fit_idx])
                oof_predictions[hold_idx, j] = fold.predict_proba(X_hold)[:, 1]
            model = LogisticRegression(C=0.5, class_weight="balanced",
                                       solver="liblinear", max_iter=250)
            model.fit(X_full, y)

        best_f1, best_mode, best_thr = 0.0, "none", 1.0
        rule_f1 = f1_for(kw_train[:, j], y)
        if rule_f1 > best_f1:
            best_f1, best_mode, best_thr = rule_f1, "rule", 0.5
        if model is not None:
            precision, recall, thresholds = precision_recall_curve(y, oof_predictions[:, j])
            f1s = np.divide(2 * precision * recall, precision + recall,
                            out=np.zeros_like(precision), where=(precision + recall) > 0)
            top = np.argsort(f1s[:-1])[-20:]
            candidates = sorted({float(np.clip(thresholds[i], 0.005, 0.995)) for i in top})
            for threshold in candidates:
                model_hits = oof_predictions[:, j] >= threshold
                for mode, candidate in (("model", model_hits),
                                        ("union", kw_train[:, j] | model_hits)):
                    candidate_f1 = f1_for(candidate, y)
                    if candidate_f1 > best_f1 + 1e-9:
                        best_f1, best_mode, best_thr = candidate_f1, mode, threshold
        rf_cfg[code] = {"mode": best_mode, "thr": best_thr, "model": model}

    chosen_train = np.zeros_like(y_train, dtype=bool)
    for j, code in enumerate(ALL_RF_CODES):
        cfg = rf_cfg[code]
        if cfg["mode"] == "rule":
            chosen_train[:, j] = kw_train[:, j]
        elif cfg["mode"] == "model":
            chosen_train[:, j] = oof_predictions[:, j] >= cfg["thr"]
        elif cfg["mode"] == "union":
            chosen_train[:, j] = kw_train[:, j] | (oof_predictions[:, j] >= cfg["thr"])
    tp = int(np.sum(chosen_train & y_train.astype(bool)))
    fp = int(np.sum(chosen_train & ~y_train.astype(bool)))
    fn = int(np.sum(~chosen_train & y_train.astype(bool)))
    den = 2 * tp + fp + fn
    oof_f1 = 2 * tp / den if den else 1.0
    return rf_cfg, oof_f1, chosen_train, full_vectorizer


def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    rep: list[str] = ["# H1 — Group 1 honest validation report", ""]

    # ── load & merge ──────────────────────────────────────────────────────
    intake = pd.read_csv(DATA_DIR / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(DATA_DIR / "train_labels.csv", encoding="utf-8")
    df = intake.merge(labels, on="visit_id", how="inner")
    df["ts"] = pd.to_datetime(df["arrival_ts"], errors="coerce")
    df = df.sort_values("ts").reset_index(drop=True)
    print(f"[data] merged {len(df)} labeled training rows", flush=True)

    tr = df[df.ts <= SPLIT_END_TRAIN].reset_index(drop=True)
    va = df[(df.ts > SPLIT_END_TRAIN) & (df.ts <= VALID_END)].reset_index(drop=True)
    print(f"[split] train={len(tr)}  valid={len(va)}")
    assert len(tr) > 1000 and len(va) > 500

    from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe
    Xtr_full = build_feature_dataframe(tr)
    Xva = build_feature_dataframe(va)
    print("[features] structured level features ready", flush=True)
    ytr = tr["triage_level"].values.astype(int)
    yva = va["triage_level"].values.astype(int)

    arts_tr = artifacts_for(tr)
    arts_va = artifacts_for(va)
    print("[features] rule and red-flag inputs ready", flush=True)

    p_assess = float((tr["assessable"].astype(int) == 1).mean())
    print(f"[prior] P(assessable) = {p_assess:.4f}")
    max_abstain_rate = configured_abstain_cap()
    print(f"[abstain] frozen training-OOF max rate = {max_abstain_rate}")

    # ── (a)(b) level model + calibration + expected-cost actions ─────────
    lvl = make_level_model()
    lvl.fit(Xtr_full, ytr, sample_weight=level_weights(ytr))
    print("[fit] level estimator trained", flush=True)

    from sklearn.model_selection import StratifiedKFold
    oof = np.zeros((len(tr), 5))
    skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=7)
    for ftr_, fva_ in skf.split(Xtr_full, ytr):
        m = make_level_model()
        m.fit(Xtr_full.iloc[ftr_], ytr[ftr_], sample_weight=level_weights(ytr[ftr_]))
        p = m.predict_proba(Xtr_full.iloc[fva_])
        cls = list(m.classes_)
        for i, c in enumerate(cls):
            oof[fva_, int(c) - 1] = p[:, i]
    print("[fit] level OOF calibration predictions ready", flush=True)
    cal = D.LevelCalibrator().fit(oof, ytr)

    def probs_matrix(model, X):
        p = model.predict_proba(X)
        cls = list(model.classes_)
        out = np.zeros((len(X), 5))
        for i, c in enumerate(cls):
            out[:, int(c) - 1] = p[:, i]
        return out

    q_va = cal.transform(probs_matrix(lvl, Xva))

    # ── (c) per-code text models; thresholds selected on training OOF only ──
    from FULL_CODE.h1_triage.utils.red_flag_text import apply_red_flag_policies
    from sklearn.linear_model import LogisticRegression
    import lightgbm as lgb

    train_texts = [a["rf_text"] for a in arts_tr]
    kw_tr_rows = frame_keywords(tr)
    kw_va_rows = frame_keywords(va)
    kw_tr = np.array([[code in row for code in ALL_RF_CODES] for row in kw_tr_rows], dtype=bool)
    yflags_tr = red_flag_targets(tr["red_flags"])
    yflags_va = red_flag_targets(va["red_flags"])
    rf_cfg, rf_oof_f1, rf_oof_predictions, rf_vectorizer = fit_red_flag_policies(
        train_texts, yflags_tr, kw_tr
    )
    print("[fit] fold-isolated red-flag text policies trained", flush=True)
    bundle_va = {
        "level_model": D.EstimatorWrapper(lvl), "calib": cal,
        "dept_model": None, "dept_cfg": {"mode": "model", "tau": 0.0},
        "rf": rf_cfg, "rf_vectorizer": rf_vectorizer, "p_assess": p_assess,
        "max_abstain_rate": max_abstain_rate,
    }
    rf_valid_predictions = apply_red_flag_policies(va, bundle_va)
    valid_matrix = np.zeros_like(yflags_va, dtype=bool)
    for i, codes in enumerate(rf_valid_predictions):
        for code in codes:
            valid_matrix[i, ALL_RF_CODES.index(code)] = True
    rf_f1_va = f1_for(valid_matrix, yflags_va)
    print(f"[rf] train OOF micro-F1={rf_oof_f1:.4f}; VALID micro-F1={rf_f1_va:.4f}")

    # ── (d) fixed department policy; VALID is diagnostic only ────────────
    Xtr_dept = pd.DataFrame([a["dept_feat_row"] for a in arts_tr]).fillna(-1.0)
    Xva_dept = pd.DataFrame([a["dept_feat_row"] for a in arts_va]).fillna(-1.0)
    yd_tr = tr["department"].astype(str).values
    yd_va = va["department"].astype(str).values
    dmodel = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.06, num_leaves=63,
                                n_jobs=1, verbosity=-1, random_state=1701,
                                deterministic=True, force_col_wise=True)
    dmodel.fit(Xtr_dept, yd_tr)
    print("[fit] department estimator trained", flush=True)
    dva = dmodel.predict_proba(Xva_dept)
    dcls = list(dmodel.classes_)
    dpred = np.array([dcls[i] for i in np.argmax(dva, axis=1)])
    acc_model = float((dpred == yd_va).mean())
    rd_dept_va = np.array([a["rd_dept"] or "" for a in arts_va])
    acc_rules = float((rd_dept_va == yd_va).mean())
    dept_mode, dept_tau, dept_acc_va = "model", 0.0, acc_model
    print(f"[dept] VALID acc model={acc_model:.4f} rules={acc_rules:.4f}; fixed policy=model")

    # Freeze the model trained only on the earlier time split. Validation and
    # test inference both use the same portable predict_frame path as the API.
    bundle_va["dept_model"] = D.EstimatorWrapper(dmodel)
    versions = {}
    from importlib.metadata import PackageNotFoundError, version
    for package in ("numpy", "pandas", "scikit-learn", "scipy", "lightgbm"):
        try:
            versions[package] = version(package)
        except PackageNotFoundError:
            versions[package] = "not-installed"
    export_bundle(bundle_va, PORTABLE_MODEL_DIR, source_versions=versions)
    from FULL_CODE.h1_triage.predict_portable import predict_frame
    validation_started = perf_counter()
    vsub = predict_frame(va, PORTABLE_MODEL_DIR)
    validation_inference_ms = (perf_counter() - validation_started) * 1000
    # Predicted L1-2 rate vs true emergency rate on VALID
    pmap = vsub.set_index("visit_id")["triage_level"]
    merged = va.assign(pred=vsub["triage_level"].values)
    pred12 = ((merged.pred.isin(["1", "2"])) | (merged.pred == "ABSTAIN")).astype(float).mean()
    pred12_strict = (merged.pred.isin(["1", "2"])).astype(float).mean()
    true_em = (merged.true_emergency.astype(int) == 1).mean()
    print(f"[rate] VALID pred L1-2(+ABSTAIN)={pred12:.4f} strict L1-2={pred12_strict:.4f} true emergency={true_em:.4f}")

    # Use the official scoring function in memory so no visit-level validation
    # IDs or complaints are written to repository files.
    from FULL_CODE.h1_triage.official_evaluate import score as official_score
    prediction_eval = pd.DataFrame({
        "visit_id": vsub.visit_id,
        "p_level": vsub.triage_level.map(lambda value: 0 if str(value).upper() == "ABSTAIN" else int(value)),
        "p_dept": vsub.department,
        "p_flags": vsub.red_flags.map(parse_flags),
        "p_conf": pd.to_numeric(vsub.confidence, errors="coerce"),
    })
    truth_eval = pd.DataFrame({
        "visit_id": va.visit_id,
        "t_level": va.triage_level.astype(int),
        "t_emerg": va.true_emergency.astype(int),
        "t_assess": va.assessable.astype(int),
        "t_flags": va.red_flags.map(parse_flags),
        "t_dept": va.department.astype(str),
    })
    score = official_score(prediction_eval, truth_eval)
    print(f"[validation] official scorer completed: primary={score['primary_score']:.6f}", flush=True)
    predicted_level = vsub["triage_level"].astype(str)
    true_emergency_mask = va["true_emergency"].astype(int).eq(1)
    n_true_emergencies = int(true_emergency_mask.sum())
    strict_hits = int((predicted_level.isin(["1", "2"]) & true_emergency_mask).sum())
    inclusive_hits = int((predicted_level.isin(["1", "2", "ABSTAIN"]) & true_emergency_mask).sum())
    strict_recall = strict_hits / n_true_emergencies if n_true_emergencies else 1.0
    inclusive_recall = inclusive_hits / n_true_emergencies if n_true_emergencies else 1.0
    explicit_calls = int(predicted_level.isin(["1", "2"]).sum())
    explicit_precision = strict_hits / explicit_calls if explicit_calls else 1.0
    abstain_mask = predicted_level.eq("ABSTAIN")
    abstain_unassessable = int((abstain_mask & va["assessable"].astype(int).eq(0)).sum())
    abstain_assessable = int((abstain_mask & va["assessable"].astype(int).eq(1)).sum())
    section7_mask = np.array([bool(item["rd_abstain"]) for item in arts_va], dtype=bool)
    section7_abstain_count = int(section7_mask.sum())
    section7_truth_mismatch = int(np.sum(section7_mask != va["assessable"].astype(int).eq(0).to_numpy()))
    report_dir = ROOT / "FULL_CODE" / "h1_triage" / "reports"
    report_dir.mkdir(parents=True, exist_ok=True)
    # Keep the minimal ID/label/prediction pair needed to rerun the official
    # scorer; complaint text, vitals and names are intentionally excluded.
    vsub.to_csv(report_dir / "validation_predictions.csv", index=False, encoding="utf-8")
    va[["visit_id", "triage_level", "department", "true_emergency", "red_flags", "assessable"]].to_csv(
        report_dir / "validation_truth.csv", index=False, encoding="utf-8"
    )
    aligned_ids = vsub["visit_id"].astype(str).reset_index(drop=True).equals(
        va["visit_id"].astype(str).reset_index(drop=True)
    )
    if not aligned_ids:
        raise RuntimeError("Validation prediction IDs do not exactly match validation truth IDs.")
    print(f"[validation] ID-BY-ID CHECK: PASS ({len(va)} exact ordered ID matches)")
    print(f"[validation] strict recall={strict_recall:.6f}; inclusive recall={inclusive_recall:.6f}; "
          f"explicit L1/2 precision={explicit_precision:.6f}")
    print(f"[validation] ABSTAIN total={int(abstain_mask.sum())}; forced Section 7={section7_abstain_count}; "
          f"forced-vs-label unassessable mismatches={section7_truth_mismatch}; "
          f"discretionary on assessable={abstain_assessable}")

    # Same-period baseline comparison uses the exact same official scorer.
    from FULL_CODE.h1_triage.baseline import predict as baseline_predict
    baseline_raw = baseline_predict(va)
    baseline_eval = pd.DataFrame({
        "visit_id": baseline_raw.visit_id,
        "p_level": baseline_raw.triage_level.map(
            lambda x: 0 if str(x).upper() == "ABSTAIN" else int(x)),
        "p_dept": baseline_raw.department.fillna(""),
        "p_flags": baseline_raw.red_flags.map(parse_flags),
        "p_conf": pd.to_numeric(baseline_raw.confidence, errors="coerce"),
    })
    baseline_score = official_score(baseline_eval, truth_eval)
    baseline_levels = baseline_raw["triage_level"].astype(str)
    baseline_strict_hits = int((baseline_levels.isin(["1", "2"]).to_numpy() & true_emergency_mask.to_numpy()).sum())
    baseline_inclusive_hits = int((baseline_levels.isin(["1", "2", "ABSTAIN"]).to_numpy() & true_emergency_mask.to_numpy()).sum())
    baseline_calls = int(baseline_levels.isin(["1", "2"]).sum())
    baseline_abstain = int(baseline_levels.eq("ABSTAIN").sum())
    baseline_strict_recall = baseline_strict_hits / n_true_emergencies if n_true_emergencies else 1.0
    baseline_inclusive_recall = baseline_inclusive_hits / n_true_emergencies if n_true_emergencies else 1.0
    baseline_precision = baseline_strict_hits / baseline_calls if baseline_calls else 1.0
    baseline_score.update({
        "strict_emergency_recall": baseline_strict_recall,
        "abstain_inclusive_emergency_recall": baseline_inclusive_recall,
        "explicit_level_1_2_precision": baseline_precision,
        "n_level_1_2_calls": baseline_calls,
        "n_abstain_calls": baseline_abstain,
    })

    # ── (e) fairness report on VALID ────────────────────────────────────
    merged["age_value"] = va.apply(lambda r: _age_years(r.get("age_years"), r.get("age_months")), axis=1).values
    merged["lang"] = va["chief_complaint"].map(classify_language).values
    def band(a):
        a = float(a)
        return "under 2" if a < 2 else "2-14" if a < 15 else "15-59" if a < 60 else "60+"
    merged["band"] = merged.age_value.map(band)
    fair_rows = []
    def metrics_for(mask, label):
        group = merged[mask]
        em_group = group[group.true_emergency.astype(int) == 1]
        recall = float(em_group.pred.isin(["1", "2", "ABSTAIN"]).mean()) if len(em_group) else None
        nonem = group[group.true_emergency.astype(int) == 0]
        over = float(nonem.pred.isin(["1", "2"]).mean()) if len(nonem) else None
        fair_rows.append({"group": label, "n": int(len(group)), "n_emergencies": int(len(em_group)),
                          "emergency_recall": round(recall, 4) if recall is not None else None,
                          "over_triage_rate": round(over, 4) if over is not None else None})
    for b in ["under 2", "2-14", "15-59", "60+"]:
        metrics_for(merged.band == b, f"age={b}")
    for s in ["M", "F", "Other"]:
        metrics_for(merged.sex.astype(str).str.upper() == s, f"sex={s}")
    lang_groups = {"English": "english_or_other", "Hinglish": "romanized_indic", "Devanagari": "devanagari"}
    for label, code in lang_groups.items():
        metrics_for(merged.lang == code, f"complaint_style={label}")
    recall_values = [x["emergency_recall"] for x in fair_rows if x["emergency_recall"] is not None]
    best_recall = max(recall_values) if recall_values else None
    fairness_gap_notes = [f"{x['group']} recall is more than 0.05 below best group" for x in fair_rows
                          if best_recall is not None and x["emergency_recall"] is not None and best_recall - x["emergency_recall"] > 0.05]

    # Keep the exact model that earned the time-split validation score for
    # submission inference; this makes its model hash match the reported score.
    bundle = bundle_va
    print(f"[model] frozen validation-trained portable artifacts -> {PORTABLE_MODEL_DIR}")
    portable_model_sha256 = sha256_tree(PORTABLE_MODEL_DIR)

    test = pd.read_csv(DATA_DIR / "intake_test.csv", encoding="utf-8")
    test_started = perf_counter()
    sub = predict_frame(test, PORTABLE_MODEL_DIR)
    test_inference_ms = (perf_counter() - test_started) * 1000
    sub["red_flags"] = sub["red_flags"].fillna("")
    sub["department"] = sub["department"].fillna("")
    out = SUBMISSION_OUT
    protected_submission = (ROOT / "submission").resolve()
    candidate_root = (ROOT / "submission_candidate").resolve()
    if out == protected_submission or protected_submission in out.parents:
        raise RuntimeError("Refusing to write predictions under protected submission/.")
    if out != candidate_root and candidate_root not in out.parents:
        raise RuntimeError("New predictions must be written under submission_candidate/.")
    out.parent.mkdir(parents=True, exist_ok=True)
    sub.to_csv(out, index=False, encoding="utf-8")
    print(f"[candidate] wrote {len(sub)} rows -> {out}")
    print("[submit] dist:", sub.triage_level.value_counts().sort_index().to_dict())

    sys.path.insert(0, str(ROOT))
    from FULL_CODE.h1_triage.official_evaluate import load_submission
    load_submission(str(out))
    print("[submit] FORMAT CHECK: PASS")
    test_ids = test["visit_id"].astype(str).reset_index(drop=True)
    submission_ids = sub["visit_id"].astype(str).reset_index(drop=True)
    if not test_ids.equals(submission_ids):
        raise RuntimeError("Submission visit IDs/order do not exactly match the organizer test input.")
    print(f"[submit] ID-BY-ID CHECK: PASS ({len(test_ids)} exact ordered ID matches)")
    submission_path = ROOT / "submission" / "H1_predictions.csv"
    write_official_submission = os.environ.get("H1_WRITE_SUBMISSION") == "1"
    if write_official_submission:
        submission_path.parent.mkdir(parents=True, exist_ok=True)
        import shutil
        shutil.copyfile(out, submission_path)
        load_submission(str(submission_path))
        print("[submit] OFFICIAL PATH FORMAT CHECK: PASS (submission/H1_predictions.csv)")
    else:
        print("[submit] tracked submission left unchanged; set H1_WRITE_SUBMISSION=1 to replace it")

    # ── report file ──────────────────────────────────────────────────────
    rep += [f"Generated {datetime.now().astimezone().isoformat()} (synthetic data)", "",
            "## Time-split", f"- TRAIN rows: {len(tr)} (2026-08-03..22)",
            f"- VALID rows: {len(va)} (2026-08-23..29)",
            f"- P(assessable) prior: {p_assess:.4f}", "",
            "## VALID score (official evaluate.py)",
            f"- primary_score: {score['primary_score']}",
            f"- inclusive emergency recall: {inclusive_recall:.6f} ({inclusive_hits}/{n_true_emergencies})",
            f"- strict emergency recall (explicit Level 1/2 only): {strict_recall:.6f} ({strict_hits}/{n_true_emergencies})",
            f"- explicit Level 1/2 precision: {explicit_precision:.6f} ({strict_hits}/{explicit_calls})",
            f"- normalised_safety: {score['normalised_safety_score']}  team_cost={score['team_cost']} vs ref={score['reference_cost_all_level4']}",
            f"- department_accuracy: {score['department_accuracy']}",
            f"- red_flag_micro_f1: {score['red_flag_micro_f1']} (P={score['red_flag_precision']} R={score['red_flag_recall']})",
            f"- exact level accuracy: {score['exact_level_accuracy_non_abstained']}",
            f"- missed emergencies: {score['n_missed_emergencies']}",
            f"- over-triage cost: {score['cost_breakdown']['over_triage']}",
            f"- abstained: {score['n_abstain']} (unassessable: {abstain_unassessable}; assessable: {abstain_assessable})", "",
            "## Same-period baseline (official scorer)",
            f"- baseline primary: {baseline_score['primary_score']} (ours {score['primary_score']})",
            f"- baseline emergency recall: {baseline_score['emergency_recall']} (ours {score['emergency_recall']})",
            f"- baseline normalised safety: {baseline_score['normalised_safety_score']} (ours {score['normalised_safety_score']})",
            f"- baseline department accuracy: {baseline_score['department_accuracy']} (ours {score['department_accuracy']})",
            f"- baseline red-flag micro-F1: {baseline_score['red_flag_micro_f1']} (ours {score['red_flag_micro_f1']}; target > 0.365)", "",
            "## Rates", f"- predicted strict L1-2 rate: {pred12_strict:.4f} ({pred12_strict:.1%})",
            f"- true emergency rate: {true_em:.4f} ({true_em:.1%}); strict predicted rate / true rate = {pred12_strict / true_em:.2f}x",
            f"- predicted L1-2-or-ABSTAIN rate: {pred12:.4f}",
            "", "## Department policy (all validation rows, diagnostic)",
            f"- text + age model accuracy: {acc_model:.4f}; rules routing accuracy: {acc_rules:.4f}; policy: model", "",
            "## Red-flag policy", f"- training OOF micro-F1 used for policy selection: {rf_oof_f1:.4f}",
            f"- VALID micro-F1 (untouched holdout): {rf_f1_va:.4f}",
            f"- per-code policy mix: " + ", ".join(
                f"{m}:{sum(1 for v in rf_cfg.values() if v['mode'] == m)}"
                for m in ("rule", "model", "union", "none")
                if any(v['mode'] == m for v in rf_cfg.values())), "",
            "## Fairness — emergency recall and over-triage on VALID",
            "| group | visits | emergencies | emergency recall | over-triage rate |", "|---|---:|---:|---:|---:|"]
    for item in fair_rows:
        rep.append(f"| {item['group']} | {item['n']} | {item['n_emergencies']} | {item['emergency_recall'] if item['emergency_recall'] is not None else 'n/a'} | {item['over_triage_rate'] if item['over_triage_rate'] is not None else 'n/a'} |")
    rep += ["", "## Historical in-sample scores (not comparable to this holdout)",
            "- baseline.py on all training rows: primary 0.4645 / ER 0.5544 / dept 0.6492 / RF-F1 0.3653",
            "- earlier full-fit model on its training rows: primary 0.6537 / ER 1.0000", "",
            "## Candidate predictions", f"- generated at {out} with portable artifacts in {PORTABLE_MODEL_DIR}",
            "- official load_submission format check: PASS", ""]
    report_dir = ROOT / "FULL_CODE" / "web" / "docs"
    report_dir.mkdir(parents=True, exist_ok=True)
    rep += ["", "## Fairness gap review"]
    rep += [f"- NOTE: {note}. Review limitation: subgroup recall is reported, not independently recalibrated." for note in fairness_gap_notes] or ["- No observed subgroup is more than 0.05 below the best recall."]
    report_path = report_dir / "H1_RESULTS.md"
    report_path.write_text("\n".join(rep), encoding="utf-8")
    (report_dir / "H1_GROUP1_REPORT.md").write_text("\n".join(rep), encoding="utf-8")
    reports_dir = ROOT / "FULL_CODE" / "h1_triage" / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)
    split_report = {"train_start": "2026-08-03", "train_end": "2026-08-22",
                    "validation_start": "2026-08-23", "validation_end": "2026-08-29"}
    safe_score = {key: value for key, value in score.items()
                  if key not in {"missed_emergency_examples", "missing_prediction_examples"}}
    safe_baseline_score = {key: value for key, value in baseline_score.items()
                           if key not in {"missed_emergency_examples", "missing_prediction_examples"}}
    validation_report = {"split": split_report, "score": safe_score, "baseline": safe_baseline_score,
                         "rates": {"predicted_strict_level_1_2": pred12_strict,
                                   "true_emergency": true_em,
                                   "strict_emergency_recall": strict_recall,
                                   "abstain_inclusive_emergency_recall": inclusive_recall,
                                   "explicit_level_1_2_precision": explicit_precision,
                                   "abstain_on_unassessable": abstain_unassessable,
                                   "abstain_on_assessable": abstain_assessable},
                         "fairness": fair_rows, "fairness_gap_notes": fairness_gap_notes}
    (reports_dir / "validation.json").write_text(json.dumps(validation_report, indent=2), encoding="utf-8")

    fit_hash = sha256_frame(tr.drop(columns=["ts"], errors="ignore"))
    validation_truth_hash = sha256_frame(va.drop(columns=["ts"], errors="ignore"))
    validation_predictions_hash = hashlib.sha256(
        vsub.to_csv(index=False, lineterminator="\n").encode("utf-8")
    ).hexdigest()
    source_paths = [Path(__file__), Path(__file__).with_name("decision.py"),
                    Path(__file__).with_name("predict_portable.py"),
                    Path(__file__).with_name("portable_model.py"),
                    ROOT / "FULL_CODE" / "h1_triage" / "models" / "ml_model.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "utils" / "text_features.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "utils" / "red_flags.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "utils" / "red_flag_text.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "utils" / "vitals.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "utils" / "department_features.py",
                    ROOT / "FULL_CODE" / "h1_triage" / "official_evaluate.py"]
    source_hashes = {path.relative_to(ROOT).as_posix(): sha256_file(path) for path in source_paths}
    data_hashes = {name: sha256_file(DATA_DIR / name) for name in
                   ("intake_train.csv", "train_labels.csv", "intake_test.csv")}
    run_manifest = {
        "git_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "working_tree_dirty": bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip()),
        "command": "python -m FULL_CODE.h1_triage.honest_eval",
        "training": {
            "random_seed": 1701,
            "level_model": {"n_estimators": 500, "learning_rate": 0.05, "num_leaves": 63,
                            "min_child_samples": 25, "n_jobs": 1, "deterministic": True},
            "department_model": {"n_estimators": 400, "learning_rate": 0.06, "num_leaves": 63,
                                 "n_jobs": 1, "deterministic": True},
            "level_oof_seed": 7, "red_flag_oof_seed": 17,
        },
        "split": {"train_end": "2026-08-22", "validation_start": "2026-08-23", "validation_end": "2026-08-29"},
        "rows": {"train": len(tr), "validation": len(va), "test": len(test)},
        "inference_timing": {
            "validation_batch_ms": round(validation_inference_ms, 3),
            "validation_ms_per_visit": round(validation_inference_ms / max(1, len(va)), 4),
            "submission_batch_ms": round(test_inference_ms, 3),
            "submission_ms_per_visit": round(test_inference_ms / max(1, len(test)), 4),
            "measurement": "local predict_frame batch wall time; excludes model training and HTTP/browser overhead",
        },
        "hashes": {"source_files_sha256": source_hashes, "data_files_sha256": data_hashes,
                   "fit_rows_sha256": fit_hash, "validation_truth_rows_sha256": validation_truth_hash,
                   "validation_predictions_sha256": validation_predictions_hash,
                   "candidate_csv_sha256": sha256_file(out),
                   "submission_csv_sha256": sha256_file(out) if write_official_submission else None,
                   "existing_official_submission_csv_sha256": (
                       sha256_file(submission_path) if submission_path.is_file() else None
                   ),
                   "validation_scored_portable_model_sha256": portable_model_sha256,
                   "submission_portable_model_sha256": sha256_tree(PORTABLE_MODEL_DIR)},
        "policy": {"max_abstain_rate": max_abstain_rate, "section_8_floor": True,
                   "red_flag_oof_vocabulary_fit_inside_fold": True},
        "submission_path_updated": write_official_submission,
    }
    run_manifest["validation_recipe_sha256"] = hashlib.sha256(
        json.dumps({"fit_rows_sha256": fit_hash, "source_files_sha256": source_hashes,
                    "policy": run_manifest["policy"]}, sort_keys=True).encode("utf-8")
    ).hexdigest()
    (reports_dir / "current_run_manifest.json").write_text(json.dumps(run_manifest, indent=2), encoding="utf-8")
    (reports_dir / "validation.json").write_text(json.dumps({**validation_report,
        "manifest": run_manifest}, indent=2), encoding="utf-8")
    metrics_lines = [
        "# Current H1 model metrics",
        "",
        f"Generated: {datetime.now().astimezone().isoformat()}",
        f"Git commit: `{run_manifest['git_commit']}` (working tree dirty: {run_manifest['working_tree_dirty']})",
        f"Command: `{run_manifest['command']}` with `--data-dir <organizer-data>`",
        f"Training window: through 2026-08-22 ({len(tr)} rows); validation: 2026-08-23 to 2026-08-29 ({len(va)} rows)",
        f"Test predictions: {len(test)} rows; test labels were not read.",
        "",
        "## Validation result (official scoring implementation)",
        "",
        f"- Primary score: **{score['primary_score']:.6f}**",
        f"- Safety: {score['normalised_safety_score']:.6f}; cost {score['team_cost']:.3f} / reference {score['reference_cost_all_level4']:.3f}",
        f"- Strict emergency recall (explicit Level 1/2 only): **{strict_recall:.6f}** ({strict_hits}/{n_true_emergencies})",
        f"- ABSTAIN-inclusive emergency recall: **{inclusive_recall:.6f}** ({inclusive_hits}/{n_true_emergencies})",
        f"- Explicit Level 1/2 precision: {explicit_precision:.6f} ({strict_hits}/{explicit_calls})",
        f"- ABSTAIN: {int(abstain_mask.sum())} total; {abstain_unassessable} unassessable; {abstain_assessable} assessable under frozen expected-cost policy.",
        f"- Section 7 forced referrals: {section7_abstain_count}; forced-referral vs label unassessable mismatches: {section7_truth_mismatch}.",
        f"- Department accuracy: {score['department_accuracy']:.6f}; red-flag micro-F1: {score['red_flag_micro_f1']:.6f}; missed emergencies: {score['n_missed_emergencies']}.",
        f"- Baseline strict recall: {baseline_strict_recall:.6f}; baseline ABSTAIN-inclusive recall: {baseline_inclusive_recall:.6f}; baseline explicit Level 1/2 precision: {baseline_precision:.6f}.",
        "",
        "## Model and data identity",
        "",
        f"- Validation-scored portable model SHA-256: `{portable_model_sha256}`",
        f"- Submission CSV SHA-256: `{run_manifest['hashes']['submission_csv_sha256']}`",
        f"- Validation recipe SHA-256: `{run_manifest['validation_recipe_sha256']}`",
        f"- Data file SHA-256 values: `{json.dumps(data_hashes, sort_keys=True)}`",
        f"- Model package versions: `{json.dumps(versions, sort_keys=True)}`; Python `{sys.version.split()[0]}`.",
        "- The deployed demo API and the batch submission both call `predict_portable.predict_frame` with this same artifact directory.",
        "- The model was fit on the earlier training window only; the same model scored validation and generated test predictions. No validation labels were used to fit it.",
        "",
        "## Local inference timing",
        "",
        f"- Validation batch: {validation_inference_ms:.3f} ms total; {validation_inference_ms / max(1, len(va)):.4f} ms/visit.",
        f"- Test batch: {test_inference_ms:.3f} ms total; {test_inference_ms / max(1, len(test)):.4f} ms/visit.",
        "- This is local batch prediction time, not HTTP or browser response latency.",
        "",
        "## Limits",
        "",
        "All data is synthetic. This is advisory decision support, not a clinical device. The validation interval has been used in prior reports and is therefore a retrospective time split, not a newly untouched holdout. The hidden test labels are unavailable.",
    ]
    (reports_dir / "H1_CURRENT_METRICS.md").write_text("\n".join(metrics_lines) + "\n", encoding="utf-8")

    public_mine = {
        **safe_score,
        "n_level_1_2_calls": explicit_calls,
        "n_abstain_calls": int(abstain_mask.sum()),
        "n_unassessable": int(score["n_unassessable_in_truth"]),
        "n_abstain_on_assessable": abstain_assessable,
        "n_abstain_on_unassessable": abstain_unassessable,
        "strict_emergency_recall": strict_recall,
        "abstain_inclusive_emergency_recall": inclusive_recall,
        "explicit_level_1_2_precision": explicit_precision,
    }
    # Reuse the manifest values so the public report and private run manifest
    # cannot disagree about the revision or whether local edits were present.
    git_commit = run_manifest["git_commit"]
    working_tree_dirty = run_manifest["working_tree_dirty"]
    public_report = {
        "status": "SCORED",
        "generated_date": datetime.now().date().isoformat(),
        "git_commit": git_commit,
        "working_tree_dirty": working_tree_dirty,
        "command": "python -m FULL_CODE.h1_triage.honest_eval",
        "hashes": run_manifest["hashes"],
        "validation_recipe_sha256": run_manifest["validation_recipe_sha256"],
        "validation_split": {"start": split_report["validation_start"],
                             "end": split_report["validation_end"], "n": int(score["n_scored"])},
        "cost_table": {
            "missed_emergency_each": D.COST_MISSED_EMERGENCY,
            "under_triage_per_level": D.COST_UNDER_PER_LEVEL,
            "over_triage_per_level_capped_at": D.COST_OVER_CAP,
            "abstain_assessable_non_emergency": D.C_ABSTAIN_ASSESSABLE,
        },
        "mine": public_mine,
        "baseline": safe_baseline_score,
    }
    public_path = ROOT / "FULL_CODE" / "web" / "public" / "validation.json"
    public_path.write_text(json.dumps(public_report, indent=2), encoding="utf-8")
    print(f"[report] validation metrics written to {reports_dir / 'validation.json'} and {public_path}")


def _apply(art: dict, bundle: dict, row, action_override: int | None = None) -> dict:
    """Same final path for VALID and TEST rows."""
    X = pd.DataFrame([art["feat_row"]]).fillna(-1.0)
    probs = bundle["level_model"].estimator.predict_proba(X)
    cls = list(bundle["level_model"].estimator.classes_)
    if cls != [1, 2, 3, 4, 5]:
        re = np.zeros((1, 5))
        for i, c in enumerate(cls):
            re[0, int(c) - 1] = probs[0, i]
        probs = re
    q = bundle["calib"].transform(probs)[0]
    floor = None
    if art["rd_level"] in (1, 2, 3): floor = int(art["rd_level"])
    action = int(action_override) if action_override is not None else D.choose_action(
        q, bundle["p_assess"], floor_level=floor)

    if "red_flags_override" in art:
        flags = sorted(set(art["red_flags_override"]))
    else:
        flags = []
        rf_X = bundle["rf_vectorizer"].transform([art.get("rf_text", "")])
        for code, cfg in bundle["rf"].items():
            mode = cfg.get("mode", "none")
            kw = code in art["kw_flags"]
            mhit = False
            if mode in ("model", "union") and cfg.get("model") is not None:
                mhit = float(cfg["model"].predict_proba(rf_X)[0, 1]) >= cfg.get("thr", 0.5)
            if (mode == "rule" and kw) or (mode == "model" and mhit) or (mode == "union" and (kw or mhit)):
                flags.append(code)
        flags = sorted(set(flags))

    dept = art["rd_dept"] or ""
    if action != 0:
        dm = bundle["dept_model"].estimator
        Xdept = pd.DataFrame([art.get("dept_feat_row", art["feat_row"])]).fillna(-1.0)
        dp = dm.predict_proba(Xdept)
        dcls = list(dm.classes_)
        top = str(dcls[int(np.argmax(dp[0]))]); topp = float(np.max(dp[0]))
        cfgd = bundle["dept_cfg"]
        if cfgd["mode"] == "model" or (cfgd["mode"] == "hybrid" and topp >= cfgd["tau"]):
            dept = top
        else:
            dept = dept or top
        if art["rd_level"] in (1, 2):
            dept = "Emergency/Casualty"
    else:
        dept = ""
    conf = 0.30 if action == 0 else (float(q[int(action) - 1]) if 1 <= action <= 5 else 0.5)
    return {"level": D.ABSTAIN if action == 0 else int(action),
            "department": dept, "red_flags": flags,
            "confidence": round(max(0.0, min(1.0, conf)), 3)}


if __name__ == "__main__":
    main()
