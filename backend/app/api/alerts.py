import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.alert import Alert
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.alert import (
    AlertResponse,
    AlertAcknowledgeRequest,
    AlertAssignRequest,
    AlertResolveRequest,
)

router = APIRouter(prefix="/alerts", tags=["Alerts"])

def _format_alert_response(alert: Alert) -> AlertResponse:
    return AlertResponse(
        id=alert.id,
        title=alert.title,
        message=alert.message,
        severity=alert.severity,
        category=alert.category,
        timestamp=alert.timestamp.strftime("%H:%M"),
        acknowledged=alert.acknowledged,
        acknowledgedBy=alert.acknowledged_by,
        resolved=alert.resolved,
        assignedRole=alert.assigned_role,
        targetLink=alert.target_link
    )

@router.get("", response_model=List[AlertResponse])
def list_alerts(
    severity: Optional[str] = Query(None),
    resolved: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Lab Technician", "Admin")),
):
    query = db.query(Alert)
    if severity:
        query = query.filter(Alert.severity == severity)
    if resolved is not None:
        query = query.filter(Alert.resolved == resolved)

    alerts = query.order_by(Alert.resolved.asc(), Alert.timestamp.desc()).all()
    return [_format_alert_response(a) for a in alerts]

@router.post("/{alert_id}/acknowledge", response_model=AlertResponse)
def acknowledge_alert(
    alert_id: str,
    payload: AlertAcknowledgeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Lab Technician", "Admin")),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Alert {alert_id} not found")

    alert.acknowledged = True
    alert.acknowledged_by = f"{payload.actorName} ({payload.actorRole})"

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Alert Acknowledged",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Alert '{alert.title}' acknowledged by {payload.actorName}",
        reference_id=alert.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(alert)
    return _format_alert_response(alert)

@router.post("/{alert_id}/assign", response_model=AlertResponse)
def assign_alert(
    alert_id: str,
    payload: AlertAssignRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Bed Manager", "Doctor", "Admin")),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Alert {alert_id} not found")

    alert.assigned_role = payload.assignedRole

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Alert Assigned",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Alert '{alert.title}' assigned to role '{payload.assignedRole}'",
        reference_id=alert.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(alert)
    return _format_alert_response(alert)

@router.post("/{alert_id}/resolve", response_model=AlertResponse)
def resolve_alert(
    alert_id: str,
    payload: AlertResolveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Bed Manager", "Doctor", "Admin")),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Alert {alert_id} not found")

    alert.resolved = True

    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow(),
        action_type="Alert Resolved",
        actor_name=payload.actorName,
        actor_role=payload.actorRole,
        details=f"Alert '{alert.title}' marked as resolved by {payload.actorName}. Note: {payload.note or 'Addressed'}",
        reference_id=alert.id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(alert)
    return _format_alert_response(alert)
