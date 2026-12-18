#!/usr/bin/env python3
"""Explain costs from already-generated M1 validation predictions; never fits or retunes a model."""
from __future__ import annotations

import argparse
import subprocess
import sys
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PREDICTIONS = ROOT / "FULL_CODE" / "docs" / "reports" / "validation_predictions.csv"
DEFAULT_TRUTH = ROOT / "FULL_CODE" / "docs" / "reports" / "validation_truth.csv"
INTAKE = ROOT / "data" / "intake_train.csv"
OUTPUT = ROOT / "FULL_CODE" / "docs" / "reports" / "COST_BREAKDOWN.md"
sys.path.insert(0, str(ROOT))
from FULL_CODE.h1_triage.official_evaluate import case_cost  # organizer cost table


def level(value: object) -> int:
    text = str(value).strip().upper()
    return 0 if text == "ABSTAIN" else int(float(text))


def money(value: float) -> str:
    return f"{value:,.2f}"


def main() -> None:
    # Validation complaints include non-ASCII text; use UTF-8 so Windows consoles
    # do not abort after the UTF-8 report has already been written.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--predictions", type=Path, default=DEFAULT_PREDICTIONS,
                        help="M1 validation predictions CSV (default: FULL_CODE/docs/reports/validation_predictions.csv)")
    parser.add_argument("--truth", type=Path, default=DEFAULT_TRUTH,
                        help="M1 validation truth CSV (default: FULL_CODE/docs/reports/validation_truth.csv)")
    parser.add_argument("--intake", type=Path, default=INTAKE,
                        help="Synthetic intake CSV containing age, complaint, and vitals")
    parser.add_argument("--out", type=Path, default=OUTPUT)
    args = parser.parse_args()
    for path in (args.predictions, args.truth, args.intake):
        if not path.is_file():
            raise SystemExit(f"Required M1 artifact not found: {path}. Do not rerun or rescore validation to create it; first export the predictions from M1.")

    pred = pd.read_csv(args.predictions, dtype=str, keep_default_na=False, encoding="utf-8")
    truth = pd.read_csv(args.truth, dtype=str, keep_default_na=False, encoding="utf-8")
    intake = pd.read_csv(args.intake, dtype=str, keep_default_na=False, encoding="utf-8")
    required_pred = {"visit_id", "triage_level"}
    required_truth = {"visit_id", "triage_level", "true_emergency", "assessable"}
    if not required_pred.issubset(pred) or not required_truth.issubset(truth):
        raise SystemExit("M1 prediction/truth CSV is missing required columns.")
    for label, frame in (("predictions", pred), ("truth", truth), ("intake", intake)):
        if frame["visit_id"].duplicated().any():
            raise SystemExit(f"Duplicate visit_id found in {label} input.")

    pred = pred[["visit_id", "triage_level"]].rename(columns={"triage_level": "pred_raw"})
    truth = truth[["visit_id", "triage_level", "true_emergency", "assessable"]].rename(columns={"triage_level": "true_raw"})
    intake_cols = [c for c in ["visit_id", "arrival_ts", "age_years", "age_months", "chief_complaint",
                                "bp_systolic", "bp_diastolic", "pulse_bpm", "temp_c", "spo2_pct"] if c in intake]
    merged = truth.merge(pred, on="visit_id", how="left", validate="one_to_one").merge(
        intake[intake_cols], on="visit_id", how="left", validate="one_to_one")
    if merged["pred_raw"].isna().any():
        raise SystemExit("Some validation truth rows have no M1 prediction.")
    if merged["arrival_ts"].isna().any():
        raise SystemExit("Some validation visits are missing from intake_train.csv.")
    ts = pd.to_datetime(merged["arrival_ts"], errors="coerce")
    if not ts.between("2026-08-23", "2026-08-29 23:59:59").all():
        raise SystemExit("Inputs contain visits outside the M1 validation week.")

    merged["p"] = merged["pred_raw"].map(level)
    merged["t"] = merged["true_raw"].map(level)
    merged["emerg"] = merged["true_emergency"].astype(int)
    merged["assess"] = merged["assessable"].astype(int)
    merged["cost"] = [case_cost(t, p, e, a) for t, p, e, a in zip(merged.t, merged.p, merged.emerg, merged.assess)]
    total = float(merged.cost.sum())
    missed = float(merged.loc[(merged.emerg == 1) & (merged.p >= 3), "cost"].sum())
    under = float(merged.loc[(merged.emerg == 0) & (merged.p > merged.t) & (merged.p != 0), "cost"].sum())
    over = float(merged.loc[(merged.emerg == 0) & (merged.p < merged.t) & (merged.p != 0), "cost"].sum())
    abst_nonem_assess = float(merged.loc[(merged.p == 0) & (merged.assess == 1) & (merged.emerg == 0), "cost"].sum())
    abst_unassess = float(merged.loc[(merged.p == 0) & (merged.assess == 0), "cost"].sum())
    abst_emergency = float(merged.loc[(merged.p == 0) & (merged.emerg == 1), "cost"].sum())
    abst_total = abst_nonem_assess + abst_unassess + abst_emergency
    abst_share = abst_total / total if total else 0.0

    matrix = pd.crosstab(merged["t"].map(lambda n: "ABSTAIN" if n == 0 else str(n)),
                         merged["p"].map(lambda n: "ABSTAIN" if n == 0 else str(n)))
    order = ["1", "2", "3", "4", "5", "ABSTAIN"]
    matrix = matrix.reindex(index=order, columns=order, fill_value=0)

    pairs = (merged.groupby(["t", "p"], as_index=False)
             .agg(visits=("visit_id", "size"), cost=("cost", "sum")))
    pairs = pairs.loc[pairs.t != pairs.p].sort_values(["cost", "visits"], ascending=False).head(5)

    costly = merged.sort_values(["cost", "visit_id"], ascending=[False, True]).head(25)
    cost_rows = []
    for _, row in costly.iterrows():
        age_months = str(row.get("age_months", "")).strip()
        age_years = str(row.get("age_years", "")).strip()
        # The data pack only fills age_months for young children; omit an empty month suffix.
        age = f"{age_months}m" if age_months not in ("", "0", "0.0") else f"{age_years}y"
        vitals = ", ".join(f"{label}={row.get(col, '') or 'missing'}" for label, col in [
            ("SBP", "bp_systolic"), ("DBP", "bp_diastolic"), ("HR", "pulse_bpm"),
            ("TempC", "temp_c"), ("SpO2", "spo2_pct")])
        complaint = str(row.get("chief_complaint", "")).replace("|", "/").replace("\n", " ")
        cost_rows.append(f"| {row.visit_id} | {age} | {complaint} | {vitals} | {row.t} | {'ABSTAIN' if row.p == 0 else row.p} | {money(row.cost)} |")

    conf_rows = []
    for _, row in pairs.iterrows():
        truth_level = "ABSTAIN" if int(row.t) == 0 else str(int(row.t))
        pred_level = "ABSTAIN" if int(row.p) == 0 else str(int(row.p))
        conf_rows.append(f"| {truth_level} | {pred_level} | {int(row.visits)} | {money(row.cost)} |")

    commit = subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True).strip()
    lines = [
        "# Validation cost breakdown", "", f"- Date: {date.today().isoformat()}", f"- Git commit: `{commit}`",
        f"- Predictions: `{args.predictions}`", f"- Truth: `{args.truth}`", f"- Visits: {len(merged)}",
        "- Source: previously generated M1 predictions; this script does not fit, tune, or rescore a model.", "",
        "## Cost totals", "", "| Category | Cost |",
        "|---|---:|", f"| Missed emergencies (20 each) | {money(missed)} |",
        f"| Under-triage (2 per level) | {money(under)} |", f"| Over-triage (1 per level, capped at 4) | {money(over)} |",
        f"| ABSTAIN: assessable non-emergency (1.5 each) | {money(abst_nonem_assess)} |",
        f"| ABSTAIN: truly unassessable (zero) | {money(abst_unassess)} |",
        f"| ABSTAIN: true emergency (zero) | {money(abst_emergency)} |", f"| **Total** | **{money(total)}** |",
        f"| Share of total cost from ABSTAIN | {abst_share:.1%} |", "",
        f"Note: this M1 prediction set yields an ABSTAIN cost share of {abst_share:.1%}; the previously cited ~34.5% is not reproduced by these M1 totals.", "",
        "## Top five level confusions", "", "| True level | Predicted level | Visits | Cost |", "|---|---|---:|---:|",
        *(conf_rows or ["| None | None | 0 | 0.00 |"]), "",
        "## Confusion matrix (rows=true, columns=predicted)", "", "| True \\ Pred | 1 | 2 | 3 | 4 | 5 | ABSTAIN |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for r in order:
        label = "ABSTAIN" if r == "ABSTAIN" else r
        counts = " | ".join(str(int(matrix.loc[r, c])) for c in order)
        lines.append(f"| {label} | {counts} |")
    lines += ["", "## Highest-cost visits — synthetic data, reading only", "",
              "| Visit ID | Age | Complaint | Vitals | True | Predicted | Cost |", "|---|---|---|---|---:|---|---:|",
              *cost_rows, "", "## Where the cost comes from", "",
              f"The largest single cost is over-triage: giving a non-emergency higher priority adds one point per level, capped at four. ABSTAIN adds 1.5 points when an assessable non-emergency needs nurse review; in this M1 run it contributes {abst_share:.1%} of total cost. A missed emergency costs 20 points, while ABSTAIN for an unassessable visit or a true emergency costs zero. These synthetic validation costs are not clinical outcomes.", ""]
    report = "\n".join(lines)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(report, encoding="utf-8")
    print(report)
    print(f"Saved: {args.out}")


if __name__ == "__main__":
    main()
