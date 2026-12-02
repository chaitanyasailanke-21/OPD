from typing import Optional, Literal
from pydantic import BaseModel, Field

class TriageReviewRequest(BaseModel):
    decision: Literal['confirm', 'override']
    overridePriority: Optional[int] = Field(None, ge=1, le=5)
    reason: Optional[str] = None
    reviewerName: str = Field("Dr. Demo", min_length=2)
    reviewerRole: str = Field("Doctor", min_length=2)

class TriageAssessmentResponse(BaseModel):
    id: str
    encounterId: str
    advisoryPriority: int
    finalPriority: int
    uncertaintyScore: float
    explainabilityNotes: Optional[str] = None
    clinicianReviewStatus: str
    clinicianOverrideReason: Optional[str] = None
    reviewedBy: Optional[str] = None
    reviewedAt: Optional[str] = None
