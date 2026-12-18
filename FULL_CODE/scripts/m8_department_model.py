"""Compare department classifiers with forward-only training OOF data.

The validation block is opened only after classifier/rule choices are frozen;
it is scored once as a final gate and never used for tuning.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd
from scipy.sparse import hstack
from sklearn.feature_extraction import DictVectorizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.pipeline import FeatureUnion

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage import honest_eval as H
from FULL_CODE.h1_triage.official_evaluate import DEPARTMENTS, score as official_score

DATA = ROOT / "data"
REPORT = ROOT / "FULL_CODE" / "h1_triage" / "reports" / "M8_DEPARTMENT.md"
JSON_REPORT = REPORT.with_suffix(".json")
VALID_PREDICTIONS = ROOT / "FULL_CODE" / "docs" / "reports" / "validation_predictions.csv"
VALIDATION_PRIOR = ROOT / "FULL_CODE" / "h1_triage" / "reports" / "validation.json"
SEED = 271828
TRAIN_CUTOFF = pd.Timestamp("2026-08-22 23:59:59")
VALID_START = pd.Timestamp("2026-08-23")
VALID_END = pd.Timestamp("2026-08-29 23:59:59")


def text_for(row: dict) -> str:
    return " ".join(str(row.get(k) or "") for k in
                    ("chief_complaint", "known_conditions", "current_medications")).lower()


def tabular_for(row: dict) -> dict:
    """Encode requested demographics and arrival mode without clinical label data."""
    age = H._age_years(row.get("age_years"), row.get("age_months"))
    sex = str(row.get("sex") or "missing").strip().lower()
    pregnancy = str(row.get("pregnant") or "unknown").strip().lower()
    mode = str(row.get("arrival_mode") or "missing").strip().lower()
    return {
        "age_years": age,
        "age_months_under_2": min(float(row.get("age_months") or 0), 24) if age < 2 else 0,
        "age_under_2": int(age < 2), "age_2_14": int(2 <= age < 15),
        "age_15_59": int(15 <= age < 60), "age_60_plus": int(age >= 60),
        "sex": sex, "pregnancy": pregnancy, "arrival_mode": mode,
    }


def vectorizer():
    return FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=50000,
                                   sublinear_tf=True, strip_accents="unicode")),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3,
                                  max_features=30000, sublinear_tf=True, dtype=np.float32)),
    ])


def make_model(kind: str):
    if kind == "logistic":
        return LogisticRegression(C=0.5, max_iter=60, tol=0.01, class_weight="balanced",
                                  solver="saga", random_state=SEED, n_jobs=-1)
    return lgb.LGBMClassifier(objective="multiclass", n_estimators=180,
                              learning_rate=0.05, num_leaves=15,
                              min_child_samples=25, class_weight="balanced",
                              random_state=SEED, n_jobs=-1, verbosity=-1)


def folds(dates: pd.Series):
    days = np.array(sorted(dates.dt.normalize().dropna().unique()))
    # Same expanding schedule as M6: 8-day warmup followed by 3-day test blocks.
    for start in range(8, len(days) - 2, 3):
        tr = dates.dt.normalize().isin(days[:start]).to_numpy()
        te = dates.dt.normalize().isin(days[start:start + 3]).to_numpy()
        yield np.flatnonzero(tr), np.flatnonzero(te)


def feature_matrices(frame: pd.DataFrame, train_idx: np.ndarray, test_idx: np.ndarray):
    """Fit text/tabular encoders once per temporal fold for fair, faster comparison."""
    records = frame.to_dict(orient="records")
    text = [text_for(r) for r in records]
    v = vectorizer()
    xt_fit = v.fit_transform([text[i] for i in train_idx])
    xt_test = v.transform([text[i] for i in test_idx])
    d = DictVectorizer(sparse=True)
    xd_all = d.fit_transform([tabular_for(records[i]) for i in train_idx])
    xd_test = d.transform([tabular_for(records[i]) for i in test_idx])
    return hstack([xt_fit, xd_all], format="csr"), hstack([xt_test, xd_test], format="csr")


def labels_for_ids(ids: set[str]) -> pd.DataFrame:
    """Read only requested labels so validation truth stays unopened during OOF selection."""
    chunks = pd.read_csv(DATA / "train_labels.csv", encoding="utf-8", chunksize=5000)
    kept = [chunk[chunk.visit_id.astype(str).isin(ids)] for chunk in chunks]
    return pd.concat(kept, ignore_index=True) if kept else pd.DataFrame()


def rule_overrides(frame: pd.DataFrame, predictions: np.ndarray, rule_levels: np.ndarray):
    """Only apply the primer's explicit L1/L2 Emergency/Casualty route."""
    out = np.asarray(predictions, dtype=object).copy()
    mask = np.isin(rule_levels, [1, 2])
    out[mask] = "Emergency/Casualty"
    return out


