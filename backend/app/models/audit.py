from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text
from app.database import Base

class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(64), primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    action_type = Column(String(64), nullable=False, index=True)
    actor_name = Column(String(128), nullable=False)
    actor_role = Column(String(64), nullable=False)
    details = Column(Text, nullable=False)
    patient_id = Column(String(64), nullable=True, index=True)
    reference_id = Column(String(64), nullable=True, index=True)
