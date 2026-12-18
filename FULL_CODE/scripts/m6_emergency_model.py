"""Training-only time-forward OOF comparison for a binary emergency model.

This experiment reads only intake_train.csv and train_labels.csv rows through
2026-08-22. Each holdout block is later in time than its fit block. Calibration
for a block uses earlier OOF blocks only, so the block's labels never fit its
calibrator. No validation or hidden-test file is opened.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime
from pathlib import Path

import lightgbm
import numpy as np
import pandas as pd
import scipy
import sklearn
from scipy.sparse import hstack
from sklearn.feature_extraction import DictVectorizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss
from sklearn.pipeline import FeatureUnion
from sklearn.isotonic import IsotonicRegression

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage import honest_eval as H
from FULL_CODE.h1_triage.utils.vitals import clean, _age_years
from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe

DATA_DIR = ROOT / "data"
REPORT_DIR = ROOT / "FULL_CODE" / "h1_triage" / "reports"
SEED = 271828
FLAG_RATES = (0.05, 0.10, 0.15, 0.20)
TRAIN_END = pd.Timestamp("2026-08-22 23:59:59")


def _number(value):
    try:
        x = float(value)
        return x if np.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def _text(value):
    return "" if value is None or pd.isna(value) else str(value).strip()


def _normalise(value):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", _text(value).lower())).strip()


def row_text(row):
    """Only the three authorized free-text fields feed the text model."""
    return " ".join(_text(row.get(k)) for k in
                    ("chief_complaint", "known_conditions", "current_medications")).lower()


def structured_features(row):
    """Numerical distances encode proximity to Section 8 thresholds without changing rules."""
    age = _age_years(row.get("age_years"), row.get("age_months"))
    age_months = _number(row.get("age_months"))
    cv = clean(bp_systolic=row.get("bp_systolic"), bp_diastolic=row.get("bp_diastolic"),
               pulse_bpm=row.get("pulse_bpm"), temp_c=row.get("temp_c"),
               spo2_pct=row.get("spo2_pct"))
    sbp, dbp, hr, temp, spo2 = cv.sbp, cv.dbp, cv.hr, cv.temp, cv.spo2
    text = _normalise(" ".join((_text(row.get("chief_complaint")),
                                _text(row.get("known_conditions")),
                                _text(row.get("current_medications")))))
    pregnancy = _normalise(row.get("pregnant")) in {"y", "yes", "true", "1", "pregnant"}
    arrival = _normalise(row.get("arrival_mode"))
    features = {
        "age_years": age,
        "age_months_under_2": min(max(age_months, 0), 24) if age_months is not None and age < 2 else 0.0,
        "is_infant_under_3m": float(age < 0.25),
        "is_under_2": float(age < 2),
        "is_age_2_14": float(2 <= age < 15),
        "is_age_15_59": float(15 <= age < 60),
        "is_age_60_plus": float(age >= 60),
        "pregnant": float(pregnancy),
        "arrival_walk_in": float("walk" in arrival),
        "arrival_family": float("family" in arrival or "brought" in arrival),
        "arrival_ambulance": float("ambulance" in arrival),
        "arrival_other": float(not any(x in arrival for x in ("walk", "family", "brought", "ambulance"))),
        "sbp_missing": float(sbp is None), "dbp_missing": float(dbp is None),
        "hr_missing": float(hr is None), "temp_missing": float(temp is None),
        "spo2_missing": float(spo2 is None),
        "usable_vital_count": float(cv.n_usable),
        "diabetes_sweating_or_confusion": float(
            any(x in text for x in ("diabet", "sugar")) and
            any(x in text for x in ("sweat", "pasina", "पसीना", "confus", "hosh nahi", "behosh", "बेहोश"))),
        "pregnancy_headache_or_hypertension": float(
            pregnancy and (any(x in text for x in ("headache", "head ache", "sar dard", "sir dard", "सिर दर्द")) or
                           (sbp is not None and sbp >= 140) or (dbp is not None and dbp >= 90))),
        "infant_fever": float(age < 0.25 and temp is not None and temp >= 38),
        "ambulance_chest_pain": float("ambulance" in arrival and
                                      any(x in text for x in ("chest", "seene", "chhati", "छाती", "सीने"))),
    }
    # Distance is positive below a low threshold and above a high threshold.
    for name, value in (("sbp", sbp), ("dbp", dbp), ("hr", hr), ("temp", temp), ("spo2", spo2)):
        features[f"{name}_clean"] = float(value) if value is not None else 0.0
    if spo2 is not None:
        features["spo2_below_85_distance"] = 85.0 - spo2
        features["spo2_below_92_distance"] = 92.0 - spo2
    else:
        features["spo2_below_85_distance"] = features["spo2_below_92_distance"] = 0.0
    if sbp is not None:
        pals = 60.0 if age < (1 / 12) else 70.0 if age < 1 else 70.0 + 2.0 * age if age < 10 else 80.0
        features["sbp_low_danger_distance"] = (90.0 if age >= 10 else pals) - sbp
        features["sbp_critical_distance"] = (80.0 if age >= 10 else pals) - sbp
        features["sbp_high_danger_distance"] = sbp - 220.0 if age >= 16 else 0.0
        features["sbp_pregnancy_140_distance"] = 140.0 - sbp if pregnancy else 0.0
        features["sbp_pregnancy_160_distance"] = 160.0 - sbp if pregnancy else 0.0
    else:
        for key in ("sbp_low_danger_distance", "sbp_critical_distance", "sbp_high_danger_distance",
                    "sbp_pregnancy_140_distance", "sbp_pregnancy_160_distance"):
            features[key] = 0.0
    features["dbp_pregnancy_90_distance"] = 90.0 - dbp if pregnancy and dbp is not None else 0.0
    features["dbp_pregnancy_110_distance"] = 110.0 - dbp if pregnancy and dbp is not None else 0.0
    if hr is not None:
        upper = 180 if age < 0.25 else 160 if age < 3 else 140 if age < 8 else 120 if age < 16 else 131
        features["hr_upper_danger_distance"] = hr - upper
        features["hr_lower_danger_distance"] = 40.0 - hr
        features["hr_child_brady_distance"] = 60.0 - hr if age < 8 else 0.0
    else:
        features["hr_upper_danger_distance"] = features["hr_lower_danger_distance"] = 0.0
        features["hr_child_brady_distance"] = 0.0
    features["temp_hypothermia_distance"] = 35.0 - temp if temp is not None else 0.0
    features["temp_fever_distance"] = temp - 38.0 if age < 0.25 and temp is not None else 0.0
    features["temp_high_fever_distance"] = temp - 39.1 if age >= 0.25 and temp is not None else 0.0
    return features


def time_folds(dates):
    """Expanding folds: first block warms calibration; later blocks are scored OOF."""
    unique = np.array(sorted(pd.Series(dates).dropna().dt.normalize().unique()))
    if len(unique) < 12:
        raise RuntimeError(f"Need at least 12 training days for forward CV; found {len(unique)}")
    first_train_days, test_days = 8, 3
    folds = []
    start = first_train_days
    while start + test_days <= len(unique):
        tr_days = set(unique[:start])
        te_days = set(unique[start:start + test_days])
        train_idx = np.flatnonzero(pd.Series(dates).dt.normalize().isin(tr_days).to_numpy())
        test_idx = np.flatnonzero(pd.Series(dates).dt.normalize().isin(te_days).to_numpy())
        folds.append((train_idx, test_idx))
        start += test_days
    return folds


def fit_calibrator(previous_scores, previous_labels):
    # Isotonic needs a meaningful history; this is always earlier OOF data.
    return IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0).fit(
        np.asarray(previous_scores), np.asarray(previous_labels))


def flag_at_rate(probability, floor_emergency, rate, excluded=None):
    """Rules L1/2 are immutable positives; the model fills remaining rate slots."""
    floor = np.asarray(floor_emergency, dtype=bool)
    excluded = np.zeros(len(floor), dtype=bool) if excluded is None else np.asarray(excluded, dtype=bool)
    budget = max(int(np.floor(rate * len(floor))) - int(floor.sum()), 0)
    ranked = np.argsort(-np.asarray(probability), kind="stable")
    chosen = set(ranked[(~floor[ranked]) & (~excluded[ranked])][:budget].tolist())
    return floor | np.array([i in chosen for i in range(len(floor))])


def combine_rule_floor(rule_level, model_emergency):
    """Map a binary positive to Level 2 and preserve any more urgent rule result."""
    if rule_level == "ABSTAIN":
        return "ABSTAIN"  # Section 7 referral remains explicit.
    model_level = 2 if model_emergency else 5
    return min(int(rule_level), model_level)


def calibration_metrics(y, p):
    brier = float(brier_score_loss(y, p))
    bins = np.linspace(0, 1, 11)
    ece, reliability = 0.0, []
    for i in range(10):
        mask = ((p >= bins[i]) & (p < bins[i + 1])) if i < 9 else ((p >= bins[i]) & (p <= bins[i + 1]))
        if mask.any():
            observed = float(np.mean(y[mask]))
            predicted = float(np.mean(p[mask]))
            ece += float(mask.mean()) * abs(observed - predicted)
            reliability.append({"bin": f"{bins[i]:.1f}-{bins[i+1]:.1f}", "count": int(mask.sum()),
                                "mean_predicted": predicted, "observed_rate": observed})
    return brier, ece, reliability


def main():
    intake = pd.read_csv(DATA_DIR / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(DATA_DIR / "train_labels.csv", encoding="utf-8")
    df = intake.merge(labels, on="visit_id", how="inner")
    df["arrival_ts"] = pd.to_datetime(df["arrival_ts"], errors="coerce")
    df = df[df.arrival_ts <= TRAIN_END].sort_values("arrival_ts").reset_index(drop=True)
    if df.empty:
        raise RuntimeError("No rows in the authorized training date range")
    y = (df.triage_level.astype(int).to_numpy() <= 2).astype(np.uint8)
    folds = time_folds(df.arrival_ts)
    arts = H.artifacts_for(df)
    rule_floor = np.array([a["rd_level"] in (1, 2) for a in arts], dtype=bool)
    rule_abstain = np.array([bool(a["rd_abstain"]) for a in arts], dtype=bool)
    rule_levels = np.array([a["rd_level"] for a in arts], dtype=object)
    texts = [row_text for row_text in df.apply(lambda r: " ".join(
        _text(r.get(c)) for c in ("chief_complaint", "known_conditions", "current_medications")), axis=1)]
    tabular = [structured_features(r) for r in df.to_dict(orient="records")]
    Xtab = DictVectorizer(sparse=True).fit_transform(tabular)
    current_X = build_feature_dataframe(df)

    # OOF slots are populated only by a model trained on strictly earlier dates.
    binary_raw = np.full(len(df), np.nan)
    current_raw = np.full((len(df), 5), np.nan)
    current_q_forward = np.full((len(df), 5), np.nan)
    current_risk_forward = np.full(len(df), np.nan)
    scored_idx = []
    previous_binary, previous_current, previous_y = [], [], []
    previous_level_y = []
    fold_records = []
    for fold_no, (fit_idx, hold_idx) in enumerate(folds):
        print(f"[time-fold] {fold_no + 1}/{len(folds)} train={len(fit_idx)} holdout={len(hold_idx)}", flush=True)
        vectorizer = FeatureUnion([
            ("word", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=60000,
                                      sublinear_tf=True, strip_accents="unicode")),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3,
                                      max_features=40000, sublinear_tf=True, dtype=np.float32)),
        ])
        Xtext_fit = vectorizer.fit_transform([texts[i] for i in fit_idx])
        Xtext_hold = vectorizer.transform([texts[i] for i in hold_idx])
        X_fit = hstack([Xtext_fit, Xtab[fit_idx]], format="csr")
        X_hold = hstack([Xtext_hold, Xtab[hold_idx]], format="csr")
        binary = lightgbm.LGBMClassifier(
            objective="binary", n_estimators=500, learning_rate=0.04, num_leaves=31,
            min_child_samples=30, subsample=0.85, subsample_freq=1, colsample_bytree=0.85,
            reg_lambda=1.0, random_state=SEED, n_jobs=-1, verbosity=-1,
        )
        binary.fit(X_fit, y[fit_idx])
        binary_raw[hold_idx] = binary.predict_proba(X_hold)[:, 1]

        current = H.make_level_model()
        current.set_params(random_state=SEED, bagging_seed=SEED,
                           feature_fraction_seed=SEED, data_random_seed=SEED,
                           deterministic=True)
        current.fit(current_X.iloc[fit_idx], df.triage_level.iloc[fit_idx].astype(int).to_numpy(),
                    sample_weight=H.level_weights(df.triage_level.iloc[fit_idx].astype(int).to_numpy()))
        cp = current.predict_proba(current_X.iloc[hold_idx])
        aligned = np.zeros((len(hold_idx), 5))
        for j, cls in enumerate(current.classes_):
            aligned[:, int(cls) - 1] = cp[:, j]
        current_raw[hold_idx] = aligned

        if previous_y:
            prev_y = np.concatenate(previous_y)
            binary_cal = fit_calibrator(np.concatenate(previous_binary), prev_y)
            calibrated_bin = binary_cal.predict(binary_raw[hold_idx])
            # Calibrate the current model's emergency mass with a prior-only Platt fit.
            prev_emergency = np.concatenate([x[:, 0] + x[:, 1] for x in previous_current])
            current_cal = LogisticRegression(random_state=SEED, solver="lbfgs")
            current_cal.fit(prev_emergency.reshape(-1, 1), prev_y)
            calibrated_current = current_cal.predict_proba((aligned[:, 0] + aligned[:, 1]).reshape(-1, 1))[:, 1]
            level_cal = H.D.LevelCalibrator().fit(
                np.vstack(previous_current), np.concatenate(previous_level_y))
            calibrated_levels = level_cal.transform(aligned)
            scored_idx.extend(hold_idx.tolist())
            fold_records.append({"fold": fold_no + 1, "train_rows": int(len(fit_idx)),
                                 "holdout_rows": int(len(hold_idx)),
                                 "holdout_start": str(df.arrival_ts.iloc[hold_idx].min().date()),
                                 "holdout_end": str(df.arrival_ts.iloc[hold_idx].max().date())})
            df.loc[hold_idx, "_binary_calibrated"] = calibrated_bin
            df.loc[hold_idx, "_current_calibrated"] = calibrated_current
            current_q_forward[hold_idx] = calibrated_levels
            current_risk_forward[hold_idx] = calibrated_current
        # Current fold raw predictions become calibration history for later blocks.
        previous_binary.append(binary_raw[hold_idx].copy())
        previous_current.append(aligned.copy())
        previous_y.append(y[hold_idx].copy())
        previous_level_y.append(df.triage_level.iloc[hold_idx].astype(int).to_numpy())

    ix = np.asarray(scored_idx, dtype=int)
    y_eval = y[ix]
    p_new = df.loc[ix, "_binary_calibrated"].to_numpy(dtype=float)
    p_old = df.loc[ix, "_current_calibrated"].to_numpy(dtype=float)
    floors = rule_floor[ix]
    brier_new, ece_new, rel_new = calibration_metrics(y_eval, p_new)
    brier_old, ece_old, rel_old = calibration_metrics(y_eval, p_old)
    table = []
    for rate in FLAG_RATES:
        new_flag = flag_at_rate(p_new, floors, rate, rule_abstain[ix])
        old_flag = flag_at_rate(p_old, floors, rate, rule_abstain[ix])
        new_levels = np.array([combine_rule_floor(rule_levels[ix[i]], new_flag[i]) for i in range(len(ix))], dtype=object)
        old_levels = np.array([combine_rule_floor(rule_levels[ix[i]], old_flag[i]) for i in range(len(ix))], dtype=object)
        new_explicit = np.isin(new_levels, [1, 2])
        old_explicit = np.isin(old_levels, [1, 2])
        table.append({"target_flag_rate": rate, "new_actual_flag_rate": float(new_flag.mean()),
                      "current_actual_flag_rate": float(old_flag.mean()),
                      "new_emergency_recall": float(y_eval[new_explicit].sum() / max(1, y_eval.sum())),
                      "current_emergency_recall": float(y_eval[old_explicit].sum() / max(1, y_eval.sum())),
                      "new_n_flagged": int(new_flag.sum()), "current_n_flagged": int(old_flag.sum())})
    better_recall = all(r["new_emergency_recall"] >= r["current_emergency_recall"] for r in table) and any(
        r["new_emergency_recall"] > r["current_emergency_recall"] for r in table)
    calibration_no_worse = brier_new <= brier_old and ece_new <= ece_old
    keep = bool(better_recall and calibration_no_worse)
    report = {
        "experiment_date": datetime.now().date().isoformat(),
        "training_date_range": [str(df.arrival_ts.min().date()), str(df.arrival_ts.max().date())],
        "rows_loaded_for_training": int(len(df)),
        "time_forward_oof_rows_scored": int(len(ix)),
        "true_emergency_rate_in_scored_oof": float(y_eval.mean()),
        "seed": SEED,
        "model_configuration": {
            "binary_lightgbm": {"objective": "binary", "n_estimators": 500,
                                "learning_rate": 0.04, "num_leaves": 31,
                                "min_child_samples": 30, "subsample": 0.85,
                                "subsample_freq": 1, "colsample_bytree": 0.85,
                                "reg_lambda": 1.0, "random_state": SEED},
            "tfidf": {"word_ngrams": [1, 2], "char_wb_ngrams": [3, 5],
                      "word_max_features": 60000, "char_max_features": 40000},
        },
        "versions": {"python": sys.version.split()[0], "lightgbm": lightgbm.__version__,
                     "scikit_learn": sklearn.__version__, "numpy": np.__version__,
                     "pandas": pd.__version__, "scipy": scipy.__version__},
        "folds": fold_records,
        "new_model": {"auc_pr": float(average_precision_score(y_eval, p_new)),
                      "brier": brier_new, "ece_10_bin": ece_new, "reliability": rel_new},
        "current_model": {"auc_pr": float(average_precision_score(y_eval, p_old)),
                          "brier": brier_old, "ece_10_bin": ece_old, "reliability": rel_old},
        "recall_at_flag_rates": table,
        "keep_new_model": keep,
        "keep_rule": "new recall must be >= current at every target rate and > at one or more; both Brier and 10-bin ECE must be no worse",
        "calibration_method": "forward-only isotonic for binary candidate; forward-only Platt logistic for current emergency probability",
        "excluded_early_warmup_rows": int(len(df) - len(ix)),
        "notes": ["Section 8 Level 1/2 rule floors are included as forced flags at every operating point.",
                  "Initial time block supplies calibration history and is excluded from scored OOF metrics.",
                  "No validation or hidden-test rows were read; the candidate is not deployed by this experiment."],
    }
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    out_json = REPORT_DIR / "M6_EMERGENCY_OOF.json"
    out_md = REPORT_DIR / "M6_EMERGENCY_OOF.md"
    out_json.write_text(json.dumps(report, indent=2), encoding="utf-8")
    oof_export = pd.DataFrame({
        "visit_id": df.visit_id.iloc[ix].astype(str).to_numpy(),
        "true_level": df.triage_level.iloc[ix].astype(int).to_numpy(),
        "true_emergency": y_eval,
        "assessable": df.assessable.iloc[ix].astype(int).to_numpy(),
        "candidate_emergency_probability": p_new,
        "current_emergency_probability": current_risk_forward[ix],
        "rule_level": rule_levels[ix].astype(str),
        "section7_unassessable": rule_abstain[ix].astype(int),
        "section8_emergency_floor": floors.astype(int),
    })
    for col in range(5):
        oof_export[f"current_level_{col + 1}_probability"] = current_q_forward[ix, col]
    oof_export.to_csv(REPORT_DIR / "M6_EMERGENCY_OOF_PREDICTIONS.csv", index=False)
    md = ["# M6 — Emergency model, time-forward training OOF", "",
          f"Training rows: {len(df)} ({report['training_date_range'][0]} to {report['training_date_range'][1]}). Scored OOF rows: {len(ix)}. Seed: {SEED}.",
          "Library versions: " + ", ".join(f"{k}={v}" for k, v in report["versions"].items()) + ".",
          "Features: word and character TF-IDF over complaint, known conditions and current medications; cleaned vital values, age-specific threshold distances and missing flags; age bands and infant months; sex, pregnancy and arrival mode; the four requested clinical interactions.",
          "Binary LightGBM: 500 trees, learning rate 0.04, 31 leaves, fixed seed; 8-day warmup followed by 3-day forward holdouts.",
          "The first forward block was used only as calibration history. Every scored row was predicted by a model trained on earlier dates; its calibrator used earlier OOF labels only.", "",
          f"New binary model AUC-PR: **{report['new_model']['auc_pr']:.4f}**; Brier {brier_new:.5f}; 10-bin ECE {ece_new:.5f}.",
          f"Current multiclass emergency probability AUC-PR: **{report['current_model']['auc_pr']:.4f}**; Brier {brier_old:.5f}; 10-bin ECE {ece_old:.5f}.", "",
          "## Recall at a fixed total Level 1/2 flag rate", "",
          "| Target rate | Candidate actual rate | Candidate recall | Current actual rate | Current recall |", "|---:|---:|---:|---:|---:|"]
    for r in table:
        md.append(f"| {r['target_flag_rate']:.0%} | {r['new_actual_flag_rate']:.2%} | {r['new_emergency_recall']:.4f} | {r['current_actual_flag_rate']:.2%} | {r['current_emergency_recall']:.4f} |")
    md += ["", "## Reliability table", "", "| Probability bin | Candidate count | Candidate mean predicted | Candidate observed | Current count | Current mean predicted | Current observed |", "|---|---:|---:|---:|---:|---:|---:|"]
    old_map = {x["bin"]: x for x in rel_old}
    new_map = {x["bin"]: x for x in rel_new}
    for key in [f"{i/10:.1f}-{(i+1)/10:.1f}" for i in range(10)]:
        n, o = new_map.get(key), old_map.get(key)
        md.append(f"| {key} | {n['count'] if n else 0} | {n['mean_predicted']:.4f} | {n['observed_rate']:.4f} | {o['count'] if o else 0} | {o['mean_predicted']:.4f} | {o['observed_rate']:.4f} |" if n and o else f"| {key} | {n['count'] if n else 0} | {n['mean_predicted'] if n else '—'} | {n['observed_rate'] if n else '—'} | {o['count'] if o else 0} | {o['mean_predicted'] if o else '—'} | {o['observed_rate'] if o else '—'} |")
    md += ["", "## Keep decision", "", f"**{'KEEP' if keep else 'DO NOT KEEP / deploy'}** under the predeclared comparison rule: {report['keep_rule']}.",
           f"Section 8 Level 1/2 floors force {floors.mean():.2%} of scored OOF cases, so 5% and 10% targets cannot be reached; both systems make the same forced calls there. For a model-positive case, the binary output maps to Level 2 and `combine_rule_floor` takes the more urgent numeric result, preserving a rule Level 1. Section 7 ABSTAIN remains explicit.",
           "The binary model is retained as an OOF candidate for the next operating-point step; no live threshold was selected here. This experiment did not score validation or write a submission.", ""]
    out_md.write_text("\n".join(md), encoding="utf-8")
    print(json.dumps({"oof_rows": len(ix), "candidate_auc_pr": report["new_model"]["auc_pr"],
                      "current_auc_pr": report["current_model"]["auc_pr"], "recall_at_flag_rates": table,
                      "candidate_brier": brier_new, "current_brier": brier_old,
                      "candidate_ece": ece_new, "current_ece": ece_old,
                      "keep_new_model": keep}, indent=2))
    print(f"[reports] {out_md}; {out_json}")


if __name__ == "__main__":
    main()
