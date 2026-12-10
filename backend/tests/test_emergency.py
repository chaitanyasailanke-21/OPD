"""
test_emergency.py

Tests for the emergency coordination endpoints.

Covers:
  1. create_case           — POST /api/emergency/cases returns 201 + tracking_code
  2. tracking_privacy      — GET /api/emergency/track/{code} returns NO PII / NO GPS
  3. severity_confirmation — PATCH …/confirm-severity updates the case
  4. redirect_transfer     — POST …/redirect creates a PENDING TransferRequest

The conftest.py provides `client` (TestClient with in-memory SQLite override).
"""

import pytest

# ── Helper: seed a partner hospital so redirect tests can reference it ────────

def _seed_partner(client):
    # We seed directly via the transfers endpoint (or could use the DB session;
    # here we just rely on the partner not existing and the redirect returning 404
    # unless we add it.  To keep tests self-contained we insert via the DB fixture.)
    pass   # see test_redirect_creates_pending_transfer for the approach


# ── 1. Create case ────────────────────────────────────────────────────────────

VALID_CASE_PAYLOAD = {
    "self_severity": "CRITICAL",
    "patient_name": "Test Person",
    "age": 45,
    "sex": "male",
    "phone": "9000000001",
    "reporter_type": "bystander",
    "symptoms": ["Chest pain", "Difficulty breathing"],
    "conscious": True,
    "breathing": False,
    "location_consent": True,
    "lat": 17.5939,
    "lng": 78.3990,
    "accuracy_m": 20,
    "address_text": "Near hospital main gate",
}


def test_create_case_returns_201_and_tracking_code(client):
    res = client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    assert res.status_code == 201
    data = res.json()
    assert "tracking_code" in data
    assert data["tracking_code"].startswith("EM-")
    assert len(data["tracking_code"]) == 8          # "EM-" + 5 chars
    assert data["status"] == "received"
    assert "message" in data


def test_create_case_no_location_still_accepted(client):
    payload = {**VALID_CASE_PAYLOAD, "location_consent": False, "lat": None, "lng": None}
    res = client.post("/api/emergency/cases", json=payload)
    assert res.status_code == 201
    assert res.json()["tracking_code"].startswith("EM-")


def test_create_case_missing_name_returns_422(client):
    payload = {**VALID_CASE_PAYLOAD}
    del payload["patient_name"]
    res = client.post("/api/emergency/cases", json=payload)
    assert res.status_code == 422


def test_create_case_invalid_severity_returns_422(client):
    payload = {**VALID_CASE_PAYLOAD, "self_severity": "EXTREME"}
    res = client.post("/api/emergency/cases", json=payload)
    assert res.status_code == 422


# ── 2. Tracking privacy ───────────────────────────────────────────────────────

def test_tracking_returns_no_pii_no_gps(client):
    """
    The public tracking endpoint must NEVER expose:
      - patient_name, phone, age, sex, reporter_type
      - lat, lng, accuracy_m
      - symptoms
    """
    # Create a case first
    create_res = client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    assert create_res.status_code == 201
    code = create_res.json()["tracking_code"]

    # Fetch public tracking
    track_res = client.get(f"/api/emergency/track/{code}")
    assert track_res.status_code == 200
    data = track_res.json()

    # Must be present (non-sensitive)
    assert data["tracking_code"] == code
    assert "status" in data
    assert "self_severity" in data
    assert "created_at" in data

    # Must NOT be present
    forbidden_fields = [
        "patient_name", "phone", "age", "sex", "reporter_type",
        "lat", "lng", "accuracy_m", "symptoms",
    ]
    for field in forbidden_fields:
        assert field not in data, (
            f"Privacy violation: field '{field}' found in public tracking response"
        )


def test_tracking_unknown_code_returns_404(client):
    res = client.get("/api/emergency/track/EM-XXXXX")
    assert res.status_code == 404


# ── 3. Severity confirmation ──────────────────────────────────────────────────

def test_confirm_severity_updates_case(client, login_as):
    # Create a case (public endpoint)
    create_res = client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    assert create_res.status_code == 201

    # Unauthenticated staff list is rejected
    assert client.get("/api/emergency/cases").status_code == 401

    # Sign in as Doctor
    login_as("Doctor")

    # Get it via staff list
    list_res = client.get("/api/emergency/cases")
    assert list_res.status_code == 200
    cases = list_res.json()
    assert len(cases) >= 1
    case_id = cases[0]["id"]

    # Confirm severity
    confirm_res = client.patch(
        f"/api/emergency/cases/{case_id}/confirm-severity",
        json={
            "confirmed_severity": "CRITICAL",
            "actor_name": "Dr. Demo",
            "actor_role": "Doctor",
            "notes": "Presentation consistent with STEMI",
        },
    )
    assert confirm_res.status_code == 200
    data = confirm_res.json()
    assert data["confirmed_severity"] == "CRITICAL"
    # Status should advance from 'received' to 'reviewing'
    assert data["status"] == "reviewing"


