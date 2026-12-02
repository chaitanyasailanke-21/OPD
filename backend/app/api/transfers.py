import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.transfer import PartnerHospital, TransferRequest
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.transfer import (
    PartnerHospitalResponse,
    TransferRequestCreate,
    TransferStatusUpdateRequest,
    TransferResponse,
)

router = APIRouter(tags=["Transfers & Partners"])

def _format_partner_response(hospital: PartnerHospital) -> PartnerHospitalResponse:
    return PartnerHospitalResponse(
        id=hospital.id,
        name=hospital.name,
        shortCode=hospital.short_code,
        location=hospital.location,
        distanceKm=hospital.distance_km,
        estimatedTravelMins=hospital.estimated_travel_mins,
        dataFreshnessMins=hospital.data_freshness_mins,
        totalBeds=hospital.total_beds,
        availableBeds=hospital.available_beds,
        icuTotal=hospital.icu_total,
        icuAvailable=hospital.icu_available,
        specialties=hospital.get_specialties(),
        capabilities=hospital.get_capabilities(),
        acceptingTransfers=hospital.accepting_transfers,
        contactEmergency=hospital.contact_emergency
    )

def _format_transfer_response(transfer: TransferRequest) -> TransferResponse:
    return TransferResponse(
        id=transfer.id,
        referenceNo=transfer.reference_no,
        patientId=transfer.patient_id,
        patientName=transfer.patient_name,
        age=transfer.age,
        originWard=transfer.origin_ward,
        targetHospitalId=transfer.target_hospital_id,
        targetHospitalName=transfer.target_hospital_name,
        requiredCareLevel=transfer.required_care_level,
        requiredEquipment=transfer.get_required_equipment(),
        clinicalIndication=transfer.clinical_indication,
        urgency=transfer.urgency,
        transportMode=transfer.transport_mode,
        status=transfer.status,
        createdAt=transfer.created_at.isoformat() + "Z",
        updatedAt=transfer.updated_at.isoformat() + "Z",
        authorizedBy=transfer.authorized_by,
        declinedReason=transfer.declined_reason
    )

@router.get("/partner-hospitals", response_model=List[PartnerHospitalResponse])
def list_partner_hospitals(
    accepting_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    query = db.query(PartnerHospital)
    if accepting_only:
        query = query.filter(PartnerHospital.accepting_transfers == True)
    hospitals = query.order_by(PartnerHospital.distance_km.asc()).all()
    return [_format_partner_response(h) for h in hospitals]

@router.get("/transfers", response_model=List[TransferResponse])
def list_transfers(
    status: Optional[str] = Query(None),
    urgency: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    query = db.query(TransferRequest)
    if status:
        query = query.filter(TransferRequest.status == status)
    if urgency:
        query = query.filter(TransferRequest.urgency == urgency)

    transfers = query.order_by(TransferRequest.created_at.desc()).all()
    return [_format_transfer_response(t) for t in transfers]

@router.post("/transfers", response_model=TransferResponse, status_code=status.HTTP_201_CREATED)
def create_transfer(
    payload: TransferRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    ref_no = f"TRF-2026-{uuid.uuid4().hex[:4].upper()}"
    transfer_id = f"trf-{uuid.uuid4().hex[:8]}"
    now = datetime.utcnow()

    transfer = TransferRequest(
        id=transfer_id,
        reference_no=ref_no,
        patient_id=payload.patientId,
        patient_name=payload.patientName,
        age=payload.age,
        origin_ward=payload.originWard,
        target_hospital_id=payload.targetHospitalId,
        target_hospital_name=payload.targetHospitalName,
        required_care_level=payload.requiredCareLevel,
        clinical_indication=payload.clinicalIndication,
        urgency=payload.urgency,
        transport_mode=payload.transportMode,
        status="Pending Review",
        created_at=now,
        updated_at=now
    )
    transfer.set_required_equipment(payload.requiredEquipment)
    db.add(transfer)

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=now,
        action_type="Transfer Request",
        actor_name="Bed Manager",
        actor_role="Bed Manager",
        details=f"Created inter-hospital transfer request {ref_no} for {payload.patientName} -> {payload.targetHospitalName} ({payload.urgency})",
        reference_id=transfer_id,
        patient_id=payload.patientId
    )
    db.add(audit_log)

    db.commit()
    db.refresh(transfer)
    return _format_transfer_response(transfer)

@router.patch("/transfers/{transfer_id}/status", response_model=TransferResponse)
def update_transfer_status(
    transfer_id: str,
    payload: TransferStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Doctor", "Bed Manager", "Admin")),
):
    transfer = db.query(TransferRequest).filter(TransferRequest.id == transfer_id).first()
    if not transfer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Transfer {transfer_id} not found")

    old_status = transfer.status
    transfer.status = payload.status
    transfer.updated_at = datetime.utcnow()
    if payload.declinedReason:
        transfer.declined_reason = payload.declinedReason
    if payload.status in ["Accepted", "In-Transit", "Completed"]:
        transfer.authorized_by = f"{payload.actorName} ({payload.actorRole})"

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Transfer Approval",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Transfer {transfer.reference_no} status changed from {old_status} to {payload.status}. Reason: {payload.declinedReason or 'Standard protocol'}",
        reference_id=transfer.id,
        patient_id=transfer.patient_id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(transfer)
    return _format_transfer_response(transfer)
