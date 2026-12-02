from datetime import datetime
import json
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base

class Patient(Base):
    __tablename__ = "patients"

    id = Column(String(64), primary_key=True, index=True)
    mrn = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(128), nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(String(32), nullable=False)
    abha_id = Column(String(64), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    encounters = relationship("Encounter", back_populates="patient", cascade="all, delete-orphan")

class Encounter(Base):
    __tablename__ = "encounters"

    id = Column(String(64), primary_key=True, index=True)
    patient_id = Column(String(64), ForeignKey("patients.id"), nullable=False, index=True)
    department = Column(String(64), nullable=False)
    arrival_time = Column(DateTime, default=datetime.utcnow, nullable=False)
    chief_complaint = Column(Text, nullable=False)
    status = Column(String(64), default="Waiting Triage", nullable=False)
    acuity_priority = Column(Integer, default=3, nullable=False)
    assigned_bed_id = Column(String(64), nullable=True)
    attending_staff = Column(String(128), nullable=True)
    journey_json = Column(Text, default="[]", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    patient = relationship("Patient", back_populates="encounters")
    vitals = relationship("VitalSigns", back_populates="encounter", cascade="all, delete-orphan")
    triage_assessments = relationship("TriageAssessment", back_populates="encounter", cascade="all, delete-orphan")

    def get_journey(self):
        try:
            return json.loads(self.journey_json)
        except Exception:
            return []

    def set_journey(self, events):
        self.journey_json = json.dumps(events)

class VitalSigns(Base):
    __tablename__ = "vitals"

    id = Column(Integer, primary_key=True, autoincrement=True)
    encounter_id = Column(String(64), ForeignKey("encounters.id"), nullable=False, index=True)
    heart_rate = Column(Integer, nullable=False)
    blood_pressure_sys = Column(Integer, nullable=False)
    blood_pressure_dia = Column(Integer, nullable=False)
    spo2 = Column(Integer, nullable=False)
    respiratory_rate = Column(Integer, nullable=False)
    temperature_c = Column(Float, nullable=False)
    gcs = Column(Integer, nullable=True)
    recorded_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    encounter = relationship("Encounter", back_populates="vitals")