def test_confirm_severity_invalid_value_returns_422(client, login_as):
    client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    login_as("Doctor")
    case_id = client.get("/api/emergency/cases").json()[0]["id"]

    res = client.patch(
        f"/api/emergency/cases/{case_id}/confirm-severity",
        json={"confirmed_severity": "UNKNOWN", "actor_name": "Dr. X", "actor_role": "Doctor"},
    )
    assert res.status_code == 422


def test_confirm_severity_nonexistent_case_returns_404(client, login_as):
    login_as("Doctor")
    res = client.patch(
        "/api/emergency/cases/nonexistent-id/confirm-severity",
        json={"confirmed_severity": "MODERATE", "actor_name": "Dr. X", "actor_role": "Doctor"},
    )
    assert res.status_code == 404


# ── 4. Redirect creates a PENDING transfer ────────────────────────────────────

def test_redirect_creates_pending_transfer(client, db_session, login_as):
    """
    POST /api/emergency/cases/{id}/redirect must:
      1. Create a TransferRequest with status 'Pending Review' (never auto-confirmed).
      2. Update the case's destination_hospital.
      3. Return the updated case.
    """
    from app.models.transfer import PartnerHospital
    from app.models.emergency import EmergencyCase

    # Seed a partner hospital directly into the test DB
    partner = PartnerHospital(
        id="ph-test-01",
        name="Demo Partner Hospital A",
        short_code="DPH-A",
        location="Test Location",
        distance_km=5.0,
        estimated_travel_mins=12,
        data_freshness_mins=5,
        total_beds=200,
        available_beds=20,
        icu_total=20,
        icu_available=4,
        accepting_transfers=True,
        contact_emergency="+91 (040) 555-0192",
    )
    partner.set_specialties(["Emergency", "ICU"])
    partner.set_capabilities(["Ventilator"])
    db_session.add(partner)
    db_session.commit()

    # Create an emergency case (public)
    create_res = client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    assert create_res.status_code == 201
    login_as("Doctor")
    case_id = client.get("/api/emergency/cases").json()[0]["id"]

    # Request redirect
    redirect_res = client.post(
        f"/api/emergency/cases/{case_id}/redirect",
        json={
            "target_hospital_id": "ph-test-01",
            "target_hospital_name": "Demo Partner Hospital A",
            "required_care_level": "ICU",
            "required_equipment": ["Ventilator"],
            "clinical_indication": "No local ICU capacity — requires urgent ICU-level care",
            "urgency": "Urgent",
            "transport_mode": "Advanced Life Support (ALS)",
            "actor_name": "Dr. Demo",
            "actor_role": "Doctor",
        },
    )
    assert redirect_res.status_code == 200
    case_data = redirect_res.json()
    assert case_data["destination_hospital"] == "Demo Partner Hospital A"

    # Verify the TransferRequest was created with Pending Review status
    from app.models.transfer import TransferRequest
    transfers = db_session.query(TransferRequest).filter(
        TransferRequest.patient_id == case_id
    ).all()
    assert len(transfers) == 1
    t = transfers[0]
    assert t.status == "Pending Review", (
        f"Transfer must be 'Pending Review', not auto-confirmed. Got: {t.status}"
    )
    assert t.reference_no.startswith("TRF-EM-")
    assert t.target_hospital_id == "ph-test-01"


def test_redirect_nonexistent_partner_returns_404(client, login_as):
    client.post("/api/emergency/cases", json=VALID_CASE_PAYLOAD)
    login_as("Doctor")
    case_id = client.get("/api/emergency/cases").json()[0]["id"]

    res = client.post(
        f"/api/emergency/cases/{case_id}/redirect",
        json={
            "target_hospital_id": "ph-does-not-exist",
            "target_hospital_name": "Ghost Hospital",
            "required_care_level": "ICU",
            "clinical_indication": "Test indication for non-existent partner",
            "actor_name": "Dr. X", "actor_role": "Doctor",
        },
    )
    assert res.status_code == 404
