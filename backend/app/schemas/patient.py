from typing import Optional, List, Literal
from pydantic import BaseModel, Field

class VitalSignsSchema(BaseModel):
    heartRate: int = Field(..., ge=20, le=250)
    bloodPressureSys: int = Field(..., ge=40, le=300)
    bloodPressureDia: int = Field(..., ge=20, le=200)
    spO2: int = Field(..., ge=40, le=100)
    respiratoryRate: int = Field(..., ge=4, le=70)
    temperatureC: float = Field(..., ge=30.0, le=45.0)
    gcs: Optional[int] = Field(None, ge=3, le=15)

class PatientJourneyEventSchema(BaseModel):
    id: str
    timestamp: str
    stage: str
    location: str
    performer: str
    notes: str
    completed: bool

class PatientCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=128)
    age: int = Field(..., ge=0, le=130)
    gender: Literal['Female', 'Male', 'Other']
    department: Literal['Emergency', 'Outpatient', 'Cardiology', 'Internal Medicine', 'Pediatrics', 'Trauma']
    chiefComplaint: str = Field(..., min_length=3, max_length=500)
    vitals: VitalSignsSchema
    abhaId: Optional[str] = None

class PatientResponse(BaseModel):
    id: str
    mrn: str
    name: str
    age: int
    gender: str
    department: str
    arrivalTime: str
    chiefComplaint: str
    vitals: VitalSignsSchema
    acuityPriority: int
    status: str
    assignedBedId: Optional[str] = None
    attendingStaff: Optional[str] = None
    triageNotes: Optional[str] = None
    clinicianReviewStatus: str
    clinicianOverrideReason: Optional[str] = None
    reviewedBy: Optional[str] = None
    reviewedAt: Optional[str] = None
    journey: List[PatientJourneyEventSchema] = []
    abhaId: Optional[str] = None
