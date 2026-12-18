"""Recompute demo recall metrics on the official time-forward validation week.

Predictions and evaluator outputs are written only below submission_candidate/.
The UI JSON contains aggregate synthetic-data validation metrics, never visit rows.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
VALID_START = pd.Timestamp("2026-08-23T00:00:00")
VALID_END = pd.Timestamp("2026-08-29T23:59:59")
OUT = ROOT / "submission_candidate" / "item7_demo_validation"
PREDICTIONS = OUT / "validation_predictions.csv"
SCORE = OUT / "official_score.json"
TRUTH = OUT / "validation_truth.csv"
METRICS = ROOT / "FULL_CODE" / "web" / "src" / "data" / "triage-validation-metrics.json"
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def main() -> None:
    from FULL_CODE.h1_triage.predict_portable import predict_frame

    intake = pd.read_csv(ROOT / "data" / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(ROOT / "data" / "train_labels.csv", encoding="utf-8")
    arrival = pd.to_datetime(intake["arrival_ts"], errors="coerce")
    mask = arrival.between(VALID_START, VALID_END, inclusive="both")
    valid = intake.loc[mask].copy()
    truth = labels.loc[labels["visit_id"].isin(valid["visit_id"])].copy()
    if len(valid) == 0 or len(valid) != len(truth):
        raise SystemExit(f"Validation split/join mismatch: intake={len(valid)} truth={len(truth)}")

    predictions = predict_frame(valid)
    OUT.mkdir(parents=True, exist_ok=True)
    predictions.to_csv(PREDICTIONS, index=False, encoding="utf-8")
    truth.to_csv(TRUTH, index=False, encoding="utf-8")
    evaluator = ROOT / "H1_OPD_Triage_Assistant" / "evaluate.py"
    result = subprocess.run(
        [sys.executable, str(evaluator), "--submission", str(PREDICTIONS), "--truth", str(TRUTH), "--out", str(SCORE)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        raise SystemExit(f"Official evaluator failed ({result.returncode}):\n{result.stdout}\n{result.stderr}")
    score = json.loads(SCORE.read_text(encoding="utf-8"))
    merged = predictions.merge(truth[["visit_id", "true_emergency"]], on="visit_id", validate="one_to_one")
    emergencies = merged["true_emergency"].astype(int).eq(1)
    strict = merged["triage_level"].astype(str).isin(("1", "2"))
    official_inclusive = score["emergency_recall"]
    measured_inclusive = float((strict | merged["triage_level"].astype(str).eq("ABSTAIN"))[emergencies].mean())
    if abs(official_inclusive - measured_inclusive) > 1e-12:
        raise SystemExit("Official emergency recall disagrees with direct ABSTAIN-inclusive calculation.")

    metrics = {
        "source": "Official H1 evaluate.py on the canonical portable inference path",
        "dataset": "Synthetic H1 labelled training visits, time-forward validation only",
        "validationPeriod": "2026-08-23 to 2026-08-29",
        "validationVisits": int(len(merged)),
        "trueEmergencies": int(emergencies.sum()),
        "unassessableCases": int(truth["assessable"].astype(int).eq(0).sum()),
        "unassessableShare": float(truth["assessable"].astype(int).eq(0).mean()),
        "strictLevel12EmergencyRecall": float(strict[emergencies].mean()),
        "officialAbstainInclusiveEmergencyRecall": float(official_inclusive),
        "abstainRate": float(merged["triage_level"].astype(str).eq("ABSTAIN").mean()),
        "abstainInclusiveDefinition": "Official evaluator counts ABSTAIN as captured emergency; strict recall counts only predicted Level 1 or 2.",
        "clinicalValidation": False,
    }
    METRICS.write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    print(f"Official evaluator: {result.stdout.strip().splitlines()[-1] if result.stdout.strip() else 'completed'}")
    print(f"Candidate artifacts: {OUT}")


if __name__ == "__main__":
    main()