def main():
    intake = pd.read_csv(DATA / "intake_train.csv", encoding="utf-8")
    intake["arrival_ts"] = pd.to_datetime(intake["arrival_ts"], errors="coerce")
    train_intake = intake.loc[intake.arrival_ts.le(TRAIN_CUTOFF)].copy()
    train_truth = labels_for_ids(set(train_intake.visit_id.astype(str)))
    train = train_intake.merge(train_truth, on="visit_id", how="inner").sort_values("arrival_ts").reset_index(drop=True)
    y = train.department.astype(str).to_numpy()
    oof = {name: np.full(len(train), "", dtype=object) for name in ("logistic", "lightgbm")}
    folds_used = []
    for no, (fit_idx, hold_idx) in enumerate(folds(train.arrival_ts), 1):
        print(f"[M8 time-fold] {no} train={len(fit_idx)} holdout={len(hold_idx)}", flush=True)
        X_fit, X_hold = feature_matrices(train, fit_idx, hold_idx)
        for name in oof:
            model = make_model(name)
            model.fit(X_fit, y[fit_idx])
            oof[name][hold_idx] = model.predict(X_hold)
        folds_used.extend(hold_idx.tolist())
    scored = np.array(sorted(set(folds_used)), dtype=int)
    # Freeze model choice before reading validation rows.
    scores = {name: float(accuracy_score(y[scored], oof[name][scored])) for name in oof}
    chosen = "lightgbm" if scores["lightgbm"] - scores["logistic"] > 0.01 else "logistic"
    rule_oof = H.artifacts_for(train.iloc[scored])
    rule_levels = np.array([a["rd_level"] for a in rule_oof], dtype=object)
    chosen_oof = rule_overrides(train.iloc[scored], oof[chosen][scored], rule_levels)
    chosen_accuracy = float(accuracy_score(y[scored], chosen_oof))
    per_department = {}
    for department in DEPARTMENTS:
        mask = y[scored] == department
        per_department[department] = {
            "support": int(mask.sum()),
            "accuracy_recall": float(np.mean(chosen_oof[mask] == y[scored][mask])) if mask.any() else None,
        }
    cm = confusion_matrix(y[scored], chosen_oof, labels=DEPARTMENTS)
    pairs = []
    for i, actual in enumerate(DEPARTMENTS):
        for j, predicted in enumerate(DEPARTMENTS):
            if i != j and cm[i, j]:
                examples = train.iloc[scored[np.flatnonzero((y[scored] == actual) & (chosen_oof == predicted))[:3]]]
                pairs.append({"true": actual, "predicted": predicted, "count": int(cm[i, j]),
                              "example_complaints": [str(x or "")[:160] for x in examples.chief_complaint.tolist()]})
    pairs.sort(key=lambda x: (-x["count"], x["true"], x["predicted"]))

    # Validation begins only after the OOF comparison and model choice are frozen.
    # Only after all OOF comparisons are fixed do we load validation labels.
    valid_intake = intake.loc[intake.arrival_ts.between(VALID_START, VALID_END)].copy()
    valid_truth = labels_for_ids(set(valid_intake.visit_id.astype(str)))
    valid = valid_intake.merge(valid_truth, on="visit_id", how="inner").sort_values("arrival_ts").reset_index(drop=True)
    if len(valid) == 0 or not VALID_PREDICTIONS.exists():
        raise RuntimeError("Validation rows or the previously scored full-pipeline predictions are unavailable.")
    prior = pd.read_csv(VALID_PREDICTIONS, dtype=str, keep_default_na=False)
    prior_by_id = prior.set_index("visit_id")
    if not set(valid.visit_id).issubset(prior_by_id.index):
        raise RuntimeError("Saved validation predictions do not cover the validation rows.")
    train_features = train.drop(columns=["triage_level", "department", "true_emergency", "red_flags", "assessable"])
    valid_features = valid.drop(columns=["triage_level", "department", "true_emergency", "red_flags", "assessable"])
    # Fit vocabulary on training only and transform validation with the frozen encoders.
    combined = pd.concat([train_features, valid_features], ignore_index=True)
    records = combined.to_dict(orient="records")
    text_values = [text_for(r) for r in records]
    vec = vectorizer()
    xt_train = vec.fit_transform(text_values[:len(train_features)])
    xt_valid = vec.transform(text_values[len(train_features):])
    dvec = DictVectorizer(sparse=True)
    xd_train = dvec.fit_transform([tabular_for(r) for r in records[:len(train_features)]])
    xd_valid = dvec.transform([tabular_for(r) for r in records[len(train_features):]])
    X_fit = hstack([xt_train, xd_train], format="csr")
    X_valid = hstack([xt_valid, xd_valid], format="csr")
    model = make_model(chosen)
    model.fit(X_fit, y)
    fitted = model.predict(X_valid)
    valid_arts = H.artifacts_for(valid)
    valid_levels = np.array([a["rd_level"] for a in valid_arts], dtype=object)
    valid_depts = rule_overrides(valid, fitted, valid_levels)
    candidate = prior_by_id.loc[valid.visit_id, ["visit_id", "triage_level", "department", "red_flags", "confidence"]].reset_index(drop=True)
    # A final predicted Level 1/2 route also takes the explicit Emergency/Casualty destination.
    pred_levels = pd.to_numeric(candidate.triage_level, errors="coerce").fillna(5).to_numpy()
    valid_depts[np.isin(pred_levels, [1, 2])] = "Emergency/Casualty"
    candidate["department"] = valid_depts
    yvalid = valid.department.astype(str).to_numpy()
    valid_dept_accuracy = float(np.mean(valid_depts == yvalid))
    valid_emergency = valid.true_emergency.astype(int).to_numpy() == 1
    strict_recall = float(np.mean(np.isin(pred_levels[valid_emergency], [1, 2]))) if valid_emergency.any() else 0.0
    from FULL_CODE.h1_triage.official_evaluate import load_submission, load_truth
    import tempfile
    with tempfile.TemporaryDirectory(prefix="m8-dept-score-") as td:
        pp = Path(td) / "pred.csv"
        tt = Path(td) / "truth.csv"
        candidate.to_csv(pp, index=False)
        valid[["visit_id", "triage_level", "department", "true_emergency", "red_flags", "assessable"]].to_csv(tt, index=False)
        score = official_score(load_submission(str(pp)), load_truth(str(tt)))
    old = json.loads(VALIDATION_PRIOR.read_text(encoding="utf-8"))["score"]
    gates = {
        "primary_at_least_previous_0_570597": score["primary_score"] >= 0.570597,
        "strict_recall_not_below_previous_0_3116": strict_recall >= 0.3116,
        "department_at_least_0_65": score["department_accuracy"] >= 0.65,
        "red_flag_f1_at_least_0_63": score["red_flag_micro_f1"] >= 0.63,
        "department_not_below_previous_0_681345": score["department_accuracy"] >= 0.681345,
    }
    result = {
        "training_oof_rows": int(len(scored)), "folds": len(list(folds(train.arrival_ts))),
        "seed": SEED, "oof_accuracy": scores, "chosen_model": chosen,
        "selection_rule": "Choose LightGBM only when its OOF accuracy exceeds logistic by >0.01; otherwise choose logistic.",
        "rule_layer": "Section 8 Level 1/2 routes to Emergency/Casualty. No pregnancy/infant/injury override was added: no frozen, validated OOF evidence threshold was specified for those ambiguous department mappings.",
        "chosen_oof_accuracy_after_emergency_route": chosen_accuracy,
        "oof_per_department": per_department,
        "oof_confusion_matrix_true_rows_predicted_columns": {a: {b: int(cm[i, j]) for j, b in enumerate(DEPARTMENTS)} for i, a in enumerate(DEPARTMENTS)},
        "top_confused_pairs": pairs[:5],
        "department_list": DEPARTMENTS,
        "validation_once": {"department_accuracy": valid_dept_accuracy, "strict_recall": strict_recall, "official_score": score,
                            "gates": gates, "keep_change": all(gates.values())},
    }
    lines = ["# M8 — Department model", "", "Training selection used expanding time-forward OOF only (2026-08-03 through 2026-08-22). The validation week was opened once after model and rule choices were frozen.",
             "", f"- OOF rows: {len(scored)}; folds: {result['folds']}; seed: {SEED}",
             f"- Logistic OOF accuracy: {scores['logistic']:.4f}", f"- LightGBM OOF accuracy: {scores['lightgbm']:.4f}",
             f"- Chosen model: {chosen} (selection rule: >0.01 OOF gain required to prefer LightGBM)",
             f"- Accuracy after explicit Level 1/2 Emergency/Casualty route: {chosen_accuracy:.4f}",
             "", "## Per-department OOF accuracy", "", "| Department | Support | Recall/accuracy |", "|---|---:|---:|"]
    for dept, stats in per_department.items():
        metric = "n/a" if stats["accuracy_recall"] is None else f"{stats['accuracy_recall']:.4f}"
        lines.append(f"| {dept} | {stats['support']} | {metric} |")
    lines += ["", "## Five largest confusions", "", "| True | Predicted | Count | Example complaints (synthetic) |", "|---|---|---:|---|"]
    for pair in pairs[:5]:
        lines.append(f"| {pair['true']} | {pair['predicted']} | {pair['count']} | {' / '.join(pair['example_complaints'])} |")
    lines += ["", "## Validation gate (single final score)", "", f"- Candidate department accuracy: {valid_dept_accuracy:.4f}; strict emergency recall: {strict_recall:.4f}",
              f"- Official primary score: {score['primary_score']:.6f}; emergency recall: {score['emergency_recall']:.6f}; red-flag F1: {score['red_flag_micro_f1']:.6f}",
              f"- Gates: {json.dumps(gates, sort_keys=True)}", f"- Keep department change: **{'YES' if all(gates.values()) else 'NO'}**",
              "", "The only routing rule applied is the explicit Section 8 Level 1/2 route to Emergency/Casualty. Pregnancy, infant, and injury routing remain model predictions because their destinations are not a single unambiguous rule in the cited instruction.", ""]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    JSON_REPORT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(REPORT.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
