from typing import Optional, Literal
from pydantic import BaseModel, Field

class AlertAcknowledgeRequest(BaseModel):
    actorName: str = Field(..., min_length=2)
    actorRole: str = Field(..., min_length=2)

class AlertAssignRequest(BaseModel):
    assignedRole: str = Field(..., min_length=2)
    actorName: str = Field(..., min_length=2)
    actorRole: str = Field(..., min_length=2)

class AlertResolveRequest(BaseModel):
    actorName: str = Field(..., min_length=2)
    actorRole: str = Field(..., min_length=2)
    note: Optional[str] = None

class AlertResponse(BaseModel):
    id: str
    title: str
    message: str
    severity: Literal['Critical', 'Warning', 'Info']
    category: str
    timestamp: str
    acknowledged: bool
    acknowledgedBy: Optional[str] = None
    resolved: bool
    assignedRole: Optional[str] = None
    targetLink: Optional[str] = None
