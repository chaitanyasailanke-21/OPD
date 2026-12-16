"""
predict.py — H1 submission generator + interactive CLI.

If the trained bundle exists (FULL_CODE/h1_triage/models/h1_bundle.pkl,
produced by honest_eval.py), the final policy is applied end-to-end:
rules floors -> calibrated level probabilities -> expected-cost action ->
per-code red-flag policies -> department policy.

Otherwise falls back to the rules-only path (no ML), preserving the
Section-8 hard escalation layer in both modes.
"""
from __future__ import annotations
import argparse, json, os, sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage.utils.vitals import clean, _age_years
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.utils.red_flag_text import (
    apply_red_flag_policies, frame_keywords, keyword_flags, row_text,
)
from FULL_CODE.h1_triage.models.rules_engine import evaluate as rules_evaluate, ABSTAIN
from FULL_CODE.h1_triage.models.ml_model import build_feature_row, MODEL_PATH
from FULL_CODE.h1_triage.utils.department_features import build_department_feature_row
from FULL_CODE.h1_triage import decision as D

BUNDLE_PATH = Path(MODEL_PATH).with_name("h1_bundle.pkl")


def row_artifacts(row: dict, rf_kw_flags: set[str] | None = None) -> dict:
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
    return {"feat_row": build_feature_row(row), "dept_feat_row": build_department_feature_row(row), "rf_text": row_text(row),
            "rule_flags": set(kw),
            "kw_flags": set(rf_kw_flags if rf_kw_flags is not None else keyword_flags(row)),
            "rd_level": rd.triage_level, "rd_dept": rd.department,
            "rd_abstain": rd.is_abstain}


def triage_one(row: dict, bundle: dict | None = None,
               rf_kw_flags: set[str] | None = None,
               red_flags_override: list[str] | None = None,
               action_override: int | None = None) -> dict:
    art = row_artifacts(row, rf_kw_flags=rf_kw_flags)
    if bundle is None:
        rd_level = art["rd_level"]
        dept = "" if rd_level == ABSTAIN else art["rd_dept"]
        conf = 0.30 if rd_level == ABSTAIN else (0.85 if rd_level in (1, 2) else 0.60)
        return {"triage_level": rd_level, "department": dept,
                "red_flags": sorted(art["rule_flags"]), "confidence": conf,
                "reasoning": [], "vital_rules": []}
    if red_flags_override is not None:
        art["red_flags_override"] = red_flags_override
    if action_override is not None:
        art["action_override"] = action_override
    res = D.apply_final(art, bundle)
    return {"triage_level": res["level"], "department": res["department"],
            "red_flags": res["red_flags"], "confidence": res["confidence"],
            "reasoning": [], "vital_rules": []}


