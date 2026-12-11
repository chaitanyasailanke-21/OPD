"""
predict.py — Generate submission/H1_predictions.csv.

Usage (from project root):
    python -m FULL_CODE.h1_triage.predict
    python -m FULL_CODE.h1_triage.predict --team-id TEAM_XXXX
    python -m FULL_CODE.h1_triage.predict --interactive

Output columns (matches evaluate.py exactly):
    visit_id, triage_level, department, red_flags, confidence
"""
from __future__ import annotations
import argparse, os, sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from FULL_CODE.h1_triage.utils.vitals import clean, _age_years, level1_vital, danger_zone_vitals
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.models.rules_engine import evaluate as rules_evaluate, ABSTAIN
from FULL_CODE.h1_triage.models.ml_model import (
    TriageModel, build_feature_row, build_feature_dataframe, MODEL_PATH, ABSTAIN_THRESHOLD,
)


# ─── Single-patient pipeline ─────────────────────────────────────────────────

def triage_one(row: dict, model: TriageModel | None = None) -> dict:
    """
    Full pipeline for one patient row dict.
    Returns: triage_level, department, red_flags (list), confidence, reasoning (list)
    """
    age = _age_years(row.get("age_years", 0), row.get("age_months"))
    pregnant = str(row.get("pregnant", "") or "")
    sex      = str(row.get("sex", "") or "")

    cv = clean(
        bp_systolic  = row.get("bp_systolic"),
        bp_diastolic = row.get("bp_diastolic"),
        pulse_bpm    = row.get("pulse_bpm"),
        temp_c       = row.get("temp_c"),
        spo2_pct     = row.get("spo2_pct"),
    )

    feat = extract(
        chief_complaint    = row.get("chief_complaint"),
        known_conditions   = row.get("known_conditions"),
        current_medications= row.get("current_medications"),
        age_years          = float(row.get("age_years", 0) or 0),
        age_months         = row.get("age_months"),
        sex                = sex,
        pregnant           = pregnant,
    )

    resp_distress = bool(feat.get("rf_resp_distress", 0.0))
    rf_codes = evaluate_red_flags(feat, cv, age, sex=sex, pregnant=pregnant)
    rd = rules_evaluate(cv, rf_codes, feat, age, pregnant=pregnant, resp_distress=resp_distress)

    # ML overlay (if model available and rules didn't fire Level 1)
    ml_level = None
    ml_conf  = 0.5
    if model is not None and model.is_trained and rd.triage_level not in (1, ABSTAIN):
        feat_row = build_feature_row(row)
        X = pd.DataFrame([feat_row]).fillna(-1.0)
        preds, proba = model.predict(X, return_proba=True)
        ml_level = int(preds[0])
        ml_conf  = float(proba[0].max())

        if rd.triage_level == ABSTAIN:
            if ml_conf >= ABSTAIN_THRESHOLD:
                rd.triage_level = ml_level
                rd.department   = "Emergency/Casualty" if ml_level <= 2 else rd.department
            # else keep ABSTAIN
        else:
            rules_int = int(rd.triage_level)
            # ML can only make a case MORE urgent (lower level), never less urgent
            # Exception: if rules said 4/5 and ML says 2 with no red flags,
            # cap ML at 3 to avoid false over-triage
            ml_capped = ml_level
            if rules_int >= 4 and ml_level <= 2 and not rf_codes:
                ml_capped = 3   # don't blast straight to Level 2 without a red flag
            merged = min(rules_int, ml_capped)
            rd.triage_level = merged
            if merged <= 2:
                rd.department = "Emergency/Casualty"

    # Confidence
    if rd.triage_level == ABSTAIN:
        conf = 0.30
    elif rd.triage_level in (1, 2):
        conf = max(ml_conf, 0.80) if ml_level is not None else 0.85
    else:
        conf = ml_conf if ml_level is not None else 0.60

    return {
        "triage_level": rd.triage_level,
        "department":   rd.department,
        "red_flags":    rd.red_flags,
        "confidence":   round(conf, 3),
        "reasoning":    rd.reasoning,
        "vital_rules":  rd.vital_rules,
    }


# ─── Batch prediction ─────────────────────────────────────────────────────────

