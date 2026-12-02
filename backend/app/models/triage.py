from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base

class TriageAssessment(Base):
    __tablename__ = "triage_assessments"

    id = Column(String(64), primary_key=True, index=True)
    encounter_id = Column(String(64), ForeignKey("encounters.id"), nullable=False, index=True)
    advisory_priority = Column(Integer, nullable=False) # 1 to 5
    final_priority = Column(Integer, nullable=False) # 1 to 5
    uncertainty_score = Column(Float, default=0.0, nullable=False)
    explainability_notes = Column(Text, nullable=True)
    clinician_review_status = Column(
        String(64),
        default="Pending Review",
        nullable=False
    ) # 'Pending Review' | 'Clinician Confirmed' | 'Clinician Overridden' | 'Needs Clinician Review'
    clinician_override_reason = Column(Text, nullable=True)
    reviewed_by = Column(String(128), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    encounter = relationship("Encounter", back_populates="triage_assessments")
