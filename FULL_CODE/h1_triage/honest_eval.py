"""
honest_eval.py — Group 1 honest time-split validation + artifact rebuild.

Steps
  a) Split: TRAIN = arrival_ts <= 2026-08-22, VALID = 2026-08-23..2026-08-29.
     Run the FULL pipeline (rules floors + calibrated level model + expected-cost
     action + tuned red-flag policies + department policy) on VALID and score
     with the official evaluate.py against VALID truth.
  b) Actions chosen by lowest expected cost (decision.py) — not argmax level.
  c) Per-code red-flag classifiers with per-code mode/threshold tuned for F1.
  d) Department policy (multiclass model vs rules routing vs hybrid) tuned on VALID.
  e) Fairness report (emergency recall by age band, sex, language bucket);
     retrain everything on ALL training data; regenerate
     submission/H1_predictions.csv; re-run the official format check.
Writes FULL_CODE/web/docs/H1_GROUP1_REPORT.md.
"""
from __future__ import annotations
import json, os, subprocess, sys
from datetime import datetime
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
        min_child_samples=25, class_weight=None, n_jobs=-1, verbosity=-1,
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
    for _, r in df.iterrows():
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


def f1_for(pred: np.ndarray, truth: np.ndarray) -> float:
    tp = int(np.sum(pred & truth.astype(bool)))
    fp = int(np.sum(pred & ~truth.astype(bool)))
    fn = int(np.sum(~pred & truth.astype(bool)))
    den = 2 * tp + fp + fn
    return 2 * tp / den if den else 1.0


