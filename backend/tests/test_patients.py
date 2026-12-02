def test_create_and_fetch_patient(client, login_as):
    login_as("Doctor")
    payload = {
        "name": "Ananya Sen",
        "age": 42,
        "gender": "Female",
        "department": "Emergency",
        "chiefComplaint": "Sudden onset chest heaviness and palpitations",
        "vitals": {
            "heartRate": 105,
            "bloodPressureSys": 135,
            "bloodPressureDia": 88,
            "spO2": 96,
            "respiratoryRate": 20,
            "temperatureC": 37.0,
            "gcs": 15
        },
        "abhaId": "91-0021-3341-9901"
    }

    # 1. Create Patient
    create_res = client.post("/api/patients", json=payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    assert created_data["name"] == "Ananya Sen"
    assert created_data["mrn"].startswith("MRN-2026-")
    assert created_data["department"] == "Emergency"
    assert created_data["status"] == "Triaged"
    patient_id = created_data["id"]

    # 2. Fetch list
    list_res = client.get("/api/patients")
    assert list_res.status_code == 200
    patients = list_res.json()
    assert len(patients) == 1
    assert patients[0]["id"] == patient_id

    # 3. Fetch single
    detail_res = client.get(f"/api/patients/{patient_id}")
    assert detail_res.status_code == 200
    assert detail_res.json()["name"] == "Ananya Sen"


def test_patient_validation_rejects_invalid_vitals(client, login_as):
    login_as("Nurse")
    # Invalid oxygen saturation (> 100%)
    invalid_payload = {
        "name": "Invalid Vitals Patient",
        "age": 30,
        "gender": "Male",
        "department": "Emergency",
        "chiefComplaint": "Headache",
        "vitals": {
            "heartRate": 80,
            "bloodPressureSys": 120,
            "bloodPressureDia": 80,
            "spO2": 105, # Invalid!
            "respiratoryRate": 16,
            "temperatureC": 36.6
        }
    }
    response = client.post("/api/patients", json=invalid_payload)
    assert response.status_code == 422
    data = response.json()
    assert data["success"] is False
    assert "Validation Error" in data["error"]
