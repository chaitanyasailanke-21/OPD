from FULL_CODE.backend.triage_contract import triage_allowlists, validate_triage_output


def test_output_contract_uses_official_allowlists_without_data_directory():
    departments, flags = triage_allowlists()
    assert len(departments) == 13
    assert len(flags) == 30
    result = {
        "level": "2",
        "department": "Emergency/Casualty",
        "redFlags": ["RF_RESP_DISTRESS"],
        "confidence": 0.8,
        "emergencyScore": 0.9,
    }
    assert validate_triage_output(result) is result
