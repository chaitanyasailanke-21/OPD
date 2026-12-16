"""Build the judge-facing H1 operating curve from training-only OOF output."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from FULL_CODE.h1_triage import decision as D
from FULL_CODE.h1_triage.official_evaluate import case_cost

REPORTS = ROOT / "FULL_CODE" / "h1_triage" / "reports"
WEB_PUBLIC = ROOT / "FULL_CODE" / "web" / "public"
INPUT = REPORTS / "M6_EMERGENCY_OOF_PREDICTIONS.csv"
CAPS = (("uncapped", None), ("15%", 0.15), ("10%", 0.10), ("5%", 0.05))
RATES = np.arange(0.02, 0.401, 0.01)
CHOSEN_RATE, CHOSEN_CAP = 0.15, 0.10
HOSPITAL_RATE, HOSPITAL_CAP = 0.10, 0.10
PATIENTS_PER_DAY = 800


def explicit_calls_at_rate(risk, floor, forced, rate):
    """Section 8 emergency floors cannot be traded away for a target rate."""
    floor = np.asarray(floor, dtype=bool)
    forced = np.asarray(forced, dtype=bool)
    selected = floor.copy()
    allowed_total = int(np.floor(rate * len(floor)))
    remaining = max(0, allowed_total - int(selected.sum()))
    eligible = np.flatnonzero(~floor & ~forced)
    ranked = eligible[np.argsort(-np.asarray(risk)[eligible], kind="stable")]
    selected[ranked[:remaining]] = True
    return selected


def level_with_floor(rule_level, explicit, base_action, forced):
    """Combine the emergency model, M5 expected-cost action and rules floor."""
    if forced:
        return 0
    try:
        rule = int(rule_level)
    except (TypeError, ValueError):
        rule = 5
    if rule in (1, 2):
        return rule
    if explicit:
        return min(rule, 2)
    if int(base_action) == 0:
        return 0
    # The operating curve controls L1/2 calls; all other cost-optimal levels
    # remain, with L1/2 model calls below the chosen threshold set to Level 3.
    numeric = int(base_action) if int(base_action) in (3, 4, 5) else 3
    return min(rule, numeric) if rule in (3, 4, 5) else numeric


def metrics_for(predicted, truth_level, truth_emergency, assessable):
    costs = np.array([case_cost(int(t), int(p), int(e), int(a))
                      for t, p, e, a in zip(truth_level, predicted, truth_emergency, assessable)])
    emergency = np.asarray(truth_emergency, dtype=bool)
    strict = np.isin(predicted, [1, 2])
    abstain = np.asarray(predicted) == 0
    strict_recall = float(np.sum(emergency & strict) / max(1, emergency.sum()))
    inclusive_recall = float(np.sum(emergency & (strict | abstain)) / max(1, emergency.sum()))
    flagged_share = float(strict.mean())
    abstain_share = float(abstain.mean())
    return {
        "strict_emergency_recall": strict_recall,
        "inclusive_emergency_recall": inclusive_recall,
        "flagged_share": flagged_share,
        "share_abstained": abstain_share,
        "workload_per_800_day": (flagged_share + abstain_share) * PATIENTS_PER_DAY,
        "total_cost": float(costs.sum()),
        "missed_emergency_cost": float(sum(c for c, t, e, p in zip(costs, truth_level, truth_emergency, predicted)
                                             if int(e) == 1 and int(p) >= 3)),
        "under_triage_cost": float(sum(c for c, t, e, p in zip(costs, truth_level, truth_emergency, predicted)
                                        if int(e) == 0 and int(p) > int(t) and int(p) != 0)),
        "over_triage_cost": float(sum(c for c, t, e, p in zip(costs, truth_level, truth_emergency, predicted)
                                       if int(e) == 0 and 0 < int(p) < int(t))),
        "abstain_cost": float(sum(c for c, p in zip(costs, predicted) if int(p) == 0)),
        "flagged_count": int(strict.sum()),
        "abstain_count": int(abstain.sum()),
    }


def main():
    data = pd.read_csv(INPUT)
    n = len(data)
    risk = data.candidate_emergency_probability.to_numpy(dtype=float)
    q = data[[f"current_level_{i}_probability" for i in range(1, 6)]].to_numpy(dtype=float)
    true_level = data.true_level.to_numpy(dtype=int)
    true_emergency = data.true_emergency.to_numpy(dtype=int)
    assessable = data.assessable.to_numpy(dtype=int)
    floor = data.section8_emergency_floor.to_numpy(dtype=bool)
    forced = data.section7_unassessable.to_numpy(dtype=bool)
    rule_levels = data.rule_level.to_numpy()
    # The same training prior used in M5 is estimated from training labels only.
    labels = pd.read_csv(ROOT / "data" / "train_labels.csv", usecols=["assessable"])
    p_assess = float((labels.assessable.astype(int) == 1).mean())
    floors = [int(x) if str(x) in {"1", "2", "3"} else None for x in rule_levels]

    rows = []
    for cap_name, cap in CAPS:
        base = D.choose_actions(q, p_assess, floors, forced, max_abstain_rate=cap)
        for target in RATES:
            selected = explicit_calls_at_rate(risk, floor, forced, float(target))
            final = np.array([level_with_floor(rule_levels[i], selected[i], base[i], forced[i])
                              for i in range(n)], dtype=int)
            metric = metrics_for(final, true_level, true_emergency, assessable)
            rows.append({"abstain_cap": cap_name, "target_flag_rate": float(target),
                         "actual_flag_rate": metric["flagged_share"], **metric})
    curve = pd.DataFrame(rows)
    # Cost minimum is selected over the training OOF grid only; ties favour lower workload, then lower flag rate.
    optimum = curve.sort_values(["total_cost", "workload_per_800_day", "actual_flag_rate"]).iloc[0]
    chosen = curve[(curve.abstain_cap == "10%") & np.isclose(curve.target_flag_rate, CHOSEN_RATE)].iloc[0]
    hospital = curve[(curve.abstain_cap == "10%") & np.isclose(curve.target_flag_rate, HOSPITAL_RATE)].iloc[0]
    point_defs = [
        ("Metric optimum", optimum),
        ("Chosen point (15% target, 10% ABSTAIN cap)", chosen),
        ("Hospital alternative (10% target, 10% ABSTAIN cap)", hospital),
    ]
    reference_recall = float(optimum.strict_emergency_recall)
    reference_workload = float(optimum.workload_per_800_day)
    points = []
    for name, row in point_defs:
        points.append({"point": name, "abstain_cap": row.abstain_cap,
                       "target_flag_rate": float(row.target_flag_rate),
                       "actual_flag_rate": float(row.actual_flag_rate),
                       "strict_emergency_recall": float(row.strict_emergency_recall),
                       "share_abstained": float(row.share_abstained),
                       "workload_per_800_day": float(row.workload_per_800_day),
                       "total_cost": float(row.total_cost),
                       "recall_lost_vs_metric_optimum": max(0.0, reference_recall - float(row.strict_emergency_recall)),
                       "workload_saved_vs_metric_optimum": reference_workload - float(row.workload_per_800_day)})
    curve["is_metric_optimum"] = (curve.abstain_cap == optimum.abstain_cap) & np.isclose(curve.target_flag_rate, optimum.target_flag_rate)
    curve["is_chosen_point"] = (curve.abstain_cap == "10%") & np.isclose(curve.target_flag_rate, CHOSEN_RATE)
    curve["is_hospital_alternative"] = (curve.abstain_cap == "10%") & np.isclose(curve.target_flag_rate, HOSPITAL_RATE)

    REPORTS.mkdir(parents=True, exist_ok=True)
    WEB_PUBLIC.mkdir(parents=True, exist_ok=True)
    csv_path = REPORTS / "operating_curve.csv"
    png_path = REPORTS / "operating_curve.png"
    curve.to_csv(csv_path, index=False)
    with plt.style.context("default"):
        fig, ax = plt.subplots(figsize=(10, 6.2), constrained_layout=True)
        styles = {"uncapped": ("#3b6fb6", "-"), "15%": ("#e08e32", "--"),
                  "10%": ("#39845a", "-"), "5%": ("#87539a", ":")}
        for cap_name, _ in CAPS:
            subset = curve[curve.abstain_cap == cap_name]
            color, line = styles[cap_name]
            ax.plot(subset.actual_flag_rate * 100, subset.strict_emergency_recall * 100,
                    color=color, linestyle=line, linewidth=1.4, label=f"ABSTAIN cap {cap_name}")
        for name, row, color, marker in (("Metric optimum", optimum, "#111111", "*"),
                                         ("Chosen point", chosen, "#b52c24", "o"),
                                         ("Hospital alternative", hospital, "#245e9b", "s")):
            ax.scatter(float(row.actual_flag_rate) * 100, float(row.strict_emergency_recall) * 100,
                       color=color, marker=marker, s=95, zorder=4, label=name)
            ax.annotate(f"{name}\n{float(row.workload_per_800_day):.0f}/800 workload",
                        (float(row.actual_flag_rate) * 100, float(row.strict_emergency_recall) * 100),
                        xytext=(7, 8), textcoords="offset points", fontsize=8)
        ax.set_xlabel("Explicit Level 1 or 2 calls (% of visits; Section 8 floor retained)")
        ax.set_ylabel("Strict emergency recall (%; Level 1 or 2 only)")
        ax.set_title("Training time-forward OOF operating curve")
        ax.grid(True, color="#d8d8d8", linewidth=0.5)
        ax.legend(frameon=False, fontsize=8, ncol=2)
        fig.savefig(png_path, dpi=180, facecolor="white")
        plt.close(fig)
    shutil.copy2(csv_path, WEB_PUBLIC / csv_path.name)
    shutil.copy2(png_path, WEB_PUBLIC / png_path.name)

    md = ["# M7 — Training OOF operating curve", "",
          f"Rows: {n} time-forward OOF visits from M6. No validation or hidden-test rows were used. M5 expected-cost ABSTAIN caps were recomputed from the same calibrated OOF probabilities.",
          "", "## Marked points", "",
          "| Point | Target / actual flag rate | Strict recall | ABSTAIN share | Workload / 800 day | Cost | Recall lost vs optimum | Workload saved vs optimum |",
          "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for x in points:
        md.append(f"| {x['point']} | {x['target_flag_rate']:.0%} / {x['actual_flag_rate']:.2%} | {x['strict_emergency_recall']:.2%} | {x['share_abstained']:.2%} | {x['workload_per_800_day']:.1f} | {x['total_cost']:.1f} | {x['recall_lost_vs_metric_optimum']:.2%} | {x['workload_saved_vs_metric_optimum']:.1f} |")
    md += ["", f"Section 8 emergency floors alone flagged {floor.mean():.2%} of this OOF sample, so target rates below that are raised to the floor. The selected presentation point is 15% target; the hospital alternative is 10% target. The chosen operating rate is an explicit presentation assumption, not an observed hospital policy.",
           "", "## README paragraph", "",
           "The scoring metric makes a missed emergency 20 times worse than over-triage, so the best score flags anyone above about 8 to 10 percent risk. A real hospital would choose its own balance; here is the curve.",
           f"In this training OOF run, the hard rule floor raises the minimum explicit Level 1/2 share to {floor.mean():.2%}; 8–10% targets are therefore not attainable without weakening rules, which this system does not do.", ""]
    (REPORTS / "M7_OPERATING_CURVE.md").write_text("\n".join(md), encoding="utf-8")
    out_json = {"source": "M6 training time-forward OOF predictions", "n_rows": n,
                "section8_floor_share": float(floor.mean()), "m5_assessability_prior": p_assess,
                "metric_optimum": points[0], "chosen_point": points[1],
                "hospital_alternative": points[2],
                "files": {"chart": "reports/operating_curve.png", "table": "reports/operating_curve.csv"}}
    (REPORTS / "M7_OPERATING_CURVE.json").write_text(json.dumps(out_json, indent=2), encoding="utf-8")
    print(json.dumps(out_json, indent=2))
    print(f"[chart] {png_path} and {WEB_PUBLIC / png_path.name}")
    print(f"[table] {csv_path} and {WEB_PUBLIC / csv_path.name}")


if __name__ == "__main__":
    main()
