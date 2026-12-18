"""Contract tests for the local triage API's official output labels."""
from __future__ import annotations

import pytest

from FULL_CODE.backend.triage_contract import ROOT, triage_allowlists, validate_triage_output


def test_reference_tables_contain_exact_official_code_counts() -> None:
    departments, red_flags = triage_allowlists()
    assert len(departments) == 13
    assert len(red_flags) == 30


def test_abstain_has_no_department_and_keeps_valid_empty_flags() -> None:
    result = {
        "level": "ABSTAIN", "department": "", "redFlags": [],
        "confidence": 0.3, "emergencyScore": 0.0,
    }
    assert validate_triage_output(result) is result


def test_level_one_and_two_route_to_emergency_casualty() -> None:
    for level in ("1", "2"):
        result = {
            "level": level, "department": "Emergency/Casualty", "redFlags": [],
            "confidence": 0.8, "emergencyScore": 0.9,
        }
        assert validate_triage_output(result)["level"] == level


@pytest.mark.parametrize(
    "change",
    [
        {"level": "6"},
        {"department": "Imaginary Department"},
        {"redFlags": ["RF_NOT_OFFICIAL"]},
        {"confidence": 2.0},
        {"emergencyScore": float("nan")},
        {"level": "1", "department": "General Medicine"},
        {"level": "ABSTAIN", "department": "General Medicine"},
    ],
)
def test_invalid_or_noncanonical_output_fails_closed(change: dict) -> None:
    result = {
        "level": "3", "department": "General Medicine", "redFlags": [],
        "confidence": 0.6, "emergencyScore": 0.2,
    }
    result.update(change)
    with pytest.raises(RuntimeError):
        validate_triage_output(result)
