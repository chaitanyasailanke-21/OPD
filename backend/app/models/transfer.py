from datetime import datetime
import json
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base

class PartnerHospital(Base):
    __tablename__ = "partner_hospitals"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    short_code = Column(String(32), unique=True, index=True, nullable=False)
    location = Column(String(128), nullable=False)
    distance_km = Column(Float, nullable=False)
    estimated_travel_mins = Column(Integer, nullable=False)
    data_freshness_mins = Column(Integer, default=5, nullable=False)
    total_beds = Column(Integer, nullable=False)
    available_beds = Column(Integer, nullable=False)
    icu_total = Column(Integer, nullable=False)
    icu_available = Column(Integer, nullable=False)
    specialties_json = Column(Text, default="[]", nullable=False)
    capabilities_json = Column(Text, default="[]", nullable=False)
    accepting_transfers = Column(Boolean, default=True, nullable=False)
    contact_emergency = Column(String(64), nullable=False)

    transfers = relationship("TransferRequest", back_populates="target_hospital")

    def get_specialties(self):
        try:
            return json.loads(self.specialties_json)
        except Exception:
            return []

    def set_specialties(self, items):
        self.specialties_json = json.dumps(items)

    def get_capabilities(self):
        try:
            return json.loads(self.capabilities_json)
        except Exception:
            return []

    def set_capabilities(self, items):
        self.capabilities_json = json.dumps(items)

class TransferRequest(Base):
    __tablename__ = "transfer_requests"

    id = Column(String(64), primary_key=True, index=True)
    reference_no = Column(String(64), unique=True, index=True, nullable=False) # e.g. "TRF-2026-081"
    patient_id = Column(String(64), index=True, nullable=False)
    patient_name = Column(String(128), nullable=False)
    age = Column(Integer, nullable=False)
    origin_ward = Column(String(128), nullable=False)
    target_hospital_id = Column(String(64), ForeignKey("partner_hospitals.id"), nullable=False, index=True)
    target_hospital_name = Column(String(128), nullable=False)
    required_care_level = Column(String(64), nullable=False)
    required_equipment_json = Column(Text, default="[]", nullable=False)
    clinical_indication = Column(Text, nullable=False)
    urgency = Column(String(32), default="Urgent", nullable=False) # 'Immediate' | 'Urgent' | 'Planned within 24h'
    transport_mode = Column(String(64), nullable=False) # 'Advanced Life Support (ALS)' etc.
    status = Column(String(32), default="Pending Review", nullable=False) # 'Draft' | 'Pending Review' | 'Accepted' | 'Declined' | 'In-Transit' | 'Completed' | 'Cancelled'
    authorized_by = Column(String(128), nullable=True)
    declined_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    target_hospital = relationship("PartnerHospital", back_populates="transfers")

    def get_required_equipment(self):
        try:
            return json.loads(self.required_equipment_json)
        except Exception:
            return []

    def set_required_equipment(self, items):
        self.required_equipment_json = json.dumps(items)
