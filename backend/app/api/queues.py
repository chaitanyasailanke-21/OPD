import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.queue import QueueItem
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.queue import (
    QueueItemCreateRequest,
    QueueStageUpdateRequest,
    QueueActionRequest,
    QueueItemResponse,
)

router = APIRouter(prefix="/queues", tags=["Queues"])

def _format_queue_response(item: QueueItem) -> QueueItemResponse:
    return QueueItemResponse(
        id=item.id,
        token=item.token,
        queueType=item.queue_type,
        patientId=item.patient_id,
        patientName=item.patient_name,
        priority=item.priority,
        arrivalTime=item.arrival_time.strftime("%H:%M"),
        stage=item.stage,
        estimatedWaitMins=item.estimated_wait_mins,
        assignedDoctorOrStation=item.assigned_doctor_or_station,
        status=item.status
    )

@router.get("", response_model=List[QueueItemResponse])
def list_queues(
    queue_type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Lab Technician", "Admin")),
):
    query = db.query(QueueItem)
    if queue_type:
        query = query.filter(QueueItem.queue_type == queue_type)
    if status:
        query = query.filter(QueueItem.status == status)

    items = query.order_by(QueueItem.priority.asc(), QueueItem.arrival_time.asc()).all()
    return [_format_queue_response(i) for i in items]

@router.post("", response_model=QueueItemResponse, status_code=status.HTTP_201_CREATED)
def create_queue_item(
    payload: QueueItemCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Lab Technician", "Admin")),
):
    prefix = "OPD" if payload.queueType == "OPD" else ("LAB" if payload.queueType == "Diagnostic Lab" else "ADM")
    token_num = db.query(QueueItem).filter(QueueItem.queue_type == payload.queueType).count() + 101
    token = f"{prefix}-{token_num}"
    queue_id = f"q-{uuid.uuid4().hex[:8]}"

    item = QueueItem(
        id=queue_id,
        token=token,
        queue_type=payload.queueType,
        patient_id=f"p-walkin-{uuid.uuid4().hex[:6]}",
        patient_name=payload.patientName,
        priority=payload.priority,
        arrival_time=datetime.utcnow(),
        stage="Waiting Call",
        estimatedWaitMins=15,
        assigned_doctor_or_station=payload.station or "Desk 1",
        status="Active"
    )
    db.add(item)

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Queue Token Created",
        actor_name="Triage Nurse",
        actor_role="Nurse",
        details=f"Generated token {token} for {payload.patientName} in {payload.queueType}",
        reference_id=queue_id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(item)
    return _format_queue_response(item)

@router.patch("/{queue_id}/stage", response_model=QueueItemResponse)
def update_queue_stage(
    queue_id: str,
    payload: QueueStageUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Lab Technician", "Admin")),
):
    item = db.query(QueueItem).filter(QueueItem.id == queue_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Queue item {queue_id} not found")

    old_stage = item.stage
    item.stage = payload.stage
    if payload.stage == "Completed":
        item.status = "Completed"
        item.estimated_wait_mins = 0
    elif payload.stage == "In Consultation":
        item.status = "Called"

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Queue Stage Change",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Queue token {item.token} transitioned stage from {old_stage} to {payload.stage}",
        reference_id=item.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(item)
    return _format_queue_response(item)

@router.post("/{queue_id}/action", response_model=QueueItemResponse)
def handle_queue_action(
    queue_id: str,
    payload: QueueActionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Lab Technician", "Admin")),
):
    item = db.query(QueueItem).filter(QueueItem.id == queue_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Queue item {queue_id} not found")

    if payload.action == "call_next":
        item.stage = "In Consultation"
        item.status = "Called"
    elif payload.action == "in_progress":
        item.stage = "In Consultation"
        item.status = "Active"
    elif payload.action == "complete":
        item.stage = "Completed"
        item.status = "Completed"
        item.estimated_wait_mins = 0
    elif payload.action == "cancel":
        item.stage = "Cancelled"
        item.status = "Cancelled"

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Queue Action",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Queue token {item.token} executed action '{payload.action}'",
        reference_id=item.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(item)
    return _format_queue_response(item)
