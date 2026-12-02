from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime
from app.database import Base

class QueueItem(Base):
    __tablename__ = "queues"

    id = Column(String(64), primary_key=True, index=True)
    token = Column(String(32), unique=True, index=True, nullable=False) # e.g. "OPD-101"
    queue_type = Column(String(32), index=True, nullable=False) # 'OPD' | 'IPD Admission' | 'Diagnostic Lab'
    patient_id = Column(String(64), index=True, nullable=False)
    patient_name = Column(String(128), nullable=False)
    priority = Column(Integer, default=3, nullable=False) # 1 to 5
    arrival_time = Column(DateTime, default=datetime.utcnow, nullable=False)
    stage = Column(String(64), default="Waiting Call", nullable=False) # 'Waiting Call' | 'In Consultation' | 'Under Investigation' | 'Awaiting Bed' | 'Completed' | 'Cancelled'
    estimated_wait_mins = Column(Integer, default=15, nullable=False)
    assigned_doctor_or_station = Column(String(128), default="Desk 1", nullable=False)
    status = Column(String(32), default="Active", nullable=False) # 'Active' | 'Delayed' | 'Fast-Track' | 'Called' | 'Completed' | 'Cancelled'
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
