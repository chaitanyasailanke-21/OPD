from FULL_CODE.h1_triage.predict_portable import payload_to_frame, predict_frame, predict_payload


def test_demo_and_submission_paths_share_prediction_engine():
    payload = {
        "visitId": "SYNTHETIC-DEMO-1",
        "arrivalTimestamp": "2026-08-25T09:30:00",
        "ageYears": 42,
        "ageMonths": None,
        "sex": "Female",
        "pregnant": "no",
        "arrivalMode": "walk_in",
        "complaint": "mild sore throat and runny nose",
        "knownConditions": ["hypertension"],
        "currentMedications": ["synthetic demo medicine"],
        "vitals": {"heartRate": 84, "bloodPressureSys": 122, "bloodPressureDia": 78, "spO2": 98, "temperatureC": 37.1},
    }
    official_row = payload_to_frame(payload)
    direct = predict_frame(official_row, include_details=True).iloc[0]
    demo = predict_payload(payload)

    assert demo["level"] == str(direct["triage_level"])
    assert demo["department"] == direct["department"]
    assert ";".join(demo["redFlags"]) == direct["red_flags"]
    assert demo["confidence"] == float(direct["confidence"])


def test_demo_api_returns_live_section8_rule_ids_for_critical_vitals():
    result = predict_payload({
        "ageYears": 42,
        "sex": "Other",
        "complaint": "shortness of breath",
        "vitals": {"spO2": 82},
    })
    assert result["level"] in ("1", "ABSTAIN")
    if result["level"] == "ABSTAIN":
        assert result["department"] == ""
    assert "SPO2_CRITICAL_85" in result["vitalRules"]
