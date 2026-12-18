"""Export a deterministic 500-row rules-only Python/TypeScript parity fixture."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from FULL_CODE.h1_triage.models.rules_engine import evaluate
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.vitals import clean, _age_years


def main() -> None:
    source = ROOT / "data" / "intake_train.csv"
    if not source.exists():
        raise FileNotFoundError(f"Training input missing: {source}")
    df = pd.read_csv(source, encoding="utf-8").head(500).fillna("")
    result = []
    for row in df.to_dict(orient="records"):
        age = _age_years(row.get("age_years"), row.get("age_months"))
        pregnant = str(row.get("pregnant", "") or "")
        sex = str(row.get("sex", "") or "")
        cv = clean(
            bp_systolic=row.get("bp_systolic"), bp_diastolic=row.get("bp_diastolic"),
            pulse_bpm=row.get("pulse_bpm"), temp_c=row.get("temp_c"), spo2_pct=row.get("spo2_pct"),
        )
        features = extract(
            chief_complaint=row.get("chief_complaint"),
            known_conditions=row.get("known_conditions"),
            current_medications=row.get("current_medications"),
            age_years=float(row.get("age_years", 0) or 0),
            age_months=row.get("age_months"), sex=sex, pregnant=pregnant,
        )
        flags = evaluate_red_flags(features, cv, age, sex=sex, pregnant=pregnant)
        decision = evaluate(cv, flags, features, age, pregnant=pregnant,
                            resp_distress=bool(features.get("rf_resp_distress", 0.0)))
        result.append({
            "vitals": {"sbp": cv.sbp, "dbp": cv.dbp, "hr": cv.hr, "tempC": cv.temp, "spo2": cv.spo2},
            "ageYears": age,
            "pregnant": pregnant.strip().upper() == "Y",
            "respiratoryDistress": bool(features.get("rf_resp_distress", 0.0)),
            "redFlags": sorted(flags),
            "features": {key: float(value) for key, value in features.items()},
            "expected": {
                "triageLevel": decision.triage_level,
                "department": decision.department,
                "redFlags": decision.red_flags,
            },
        })
    payload = json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n"
    destinations = [
        ROOT / "FULL_CODE" / "legacy-src" / "test-data" / "parity.json",
        ROOT / "FULL_CODE" / "web" / "src" / "test-data" / "parity.json",
    ]
    for dest in destinations:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(payload, encoding="utf-8")
        print(f"Exported {len(result)} rows: {dest.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
