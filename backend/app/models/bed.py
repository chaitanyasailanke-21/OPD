from datetime import datetime
import json
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base

class Ward(Base):
    __tablename__ = "wards"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), unique=True, nullable=False)
    care_level = Column(String(64), nullable=False) # 'ICU' | 'HDU' | 'General Medical' | 'Surgical' etc.
    specialty = Column(String(64), nullable=False)

    beds = relationship("Bed", back_populates="ward_rel")

class Bed(Base):
    __tablename__ = "beds"

    id = Column(String(64), primary_key=True, index=True)
    code = Column(String(64), unique=True, index=True, nullable=False) # e.g. "ICU-01"
    ward_id = Column(String(64), ForeignKey("wards.id"), nullable=False, index=True)
    care_level = Column(String(64), nullable=False)
    specialty = Column(String(64), nullable=False)
    equipment_json = Column(Text, default="[]", nullable=False)
    status = Column(String(64), default="Available", nullable=False) # 'Available' | 'Occupied' | 'Cleaning' | 'Reserved' | 'Unknown/Stale'
    assigned_patient_id = Column(String(64), nullable=True)
    assigned_patient_name = Column(String(128), nullable=True)
    cleaning_progress_minutes = Column(Integer, default=0, nullable=False)
    stale_feed_alert = Column(Boolean, default=False, nullable=False)
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    ward_rel = relationship("Ward", back_populates="beds")
    status_events = relationship("BedStatusEvent", back_populates="bed", cascade="all, delete-orphan")

    def get_equipment(self):
        try:
            return json.loads(self.equipment_json)
        except Exception:
            return []

    def set_equipment(self, items):
        self.equipment_json = json.dumps(items)

class BedStatusEvent(Base):
    __tablename__ = "bed_status_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    bed_id = Column(String(64), ForeignKey("beds.id"), nullable=False, index=True)
    old_status = Column(String(64), nullable=False)
    new_status = Column(String(64), nullable=False)
    actor_name = Column(String(128), nullable=False)
    actor_role = Column(String(64), nullable=False)
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)

    bed = relationship("Bed", back_populates="status_events")
