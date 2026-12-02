"""
evaluate.py — AIMS Triage Engine Python Evaluation Script
==========================================================
Requirements: 12.1–12.6, 11.5

Runnable with Python 3.10+ using only the standard library and numpy.
No other third-party packages are required.

Usage
-----
    python scripts/evaluate.py

Full end-to-end testing requires running the TypeScript engine separately and
piping the predicted levels back into this script's functions.  The CSV golden
runner in this file validates CSV format and structure; it does NOT invoke the
TypeScript engine itself.  To drive a real run, call run_golden_tests() with
predicted_levels supplied by the engine caller.
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path
from typing import Any

import numpy as np

# ---------------------------------------------------------------------------
# Cost matrix constants  (Requirement 5.6 / 12.2)
# ---------------------------------------------------------------------------
_COST_UNDER_EMERGENCY: int = 20   # actual <= 2, predicted > actual
_COST_UNDER_OTHER: int = 3        # actual > 2,  predicted > actual
_COST_OVER: int = 1               # predicted < actual
_COST_ABSTAIN: float = 1.5        # abstention fixed penalty (unused here but
                                  # kept for reference)

# ---------------------------------------------------------------------------
# CSV golden-test column spec  (Requirement 12.6)
# ---------------------------------------------------------------------------
REQUIRED_COLUMNS: frozenset[str] = frozenset(
    {
        "case_id",
        "age",
        "systolic_bp",
        "diastolic_bp",
        "pulse",
        "spo2",
        "temperature_c",
        "complaint",
        "known_conditions",
        "expected_level",
        "expected_abstain",
        "expected_department",
    }
)

# ---------------------------------------------------------------------------
# 1. triage_cost
# ---------------------------------------------------------------------------

def triage_cost(predicted: list[int], actual: list[int]) -> float:
    """Return the mean asymmetric triage cost across all cases.

    Parameters
    ----------
    predicted:
        Engine-predicted AcuityPriority levels (1–5) for each case.
    actual:
        Ground-truth AcuityPriority levels (1–5) for each case.

    Returns
    -------
    float
        Mean cost per case.  Returns 0.0 for an empty list.

    Raises
    ------
    ValueError
        When predicted and actual have different lengths, or when any value
        falls outside the valid 1–5 range.

    Cost matrix (Requirement 12.2)
    --------------------------------
    - Under-triage of emergency (actual ≤ 2, predicted > actual):
          penalty = 20 × (predicted − actual)
    - Other under-triage (actual > 2, predicted > actual):
          penalty = 3  × (predicted − actual)
    - Over-triage (predicted < actual):
          penalty = 1  × (actual − predicted)
    - Correct prediction:
          penalty = 0
    """
    if len(predicted) != len(actual):
        raise ValueError(
            f"predicted ({len(predicted)}) and actual ({len(actual)}) "
            "must have the same length."
        )
    if not predicted:
        return 0.0

    pred_arr = np.asarray(predicted, dtype=np.int32)
    act_arr = np.asarray(actual, dtype=np.int32)

    invalid_pred = np.any((pred_arr < 1) | (pred_arr > 5))
    invalid_act = np.any((act_arr < 1) | (act_arr > 5))
    if invalid_pred or invalid_act:
        raise ValueError(
            "All AcuityPriority values must be integers in the range 1–5."
        )

    costs = np.zeros(len(pred_arr), dtype=np.float64)

    # Under-triage: predicted > actual (missed urgency)
    under_mask = pred_arr > act_arr
    emergency_under = under_mask & (act_arr <= 2)
    other_under = under_mask & (act_arr > 2)

    costs[emergency_under] = (
        _COST_UNDER_EMERGENCY * (pred_arr[emergency_under] - act_arr[emergency_under])
    )
    costs[other_under] = (
        _COST_UNDER_OTHER * (pred_arr[other_under] - act_arr[other_under])
    )

    # Over-triage: predicted < actual (unnecessarily urgent)
    over_mask = pred_arr < act_arr
    costs[over_mask] = _COST_OVER * (act_arr[over_mask] - pred_arr[over_mask])

    return float(np.mean(costs))


# ---------------------------------------------------------------------------
# 2. emergency_recall
# ---------------------------------------------------------------------------

def emergency_recall(predicted: list[int], actual: list[int]) -> float:
    """Return the fraction of actual Level-1 cases predicted as Level 1.

    Parameters
    ----------
    predicted:
        Engine-predicted AcuityPriority levels (1–5).
    actual:
        Ground-truth AcuityPriority levels (1–5).

    Returns
    -------
    float
        Recall value in [0.0, 1.0].  Returns 1.0 when there are no actual
        Level-1 cases (vacuous truth — nothing was missed).

    Raises
    ------
    ValueError
        When predicted and actual have different lengths.
    """
    if len(predicted) != len(actual):
        raise ValueError(
            f"predicted ({len(predicted)}) and actual ({len(actual)}) "
            "must have the same length."
        )

    pred_arr = np.asarray(predicted, dtype=np.int32)
    act_arr = np.asarray(actual, dtype=np.int32)

    level1_mask = act_arr == 1
    total_level1 = int(np.sum(level1_mask))

    if total_level1 == 0:
        # No actual Level-1 cases: recall is vacuously 1.0.
        return 1.0

    correctly_identified = int(np.sum((pred_arr == 1) & level1_mask))
    return correctly_identified / total_level1


# ---------------------------------------------------------------------------
# 3. run_golden_tests
# ---------------------------------------------------------------------------

def run_golden_tests(
    csv_path: str,
    *,
    predicted_levels: list[int] | None = None,
    predicted_abstain: list[bool] | None = None,
) -> dict[str, Any]:
    """Read the golden-cases CSV and validate its format; optionally assert
    engine outputs match expected values when predictions are supplied.

    Parameters
    ----------
    csv_path:
        Path to the CSV file (absolute or relative to cwd).
    predicted_levels:
        Optional list of engine-predicted AcuityPriority values, one per data
        row.  When supplied, each value is compared with ``expected_level``
        from the CSV.
    predicted_abstain:
        Optional list of engine-predicted abstention flags, one per data row.
        When supplied, each value is compared with ``expected_abstain``.

    Returns
    -------
    dict
        ``{
            "total": int,
            "passed": int,
            "failed": int,
            "skipped": bool,       # True when zero data rows
            "failures": list[str], # human-readable failure descriptions
            "cost": float | None,  # mean triage cost (needs predicted_levels)
            "recall": float | None # emergency recall (needs predicted_levels)
           }``

    Notes
    -----
    Full end-to-end testing requires running the TypeScript engine and passing
    the results back via ``predicted_levels`` / ``predicted_abstain``.  When
    those arguments are omitted this function validates CSV format only
    (Requirement 11.5).
    """
    path = Path(csv_path)
    if not path.exists():
        raise FileNotFoundError(f"Golden-cases CSV not found: {csv_path}")

    with path.open(newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)

        # --- Validate header ---
        if reader.fieldnames is None:
            raise ValueError("CSV file appears to be empty (no header row).")

        actual_columns = frozenset(reader.fieldnames)
        missing_cols = REQUIRED_COLUMNS - actual_columns
        if missing_cols:
            raise ValueError(
                f"CSV is missing required column(s): {sorted(missing_cols)}"
            )

        rows = list(reader)

    # --- Zero data rows (Requirement 11.5 / 12.5) ---
    if not rows:
        print(
            "No cases to evaluate. golden_cases.csv contains 0 data rows.",
            flush=True,
        )
        return {
            "total": 0,
            "passed": 0,
            "failed": 0,
            "skipped": True,
            "failures": [],
            "cost": None,
            "recall": None,
        }

    # --- Optional engine-output assertions ---
    failures: list[str] = []
    total = len(rows)

    if predicted_levels is not None and len(predicted_levels) != total:
        raise ValueError(
            f"predicted_levels length ({len(predicted_levels)}) does not "
            f"match data row count ({total})."
        )
    if predicted_abstain is not None and len(predicted_abstain) != total:
        raise ValueError(
            f"predicted_abstain length ({len(predicted_abstain)}) does not "
            f"match data row count ({total})."
        )

    actual_levels: list[int] = []

    for idx, row in enumerate(rows):
        case_id = row.get("case_id", f"row_{idx + 2}")

        # Parse expected values
        try:
            exp_level = int(row["expected_level"])
        except (ValueError, KeyError) as exc:
            failures.append(
                f"[{case_id}] Cannot parse expected_level: {exc}"
            )
            exp_level = -1

        try:
            raw_abstain = row["expected_abstain"].strip().lower()
            exp_abstain = raw_abstain in {"true", "1", "yes"}
        except (ValueError, KeyError) as exc:
            failures.append(
                f"[{case_id}] Cannot parse expected_abstain: {exc}"
            )
            exp_abstain = False

        actual_levels.append(exp_level)

        # Level assertion
        if predicted_levels is not None and exp_level != -1:
            pred = predicted_levels[idx]
            if pred != exp_level:
                failures.append(
                    f"[{case_id}] Level mismatch — expected {exp_level}, "
                    f"got {pred}"
                )

        # Abstain assertion
        if predicted_abstain is not None:
            pred_abs = predicted_abstain[idx]
            if pred_abs != exp_abstain:
                failures.append(
                    f"[{case_id}] Abstain mismatch — expected {exp_abstain}, "
                    f"got {pred_abs}"
                )

    passed = total - len(failures) if predicted_levels is not None else 0

    # --- Aggregate metrics (only when predictions are provided) ---
    cost: float | None = None
    recall: float | None = None

    if predicted_levels is not None:
        valid_pairs = [
            (p, a)
            for p, a in zip(predicted_levels, actual_levels)
            if a != -1
        ]
        if valid_pairs:
            pred_valid, act_valid = zip(*valid_pairs)
            cost = triage_cost(list(pred_valid), list(act_valid))
            recall = emergency_recall(list(pred_valid), list(act_valid))

    return {
        "total": total,
        "passed": passed,
        "failed": len(failures),
        "skipped": False,
        "failures": failures,
        "cost": cost,
        "recall": recall,
    }


# ---------------------------------------------------------------------------
# __main__ — drive golden tests on scripts/golden_cases.csv
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    # Resolve golden_cases.csv relative to this script's directory so the
    # script can be run from any working directory.
    _script_dir = Path(__file__).parent
    _csv_path = _script_dir / "golden_cases.csv"

    print(f"Running golden tests from: {_csv_path}", flush=True)

    try:
        results = run_golden_tests(str(_csv_path))
    except FileNotFoundError as _exc:
        print(f"ERROR: {_exc}", file=sys.stderr)
        sys.exit(1)
    except ValueError as _exc:
        print(f"ERROR: Invalid CSV — {_exc}", file=sys.stderr)
        sys.exit(1)

    if results["skipped"]:
        # Zero data rows — already printed the message inside run_golden_tests.
        sys.exit(0)

    # --- Summary ---
    total = results["total"]
    passed = results["passed"]
    failed = results["failed"]

    print(f"\nResults: {passed}/{total} passed, {failed} failed")

    if results["cost"] is not None:
        print(f"Mean triage cost : {results['cost']:.4f}")
    if results["recall"] is not None:
        print(f"Emergency recall : {results['recall']:.4f}")

    if results["failures"]:
        print("\nFailures:")
        for msg in results["failures"]:
            print(f"  FAIL  {msg}")

    sys.exit(0 if failed == 0 else 1)
