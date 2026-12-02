from typing import Optional
from pydantic import BaseModel, Field

class AuditEventCreate(BaseModel):
    actionType: str = Field(..., min_length=2)
    actorName: str = Field(..., min_length=2)
    actorRole: str = Field(..., min_length=2)
    details: str = Field(..., min_length=2)
    patientId: Optional[str] = None
    referenceId: Optional[str] = None

class AuditEventResponse(BaseModel):
    id: str
    timestamp: str
    actionType: str
    actorName: str
    actorRole: str
    details: str
    patientId: Optional[str] = None
    referenceId: Optional[str] = None
