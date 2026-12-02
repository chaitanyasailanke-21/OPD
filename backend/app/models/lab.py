from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from app.database import Base

class LabOrder(Base):
    __tablename__ = "lab_orders"

    id = Column(String(64), primary_key=True, index=True)
    sample_code = Column(String(64), unique=True, index=True, nullable=False) # e.g. "SMP-9021"
    patient_id = Column(String(64), index=True, nullable=False)
    patient_name = Column(String(128), nullable=False)
    test_name = Column(String(128), nullable=False) # 'CBC (Hematology)' | 'Troponin-I' etc.
    stage = Column(String(64), default="Sample Collection", nullable=False) # 'Sample Collection' | 'Processing' | 'Reporting'
    priority = Column(String(32), default="Routine", nullable=False) # 'Routine' | 'Urgent' | 'Stat / Emergency'
    ordered_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    collected_at = Column(DateTime, nullable=True)
    elapsed_mins = Column(Integer, default=0, nullable=False)
    target_mins = Column(Integer, default=60, nullable=False)
    is_bottleneck = Column(Boolean, default=False, nullable=False)
    technician_notes = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
