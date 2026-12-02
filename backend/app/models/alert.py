from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text
from app.database import Base

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(128), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(32), default="Warning", nullable=False) # 'Critical' | 'Warning' | 'Info'
    category = Column(String(64), default="Capacity", nullable=False) # 'Capacity' | 'Wait Time' | 'Stale Feed' | 'Lab Bottleneck' | 'Transfer Delay' | 'Clinical Triage'
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    acknowledged = Column(Boolean, default=False, nullable=False)
    acknowledged_by = Column(String(128), nullable=True)
    resolved = Column(Boolean, default=False, nullable=False)
    assigned_role = Column(String(64), nullable=True)
    target_link = Column(String(128), nullable=True)
