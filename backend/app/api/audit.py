import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.audit import AuditEventCreate, AuditEventResponse

router = APIRouter(prefix="/audit-logs", tags=["Audit Log"])

def _format_audit_response(item: AuditEvent) -> AuditEventResponse:
    return AuditEventResponse(
        id=item.id,
        timestamp=item.timestamp.isoformat() + "Z",
        actionType=item.action_type,
        actorName=item.actor_name,
        actorRole=item.actor_role,
        details=item.details,
        patientId=item.patient_id,
        referenceId=item.reference_id
    )

@router.get("", response_model=List[AuditEventResponse])
def list_audit_logs(
    action_type: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Admin")),
):
    query = db.query(AuditEvent)
    if action_type:
        query = query.filter(AuditEvent.action_type == action_type)

    logs = query.order_by(AuditEvent.timestamp.desc()).limit(limit).all()
    return [_format_audit_response(l) for l in logs]

@router.post("", response_model=AuditEventResponse, status_code=status.HTTP_201_CREATED)
def create_audit_log(
    payload: AuditEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Lab Technician", "Admin")),
):
    event = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type=payload.actionType,
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=payload.details,
        patient_id=payload.patientId,
        reference_id=payload.referenceId
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return _format_audit_response(event)
