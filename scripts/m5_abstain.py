"""Training-OOF abstention-cap experiment and one-shot validation scorer.

Run from the repository root with the project's Python environment:
  python scripts/m5_abstain.py oof
  python scripts/m5_abstain.py validate

The validation subcommand refuses to overwrite an earlier result so a cap is
never repeatedly tuned against the holdout. It never writes the submission.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import KFold, StratifiedKFold

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage import decision as D
from FULL_CODE.h1_triage import honest_eval as H
from FULL_CODE.h1_triage.official_evaluate import score as official_score

DATA = ROOT / "data"
REPORTS = ROOT / "FULL_CODE" / "h1_triage" / "reports"
POLICY_JSON = REPORTS / "abstain_policy.json"
OOF_REPORT = REPORTS / "M5_ABSTAIN_OOF_V2.md"
VALIDATION_LOG = REPORTS / "M5_ABSTAIN_VALIDATION_V2.json"
CAPS = (("uncapped", None), ("15%", 0.15), ("10%", 0.10), ("5%", 0.05))
SPLIT_END = pd.Timestamp("2026-08-22 23:59:59")
VALID_END = pd.Timestamp("2026-08-29 23:59:59")


def load_split():
    intake = pd.read_csv(DATA / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(DATA / "train_labels.csv", encoding="utf-8")
    df = intake.merge(labels, on="visit_id", how="inner")
    df["ts"] = pd.to_datetime(df["arrival_ts"], errors="coerce")
    df = df.sort_values("ts").reset_index(drop=True)
    train = df[df.ts <= SPLIT_END].reset_index(drop=True)
    valid = df[(df.ts > SPLIT_END) & (df.ts <= VALID_END)].reset_index(drop=True)
    if len(train) < 1000 or len(valid) < 100:
        raise RuntimeError("Expected training and validation date ranges were not found")
    return df, train, valid


def truth_frame(df: pd.DataFrame) -> pd.DataFrame:
    return pd.DataFrame({
        "visit_id": df.visit_id,
        "t_level": df.triage_level.astype(int),
        "t_emerg": df.true_emergency.astype(int),
        "t_assess": df.assessable.astype(int),
        "t_flags": df.red_flags.map(H.parse_flags),
        "t_dept": df.department.astype(str),
    })


def actions_for(arts, q, p_assess, cap):
    floors = [int(a["rd_level"]) if a["rd_level"] in (1, 2, 3) else None for a in arts]
    forced = np.array([bool(a.get("rd_abstain")) for a in arts])
    return D.choose_actions(q, p_assess, floors, forced, max_abstain_rate=cap)


def scored_frame(df, actions, departments, flag_rows):
    return pd.DataFrame({
        "visit_id": df.visit_id,
        "p_level": np.asarray(actions, dtype=int),
        "p_dept": ["" if int(a) == 0 else departments[i] for i, a in enumerate(actions)],
        "p_flags": flag_rows,
        "p_conf": [0.3 if int(a) == 0 else 1.0 for a in actions],
    })


def summary(df, actions, score):
    actions = np.asarray(actions, dtype=int)
    emergency = df.true_emergency.astype(int).to_numpy() == 1
    strict_hits = emergency & np.isin(actions, [1, 2])
    abstain_hits = emergency & (actions == 0)
    explicit = np.isin(actions, [1, 2])
    return {
        "primary_score": score["primary_score"],
        "strict_recall": float(strict_hits.sum() / emergency.sum()) if emergency.sum() else 1.0,
        "inclusive_recall": float((strict_hits.sum() + abstain_hits.sum()) / emergency.sum()) if emergency.sum() else 1.0,
        "precision_level_1_2": float((strict_hits.sum() / explicit.sum()) if explicit.sum() else 1.0),
        "share_flagged": float(np.isin(actions, [0, 1, 2]).mean()),
        "total_cost": score["team_cost"],
        "n_abstain": int((actions == 0).sum()),
        "n_rows": int(len(actions)),
        "share_abstain": float((actions == 0).mean()),
        "n_forced_unassessable": int(sum(bool(a) for a in df["_forced_unassessable"])),
        "components": {
            "safety": score["normalised_safety_score"],
            "emergency_recall": score["emergency_recall"],
            "department_accuracy": score["department_accuracy"],
            "red_flag_micro_f1": score["red_flag_micro_f1"],
        },
    }


def prepare_models(train, valid=None):
    from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe
    import lightgbm as lgb

    arts = H.artifacts_for(train)
    print(f"[oof] built {len(arts)} training rule/feature rows", flush=True)
    X = build_feature_dataframe(train)
    y = train.triage_level.astype(int).to_numpy()
    p_assess = float((train.assessable.astype(int) == 1).mean())
    oof = np.zeros((len(train), 5), dtype=float)
    skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=7)
    for fold_no, (fit_idx, hold_idx) in enumerate(skf.split(X, y), start=1):
        print(f"[oof] fitting level fold {fold_no}/3", flush=True)
        model = H.make_level_model()
        model.fit(X.iloc[fit_idx], y[fit_idx], sample_weight=H.level_weights(y[fit_idx]))
        p = model.predict_proba(X.iloc[hold_idx])
        for j, cls in enumerate(model.classes_):
            oof[hold_idx, int(cls) - 1] = p[:, j]
    # Cross-fit calibration too, so a row's label never fits the calibrator
    # used to produce that row's OOF decision probabilities.
    q_oof = np.zeros_like(oof)
    for fit_idx, hold_idx in skf.split(X, y):
        fold_calibrator = D.LevelCalibrator().fit(oof[fit_idx], y[fit_idx])
        q_oof[hold_idx] = fold_calibrator.transform(oof[hold_idx])
    calibrator = D.LevelCalibrator().fit(oof, y)

    Xdept = pd.DataFrame([a["dept_feat_row"] for a in arts]).fillna(-1.0)
    ydept = train.department.astype(str).to_numpy()
    dept_oof = np.empty(len(train), dtype=object)
    dept_folds = KFold(n_splits=3, shuffle=True, random_state=7)
    for fold_no, (fit_idx, hold_idx) in enumerate(dept_folds.split(Xdept), start=1):
        print(f"[oof] fitting department fold {fold_no}/3", flush=True)
        model = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.06, num_leaves=63,
                                   n_jobs=-1, verbosity=-1)
        model.fit(Xdept.iloc[fit_idx], ydept[fit_idx])
        probs = model.predict_proba(Xdept.iloc[hold_idx])
        dept_oof[hold_idx] = np.asarray(model.classes_, dtype=object)[np.argmax(probs, axis=1)]
    dept_oof = np.array(["Emergency/Casualty" if a["rd_level"] in (1, 2) else dept_oof[i]
                         for i, a in enumerate(arts)], dtype=object)

    # Per-code RF thresholds and training predictions are selected from OOF text probabilities.
    from FULL_CODE.h1_triage.utils.red_flag_text import frame_keywords
    from sklearn.linear_model import LogisticRegression
    texts = [a["rf_text"] for a in arts]
    vectorizer = H.make_rf_vectorizer()
    Xrf = vectorizer.fit_transform(texts)
    kw_rows = frame_keywords(train)
    kw_matrix = np.array([[code in row for code in H.ALL_RF_CODES] for row in kw_rows], dtype=bool)
    yflags = H.red_flag_targets(train.red_flags)
    rf_cfg, _, rf_oof = H.fit_red_flag_policies(Xrf, yflags, kw_matrix)
    print("[oof] fitted OOF red-flag policies", flush=True)
    rf_rows = [[H.ALL_RF_CODES[j] for j in np.flatnonzero(rf_oof[i])]
               for i in range(len(train))]

    full_level = H.make_level_model()
    print("[model] fitting final training-only level/dept/RF estimators", flush=True)
    full_level.fit(X, y, sample_weight=H.level_weights(y))
    Xdept_full = pd.DataFrame([a["dept_feat_row"] for a in arts]).fillna(-1.0)
    full_dept = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.06, num_leaves=63,
                                   n_jobs=-1, verbosity=-1)
    full_dept.fit(Xdept_full, ydept)
    full_rf_vectorizer = vectorizer
    Xrf_full = Xrf
    rf_full = {}
    for j, code in enumerate(H.ALL_RF_CODES):
        cfg = rf_cfg[code]
        fitted = None
        if cfg["mode"] in ("model", "union") and yflags[:, j].sum() >= 9:
            fitted = LogisticRegression(C=0.5, class_weight="balanced", solver="liblinear", max_iter=250)
            fitted.fit(Xrf_full, yflags[:, j])
        rf_full[code] = {"mode": cfg["mode"], "thr": cfg["thr"], "model": fitted}

    valid_pack = None
    if valid is not None:
        valid_arts = H.artifacts_for(valid)
        Xvalid = build_feature_dataframe(valid)
        q_valid = calibrator.transform(full_level.predict_proba(Xvalid))
        from FULL_CODE.h1_triage.utils.red_flag_text import apply_red_flag_policies
        bundle = {"rf": rf_full, "rf_vectorizer": full_rf_vectorizer}
        flags_valid = apply_red_flag_policies(valid, bundle)
        Xvd = pd.DataFrame([a["dept_feat_row"] for a in valid_arts]).fillna(-1.0)
        dp = full_dept.predict_proba(Xvd)
        dcls = np.asarray(full_dept.classes_, dtype=object)
        dept_valid = dcls[np.argmax(dp, axis=1)]
        dept_valid = np.array(["Emergency/Casualty" if a["rd_level"] in (1, 2) else dept_valid[i]
                               for i, a in enumerate(valid_arts)], dtype=object)
        valid_pack = (valid_arts, q_valid, dept_valid, flags_valid)
    return arts, q_oof, p_assess, dept_oof, rf_rows, valid_pack


def run_oof():
    if OOF_REPORT.exists():
        raise SystemExit(f"Refusing to overwrite existing corrected OOF report: {OOF_REPORT}")
    _, train, _ = load_split()
    arts, q, p_assess, departments, flags, _ = prepare_models(train)
    forced = np.array([bool(a.get("rd_abstain")) for a in arts])
    train = train.copy()
    train["_forced_unassessable"] = forced
    rows = {}
    score_truth = truth_frame(train)
    for label, cap in CAPS:
        actions = actions_for(arts, q, p_assess, cap)
        predicted = scored_frame(train, actions, departments, flags)
        score = official_score(predicted, score_truth)
        rows[label] = summary(train, actions, score)
    # Frozen rule in docs/ABSTAIN_POLICY.md: smallest cap within 0.01 of uncapped;
    # otherwise the best capped primary score, ties to the smaller cap.
    reference = rows["uncapped"]["primary_score"]
    eligible = [(cap, rows[label]["primary_score"]) for label, cap in CAPS[1:]
                if reference - rows[label]["primary_score"] <= 0.01]
    if eligible:
        chosen = min(eligible, key=lambda x: x[0])[0]
    else:
        best_score = max(rows[label]["primary_score"] for label, _ in CAPS[1:])
        chosen = min(cap for label, cap in CAPS[1:]
                     if rows[label]["primary_score"] == best_score)
    result = {
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "source": "training-only 3-fold out-of-fold predictions",
        "training_rows": int(len(train)),
        "caps": rows,
        "chosen_cap": chosen,
        "selection_rule": "smallest capped rate within 0.01 primary-score points of uncapped; otherwise best capped primary, ties to smaller cap",
    }
    REPORTS.mkdir(parents=True, exist_ok=True)
    POLICY_JSON.write_text(json.dumps(result, indent=2), encoding="utf-8")
    md = ["# M5 abstention cap — training OOF results", "",
          "Selection rule was frozen in `docs/ABSTAIN_POLICY.md` before these metrics were computed.",
          "Source: training split only; 3-fold out-of-fold predictions. The validation week was not used for cap selection.", "",
          "| Cap | Primary | Strict recall | Inclusive recall | L1–2 precision | Share flagged | Total cost | Abstain |",
          "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for label, _ in CAPS:
        x = rows[label]
        md.append(f"| {label} | {x['primary_score']:.6f} | {x['strict_recall']:.4f} | {x['inclusive_recall']:.4f} | {x['precision_level_1_2']:.4f} | {x['share_flagged']:.4f} | {x['total_cost']:.1f} | {x['n_abstain']} |")
    md += ["", f"Chosen cap by the frozen rule: **{chosen if chosen is not None else 'uncapped'}**.",
           "", "## Judge explanation", judge_paragraph(rows, chosen), ""]
    OOF_REPORT.write_text("\n".join(md), encoding="utf-8")
    print(json.dumps(result, indent=2))
    print(f"[report] {OOF_REPORT}")


def judge_paragraph(rows, cap):
    chosen_label = "uncapped expected-cost decisions" if cap is None else f"a {cap:.0%} total referral cap"
    referral_rate = rows["uncapped"]["share_abstain"] if cap is None else "see one-time validation result"
    return (f"We abstain when the calibrated expected cost of choosing a triage level is higher than referring the case to a nurse, "
            f"and we always refer cases the primer says cannot be assessed. Training-only cross-validation selected {chosen_label}; "
            f"the validation referral share is {referral_rate}. "
            f"ABSTAIN means a clinician should assess the patient promptly; it is not a diagnosis or an automated care decision.")


def run_validate():
    if not POLICY_JSON.exists():
        raise SystemExit("Run the OOF subcommand and freeze the selected cap before validation.")
    if not OOF_REPORT.exists():
        raise SystemExit("Run the corrected cross-fitted OOF experiment before validation.")
    log_path = VALIDATION_LOG
    if log_path.exists():
        raise SystemExit(f"Validation already recorded; refusing to score it again: {log_path}")
    policy = json.loads(POLICY_JSON.read_text(encoding="utf-8"))
    cap = policy["chosen_cap"]
    _, train, valid = load_split()
    arts, _, p_assess, _, _, pack = prepare_models(train, valid)
    valid_arts, q, departments, flags = pack
    actions = actions_for(valid_arts, q, p_assess, cap)
    truth = truth_frame(valid)
    predicted = scored_frame(valid, actions, departments, flags)
    score = official_score(predicted, truth)
    result = {
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "validation_period": "2026-08-23 through 2026-08-29",
        "cap_selected_from_training_oof": cap,
        "score": score,
        "strict_recall": summary(valid.assign(_forced_unassessable=False), actions, score)["strict_recall"],
        "inclusive_recall": summary(valid.assign(_forced_unassessable=False), actions, score)["inclusive_recall"],
        "explicit_level_1_2_precision": summary(valid.assign(_forced_unassessable=False), actions, score)["precision_level_1_2"],
        "share_flagged": float(np.isin(actions, [0, 1, 2]).mean()),
        "share_abstain": float((actions == 0).mean()),
        "selection_note": "cap was fixed before validation scoring; validation result was not used to change it",
    }
    result["judge_answer"] = (
        f"We abstain on {result['share_abstain']:.1%} of validation patients because the calibrated expected cost of assigning a level "
        "is higher than referring the case to a nurse, and the primer requires referral when the case is unassessable. "
        "Training-only cross-validation fixed the cap before this score; ABSTAIN means clinician review, never an automated diagnosis."
    )
    log_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    with (REPORTS / "EXPERIMENT_LOG.md").open("a", encoding="utf-8") as f:
        f.write(f"\n## M5 abstention cap validation — corrected cross-fit run — {result['created_utc']}\n\n")
        f.write(f"- Selected training-OOF cap: {cap if cap is not None else 'uncapped'}\n")
        f.write(f"- Validation primary score: {score['primary_score']:.6f}; strict recall: {result['strict_recall']:.4f}; inclusive recall: {result['inclusive_recall']:.4f}.\n")
        f.write("- Scored once after the cap was frozen; no validation-driven tuning.\n")
    print(json.dumps(result, indent=2))
    print(f"[log] {log_path}")


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in {"oof", "validate"}:
        raise SystemExit("Usage: python scripts/m5_abstain.py {oof|validate}")
    run_oof() if sys.argv[1] == "oof" else run_validate()


if __name__ == "__main__":
    main()
