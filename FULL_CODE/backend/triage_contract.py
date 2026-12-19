"""Validate local model output against the organizer's allowed H1 labels."""
from __future__ import annotations

import csv
import math
from functools import lru_cache
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]


@lru_cache(maxsize=1)
def triage_allowlists() -> tuple[set[str], set[str]]:
    """Load organizer allowlists; use the bundled official scorer if data is absent."""
    data_dir = ROOT / "data"
    department_file = data_dir / "departments.csv"
    red_flag_file = data_dir / "red_flag_codes.csv"
    if department_file.is_file() and red_flag_file.is_file():
        with department_file.open(encoding="utf-8", newline="") as source:
            departments = {row["department"] for row in csv.DictReader(source) if row.get("department")}
        with red_flag_file.open(encoding="utf-8", newline="") as source:
            red_flags = {row["code"] for row in csv.DictReader(source) if row.get("code")}
    else:
        # The evaluator is part of FULL_CODE, so a packaged local API can
        # validate labels without bundling any source or hidden-test data.
        from FULL_CODE.h1_triage.official_evaluate import DEPARTMENTS, RED_FLAG_CODES
        departments = set(DEPARTMENTS)
        red_flags = set(RED_FLAG_CODES)
    if len(departments) != 13 or len(red_flags) != 30:
        raise RuntimeError("Organizer triage reference lists are incomplete.")
    return departments, red_flags


def validate_triage_output(result: dict[str, Any]) -> dict[str, Any]:
    """Fail closed for labels outside the official lists or invalid scores."""
    departments, red_flags = triage_allowlists()
    level = str(result.get("level", ""))
    department = result.get("department")
    flags = result.get("redFlags")
    if level not in {"1", "2", "3", "4", "5", "ABSTAIN"}:
        raise RuntimeError("Invalid triage level.")
    if not isinstance(department, str) or not isinstance(flags, list) or any(not isinstance(flag, str) for flag in flags):
        raise RuntimeError("Invalid triage output fields.")
    if any(flag not in red_flags for flag in flags):
        raise RuntimeError("Unknown red-flag code.")
    if level == "ABSTAIN":
        if department:
            raise RuntimeError("ABSTAIN cannot include a department.")
    elif department not in departments:
        raise RuntimeError("Unknown department.")
    elif level in {"1", "2"} and department != "Emergency/Casualty":
        raise RuntimeError("Urgent levels must use the primer emergency department.")
    for score_key in ("confidence", "emergencyScore"):
        score = result.get(score_key)
        if not isinstance(score, (int, float)) or not math.isfinite(score) or not 0 <= score <= 1:
            raise RuntimeError("Invalid model score.")
    return result
