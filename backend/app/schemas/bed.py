from typing import Optional, List, Literal
from pydantic import BaseModel, Field

class WardResponse(BaseModel):
    id: str
    name: str
    careLevel: str
    specialty: str

class BedResponse(BaseModel):
    id: str
    code: str
    ward: str
    careLevel: str
    specialty: str
    equipment: List[str]
    status: str
    lastUpdated: str
    assignedPatientId: Optional[str] = None
    assignedPatientName: Optional[str] = None
    cleaningProgressMinutes: int = 0
    staleFeedAlert: bool = False

class BedStatusUpdateRequest(BaseModel):
    status: Literal['Available', 'Occupied', 'Cleaning', 'Reserved', 'Unknown/Stale']
    actorName: str = Field("Staff Member", min_length=2)
    actorRole: str = Field("Bed Manager", min_length=2)
    notes: Optional[str] = None

class BedReserveRequest(BaseModel):
    patientName: str = Field(..., min_length=2)
    patientId: Optional[str] = None
    actorName: str = Field("Staff Member", min_length=2)
    actorRole: str = Field("Bed Manager", min_length=2)
