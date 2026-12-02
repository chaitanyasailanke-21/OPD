"""
emergency.py — ORM models for EmergencyCase and Ambulance.

EmergencyCase: inbound public emergency intake request.
Ambulance: fleet unit with real-time position and status.

Privacy rules:
  - lat / lng / accuracy_m are cleared when location_purge_at passes
    (a background job calls purge_expired_locations() periodically).
  - The public tracking endpoint NEVER returns lat/lng or patient PII.
  - audit_log_emergency() records every staff mutation.
"""

from datetime import datetime
import json
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey
)
from app.database import Base


class EmergencyCase(Base):
    __tablename__ = "emergency_cases"

    id               = Column(String(64), primary_key=True, index=True)
    tracking_code    = Column(String(16), unique=True, index=True, nullable=False)
    # Severity chosen by the caller; confirmed by clinical staff
    self_severity    = Column(String(16), nullable=False)   # CRITICAL | MODERATE | MILD
    confirmed_severity = Column(String(16), nullable=True)  # set by staff
    status           = Column(
        String(32), default="received", nullable=False, index=True
    )   # received | reviewing | ambulance_assigned | on_the_way | arrived | closed

    # Patient info (kept minimal — public tracking never returns these)
    patient_name     = Column(String(128), nullable=False)
    age              = Column(Integer, nullable=True)
    sex              = Column(String(16), nullable=True)     # male|female|other
    phone            = Column(String(32), nullable=True)
    reporter_type    = Column(String(32), nullable=True)     # patient|family|bystander

    # Clinical flags
    symptoms_json    = Column(Text, default="[]", nullable=False)
    conscious        = Column(Boolean, nullable=True)
    breathing        = Column(Boolean, nullable=True)   # breathing normally?

    # Location — purged after location_purge_at
    lat              = Column(Float, nullable=True)
    lng              = Column(Float, nullable=True)
    accuracy_m       = Column(Integer, nullable=True)
    address_text     = Column(Text, nullable=True)
    location_consent = Column(Boolean, default=False, nullable=False)
    location_purge_at = Column(DateTime, nullable=True, index=True)

    # Assignment
    assigned_ambulance_id  = Column(
        String(64),
        ForeignKey("ambulances.id", use_alter=True, name="fk_em_case_ambulance"),
        nullable=True, index=True
    )
    assigned_bed_id        = Column(String(64), nullable=True)
    destination_hospital   = Column(String(128), nullable=True)

    created_at  = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    updated_at  = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    def get_symptoms(self):
        try:
            return json.loads(self.symptoms_json)
        except Exception:
            return []

    def set_symptoms(self, items):
        self.symptoms_json = json.dumps(items)


class Ambulance(Base):
    __tablename__ = "ambulances"

    id           = Column(String(64), primary_key=True, index=True)
    callsign     = Column(String(32), unique=True, nullable=False, index=True)
    type         = Column(String(8), nullable=False)   # BLS | ALS
    status       = Column(
        String(32), default="Available", nullable=False, index=True
    )   # Available | Dispatched | EnRoute | Arrived | Offline
    lat          = Column(Float, nullable=True)
    lng          = Column(Float, nullable=True)
    # Light mode indicator visible on ambulance roof-box
    light_mode   = Column(String(16), default="off", nullable=False)   # critical|moderate|mild|off
    assigned_case_id = Column(
        String(64),
        ForeignKey("emergency_cases.id", use_alter=True, name="fk_ambulance_em_case"),
        nullable=True, index=True
    )
    updated_at   = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
