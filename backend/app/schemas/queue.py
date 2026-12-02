from typing import Optional, Literal
from pydantic import BaseModel, Field

class QueueItemCreateRequest(BaseModel):
    queueType: Literal['OPD', 'IPD Admission', 'Diagnostic Lab']
    patientName: str = Field(..., min_length=2)
    priority: int = Field(3, ge=1, le=5)
    station: Optional[str] = "Desk 1"

class QueueStageUpdateRequest(BaseModel):
    stage: Literal['Waiting Call', 'In Consultation', 'Under Investigation', 'Awaiting Bed', 'Completed', 'Cancelled']
    actorName: str = Field("Staff Member", min_length=2)
    actorRole: str = Field("Nurse", min_length=2)

class QueueActionRequest(BaseModel):
    action: Literal['call_next', 'in_progress', 'complete', 'cancel']
    actorName: str = Field("Staff Member", min_length=2)
    actorRole: str = Field("Nurse", min_length=2)

class QueueItemResponse(BaseModel):
    id: str
    token: str
    queueType: str
    patientId: str
    patientName: str
    priority: int
    arrivalTime: str
    stage: str
    estimatedWaitMins: int
    assignedDoctorOrStation: str
    status: str
