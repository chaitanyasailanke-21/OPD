import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.bed import Ward, Bed, BedStatusEvent
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.bed import (
    WardResponse,
    BedResponse,
    BedStatusUpdateRequest,
    BedReserveRequest,
)

router = APIRouter(tags=["Beds"])

def _format_bed_response(bed: Bed) -> BedResponse:
    return BedResponse(
        id=bed.id,
        code=bed.code,
        ward=bed.ward_rel.name if bed.ward_rel else "General",
        careLevel=bed.care_level,
        specialty=bed.specialty,
        equipment=bed.get_equipment(),
        status=bed.status,
        lastUpdated=bed.last_updated.isoformat() + "Z",
        assignedPatientId=bed.assigned_patient_id,
        assignedPatientName=bed.assigned_patient_name,
        cleaningProgressMinutes=bed.cleaning_progress_minutes,
        staleFeedAlert=bed.stale_feed_alert
    )

@router.get("/wards", response_model=List[WardResponse])
def list_wards(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    wards = db.query(Ward).all()
    return [
        WardResponse(
            id=w.id,
            name=w.name,
            careLevel=w.care_level,
            specialty=w.specialty
        )
        for w in wards
    ]

@router.get("/beds", response_model=List[BedResponse])
def list_beds(
    ward: Optional[str] = Query(None),
    care_level: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    query = db.query(Bed)
    if care_level:
        query = query.filter(Bed.care_level == care_level)
    if status:
        query = query.filter(Bed.status == status)

    beds = query.order_by(Bed.code.asc()).all()

    if ward:
        beds = [b for b in beds if b.ward_rel and b.ward_rel.name == ward]

    return [_format_bed_response(b) for b in beds]

@router.patch("/beds/{bed_id}/status", response_model=BedResponse)
def update_bed_status(
    bed_id: str,
    payload: BedStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Bed Manager", "Nurse", "Doctor", "Emergency Desk", "Admin")),
):
    bed = db.query(Bed).filter(Bed.id == bed_id).first()
    if not bed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Bed {bed_id} not found")

    old_status = bed.status
    bed.status = payload.status
    bed.last_updated = datetime.utcnow()

    if payload.status == "Available":
        bed.assigned_patient_id = None
        bed.assigned_patient_name = None
        bed.cleaning_progress_minutes = 0

    # Record bed event
    event = BedStatusEvent(
        bed_id=bed.id,
        old_status=old_status,
        new_status=payload.status,
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        notes=payload.notes or f"Status changed from {old_status} to {payload.status}",
        timestamp=datetime.utcnow()
    )
    db.add(event)

    # Record audit log
    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Bed Status Change",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Bed {bed.code} ({bed.ward_rel.name if bed.ward_rel else 'General'}) transitioned from {old_status} to {payload.status}",
        reference_id=bed.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(bed)
    return _format_bed_response(bed)

@router.post("/beds/{bed_id}/reserve", response_model=BedResponse)
def reserve_bed(
    bed_id: str,
    payload: BedReserveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Bed Manager", "Nurse", "Doctor", "Emergency Desk", "Admin")),
):
    bed = db.query(Bed).filter(Bed.id == bed_id).first()
    if not bed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Bed {bed_id} not found")

    old_status = bed.status
    bed.status = "Reserved"
    bed.assigned_patient_name = payload.patientName
    bed.assigned_patient_id = payload.patientId
    bed.last_updated = datetime.utcnow()

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Bed Reservation",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Reserved bed {bed.code} for patient {payload.patientName}",
        reference_id=bed.id,
        patient_id=payload.patientId
    )
    db.add(audit_log)

    db.commit()
    db.refresh(bed)
    return _format_bed_response(bed)
