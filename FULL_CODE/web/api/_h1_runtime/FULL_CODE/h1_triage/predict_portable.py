"""Inference using the portable, non-pickle H1 artifact directory."""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from FULL_CODE.h1_triage import decision as D
from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe
from FULL_CODE.h1_triage.honest_eval import artifacts_for
from FULL_CODE.h1_triage.portable_model import load_bundle
from FULL_CODE.h1_triage.utils.department_features import build_department_feature_row
from FULL_CODE.h1_triage.utils.red_flag_text import apply_red_flag_policies


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MODEL_DIR = ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable"


def predict_frame(
    frame: pd.DataFrame,
    model_dir: str | Path = DEFAULT_MODEL_DIR,
    *,
    include_details: bool = False,
) -> pd.DataFrame:
    bundle = load_bundle(model_dir)
    arts = artifacts_for(frame)
    flags = apply_red_flag_policies(frame, bundle)
    X = build_feature_dataframe(frame)
    level_probabilities = bundle["level_model"].estimator.predict_proba(X)
    calibrated = bundle["calib"].transform(level_probabilities)
    floors = [int(art["rd_level"]) if art["rd_level"] in (1, 2, 3) else None for art in arts]
    forced = [bool(art["rd_abstain"]) for art in arts]
    actions = D.choose_actions(calibrated, bundle["p_assess"], floors, forced,
                               bundle.get("max_abstain_rate"))
    Xdept = pd.DataFrame([build_department_feature_row(row.to_dict())
                          for _, row in frame.iterrows()]).fillna(-1.0)
    dept_estimator = bundle["dept_model"].estimator
    dept_probabilities = dept_estimator.predict_proba(Xdept)
    dept_classes = list(dept_estimator.classes_)
    rows = []
    for index, (_, source) in enumerate(frame.iterrows()):
        art = dict(arts[index])
        action = int(actions[index])
        department = art["rd_dept"] or ""
        if action != 0:
            dept_index = int(dept_probabilities[index].argmax())
            top_department = str(dept_classes[dept_index])
            top_probability = float(dept_probabilities[index, dept_index])
            dept_cfg = bundle["dept_cfg"]
            if dept_cfg.get("mode") == "model" or (
                dept_cfg.get("mode") == "hybrid" and top_probability >= dept_cfg.get("tau", 0.3)
            ):
                department = top_department
            else:
                department = department or top_department
            if art["rd_level"] in (1, 2):
                department = "Emergency/Casualty"
        else:
            department = ""
        confidence = 0.30 if action == 0 else float(calibrated[index, action - 1])
        output_row = {
            "visit_id": str(source["visit_id"]),
            "triage_level": D.ABSTAIN if action == 0 else str(action),
            "department": department,
            "red_flags": ";".join(sorted(set(flags[index]))),
            "confidence": round(max(0.0, min(1.0, confidence)), 3),
        }
        if include_details:
            output_row.update({
                "level_confidence": round(float(np.max(calibrated[index])), 4),
                "emergency_score": round(float(np.sum(calibrated[index, :2])), 4),
                "emergency_detected": bool(action in (1, 2)),
                "vital_rules": ";".join(arts[index].get("rd_vital_rules", [])),
                "rule_reasoning": " ".join(arts[index].get("rd_reasoning", [])),
                "model": "H1 canonical portable model",
            })
        rows.append(output_row)
    columns = ["visit_id", "triage_level", "department", "red_flags", "confidence"]
    if include_details:
        columns.extend(["level_confidence", "emergency_score", "emergency_detected", "vital_rules", "rule_reasoning", "model"])
    return pd.DataFrame(rows, columns=columns)


