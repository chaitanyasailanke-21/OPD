from typing import Optional, Literal
from pydantic import BaseModel, Field

class LabStageUpdateRequest(BaseModel):
    nextStage: Literal['Sample Collection', 'Processing', 'Reporting']
    actorName: str = Field("Lab Technician", min_length=2)
    actorRole: str = Field("Lab Technician", min_length=2)
    notes: Optional[str] = None

class LabOrderResponse(BaseModel):
    id: str
    sampleCode: str
    patientId: str
    patientName: str
    testName: str
    stage: str
    priority: str
    orderedAt: str
    collectedAt: Optional[str] = None
    elapsedMins: int
    targetMins: int
    isBottleneck: bool
    technicianNotes: Optional[str] = None
