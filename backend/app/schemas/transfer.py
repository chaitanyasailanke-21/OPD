from typing import Optional, List, Literal
from pydantic import BaseModel, Field

class PartnerHospitalResponse(BaseModel):
    id: str
    name: str
    shortCode: str
    location: str
    distanceKm: float
    estimatedTravelMins: int
    dataFreshnessMins: int
    totalBeds: int
    availableBeds: int
    icuTotal: int
    icuAvailable: int
    specialties: List[str]
    capabilities: List[str]
    acceptingTransfers: bool
    contactEmergency: str

class TransferRequestCreate(BaseModel):
    patientId: str
    patientName: str
    age: int
    originWard: str
    targetHospitalId: str
    targetHospitalName: str
    requiredCareLevel: str
    requiredEquipment: List[str] = []
    clinicalIndication: str
    urgency: Literal['Immediate', 'Urgent', 'Planned within 24h']
    transportMode: str

class TransferStatusUpdateRequest(BaseModel):
    status: Literal['Draft', 'Pending Review', 'Accepted', 'Declined', 'In-Transit', 'Completed', 'Cancelled']
    actorName: str = Field("Bed Manager", min_length=2)
    actorRole: str = Field("Bed Manager", min_length=2)
    declinedReason: Optional[str] = None

class TransferResponse(BaseModel):
    id: str
    referenceNo: str
    patientId: str
    patientName: str
    age: int
    originWard: str
    targetHospitalId: str
    targetHospitalName: str
    requiredCareLevel: str
    requiredEquipment: List[str]
    clinicalIndication: str
    urgency: str
    transportMode: str
    status: str
    createdAt: str
    updatedAt: str
    authorizedBy: Optional[str] = None
    declinedReason: Optional[str] = None