def payload_to_frame(payload: dict) -> pd.DataFrame:
    """Convert the nurse UI request to the official intake-row schema."""
    def number(value):
        try:
            value = float(value)
            return value if np.isfinite(value) else None
        except (TypeError, ValueError):
            return None

    age = number(payload.get("ageYears"))
    if age is None or not age.is_integer() or not 0 <= age <= 120:
        raise ValueError("A valid age in completed years is required.")
    months = number(payload.get("ageMonths")) if age < 2 else None
    if months is not None and (not months.is_integer() or not 0 <= months <= 23):
        raise ValueError("Age in months must be a whole number from 0 to 23.")
    vitals = payload.get("vitals") if isinstance(payload.get("vitals"), dict) else {}
    sex_raw = str(payload.get("sex") or "Other").strip().lower()
    sex = "M" if sex_raw in ("m", "male") else "F" if sex_raw in ("f", "female") else "Other"
    pregnancy_raw = str(payload.get("pregnant") or "unknown").strip().lower()
    pregnant = "Y" if pregnancy_raw in ("true", "yes", "y") and sex != "M" else "N" if pregnancy_raw in ("false", "no", "n") or sex == "M" else "unknown"
    mode_raw = str(payload.get("arrivalMode") or "").strip().lower().replace("_", " ")
    arrival_mode = (
        "ambulance-referred" if "ambulance" in mode_raw
        else "brought by family" if mode_raw in ("family", "brought by family")
        else "walk-in"
    )
    def text(value):
        if isinstance(value, list):
            return "; ".join(str(part) for part in value if part is not None)
        return str(value or "")[:2000]

    arrival_ts = payload.get("arrivalTimestamp") or pd.Timestamp("2026-08-03T08:00:00")
    return pd.DataFrame([{
        "visit_id": str(payload.get("visitId") or "DEMO-UNTRACKED"),
        "arrival_ts": arrival_ts,
        "age_years": int(age),
        "age_months": int(months) if months is not None else None,
        "sex": sex,
        "pregnant": pregnant,
        "arrival_mode": arrival_mode,
        "bp_systolic": number(vitals.get("bloodPressureSys")),
        "bp_diastolic": number(vitals.get("bloodPressureDia")),
        "pulse_bpm": number(vitals.get("heartRate")),
        "temp_c": number(vitals.get("temperatureC")),
        "spo2_pct": number(vitals.get("spO2")),
        "chief_complaint": text(payload.get("complaint")),
        "known_conditions": text(payload.get("knownConditions")),
        "current_medications": text(payload.get("currentMedications")),
    }])


def predict_payload(payload: dict, model_dir: str | Path = DEFAULT_MODEL_DIR) -> dict:
    """Canonical model path used by the authenticated demo API."""
    result = predict_frame(payload_to_frame(payload), model_dir, include_details=True).iloc[0]
    return {
        "level": str(result["triage_level"]),
        "department": str(result["department"]),
        "redFlags": [code for code in str(result["red_flags"]).split(";") if code],
        "confidence": float(result["confidence"]),
        "levelConfidence": float(result["level_confidence"]),
        "emergencyScore": float(result["emergency_score"]),
        "emergencyDetected": bool(result["emergency_detected"]),
        "vitalRules": [rule for rule in str(result["vital_rules"]).split(";") if rule],
        "reasoning": str(result["rule_reasoning"]),
        "model": str(result["model"]),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default=str(ROOT / "data" / "intake_test.csv"))
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    parser.add_argument("--out", default=str(ROOT / "submission_candidate" / "H1_predictions_candidate.csv"))
    args = parser.parse_args()
    output_path = Path(args.out).resolve()
    protected_submission = (ROOT / "submission").resolve()
    if output_path == protected_submission or protected_submission in output_path.parents:
        raise SystemExit("Refusing to write predictions under protected submission/.")
    frame = pd.read_csv(args.input, encoding="utf-8")
    result = predict_frame(frame, args.model_dir)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(output_path, index=False, encoding="utf-8")
    print(f"[portable-predict] wrote {len(result)} candidate rows -> {output_path}")


if __name__ == "__main__":
    main()
