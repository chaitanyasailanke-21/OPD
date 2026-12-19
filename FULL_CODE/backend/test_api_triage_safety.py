from __future__ import annotations

import os
import statistics
import time


def test_http_triage_uses_portable_model_and_hard_safety_floor(tmp_path, monkeypatch):
    # Isolate the test database so it cannot touch the user's local SQLite file.
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    from fastapi.testclient import TestClient
    from FULL_CODE.backend.app.main import app

    client = TestClient(app)
    session = client.post("/api/auth/demo-role", json={"role": "nurse"})
    assert session.status_code == 200
    headers = {"Authorization": f"Bearer {session.json()['access_token']}"}
    scenarios = [
        ({"ageYears": 35, "complaint": "severe difficulty breathing"}, 2, "RF_RESP_DISTRESS"),
        ({"ageYears": 35, "complaint": "pesticide ingestion"}, 2, "RF_POISONING"),
        ({"ageYears": 35, "complaint": "unconscious"}, 1, "RF_ALTERED_SENSORIUM"),
        ({"ageYears": 29, "sex": "female", "pregnant": "yes",
          "complaint": "severe headache and blurred vision",
          "vitals": {"bloodPressureSys": 165, "bloodPressureDia": 112}}, 2, "RF_ECLAMPSIA_SIGNS"),
        ({"ageYears": 29, "sex": "female", "pregnant": "yes",
          "complaint": "pregnancy bleeding"}, 2, "RF_PREGNANCY_BLEEDING"),
        ({"ageYears": 35, "complaint": "convulsing now"}, 1, "RF_SEIZURE"),
        ({"ageYears": 35, "complaint": "uncontrolled major bleeding"}, 1, "RF_SEVERE_BLEEDING"),
        ({"ageYears": 40, "complaint": "routine", "vitals": {"spO2": 84}}, 1, None),
        ({"ageYears": 35, "complaint": "", "vitals": {"heartRate": 80}}, "ABSTAIN", None),
    ]
    elapsed_ms: list[float] = []
    for index, (scenario, expected_floor, expected_flag) in enumerate(scenarios):
        payload = {"visitId": f"DEMO-SAFETY-{index + 1}", **scenario}
        started = time.perf_counter()
        response = client.post("/api/triage", json=payload, headers=headers)
        elapsed_ms.append((time.perf_counter() - started) * 1000)
        assert response.status_code == 200, response.text
        result = response.json()
        if expected_floor == "ABSTAIN":
            assert result["level"] == "ABSTAIN"
            assert result["department"] == ""
        else:
            assert int(result["level"]) <= expected_floor
            if expected_floor in (1, 2):
                assert result["department"] == "Emergency/Casualty"
        if expected_flag:
            assert expected_flag in result["redFlags"]

    # Print aggregate timings only; do not log scenario payloads or result IDs.
    assert len(elapsed_ms) == len(scenarios)
    print(
        "API_LATENCY_MS "
        f"median={statistics.median(elapsed_ms):.3f} "
        f"p95={sorted(elapsed_ms)[max(0, int(len(elapsed_ms) * 0.95) - 1)]:.3f} "
        f"n={len(elapsed_ms)}"
    )