def predict_batch(data_dir: str, bundle: dict | None) -> pd.DataFrame:
    path = os.path.join(data_dir, "intake_test.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"intake_test.csv not found in {data_dir!r}")
    df = pd.read_csv(path, encoding="utf-8")
    print(f"[predict] {len(df)} test rows  (bundle={'yes' if bundle else 'rules-only'})")
    rows = []
    keyword_rows = frame_keywords(df) if bundle else [set() for _ in range(len(df))]
    flag_rows = apply_red_flag_policies(df, bundle) if bundle else [None] * len(df)
    action_rows = None
    if bundle:
        arts = [row_artifacts(row, rf_kw_flags=keyword_rows[i])
                for i, row in enumerate(df.to_dict(orient="records"))]
        X = pd.DataFrame([a["feat_row"] for a in arts]).fillna(-1.0)
        probs = bundle["level_model"].estimator.predict_proba(X)
        classes = list(bundle["level_model"].estimator.classes_)
        if classes != [1, 2, 3, 4, 5]:
            aligned = np.zeros((len(X), 5))
            for j, cls in enumerate(classes): aligned[:, int(cls) - 1] = probs[:, j]
            probs = aligned
        q_rows = bundle["calib"].transform(probs)
        floors = [int(a["rd_level"]) if a["rd_level"] in (1, 2, 3) else None for a in arts]
        unassessable = np.array([a["rd_abstain"] for a in arts], dtype=bool)
        cap = bundle.get("max_abstain_rate")
        if cap is None:
            policy_file = ROOT / "FULL_CODE" / "h1_triage" / "reports" / "abstain_policy.json"
            if policy_file.exists():
                cap = json.loads(policy_file.read_text(encoding="utf-8")).get("chosen_cap")
        action_rows = D.choose_actions(q_rows, bundle["p_assess"], floors, unassessable,
                                       max_abstain_rate=cap)
    for idx, r in df.iterrows():
        res = triage_one(r.to_dict(), bundle=bundle,
                         rf_kw_flags=keyword_rows[idx],
                         red_flags_override=flag_rows[idx],
                         action_override=int(action_rows[idx]) if action_rows is not None else None)
        rows.append({
            "visit_id": r["visit_id"],
            "triage_level": str(res["triage_level"]),
            "department": res["department"] or "",
            "red_flags": ";".join(res["red_flags"]),
            "confidence": res["confidence"],
        })
    out = pd.DataFrame(rows)
    print("[predict] dist:", out.triage_level.value_counts().sort_index().to_dict())
    return out


LEVEL_LABELS = {
    "1": "LEVEL 1 — RESUSCITATION (immediate)",
    "2": "LEVEL 2 — EMERGENCY     (<= 15 min)",
    "3": "LEVEL 3 — URGENT       (<= 60 min)",
    "4": "LEVEL 4 — LESS URGENT  (<= 2 hr)",
    "5": "LEVEL 5 — NON-URGENT   (<= 4 hr)",
    ABSTAIN: "ABSTAIN — Send to nurse now",
}


def interactive_cli(bundle: dict | None) -> None:
    print("\n" + "=" * 60)
    print("  H1 OPD Triage Assistant — Chandrapuri District Hospital (DEMO)")
    print("=" * 60)
    ask = lambda p, t=str: (lambda v: None if not v.strip() else v)(input(f"  {p}: ").strip())

    def num(p):
        v = input(f"  {p}: ").strip()
        try:
            return float(v) if v else None
        except ValueError:
            return None

    row = {
        "age_years": num("Age (years)") or 30,
        "age_months": num("Age months (infants)"),
        "sex": ask("Sex (M/F/Other)") or "",
        "pregnant": ask("Pregnant? (Y/N)") or "",
        "bp_systolic": num("Systolic BP (mmHg)"),
        "bp_diastolic": num("Diastolic BP (mmHg)"),
        "pulse_bpm": num("Pulse (bpm)"),
        "temp_c": num("Temperature (C or F — auto-converts)"),
        "spo2_pct": num("SpO2 (%)"),
        "chief_complaint": ask("Chief complaint"),
        "known_conditions": ask("Known conditions"),
        "current_medications": ask("Current medications"),
    }
    res = triage_one(row, bundle=bundle)
    lvl = str(res["triage_level"])
    print("\n" + "-" * 60)
    print(f"  TRIAGE: {LEVEL_LABELS.get(lvl, lvl)}")
    print(f"  Department: {res['department'] or '—'}")
    if res["red_flags"]:
        print(f"  Red flags: {', '.join(res['red_flags'])}")
    print(f"  Confidence: {res['confidence']:.0%}")
    print("-" * 60)
    print("  Advisory only. A clinician decides.")
    print("=" * 60 + "\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=str(ROOT / "data"))
    ap.add_argument("--out", default=str(ROOT / "submission" / "H1_predictions.csv"))
    ap.add_argument("--interactive", action="store_true")
    args = ap.parse_args()

    bundle = None
    if BUNDLE_PATH.exists():
        bundle = D.load_bundle(str(BUNDLE_PATH))
        print(f"[predict] bundle loaded: {BUNDLE_PATH.name}")
    else:
        print("[predict] no bundle found — rules-only mode. Run honest_eval.py first.")

    if args.interactive:
        interactive_cli(bundle)
        return

    out = predict_batch(args.data_dir, bundle)
    out["red_flags"] = out["red_flags"].fillna("")
    out["department"] = out["department"].fillna("")
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(args.out, index=False, encoding="utf-8")
    print(f"[predict] submission -> {args.out}")

    from evaluate import load_submission
    load_submission(args.out)
    print("[predict] FORMAT CHECK: PASS")


if __name__ == "__main__":
    main()
