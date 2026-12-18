"""Create H1 predictions with the uploaded H1 Advanced Models bundle.

The Section 8 rules remain a safety floor. The retired local H1 bundle is not
loaded by this command; inference uses the same version-pinned models as the
staff web triage API.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage.utils.vitals import clean, _age_years
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.models.rules_engine import evaluate as rules_evaluate, ABSTAIN
from FULL_CODE.web.api.triage import predict_many as predict_uploaded_models


def _row_rules(row: dict) -> dict:
    age = _age_years(row.get("age_years"), row.get("age_months"))
    pregnant = str(row.get("pregnant", "") or "")
    sex = str(row.get("sex", "") or "")
    vitals = clean(
        bp_systolic=row.get("bp_systolic"), bp_diastolic=row.get("bp_diastolic"),
        pulse_bpm=row.get("pulse_bpm"), temp_c=row.get("temp_c"),
        spo2_pct=row.get("spo2_pct"),
    )
    features = extract(
        chief_complaint=row.get("chief_complaint"),
        known_conditions=row.get("known_conditions"),
        current_medications=row.get("current_medications"),
        age_years=float(row.get("age_years", 0) or 0),
        age_months=row.get("age_months"), sex=sex, pregnant=pregnant,
    )
    rule_flags = evaluate_red_flags(features, vitals, age, sex=sex, pregnant=pregnant)
    decision = rules_evaluate(
        vitals, rule_flags, features, age, pregnant=pregnant,
        resp_distress=bool(features.get("rf_resp_distress", 0.0)),
    )
    return {"decision": decision, "red_flags": set(rule_flags)}


def _model_payload(row: dict) -> dict:
    return {
        "ageYears": row.get("age_years"), "ageMonths": row.get("age_months"),
        "sex": row.get("sex"), "pregnant": row.get("pregnant"),
        "arrivalMode": row.get("arrival_mode"),
        "complaint": row.get("chief_complaint"),
        "knownConditions": row.get("known_conditions"),
        "currentMedications": row.get("current_medications"),
        "vitals": {
            "bloodPressureSys": row.get("bp_systolic"),
            "bloodPressureDia": row.get("bp_diastolic"),
            "heartRate": row.get("pulse_bpm"), "temperatureC": row.get("temp_c"),
            "spO2": row.get("spo2_pct"),
        },
    }


def triage_one(row: dict, model_result: dict | None = None) -> dict:
    """Run uploaded models, then enforce hard rule and red-flag floors."""
    rules = _row_rules(row)
    decision = rules["decision"]
    if decision.is_abstain:
        return {
            "triage_level": ABSTAIN, "department": "",
            "red_flags": sorted(rules["red_flags"]), "confidence": 0.0,
        }

    model = model_result or predict_uploaded_models([_model_payload(row)])[0]
    level = int(model["level"])
    hard_floor = decision.triage_level
    # Text-based Level 1/2 rules have no vital_rules entry, so preserve their
    # explicit decision as a floor too; Level 3 is a floor only when a vital rule fired.
    if hard_floor in (1, 2) or (hard_floor == 3 and decision.vital_rules):
        level = min(level, int(hard_floor))
    if rules["red_flags"]:
        level = min(level, 2)
    negated_danger = re.search(
        r"\b(?:not|no|never|denies|deny|without)(?:\s+\w+){0,2}\s+"
        r"(?:bleeding|unconscious|unresponsive|seizure|convulsion|convulsing|fit|fits|"
        r"chest\s+pain|breathing\s+difficulty|breathless)\b",
        str(row.get("chief_complaint") or ""), re.IGNORECASE,
    )
    # Explicit denials cannot be upgraded solely by model text associations.
    if negated_danger and not rules["red_flags"] and isinstance(decision.triage_level, int):
        level = decision.triage_level
    flags = sorted(rules["red_flags"] | set(model["redFlags"]))
    department = "Emergency/Casualty" if level <= 2 else (decision.department if negated_danger else str(model["department"]))
    return {
        "triage_level": level, "department": department,
        "red_flags": flags, "confidence": float(model["levelConfidence"]),
    }


def predict_batch(data_dir: str) -> pd.DataFrame:
    intake_path = Path(data_dir) / "intake_test.csv"
    if not intake_path.exists():
        raise FileNotFoundError(f"intake_test.csv not found in {data_dir!r}")
    intake = pd.read_csv(intake_path, encoding="utf-8")
    print(f"[predict] {len(intake)} test rows; model=uploaded H1 Advanced Models")
    predictions = []
    source_rows = intake.to_dict(orient="records")
    model_results = predict_uploaded_models([_model_payload(row) for row in source_rows])
    for row, model_result in zip(source_rows, model_results):
        result = triage_one(row, model_result=model_result)
        predictions.append({
            "visit_id": row["visit_id"],
            "triage_level": str(result["triage_level"]),
            "department": result["department"] or "",
            "red_flags": ";".join(result["red_flags"]),
            "confidence": result["confidence"],
        })
    output = pd.DataFrame(predictions)
    print("[predict] dist:", output.triage_level.value_counts().sort_index().to_dict())
    return output


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", default=str(ROOT / "data"))
    parser.add_argument("--out", default=str(ROOT / "submission" / "H1_predictions.csv"))
    args = parser.parse_args()

    output = predict_batch(args.data_dir)
    output["red_flags"] = output["red_flags"].fillna("")
    output["department"] = output["department"].fillna("")
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    output.to_csv(args.out, index=False, encoding="utf-8")
    print(f"[predict] submission -> {args.out}")

    from evaluate import load_submission
    load_submission(args.out)
    print("[predict] FORMAT CHECK: PASS")


if __name__ == "__main__":
    main()