def fit_red_flag_policies(X_train, y_train: np.ndarray, kw_train: np.ndarray):
    """Tune code policies only from out-of-fold training predictions."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import precision_recall_curve
    from sklearn.model_selection import StratifiedKFold

    rf_cfg: dict[str, dict] = {}
    oof_predictions = np.zeros_like(y_train, dtype=float)
    skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=17)
    for j, code in enumerate(ALL_RF_CODES):
        y = y_train[:, j].astype(int)
        model = None
        if y.sum() >= 9 and y.sum() < len(y):
            for fit_idx, hold_idx in skf.split(np.zeros(len(y)), y):
                fold = LogisticRegression(C=0.5, class_weight="balanced",
                                          solver="liblinear", max_iter=250)
                fold.fit(X_train[fit_idx], y[fit_idx])
                oof_predictions[hold_idx, j] = fold.predict_proba(X_train[hold_idx])[:, 1]
            model = LogisticRegression(C=0.5, class_weight="balanced",
                                       solver="liblinear", max_iter=250)
            model.fit(X_train, y)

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
    return rf_cfg, oof_f1, chosen_train


def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    rep: list[str] = ["# H1 — Group 1 honest validation report", ""]

    # ── load & merge ──────────────────────────────────────────────────────
    intake = pd.read_csv(DATA_DIR / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(DATA_DIR / "train_labels.csv", encoding="utf-8")
    df = intake.merge(labels, on="visit_id", how="inner")
    df["ts"] = pd.to_datetime(df["arrival_ts"], errors="coerce")
    df = df.sort_values("ts").reset_index(drop=True)

    tr = df[df.ts <= SPLIT_END_TRAIN].reset_index(drop=True)
    va = df[(df.ts > SPLIT_END_TRAIN) & (df.ts <= VALID_END)].reset_index(drop=True)
    print(f"[split] train={len(tr)}  valid={len(va)}")
    assert len(tr) > 1000 and len(va) > 500

    from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe
    Xtr_full = build_feature_dataframe(tr)
    Xva = build_feature_dataframe(va)
    ytr = tr["triage_level"].values.astype(int)
    yva = va["triage_level"].values.astype(int)

    arts_tr = artifacts_for(tr)
    arts_va = artifacts_for(va)

    p_assess = float((tr["assessable"].astype(int) == 1).mean())
    print(f"[prior] P(assessable) = {p_assess:.4f}")
    max_abstain_rate = configured_abstain_cap()
    print(f"[abstain] frozen training-OOF max rate = {max_abstain_rate}")

    # ── (a)(b) level model + calibration + expected-cost actions ─────────
    lvl = make_level_model()
    lvl.fit(Xtr_full, ytr, sample_weight=level_weights(ytr))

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

    rf_vectorizer = make_rf_vectorizer()
    train_texts = [a["rf_text"] for a in arts_tr]
    Xtr_rf = rf_vectorizer.fit_transform(train_texts)
    kw_tr_rows = frame_keywords(tr)
    kw_va_rows = frame_keywords(va)
    kw_tr = np.array([[code in row for code in ALL_RF_CODES] for row in kw_tr_rows], dtype=bool)
    yflags_tr = red_flag_targets(tr["red_flags"])
    yflags_va = red_flag_targets(va["red_flags"])
    rf_cfg, rf_oof_f1, rf_oof_predictions = fit_red_flag_policies(Xtr_rf, yflags_tr, kw_tr)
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

    # ── (d) department policy tuned on VALID ────────────────────────────
    Xtr_dept = pd.DataFrame([a["dept_feat_row"] for a in arts_tr]).fillna(-1.0)
    Xva_dept = pd.DataFrame([a["dept_feat_row"] for a in arts_va]).fillna(-1.0)
    yd_tr = tr["department"].astype(str).values
    yd_va = va["department"].astype(str).values
    dmodel = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.06, num_leaves=63,
                                n_jobs=-1, verbosity=-1)
    dmodel.fit(Xtr_dept, yd_tr)
    dva = dmodel.predict_proba(Xva_dept)
    dcls = list(dmodel.classes_)
    dpred = np.array([dcls[i] for i in np.argmax(dva, axis=1)])
    acc_model = float((dpred == yd_va).mean())
    rd_dept_va = np.array([a["rd_dept"] or "" for a in arts_va])
    acc_rules = float((rd_dept_va == yd_va).mean())
    dept_mode, dept_tau, dept_acc_va = "model", 0.0, acc_model
    print(f"[dept] VALID acc model={acc_model:.4f} rules={acc_rules:.4f}; fixed policy=model")

    # ── assemble validation submission with the final policy ─────────────
    bundle_va["dept_model"] = D.EstimatorWrapper(dmodel)
    floors_va = [int(a["rd_level"]) if a["rd_level"] in (1, 2, 3) else None for a in arts_va]
    forced_va = np.array([bool(a["rd_abstain"]) for a in arts_va])
    actions_va = D.choose_actions(q_va, p_assess, floors_va, forced_va, max_abstain_rate)
    rows = []
    for i in range(len(va)):
        art = dict(arts_va[i]); art["kw_flags"] = set(kw_va_rows[i])
        art["feat_row"] = arts_va[i]["feat_row"]
        art["rf_text"] = arts_va[i]["rf_text"]
        art["red_flags_override"] = rf_valid_predictions[i]
        res = _apply(art, bundle_va, va.iloc[i], action_override=int(actions_va[i]))
        rows.append({
            "visit_id": va.iloc[i]["visit_id"],
            "triage_level": str(res["level"]),
            "department": res["department"],
            "red_flags": ";".join(res["red_flags"]),
            "confidence": res["confidence"],
        })
    vsub = pd.DataFrame(rows)
    vsub.to_csv(ROOT / "valid_predictions.csv", index=False, encoding="utf-8")
    vtruth = va[["visit_id", "triage_level", "department", "true_emergency", "red_flags", "assessable"]].copy()
    vtruth.to_csv(ROOT / "valid_truth.csv", index=False, encoding="utf-8")

    # Predicted L1-2 rate vs true emergency rate on VALID
    pmap = vsub.set_index("visit_id")["triage_level"]
    merged = va.assign(pred=vsub["triage_level"].values)
    pred12 = ((merged.pred.isin(["1", "2"])) | (merged.pred == "ABSTAIN")).astype(float).mean()
    pred12_strict = (merged.pred.isin(["1", "2"])).astype(float).mean()
    true_em = (merged.true_emergency.astype(int) == 1).mean()
    print(f"[rate] VALID pred L1-2(+ABSTAIN)={pred12:.4f} strict L1-2={pred12_strict:.4f} true emergency={true_em:.4f}")

    # ── run official evaluate.py on VALID ───────────────────────────────
    subprocess.run([sys.executable, str(Path(__file__).with_name("evaluate.py")),
                    "--submission", str(ROOT / "valid_predictions.csv"),
                    "--truth", str(ROOT / "valid_truth.csv"),
                    "--out", str(ROOT / "score_valid.json")], check=True)
    score = json.loads((ROOT / "score_valid.json").read_text())

    # Same-period baseline comparison uses the exact same official scorer.
    from FULL_CODE.h1_triage.baseline import predict as baseline_predict
    from FULL_CODE.h1_triage.official_evaluate import score as official_score
    baseline_raw = baseline_predict(va)
    truth_eval = pd.DataFrame({
        "visit_id": va.visit_id,
        "t_level": va.triage_level.astype(int),
        "t_emerg": va.true_emergency.astype(int),
        "t_assess": va.assessable.astype(int),
        "t_flags": va.red_flags.map(parse_flags),
        "t_dept": va.department.astype(str),
    })
    baseline_eval = pd.DataFrame({
        "visit_id": baseline_raw.visit_id,
        "p_level": baseline_raw.triage_level.map(
            lambda x: 0 if str(x).upper() == "ABSTAIN" else int(x)),
        "p_dept": baseline_raw.department.fillna(""),
        "p_flags": baseline_raw.red_flags.map(parse_flags),
        "p_conf": pd.to_numeric(baseline_raw.confidence, errors="coerce"),
    })
    baseline_score = official_score(baseline_eval, truth_eval)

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

    # ── FINAL: retrain on ALL training data, regenerate submission ───────
    Xall = pd.concat([Xtr_full, Xva], ignore_index=True)
    yall = df["triage_level"].values.astype(int)
    arts_all = arts_tr + arts_va
    final_lvl = make_level_model()
    final_lvl.fit(Xall, yall, sample_weight=level_weights(yall))
    oof_all = np.zeros((len(df), 5))
    skf2 = StratifiedKFold(n_splits=3, shuffle=True, random_state=11)
    for ftr_, fva_ in skf2.split(Xall, yall):
        m = make_level_model()
        m.fit(Xall.iloc[ftr_], yall[ftr_], sample_weight=level_weights(yall[ftr_]))
        p = m.predict_proba(Xall.iloc[fva_])
        cls = list(m.classes_)
        for i, c in enumerate(cls):
            oof_all[fva_, int(c) - 1] = p[:, i]
    final_cal = D.LevelCalibrator().fit(oof_all, yall)

    final_rf_vectorizer = make_rf_vectorizer()
    all_texts = [a["rf_text"] for a in arts_all]
    Xall_rf = final_rf_vectorizer.fit_transform(all_texts)
    yflags_all = red_flag_targets(df["red_flags"])
    final_rf = {}
    for j, c in enumerate(ALL_RF_CODES):
        cfg = rf_cfg[c]
        model = None
        if cfg["mode"] in ("model", "union") and yflags_all[:, j].sum() >= 9:
            model = LogisticRegression(C=0.5, class_weight="balanced",
                                       solver="liblinear", max_iter=250)
            model.fit(Xall_rf, yflags_all[:, j])
        final_rf[c] = {"mode": cfg["mode"], "thr": cfg["thr"], "model": model}

    Xall_dept = pd.DataFrame([a["dept_feat_row"] for a in arts_all]).fillna(-1.0)
    yd_all = df["department"].astype(str).values
    final_dept = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.06, num_leaves=63,
                                    n_jobs=-1, verbosity=-1)
    final_dept.fit(Xall_dept, yd_all)

    bundle = {
        "level_model": D.EstimatorWrapper(final_lvl), "calib": final_cal,
        "dept_model": D.EstimatorWrapper(final_dept),
        "dept_cfg": {"mode": dept_mode, "tau": dept_tau},
        "rf": final_rf, "rf_vectorizer": final_rf_vectorizer,
        "p_assess": float((df["assessable"].astype(int) == 1).mean()),
        "max_abstain_rate": max_abstain_rate,
    }
    versions = {}
    from importlib.metadata import PackageNotFoundError, version
    for package in ("numpy", "pandas", "scikit-learn", "scipy", "lightgbm"):
        try:
            versions[package] = version(package)
        except PackageNotFoundError:
            versions[package] = "not-installed"
    export_bundle(bundle, PORTABLE_MODEL_DIR, source_versions=versions)
    print(f"[model] portable artifacts written -> {PORTABLE_MODEL_DIR}")

    test = pd.read_csv(DATA_DIR / "intake_test.csv", encoding="utf-8")
    arts_test = artifacts_for(test)
    kw_test_rows = frame_keywords(test)
    rf_test_predictions = apply_red_flag_policies(test, bundle)
    Xtest = build_feature_dataframe(test)
    q_test = final_cal.transform(probs_matrix(final_lvl, Xtest))
    floors_test = [int(a["rd_level"]) if a["rd_level"] in (1, 2, 3) else None for a in arts_test]
    forced_test = np.array([bool(a["rd_abstain"]) for a in arts_test])
    actions_test = D.choose_actions(q_test, bundle["p_assess"], floors_test, forced_test,
                                    max_abstain_rate)
    rows = []
    for i in range(len(test)):
        art = dict(arts_test[i]); art["kw_flags"] = set(kw_test_rows[i])
        art["red_flags_override"] = rf_test_predictions[i]
        res = _apply(art, bundle, test.iloc[i], action_override=int(actions_test[i]))
        rows.append({
            "visit_id": test.iloc[i]["visit_id"],
            "triage_level": str(res["level"]),
            "department": res["department"],
            "red_flags": ";".join(res["red_flags"]),
            "confidence": res["confidence"],
        })
    sub = pd.DataFrame(rows)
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

    # ── report file ──────────────────────────────────────────────────────
    rep += [f"Generated {datetime.now().astimezone().isoformat()} (synthetic data)", "",
            "## Time-split", f"- TRAIN rows: {len(tr)} (2026-08-03..22)",
            f"- VALID rows: {len(va)} (2026-08-23..29)",
            f"- P(assessable) prior: {p_assess:.4f}", "",
            "## VALID score (official evaluate.py)",
            f"- primary_score: {score['primary_score']}",
            f"- emergency_recall: {score['emergency_recall']} ({score['n_true_emergencies'] - score['n_missed_emergencies']}/{score['n_true_emergencies']})",
            f"- normalised_safety: {score['normalised_safety_score']}  team_cost={score['team_cost']} vs ref={score['reference_cost_all_level4']}",
            f"- department_accuracy: {score['department_accuracy']}",
            f"- red_flag_micro_f1: {score['red_flag_micro_f1']} (P={score['red_flag_precision']} R={score['red_flag_recall']})",
            f"- exact level accuracy: {score['exact_level_accuracy_non_abstained']}",
            f"- missed emergencies: {score['n_missed_emergencies']}",
            f"- over-triage cost: {score['cost_breakdown']['over_triage']}",
            f"- abstained: {score['n_abstain']} (unassessable truth: {score['n_unassessable_in_truth']})", "",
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
    validation_report = {"split": split_report, "score": score, "baseline": baseline_score,
                         "rates": {"predicted_strict_level_1_2": pred12_strict,
                                   "true_emergency": true_em},
                         "fairness": fair_rows, "fairness_gap_notes": fairness_gap_notes}
    (reports_dir / "validation.json").write_text(json.dumps(validation_report, indent=2), encoding="utf-8")

    level_by_id = dict(zip(vsub["visit_id"], vsub["triage_level"].astype(str)))
    n_explicit = sum(level_by_id.get(vid) in {"1", "2"} for vid in va["visit_id"])
    n_abstain = sum(level_by_id.get(vid) == "ABSTAIN" for vid in va["visit_id"])
    n_emergency = int(va["true_emergency"].astype(int).sum())
    n_explicit_emergency = sum(
        level_by_id.get(row.visit_id) in {"1", "2"}
        for row in va.loc[va["true_emergency"].astype(int) == 1, ["visit_id"]].itertuples(index=False)
    )
    public_mine = {
        **score,
        "n_level_1_2_calls": int(n_explicit),
        "n_abstain_calls": int(n_abstain),
        "n_unassessable": int(score["n_unassessable_in_truth"]),
        "strict_emergency_recall": n_explicit_emergency / n_emergency if n_emergency else 1.0,
        "abstain_inclusive_emergency_recall": score["emergency_recall"],
        "explicit_level_1_2_precision": n_explicit_emergency / n_explicit if n_explicit else 1.0,
    }
    try:
        git_commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        working_tree_dirty = bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip())
    except (OSError, subprocess.CalledProcessError):
        git_commit, working_tree_dirty = "unknown", True
    public_report = {
        "status": "SCORED",
        "generated_date": datetime.now().date().isoformat(),
        "git_commit": git_commit,
        "working_tree_dirty": working_tree_dirty,
        "command": "python -m FULL_CODE.h1_triage.honest_eval",
        "validation_split": {"start": split_report["validation_start"],
                             "end": split_report["validation_end"], "n": int(score["n_scored"])},
        "cost_table": {
            "missed_emergency_each": D.COST_MISSED_EMERGENCY,
            "under_triage_per_level": D.COST_UNDER_PER_LEVEL,
            "over_triage_per_level_capped_at": D.COST_OVER_CAP,
            "abstain_assessable_non_emergency": D.C_ABSTAIN_ASSESSABLE,
        },
        "mine": public_mine,
        "baseline": baseline_score,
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
