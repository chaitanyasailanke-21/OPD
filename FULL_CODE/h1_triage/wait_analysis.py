"""Estimate emergency waits using the validation-period predicted priority."""
from __future__ import annotations

import json
import heapq
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]


def simulate_priority(day: pd.DataFrame) -> pd.Series:
    """Two-server, non-preemptive priority simulation; patients queue on arrival."""
    ordered = day.sort_values("arrival_ts", kind="stable")
    arrivals = [pd.Timestamp(x) for x in ordered.arrival_ts]
    start = pd.Timestamp(f"{arrivals[0].date().isoformat()} 08:00:00")
    free = [start, start]
    waiting = []
    waits = {}
    i = 0
    now = start
    while i < len(ordered) or waiting:
        while i < len(ordered) and arrivals[i] <= now:
            row = ordered.iloc[i]
            # ABSTAIN is dispatched to immediate nurse review; model as level 2.
            level = 2 if str(row.pred_level).upper() == "ABSTAIN" else int(row.pred_level)
            heapq.heappush(waiting, (level, arrivals[i].value, i, ordered.index[i], float(row.consult_minutes)))
            i += 1
        available = [j for j, t in enumerate(free) if t <= now]
        if waiting and available:
            server = min(available, key=lambda j: free[j])
            _, arrival_ns, _, idx, duration = heapq.heappop(waiting)
            arrival = pd.Timestamp(arrival_ns, unit="ns")
            waits[idx] = max(0.0, (now - arrival).total_seconds() / 60.0)
            free[server] = now + pd.Timedelta(minutes=duration)
            continue
        if waiting:
            now = min(free)
        elif i < len(ordered):
            now = max(start, arrivals[i])
    return pd.Series(waits, dtype=float).reindex(day.index)


def main():
    log = pd.read_csv(ROOT / "data" / "arrival_log.csv", encoding="utf-8")
    labels = pd.read_csv(ROOT / "data" / "train_labels.csv", encoding="utf-8")
    valid = pd.read_csv(ROOT / "valid_predictions.csv", dtype={"triage_level": str}, encoding="utf-8")
    df = log.merge(labels[["visit_id", "triage_level", "true_emergency"]], on="visit_id", how="inner")
    df = df.rename(columns={"triage_level": "true_level"})
    df = df.merge(valid[["visit_id", "triage_level"]].rename(columns={"triage_level": "pred_level"}), on="visit_id", how="inner")
    df["arrival_ts"] = pd.to_datetime(df["arrival_ts"], errors="coerce")
    df["fcfs_start"] = pd.to_datetime(df["fcfs_consult_start_ts"], errors="coerce")
    df = df.dropna(subset=["arrival_ts", "fcfs_start", "consult_minutes"])
    df["fcfs_wait"] = (df.fcfs_start - df.arrival_ts).dt.total_seconds() / 60.0
    waits = []
    for _, day in df.groupby(df.arrival_ts.dt.date):
        waits.append(simulate_priority(day))
    df["priority_wait"] = pd.concat(waits).sort_index()
    oracle_waits = []
    oracle_input = df.assign(pred_level=df["true_level"])
    for _, day in oracle_input.groupby(oracle_input.arrival_ts.dt.date):
        oracle_waits.append(simulate_priority(day))
    df["true_label_priority_wait"] = pd.concat(oracle_waits).sort_index()
    emergencies = df[df.true_emergency.astype(int) == 1]
    result = {
        "population": "validation-period visits found in arrival_log.csv",
        "visits": int(len(df)),
        "true_emergencies": int(len(emergencies)),
        "doctors": 2,
        "consult_minutes_source": "arrival_log.csv",
        "fcfs_emergency_median_minutes": round(float(emergencies.fcfs_wait.median()), 2),
        "predicted_priority_emergency_median_minutes": round(float(emergencies.priority_wait.median()), 2),
        "true_label_priority_emergency_median_minutes_upper_bound": round(float(emergencies.true_label_priority_wait.median()), 2),
        "priority": "validation-predicted level ascending, ties by arrival; ABSTAIN enters at level 2",
        "true_label_priority_note": "Oracle upper-bound scenario: priority uses the true triage level, which would not be available in operation.",
        "limitation": "Estimate covers only validation-period arrivals present in the log; non-preemptive simulation assumes both doctors start at 08:00 and no no-shows/transfers.",
    }
    out = ROOT / "FULL_CODE" / "web" / "docs" / "wait_results.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
