"""
emergency.py — Pydantic schemas for the emergency coordination endpoints.

Privacy contract:
  - EmergencyCasePublicResponse NEVER includes lat/lng, patient_name, phone,
    age, sex, reporter_type, or symptoms.
  - Staff-facing responses include clinical detail but still omit exact GPS
    coordinates from the public tracking view.
"""

from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Literal
from pydantic import BaseModel, Field, field_validator


# ── Inbound (public) ─────────────────────────────────────────────────────────

class EmergencyCaseCreate(BaseModel):
    """Payload sent by the browser emergency form."""
    self_severity: Literal["CRITICAL", "MODERATE", "MILD"]
    patient_name:  str = Field(..., min_length=1, max_length=128)
    age:           Optional[int] = Field(None, ge=0, le=150)
    sex:           Optional[Literal["male", "female", "other"]] = None
    phone:         Optional[str] = Field(None, max_length=32)
    reporter_type: Optional[Literal["patient", "family", "bystander"]] = None
    symptoms:      List[str] = []
    custom_symptom: Optional[str] = Field(None, max_length=256)
    conscious:     Optional[bool] = None
    breathing:     Optional[bool] = None
    allergies:     Optional[str] = Field(None, max_length=256)
    # Location — only stored with explicit consent
    location_consent: bool = False
    lat:           Optional[float] = Field(None, ge=-90,  le=90)
    lng:           Optional[float] = Field(None, ge=-180, le=180)
    accuracy_m:    Optional[int]   = Field(None, ge=0)
    address_text:  Optional[str]   = Field(None, max_length=512)

    @field_validator("symptoms")
    @classmethod
    def limit_symptoms(cls, v: List[str]) -> List[str]:
        return [s[:128] for s in v[:20]]


# ── Public tracking response (no PII, no exact coords) ───────────────────────

class EmergencyCasePublicResponse(BaseModel):
    """Returned by GET /api/emergency/track/{code}. No personal details."""
    tracking_code:     str
    status:            str
    self_severity:     str
    confirmed_severity: Optional[str]
    ambulance_callsign: Optional[str]  # e.g. "AIMS-ALS-01"
    eta_minutes:       Optional[int]   # rough estimate, may be None
    destination_hospital: Optional[str]
    created_at:        str


# ── Staff-facing responses ────────────────────────────────────────────────────

class EmergencyCaseStaffResponse(BaseModel):
    """Full case detail for staff screens — includes clinical info, no raw GPS."""
    id:                str
    tracking_code:     str
    self_severity:     str
    confirmed_severity: Optional[str]
    status:            str
    patient_name:      str
    age:               Optional[int]
    sex:               Optional[str]
    phone:             Optional[str]
    reporter_type:     Optional[str]
    symptoms:          List[str]
    conscious:         Optional[bool]
    breathing:         Optional[bool]
    # Location shown as address text only; raw coords omitted even here
    address_text:      Optional[str]
    location_consent:  bool
    assigned_ambulance_id:  Optional[str]
    assigned_bed_id:        Optional[str]
    destination_hospital:   Optional[str]
    created_at:        str
    updated_at:        str


# ── Staff mutation payloads ───────────────────────────────────────────────────

class ConfirmSeverityRequest(BaseModel):
    confirmed_severity: Literal["CRITICAL", "MODERATE", "MILD"]
    actor_name: str = Field("Staff", min_length=2)
    actor_role: str = Field("Doctor", min_length=2)
    notes: Optional[str] = Field(None, max_length=512)


class AssignAmbulanceRequest(BaseModel):
    ambulance_id: str
    actor_name: str = Field("Staff", min_length=2)
    actor_role: str = Field("Bed Manager", min_length=2)


class HoldBedRequest(BaseModel):
    bed_id: str
    actor_name: str = Field("Staff", min_length=2)
    actor_role: str = Field("Bed Manager", min_length=2)


class RedirectRequest(BaseModel):
    """Creates a PENDING transfer request — never auto-confirmed."""
    target_hospital_id:   str
    target_hospital_name: str
    required_care_level:  str
    required_equipment:   List[str] = []
    clinical_indication:  str = Field(..., min_length=5)
    urgency: Literal["Immediate", "Urgent", "Planned within 24h"] = "Urgent"
    transport_mode: str = "Advanced Life Support (ALS)"
    actor_name: str = Field("Staff", min_length=2)
    actor_role: str = Field("Doctor", min_length=2)


class UpdateStatusRequest(BaseModel):
    status: Literal[
        "received", "reviewing", "ambulance_assigned",
        "on_the_way", "arrived", "closed"
    ]
    actor_name: str = Field("Staff", min_length=2)
    actor_role: str = Field("Staff", min_length=2)
    notes: Optional[str] = None


# ── Ambulance schemas ─────────────────────────────────────────────────────────

class AmbulanceResponse(BaseModel):
    id:               str
    callsign:         str
    type:             str
    status:           str
    lat:              Optional[float]
    lng:              Optional[float]
    light_mode:       str
    assigned_case_id: Optional[str]
    updated_at:       str


class EmergencyCaseCreateResponse(BaseModel):
    """Returned immediately after a public case submission."""
    tracking_code: str
    status:        str
    message:       str
