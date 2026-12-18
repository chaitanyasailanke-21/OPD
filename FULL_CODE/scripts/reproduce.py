#!/usr/bin/env python3
"""Reproduce validation scores with the organizer evaluator; never edits the real submission."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
H1 = ROOT / "FULL_CODE" / "h1_triage"
DATA = ROOT / "data"
REPORTS = ROOT / "FULL_CODE" / "docs" / "reports"
RESULTS = REPORTS / "RESULTS_TABLE.md"
JSON_REPORT = REPORTS / "validation.json"
PUBLIC_JSON = ROOT / "FULL_CODE" / "web" / "public" / "validation.json"
VALID_START = pd.Timestamp("2026-08-23 00:00:00")
VALID_END = pd.Timestamp("2026-08-29 23:59:59")


def git_hash() -> str:
    return subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True).strip()


def validation_rows() -> tuple[pd.DataFrame, pd.DataFrame]:
    intake = pd.read_csv(DATA / "intake_train.csv", encoding="utf-8")
    labels = pd.read_csv(DATA / "train_labels.csv", encoding="utf-8")
    joined = intake.merge(labels, on="visit_id", how="inner")
    ts = pd.to_datetime(joined["arrival_ts"], errors="coerce")
    valid = joined.loc[(ts >= VALID_START) & (ts <= VALID_END)].copy()
    if valid.empty:
        raise RuntimeError("No validation rows found for 2026-08-23 through 2026-08-29.")
    truth = valid[["visit_id", "triage_level", "department", "true_emergency", "red_flags", "assessable"]].copy()
    return valid, truth


def official_score(predictions: pd.DataFrame, truth: pd.DataFrame) -> dict:
    # Use the organizer evaluator's load_submission/score functions, not a reimplementation.
    sys.path.insert(0, str(ROOT))
    from FULL_CODE.h1_triage.official_evaluate import load_submission, load_truth, score

    with tempfile.TemporaryDirectory(prefix="h1-m1-score-") as tmp:
        pred_path = Path(tmp) / "predictions.csv"
        truth_path = Path(tmp) / "truth.csv"
        predictions.to_csv(pred_path, index=False, encoding="utf-8")
        truth.to_csv(truth_path, index=False, encoding="utf-8")
        return score(load_submission(str(pred_path)), load_truth(str(truth_path)))


def rates(predictions: pd.DataFrame, truth: pd.DataFrame) -> dict:
    merged = truth[["visit_id", "true_emergency", "assessable"]].merge(
        predictions[["visit_id", "triage_level"]], on="visit_id", how="left"
    )
    lv = merged["triage_level"].astype(str).str.upper()
    calls = lv.isin(["1", "2"])
    emergencies = merged["true_emergency"].astype(int).eq(1)
    tp = int((calls & emergencies).sum())
    n_calls = int(calls.sum())
    n_emerg = int(emergencies.sum())
    pred_emergency_or_abstain = calls | lv.eq("ABSTAIN")
    return {
        "n_level_1_2_calls": n_calls,
        "n_abstain_calls": int(lv.eq("ABSTAIN").sum()),
        "n_unassessable": int(merged["assessable"].astype(int).eq(0).sum()),
        "strict_emergency_recall": tp / n_emerg if n_emerg else None,
        "abstain_inclusive_emergency_recall": float((pred_emergency_or_abstain[emergencies]).mean()) if n_emerg else None,
        "explicit_level_1_2_precision": tp / n_calls if n_calls else None,
    }


def score_record(predictions: pd.DataFrame, truth: pd.DataFrame) -> dict:
    result = official_score(predictions, truth)
    result.update(rates(predictions, truth))
    return result


def baseline_predictions(valid: pd.DataFrame) -> pd.DataFrame:
    sys.path.insert(0, str(ROOT))
    from FULL_CODE.h1_triage.baseline import predict

    return predict(valid)[["visit_id", "triage_level", "department", "red_flags", "confidence"]]


def write_reports(validation: pd.DataFrame, truth: pd.DataFrame, mine: dict, baseline: dict) -> None:
    REPORTS.mkdir(parents=True, exist_ok=True)
    PUBLIC_JSON.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": "SCORED",
        "generated_date": date.today().isoformat(),
        "git_commit": git_hash(),
        "command": "python scripts/reproduce.py baseline-valid && python scripts/reproduce.py mine-valid",
        "validation_split": {"start": "2026-08-23", "end": "2026-08-29", "n": int(len(validation))},
        "cost_table": {"missed_emergency_each": 20, "under_triage_per_level": 2,
                       "over_triage_per_level_capped_at": 4, "abstain_assessable_non_emergency": 1.5},
        "mine": mine,
        "baseline": baseline,
    }
    encoded = json.dumps(payload, indent=2) + "\n"
    JSON_REPORT.write_text(encoded, encoding="utf-8")
    PUBLIC_JSON.write_text(encoded, encoding="utf-8")
    RESULTS.write_text(render_table(payload), encoding="utf-8")


def render_table(data: dict) -> str:
    def f(x): return "UNAVAILABLE" if x is None else f"{x:.4f}" if isinstance(x, float) else str(x)
    lines = [
        "# Validation results",
        "",
        f"- Date: {data['generated_date']}",
        f"- Git commit: `{data['git_commit']}`",
        f"- Command: `{data['command']}`",
        f"- Validation: {data['validation_split']['start']} to {data['validation_split']['end']} ({data['validation_split']['n']} rows)",
        "- Scorer: organizer-supplied `FULL_CODE/h1_triage/official_evaluate.py`.",
        "",
        "| Metric | Mine | Baseline |",
        "|---|---:|---:|",
    ]
    fields = [
        ("Primary score", "primary_score"), ("Safety component", "normalised_safety_score"),
        ("Emergency recall (ABSTAIN-inclusive scorer component)", "emergency_recall"),
        ("Department accuracy", "department_accuracy"), ("Red-flag micro-F1", "red_flag_micro_f1"),
        ("Missed emergency cost", None), ("Under-triage cost", None),
        ("Over-triage cost", None), ("ABSTAIN cost", None),
        ("Level 1 or 2 calls", "n_level_1_2_calls"), ("ABSTAIN calls", "n_abstain"),
        ("Truly unassessable cases", "n_unassessable_in_truth"),
        ("Strict emergency recall (Level 1 or 2 only)", "strict_emergency_recall"),
        ("ABSTAIN-inclusive emergency recall", "abstain_inclusive_emergency_recall"),
        ("Precision of explicit Level 1 or 2 calls", "explicit_level_1_2_precision"),
    ]
    cost_keys = ["missed_emergencies", "under_triage_non_emergency", "over_triage", "abstain"]
    for label, key in fields:
        if key is None:
            idx = ["Missed emergency cost", "Under-triage cost", "Over-triage cost", "ABSTAIN cost"].index(label)
            vals = [data[name]["cost_breakdown"][cost_keys[idx]] for name in ("mine", "baseline")]
        else:
            vals = [data[name].get(key) for name in ("mine", "baseline")]
        lines.append(f"| {label} | {f(vals[0])} | {f(vals[1])} |")
    lines += ["", "Cost weights follow the official evaluator. Results are descriptive of this split and are not clinical validation.", ""]
    return "\n".join(lines)


def run_baseline() -> None:
    valid, truth = validation_rows()
    record = score_record(baseline_predictions(valid), truth)
    REPORTS.mkdir(parents=True, exist_ok=True)
    partial = {"status": "BASELINE_ONLY", "generated_date": date.today().isoformat(), "git_commit": git_hash(),
               "validation_n": int(len(valid)), "baseline": record}
    JSON_REPORT.write_text(json.dumps(partial, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(record, indent=2))


def run_mine() -> None:
    valid, truth = validation_rows()
    # Run the existing full pipeline in a temporary clone. honest_eval writes a test
    # submission as a side effect; staging it prevents touching the real submission.
    with tempfile.TemporaryDirectory(prefix="h1-m1-pipeline-") as tmp_name:
        stage = Path(tmp_name)
        (stage / "FULL_CODE").mkdir()
        shutil.copytree(H1, stage / "FULL_CODE" / "h1_triage", ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        shutil.copytree(DATA, stage / "data", ignore=shutil.ignore_patterns("__pycache__"))
        (stage / "submission").mkdir()
        command = [sys.executable, str(stage / "FULL_CODE" / "h1_triage" / "honest_eval.py")]
        child_env = os.environ.copy()
        child_env["H1_DATA_DIR"] = str(stage / "data")
        subprocess.run(command, cwd=stage, env=child_env, check=True)
        generated = stage / "FULL_CODE" / "h1_triage" / "reports" / "validation.json"
        pipeline_report = json.loads(generated.read_text(encoding="utf-8"))
        mine = dict(pipeline_report["score"])
        staged_pred = stage / "valid_predictions.csv"
        staged_truth = stage / "valid_truth.csv"
        val_pred = pd.read_csv(staged_pred, dtype=str, keep_default_na=False)
        # Preserve the exact rows already evaluated so later analyses do not rescore validation.
        REPORTS.mkdir(parents=True, exist_ok=True)
        (REPORTS / "validation_predictions.csv").write_bytes(staged_pred.read_bytes())
        (REPORTS / "validation_truth.csv").write_bytes(staged_truth.read_bytes())
        # Derive additional count/recall metrics from the exact predictions scored by evaluate.py.
        mine.update(rates(val_pred, truth))
    if not JSON_REPORT.exists():
        raise RuntimeError("Run `python scripts/reproduce.py baseline-valid` first; mine-valid reuses that baseline score to avoid rescoring it.")
    partial = json.loads(JSON_REPORT.read_text(encoding="utf-8"))
    if partial.get("status") != "BASELINE_ONLY" or partial.get("git_commit") != git_hash() or partial.get("validation_n") != len(valid):
        raise RuntimeError("Baseline result is missing or stale. Re-run baseline-valid for this checkout before mine-valid.")
    baseline = partial["baseline"]
    write_reports(valid, truth, mine, baseline)
    print(RESULTS.read_text(encoding="utf-8"))
    print(f"Wrote {JSON_REPORT.relative_to(ROOT)} and {PUBLIC_JSON.relative_to(ROOT)}")


def format_check() -> None:
    sys.path.insert(0, str(ROOT))
    from FULL_CODE.h1_triage.official_evaluate import load_submission

    loaded = load_submission(str(ROOT / "submission" / "H1_predictions.csv"))
    print(f"FORMAT CHECK: PASS ({len(loaded)} rows, {loaded.visit_id.nunique()} unique visit IDs)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["baseline-valid", "mine-valid", "format-check"])
    args = parser.parse_args()
    {"baseline-valid": run_baseline, "mine-valid": run_mine, "format-check": format_check}[args.command]()


if __name__ == "__main__":
    main()
