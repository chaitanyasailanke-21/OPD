import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.lab import LabOrder
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.lab import LabOrderResponse, LabStageUpdateRequest

router = APIRouter(prefix="/labs", tags=["Lab Workflow"])

def _format_lab_response(sample: LabOrder) -> LabOrderResponse:
    return LabOrderResponse(
        id=sample.id,
        sampleCode=sample.sample_code,
        patientId=sample.patient_id,
        patientName=sample.patient_name,
        testName=sample.test_name,
        stage=sample.stage,
        priority=sample.priority,
        orderedAt=sample.ordered_at.strftime("%H:%M"),
        collectedAt=sample.collected_at.strftime("%H:%M") if sample.collected_at else None,
        elapsedMins=sample.elapsed_mins,
        targetMins=sample.target_mins,
        isBottleneck=sample.is_bottleneck,
        technicianNotes=sample.technician_notes
    )

@router.get("", response_model=List[LabOrderResponse])
def list_labs(
    stage: Optional[str] = Query(None),
    is_bottleneck: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Lab Technician", "Doctor", "Nurse", "Admin")),
):
    query = db.query(LabOrder)
    if stage:
        query = query.filter(LabOrder.stage == stage)
    if is_bottleneck is not None:
        query = query.filter(LabOrder.is_bottleneck == is_bottleneck)

    samples = query.order_by(LabOrder.elapsed_mins.desc()).all()
    return [_format_lab_response(s) for s in samples]

@router.patch("/{sample_id}/stage", response_model=LabOrderResponse)
def update_lab_stage(
    sample_id: str,
    payload: LabStageUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Lab Technician", "Doctor", "Nurse", "Admin")),
):
    sample = db.query(LabOrder).filter(LabOrder.id == sample_id).first()
    if not sample:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Lab sample {sample_id} not found")

    old_stage = sample.stage
    sample.stage = payload.nextStage
    if payload.notes:
        sample.technician_notes = payload.notes
    if payload.nextStage == "Processing" and not sample.collected_at:
        sample.collected_at = datetime.utcnow()
    if payload.nextStage == "Reporting":
        sample.is_bottleneck = False

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Lab Stage Change",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Sample {sample.sample_code} ({sample.test_name}) moved from {old_stage} to {payload.nextStage}",
        reference_id=sample.id,
        patient_id=sample.patient_id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(sample)
    return _format_lab_response(sample)
