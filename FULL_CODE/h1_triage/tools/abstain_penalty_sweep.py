"""Train-only OOF sweep for the discretionary ABSTAIN decision penalty.

Outputs are candidate OOF predictions/reports under submission_candidate/;
the official submission and validation labels are never read or written.
"""
from __future__ import annotations

import json
import sys
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage import decision as D
from FULL_CODE.scripts import m5_abstain as M5

PENALTIES = (0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 5.0)
OUT = ROOT / "submission_candidate" / "item5_abstain_oof"


def report_existing() -> None:
    """Rescore saved OOF candidates and emit a human-readable, support-aware table."""
    if not OUT.is_dir():
        raise SystemExit(f"OOF candidate directory not found: {OUT}")
    _, train, _ = M5.load_split()
    truth = M5.truth_frame(train)
    emergencies = train.true_emergency.astype(int).to_numpy() == 1
    n_emergencies = int(emergencies.sum())
    rows = []
    for penalty in PENALTIES:
        path = OUT / f"oof_penalty_{penalty:.2f}.csv"
        pred = pd.read_csv(path, dtype=str, keep_default_na=False)
        if pred.visit_id.duplicated().any() or set(pred.visit_id) != set(train.visit_id.astype(str)):
            raise SystemExit(f"Candidate row set mismatch: {path.name}")
        internal = pd.DataFrame({
            "visit_id": pred.visit_id.astype(str),
            "p_level": pred.triage_level.map(lambda value: 0 if value.upper() == "ABSTAIN" else int(value)),
            "p_dept": pred.department,
            "p_flags": pred.red_flags.map(lambda value: [x for x in value.split(";") if x]),
            "p_conf": pd.to_numeric(pred.confidence, errors="coerce").fillna(0.0),
        })
        score = M5.official_score(internal, truth)
        merged = train[["visit_id", "true_emergency", "assessable"]].merge(
            pred[["visit_id", "triage_level"]], on="visit_id", how="left", validate="one_to_one"
        )
        actions = merged.triage_level.astype(str).str.upper().to_numpy()
        strict = np.isin(actions, ["1", "2"])
        abstain = actions == "ABSTAIN"
        truth_emergency = merged.true_emergency.astype(int).to_numpy() == 1
        tp = int((strict & truth_emergency).sum())
        n_calls = int(strict.sum())
        rows.append({
            "abstain_penalty": penalty,
            "primary_score": float(score["primary_score"]),
            "normalised_safety_score": float(score["normalised_safety_score"]),
            "strict_emergency_recall": tp / n_emergencies if n_emergencies else None,
            "official_inclusive_emergency_recall": float((strict[truth_emergency] | abstain[truth_emergency]).mean()) if n_emergencies else None,
            "level_1_2_calls": n_calls,
            "level_1_2_precision": tp / n_calls if n_calls else None,
            "abstain_share": float(abstain.mean()),
            "abstain_count": int(abstain.sum()),
            "section7_forced_count": int((merged.assessable.astype(int) == 0).sum()),
            "total_cost": float(score["team_cost"]),
        })
    frame = pd.DataFrame(rows)
    frame.to_csv(OUT / "sweep.csv", index=False)
    md = [
        "# ABSTAIN penalty sweep — training OOF only", "",
        f"Training rows: {len(train)}; date range ends {train.ts.max().date()}; true emergencies: {n_emergencies}.",
        "Predictions are 3-fold OOF. Each row's assessability prior comes from that fold's fit partition. Scores were recomputed with the official evaluator.",
        "Section 7 ABSTAIN is mandatory; the 1.5 official scorer cost is unchanged. Penalty changes only action selection.", "",
        "| Penalty | Primary | Safety score | Strict recall | Inclusive recall | L1–2 calls | L1–2 precision | ABSTAIN | Forced Section 7 | Cost |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in rows:
        def fmt(v, digits=4):
            return "N/A" if v is None else f"{v:.{digits}f}"
        md.append(
            f"| {r['abstain_penalty']:.2f} | {r['primary_score']:.6f} | {r['normalised_safety_score']:.4f} "
            f"| {fmt(r['strict_emergency_recall'])} | {fmt(r['official_inclusive_emergency_recall'])} "
            f"| {r['level_1_2_calls']} | {fmt(r['level_1_2_precision'])} "
            f"| {r['abstain_count']} ({r['abstain_share']:.1%}) | {r['section7_forced_count']} | {r['total_cost']:.1f} |"
        )
    best = max(rows, key=lambda r: r["primary_score"])
    md += [
        "", f"Highest OOF primary among this grid: penalty **{best['abstain_penalty']:.2f}**, score **{best['primary_score']:.6f}**.",
        "This is a training-OOF operating-point result, not hidden-test performance or clinical validation. Runtime policy was not changed by this report.", "",
    ]
    (OUT / "sweep.md").write_text("\n".join(md), encoding="utf-8")
    metadata_path = OUT / "metadata.json"
    metadata = json.loads(metadata_path.read_text(encoding="utf-8")) if metadata_path.exists() else {}
    metadata.update({
        "best_oof_primary_penalty_candidate": float(best["abstain_penalty"]),
        "best_oof_primary_score": float(best["primary_score"]),
        "level_1_2_precision_is_null_when_no_explicit_calls": True,
        "selection_applied_to_runtime": False,
    })
    metadata_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Rescored {len(rows)} saved OOF candidates with the official evaluator; report: {OUT / 'sweep.md'}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report-existing", action="store_true", help="score saved OOF candidate files without retraining")
    args = parser.parse_args()
    if args.report_existing:
        report_existing()
        return
    if (OUT / "sweep.csv").exists():
        raise SystemExit(f"Refusing to overwrite existing OOF candidate report: {OUT / 'sweep.csv'}")
    _, train, _ = M5.load_split()
    print(f"Training-only rows: {len(train)}; max date: {train.ts.max().date()}", flush=True)
    arts, q_oof, _, dept_oof, rf_rows, _ = M5.prepare_models(train)

    y_level = train.triage_level.astype(int).to_numpy()
    y_assessable = train.assessable.astype(int).to_numpy()
    p_assess_oof = np.zeros(len(train), dtype=float)
    folds = StratifiedKFold(n_splits=3, shuffle=True, random_state=7)
    for fit_idx, hold_idx in folds.split(np.zeros(len(train)), y_level):
        p_assess_oof[hold_idx] = float(np.mean(y_assessable[fit_idx] == 1))

    floors = [int(a["rd_level"]) if a["rd_level"] in (1, 2, 3) else None for a in arts]
    forced = np.array([bool(a.get("rd_abstain")) for a in arts], dtype=bool)
    scored_train = train.copy()
    scored_train["_forced_unassessable"] = forced
    truth = M5.truth_frame(scored_train)
    rows: list[dict] = []
    OUT.mkdir(parents=True, exist_ok=True)

    for penalty in PENALTIES:
        actions = D.choose_actions(
            q_oof, p_assess_oof, floors, forced,
            abstain_penalty=penalty,
        )
        predicted = M5.scored_frame(scored_train, actions, dept_oof, rf_rows)
        score = M5.official_score(predicted, truth)
        summary = M5.summary(scored_train, actions, score)
        row = {"abstain_penalty": penalty, **summary}
        rows.append(row)

        candidate = M5.scored_frame(scored_train, actions, dept_oof, rf_rows)
        candidate = candidate.rename(columns={
            "p_level": "triage_level", "p_dept": "department", "p_flags": "red_flags", "p_conf": "confidence",
        })
        candidate["triage_level"] = candidate["triage_level"].map(
            lambda value: "ABSTAIN" if int(value) == 0 else str(int(value))
        )
        candidate["red_flags"] = candidate["red_flags"].map(lambda values: ";".join(values))
        candidate = candidate[["visit_id", "triage_level", "department", "red_flags", "confidence"]]
        candidate.to_csv(OUT / f"oof_penalty_{penalty:.2f}.csv", index=False, encoding="utf-8")
        print(
            f"penalty={penalty:.2f} primary={summary['primary_score']:.6f} "
            f"strict_recall={summary['strict_recall']:.4f} inclusive_recall={summary['inclusive_recall']:.4f} "
            f"abstain={summary['share_abstain']:.4f} ({summary['n_abstain']})",
            flush=True,
        )

    table_rows = [{
        "abstain_penalty": r["abstain_penalty"],
        "primary_score": r["primary_score"],
        "normalised_safety_score": r["components"]["safety"],
        "strict_emergency_recall": r["strict_recall"],
        "official_inclusive_emergency_recall": r["inclusive_recall"],
        "level_1_2_precision": r["precision_level_1_2"],
        "abstain_share": r["share_abstain"],
        "abstain_count": r["n_abstain"],
        "forced_section7_count": r["n_forced_unassessable"],
        "total_cost": r["total_cost"],
    } for r in rows]
    import pandas as pd
    pd.DataFrame(table_rows).to_csv(OUT / "sweep.csv", index=False)
    best = max(rows, key=lambda r: (r["primary_score"], -r["abstain_penalty"]))
    metadata = {
        "source": "training-only 3-fold OOF predictions; labels from data/train_labels.csv",
        "training_rows": int(len(train)),
        "training_date_max": str(train.ts.max().date()),
        "fold_strategy": "StratifiedKFold(n_splits=3, shuffle=True, random_state=7); assessability prior uses each fold's fit partition only",
        "penalty_grid": list(PENALTIES),
        "official_abstain_cost_unchanged": 1.5,
        "best_oof_primary_penalty_candidate": float(best["abstain_penalty"]),
        "best_oof_primary_score": float(best["primary_score"]),
        "selection_applied_to_runtime": False,
        "submission_file_modified": False,
    }
    (OUT / "metadata.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote OOF candidate sweep to {OUT.relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()