def predict_batch(data_dir: str, model: TriageModel | None, team_id: str) -> pd.DataFrame:
    intake_path = os.path.join(data_dir, "intake_test.csv")
    if not os.path.exists(intake_path):
        raise FileNotFoundError(f"intake_test.csv not found in {data_dir!r}")

    df = pd.read_csv(intake_path, encoding="utf-8")
    print(f"[predict] {len(df)} test rows")

    rows_out = []
    for _, r in df.iterrows():
        res = triage_one(r.to_dict(), model=model)
        rows_out.append({
            "visit_id":     r["visit_id"],
            "triage_level": str(res["triage_level"]),
            "department":   res["department"],
            "red_flags":    ";".join(res["red_flags"]),
            "confidence":   res["confidence"],
        })

    out = pd.DataFrame(rows_out)
    print(f"[predict] Level distribution:\n{out.triage_level.value_counts().sort_index()}")
    return out


# ─── Interactive CLI ──────────────────────────────────────────────────────────

LEVEL_LABELS = {
    "1":      "LEVEL 1 — RESUSCITATION (immediate)",
    "2":      "LEVEL 2 — EMERGENCY     (≤ 15 min)",
    "3":      "LEVEL 3 — URGENT        (≤ 60 min)",
    "4":      "LEVEL 4 — LESS URGENT   (≤ 2 hr)",
    "5":      "LEVEL 5 — NON-URGENT    (≤ 4 hr)",
    ABSTAIN:  "ABSTAIN — Send to nurse now",
}

def interactive_cli(model: TriageModel | None) -> None:
    print("\n" + "═"*60)
    print("  H1 OPD Triage Assistant — Chandrapuri District Hospital")
    print("  (Demo — Advisory Only)")
    print("═"*60)
    ask = lambda p, t=str: (lambda v: None if not v.strip() else (t(v) if t!=str else v))(input(f"  {p}: ").strip())

    row = {
        "age_years":    ask("Age (years)", float) or 30,
        "age_months":   ask("Age in months (infants <2 y, else blank)"),
        "sex":          ask("Sex (M/F/Other)") or "",
        "pregnant":     ask("Pregnant? (Y/N, blank if N/A)") or "",
        "bp_systolic":  ask("Systolic BP (mmHg)", float),
        "bp_diastolic": ask("Diastolic BP (mmHg)", float),
        "pulse_bpm":    ask("Pulse (bpm)", float),
        "temp_c":       ask("Temperature (°C)", float),
        "spo2_pct":     ask("SpO₂ (%)", float),
        "chief_complaint": ask("Chief complaint"),
        "known_conditions": ask("Known conditions"),
        "current_medications": ask("Current medications"),
    }

    res = triage_one(row, model=model)
    lvl = str(res["triage_level"])
    print("\n" + "─"*60)
    print(f"  🏥 {LEVEL_LABELS.get(lvl, lvl)}")
    print(f"  📍 Department: {res['department'] or '—'}")
    if res["vital_rules"]:
        print(f"  ⚠️  Vital rules fired: {', '.join(res['vital_rules'])}")
    if res["red_flags"]:
        print(f"  🚨 Red flags: {', '.join(res['red_flags'])}")
    print(f"  🎯 Confidence: {res['confidence']:.0%}")
    print(f"\n  Reasoning:")
    for line in res["reasoning"]:
        print(f"    • {line}")
    print("─"*60)
    print("  ⚠️  Advisory only. Qualified clinical staff make final decisions.")
    print("═"*60 + "\n")


# ─── Main ─────────────────────────────────────────────────────────────────────

def main():
    root = Path(__file__).resolve().parent.parent.parent
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir",    default=str(root / "data"))
    ap.add_argument("--model",       default=MODEL_PATH)
    ap.add_argument("--out",         default=str(root / "submission" / "H1_predictions.csv"))
    ap.add_argument("--team-id",     default="TEAM_PLACEHOLDER",
                    help="Your hackathon team ID (replace before submitting)")
    ap.add_argument("--interactive", action="store_true")
    ap.add_argument("--evaluate",    action="store_true")
    ap.add_argument("--eval-truth",  default=str(root / "data" / "train_labels.csv"))
    args = ap.parse_args()

    model = None
    if os.path.exists(args.model):
        model = TriageModel.load(args.model)
    else:
        print(f"[predict] No model at {args.model!r}. Using rules only. Run train.py first.")

    if args.interactive:
        interactive_cli(model)
        return

    out_df = predict_batch(args.data_dir, model, args.team_id)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    out_df.to_csv(args.out, index=False, encoding="utf-8")
    print(f"[predict] Submission → {args.out}")

    if args.evaluate and os.path.exists(args.eval_truth):
        import subprocess
        print("\n[predict] Running evaluate.py …")
        subprocess.run([sys.executable, str(root / "evaluate.py"),
                        "--submission", args.out,
                        "--truth", args.eval_truth,
                        "--out", str(root / "score_train.json")], check=False)


if __name__ == "__main__":
    main()
