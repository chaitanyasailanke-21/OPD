"""
emergency.py — Emergency coordination API router.

Public endpoints (no auth):
  POST  /api/emergency/cases             — submit intake case (rate-limited by IP)
  GET   /api/emergency/track/{code}      — public status (no PII, no GPS)

Staff endpoints (auth-ready, currently open for demo):
  GET   /api/emergency/cases             — full case list
  PATCH /api/emergency/cases/{id}/confirm-severity
  POST  /api/emergency/cases/{id}/assign-ambulance
  POST  /api/emergency/cases/{id}/hold-bed
  POST  /api/emergency/cases/{id}/redirect   — creates PENDING transfer, never auto-confirmed
  PATCH /api/emergency/cases/{id}/status
  GET   /api/ambulances

Live updates:
  GET   /api/emergency/stream            — SSE feed for staff screens

Privacy:
  - Exact coordinates are NEVER returned to public callers.
  - A background task (started in main.py) calls purge_expired_locations()
    every 5 minutes to clear GPS data after location_purge_at.
  - Every staff mutation creates an AuditEvent.

Simulation (DEMO_MODE only):
  - A background task moves dispatched ambulances toward HOSPITAL_LAT/LNG
    every 4 seconds and broadcasts an SSE update.
"""

import asyncio
import json
import math
import time
import uuid
from collections import defaultdict
from datetime import datetime, timedelta
from typing import AsyncGenerator, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.core.security import require_role
from app.database import get_db
from app.models.audit import AuditEvent
from app.models.emergency import Ambulance, EmergencyCase
from app.models.transfer import PartnerHospital, TransferRequest
from app.models.user import User
from app.schemas.emergency import (
    AmbulanceResponse,
    AssignAmbulanceRequest,
    ConfirmSeverityRequest,
    EmergencyCaseCreate,
    EmergencyCaseCreateResponse,
    EmergencyCasePublicResponse,
    EmergencyCaseStaffResponse,
    HoldBedRequest,
    RedirectRequest,
    UpdateStatusRequest,
)

router = APIRouter(tags=["Emergency Coordination"])

# ── In-memory SSE subscriber registry ────────────────────────────────────────
# Maps subscriber_id → asyncio.Queue.  Cleaned up when client disconnects.
_sse_subscribers: dict[str, asyncio.Queue] = {}


def _broadcast(event_type: str, payload: dict) -> None:
    """Push a JSON event to all connected SSE clients (fire-and-forget)."""
    msg = {"event": event_type, "data": payload, "ts": datetime.utcnow().isoformat()}
    dead = []
    for sid, q in _sse_subscribers.items():
        try:
            q.put_nowait(msg)
        except asyncio.QueueFull:
            dead.append(sid)
    for sid in dead:
        _sse_subscribers.pop(sid, None)


# ── Simple in-process IP rate limiter ────────────────────────────────────────
# Maps IP → list of Unix timestamps for the sliding window.
_rate_buckets: dict[str, list] = defaultdict(list)


def _check_rate_limit(ip: str, limit: int = settings.EMERGENCY_RATE_LIMIT) -> bool:
    """Return True if the IP is within the rate limit (limit per 60 s)."""
    now = time.monotonic()
    window = 60.0
    bucket = _rate_buckets[ip]
    # Drop entries outside the window
    _rate_buckets[ip] = [t for t in bucket if now - t < window]
    if len(_rate_buckets[ip]) >= limit:
        return False
    _rate_buckets[ip].append(now)
    return True


# ── Helpers ───────────────────────────────────────────────────────────────────

def _tracking_code() -> str:
    """Generate a 5-char alphanumeric code like 'EM-4F8K2'."""
    code = uuid.uuid4().hex[:5].upper()
    return f"EM-{code}"


def _fmt_case_public(
    case: EmergencyCase, amb: Optional[Ambulance]
) -> EmergencyCasePublicResponse:
    eta = None
    if amb and amb.lat is not None and amb.lng is not None:
        # Rough haversine ETA at ~40 km/h in urban traffic
        dlat = settings.HOSPITAL_LAT - amb.lat
        dlng = settings.HOSPITAL_LNG - amb.lng
        dist_km = math.sqrt(dlat**2 + dlng**2) * 111
        eta = max(1, int(dist_km / 40 * 60))

    return EmergencyCasePublicResponse(
        tracking_code=case.tracking_code,
        status=case.status,
        self_severity=case.self_severity,
        confirmed_severity=case.confirmed_severity,
        ambulance_callsign=amb.callsign if amb else None,
        eta_minutes=eta,
        destination_hospital=case.destination_hospital,
        created_at=case.created_at.isoformat() + "Z",
    )


def _fmt_case_staff(case: EmergencyCase) -> EmergencyCaseStaffResponse:
    return EmergencyCaseStaffResponse(
        id=case.id,
        tracking_code=case.tracking_code,
        self_severity=case.self_severity,
        confirmed_severity=case.confirmed_severity,
        status=case.status,
        patient_name=case.patient_name,
        age=case.age,
        sex=case.sex,
        phone=case.phone,
        reporter_type=case.reporter_type,
        symptoms=case.get_symptoms(),
        conscious=case.conscious,
        breathing=case.breathing,
        address_text=case.address_text,
        location_consent=case.location_consent,
        assigned_ambulance_id=case.assigned_ambulance_id,
        assigned_bed_id=case.assigned_bed_id,
        destination_hospital=case.destination_hospital,
        created_at=case.created_at.isoformat() + "Z",
        updated_at=case.updated_at.isoformat() + "Z",
    )


def _fmt_ambulance(amb: Ambulance) -> AmbulanceResponse:
    return AmbulanceResponse(
        id=amb.id,
        callsign=amb.callsign,
        type=amb.type,
        status=amb.status,
        lat=amb.lat,
        lng=amb.lng,
        light_mode=amb.light_mode,
        assigned_case_id=amb.assigned_case_id,
        updated_at=amb.updated_at.isoformat() + "Z",
    )


def _audit(
    db: Session,
    action_type: str,
    actor_name: str,
    actor_role: str,
    details: str,
    reference_id: Optional[str] = None,
    patient_id: Optional[str] = None,
) -> None:
    db.add(AuditEvent(
        id=f"aud-em-{uuid.uuid4().hex[:10]}",
        timestamp=datetime.utcnow(),
        action_type=action_type,
        actor_name=actor_name,
        actor_role=actor_role,
        details=details,
        reference_id=reference_id,
        patient_id=patient_id,
    ))


# ── PUBLIC ENDPOINTS ──────────────────────────────────────────────────────────

@router.post(
    "/emergency/cases",
    response_model=EmergencyCaseCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit emergency intake case (public)",
)
def create_emergency_case(
    payload: EmergencyCaseCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    if not _check_rate_limit(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many emergency requests from this device. Please call 108 or the hospital directly.",
        )

    now = datetime.utcnow()
    purge_at = now + timedelta(hours=settings.LOCATION_PURGE_HOURS)

    # Combine chips + free text into a single symptoms list
    symptoms = list(payload.symptoms)
    if payload.custom_symptom and payload.custom_symptom.strip():
        symptoms.append(payload.custom_symptom.strip())

    case = EmergencyCase(
        id=f"em-{uuid.uuid4().hex[:12]}",
        tracking_code=_tracking_code(),
        self_severity=payload.self_severity,
        status="received",
        patient_name=payload.patient_name,
        age=payload.age,
        sex=payload.sex,
        phone=payload.phone,
        reporter_type=payload.reporter_type,
        conscious=payload.conscious,
        breathing=payload.breathing,
        location_consent=payload.location_consent,
        lat=payload.lat if payload.location_consent else None,
        lng=payload.lng if payload.location_consent else None,
        accuracy_m=payload.accuracy_m if payload.location_consent else None,
        address_text=payload.address_text,
        location_purge_at=purge_at if payload.location_consent else None,
        destination_hospital=settings.HOSPITAL_NAME,
        created_at=now,
        updated_at=now,
    )
    case.set_symptoms(symptoms)
    db.add(case)

    # Audit: system-generated record (no PII in details field)
    _audit(
        db,
        action_type="Emergency Case Created",
        actor_name="Public Portal",
        actor_role="System",
        details=(
            f"New emergency case {case.tracking_code} submitted. "
            f"Self-severity: {payload.self_severity}. "
            f"Location consent: {payload.location_consent}."
        ),
        reference_id=case.id,
    )

    db.commit()
    db.refresh(case)

    _broadcast("case_created", {
        "tracking_code": case.tracking_code,
        "status": case.status,
        "self_severity": case.self_severity,
    })

    return EmergencyCaseCreateResponse(
        tracking_code=case.tracking_code,
        status=case.status,
        message=(
            "Your emergency request has been received. "
            "Staff will review it immediately. "
            f"Your case code is {case.tracking_code}."
        ),
    )


@router.get(
    "/emergency/track/{code}",
    response_model=EmergencyCasePublicResponse,
    summary="Public status check — no PII, no exact location",
)
def track_emergency_case(code: str, db: Session = Depends(get_db)):
    case = db.query(EmergencyCase).filter(
        EmergencyCase.tracking_code == code.upper()
    ).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    amb = None
    if case.assigned_ambulance_id:
        amb = db.query(Ambulance).filter(
            Ambulance.id == case.assigned_ambulance_id
        ).first()

    return _fmt_case_public(case, amb)


# ── STAFF ENDPOINTS ───────────────────────────────────────────────────────────

@router.get(
    "/emergency/cases",
    response_model=List[EmergencyCaseStaffResponse],
    summary="[Staff] List all emergency cases",
)
def list_emergency_cases(
    status_filter: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    q = db.query(EmergencyCase)
    if status_filter:
        q = q.filter(EmergencyCase.status == status_filter)
    if severity:
        q = q.filter(EmergencyCase.self_severity == severity.upper())
    cases = q.order_by(EmergencyCase.created_at.desc()).all()
    return [_fmt_case_staff(c) for c in cases]


@router.patch(
    "/emergency/cases/{case_id}/confirm-severity",
    response_model=EmergencyCaseStaffResponse,
    summary="[Staff] Clinician confirms severity",
)
def confirm_severity(
    case_id: str,
    payload: ConfirmSeverityRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Doctor", "Nurse", "Admin")),
):
    case = db.query(EmergencyCase).filter(EmergencyCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    old = case.confirmed_severity
    case.confirmed_severity = payload.confirmed_severity
    case.updated_at = datetime.utcnow()
    if case.status == "received":
        case.status = "reviewing"

    _audit(
        db,
        "Emergency Severity Confirmed",
        payload.actor_name,
        payload.actor_role,
        (
            f"Case {case.tracking_code}: severity confirmed as "
            f"{payload.confirmed_severity} (self-reported: {case.self_severity}). "
            f"Previous confirmed: {old or 'none'}. "
            f"Notes: {payload.notes or 'none'}."
        ),
        reference_id=case_id,
    )
    db.commit()
    db.refresh(case)

    _broadcast("severity_confirmed", {
        "case_id": case.id,
        "tracking_code": case.tracking_code,
        "confirmed_severity": case.confirmed_severity,
        "status": case.status,
    })
    return _fmt_case_staff(case)


@router.post(
    "/emergency/cases/{case_id}/assign-ambulance",
    response_model=EmergencyCaseStaffResponse,
    summary="[Staff] Assign an ambulance to this case",
)
def assign_ambulance(
    case_id: str,
    payload: AssignAmbulanceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Admin")),
):
    case = db.query(EmergencyCase).filter(EmergencyCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    amb = db.query(Ambulance).filter(Ambulance.id == payload.ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found.")
    if amb.status not in ("Available",):
        raise HTTPException(
            status_code=400,
            detail=f"Ambulance {amb.callsign} is currently {amb.status} and cannot be assigned.",
        )

    # Determine light mode from effective severity
    sev = case.confirmed_severity or case.self_severity
    light_map = {"CRITICAL": "critical", "MODERATE": "moderate", "MILD": "mild"}

    now = datetime.utcnow()
    case.assigned_ambulance_id = amb.id
    case.status = "ambulance_assigned"
    case.updated_at = now

    amb.status = "Dispatched"
    amb.assigned_case_id = case.id
    amb.light_mode = light_map.get(sev, "moderate")
    amb.updated_at = now

    _audit(
        db,
        "Ambulance Assigned",
        payload.actor_name,
        payload.actor_role,
        f"Ambulance {amb.callsign} assigned to case {case.tracking_code}.",
        reference_id=case_id,
    )
    db.commit()
    db.refresh(case)

    _broadcast("ambulance_assigned", {
        "case_id": case.id,
        "tracking_code": case.tracking_code,
        "ambulance_callsign": amb.callsign,
        "status": case.status,
    })
    return _fmt_case_staff(case)


@router.post(
    "/emergency/cases/{case_id}/hold-bed",
    response_model=EmergencyCaseStaffResponse,
    summary="[Staff] Reserve a bed for the incoming patient",
)
def hold_bed(
    case_id: str,
    payload: HoldBedRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Bed Manager", "Nurse", "Doctor", "Admin")),
):
    case = db.query(EmergencyCase).filter(EmergencyCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    case.assigned_bed_id = payload.bed_id
    case.updated_at = datetime.utcnow()

    _audit(
        db,
        "Emergency Bed Hold",
        payload.actor_name,
        payload.actor_role,
        (
            f"Bed {payload.bed_id} reserved for incoming emergency "
            f"case {case.tracking_code}."
        ),
        reference_id=case_id,
    )
    db.commit()
    db.refresh(case)
    return _fmt_case_staff(case)


@router.post(
    "/emergency/cases/{case_id}/redirect",
    response_model=EmergencyCaseStaffResponse,
    summary="[Staff] Redirect to partner hospital — creates a PENDING transfer",
)
def redirect_case(
    case_id: str,
    payload: RedirectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Bed Manager", "Doctor", "Admin")),
):
    """
    Creates a TransferRequest with status 'Pending Review' using the existing
    transfer logic. NEVER auto-confirms — a clinician must authorise separately.
    """
    case = db.query(EmergencyCase).filter(EmergencyCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    # Validate partner hospital exists
    partner = db.query(PartnerHospital).filter(
        PartnerHospital.id == payload.target_hospital_id
    ).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Partner hospital not found.")

    now = datetime.utcnow()
    ref_no = f"TRF-EM-{uuid.uuid4().hex[:6].upper()}"
    transfer = TransferRequest(
        id=f"trf-em-{uuid.uuid4().hex[:10]}",
        reference_no=ref_no,
        patient_id=case.id,       # emergency case id as patient ref
        patient_name=case.patient_name,
        age=case.age or 0,
        origin_ward="Emergency Bay",
        target_hospital_id=payload.target_hospital_id,
        target_hospital_name=payload.target_hospital_name,
        required_care_level=payload.required_care_level,
        clinical_indication=payload.clinical_indication,
        urgency=payload.urgency,
        transport_mode=payload.transport_mode,
        status="Pending Review",   # intentionally never auto-confirmed
        created_at=now,
        updated_at=now,
    )
    transfer.set_required_equipment(payload.required_equipment)
    db.add(transfer)

    case.destination_hospital = payload.target_hospital_name
    case.updated_at = now

    _audit(
        db,
        "Emergency Redirect",
        payload.actor_name,
        payload.actor_role,
        (
            f"Case {case.tracking_code} redirected to "
            f"{payload.target_hospital_name} (transfer {ref_no}). "
            f"Status: Pending Review — awaiting clinician authorisation."
        ),
        reference_id=case_id,
    )

    _audit(
        db,
        "Transfer Request",
        payload.actor_name,
        payload.actor_role,
        f"Transfer {ref_no} created for emergency case {case.tracking_code}.",
        reference_id=transfer.id,
    )

    db.commit()
    db.refresh(case)

    _broadcast("case_redirected", {
        "case_id": case.id,
        "tracking_code": case.tracking_code,
        "destination": payload.target_hospital_name,
        "transfer_ref": ref_no,
        "transfer_status": "Pending Review",
    })
    return _fmt_case_staff(case)


@router.patch(
    "/emergency/cases/{case_id}/status",
    response_model=EmergencyCaseStaffResponse,
    summary="[Staff] Update case status",
)
def update_case_status(
    case_id: str,
    payload: UpdateStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Admin")),
):
    case = db.query(EmergencyCase).filter(EmergencyCase.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    old_status = case.status
    case.status = payload.status
    case.updated_at = datetime.utcnow()

    # When ambulance arrives or case closes, free the ambulance
    if payload.status in ("arrived", "closed") and case.assigned_ambulance_id:
        amb = db.query(Ambulance).filter(
            Ambulance.id == case.assigned_ambulance_id
        ).first()
        if amb:
            amb.status = "Available" if payload.status == "closed" else "Arrived"
            amb.light_mode = "off"
            amb.updated_at = datetime.utcnow()

    _audit(
        db,
        "Emergency Status Updated",
        payload.actor_name,
        payload.actor_role,
        (
            f"Case {case.tracking_code} status changed: "
            f"{old_status} → {payload.status}. "
            f"Notes: {payload.notes or 'none'}."
        ),
        reference_id=case_id,
    )
    db.commit()
    db.refresh(case)

    _broadcast("status_updated", {
        "case_id": case.id,
        "tracking_code": case.tracking_code,
        "status": case.status,
    })
    return _fmt_case_staff(case)


@router.get(
    "/ambulances",
    response_model=List[AmbulanceResponse],
    summary="[Staff] List all ambulances with current positions",
)
def list_ambulances(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    ambs = db.query(Ambulance).order_by(Ambulance.callsign.asc()).all()
    return [_fmt_ambulance(a) for a in ambs]


# ── SSE STREAM ────────────────────────────────────────────────────────────────

@router.get(
    "/emergency/stream",
    summary="Server-Sent Events — real-time updates for staff screens",
    response_class=StreamingResponse,
)
async def emergency_stream(
    request: Request,
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    """
    Clients connect once; the server pushes JSON events as they happen.
    Event shape: data: {"event": "...", "data": {...}, "ts": "..."}
    """
    sid = uuid.uuid4().hex
    q: asyncio.Queue = asyncio.Queue(maxsize=64)
    _sse_subscribers[sid] = q

    # Send a heartbeat immediately so the client knows the connection is live
    async def generate() -> AsyncGenerator[str, None]:
        try:
            yield f"data: {json.dumps({'event': 'connected', 'sid': sid})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield f"data: {json.dumps(msg)}\n\n"
                except asyncio.TimeoutError:
                    # Send a keepalive comment so proxies don't close the connection
                    yield ": keepalive\n\n"
        finally:
            _sse_subscribers.pop(sid, None)

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ── BACKGROUND TASKS ──────────────────────────────────────────────────────────

def _step_toward(current: float, target: float, step: float) -> float:
    """Move current toward target by at most step."""
    diff = target - current
    if abs(diff) <= step:
        return target
    return current + math.copysign(step, diff)


async def ambulance_simulation_task() -> None:
    """
    Demo background task: moves dispatched ambulances toward the hospital every
    4 seconds and pushes SSE updates. Runs only when DEMO_MODE is True.
    """
    if not settings.DEMO_MODE:
        return

    from app.database import SessionLocal  # local import to avoid circular deps

    STEP_DEG = 0.001   # ~111 m per step — slow enough to be visible in demo

    while True:
        await asyncio.sleep(4)
        try:
            db = SessionLocal()
            ambs = db.query(Ambulance).filter(
                Ambulance.status.in_(["Dispatched", "EnRoute"]),
                Ambulance.lat.isnot(None),
                Ambulance.lng.isnot(None),
            ).all()

            for amb in ambs:
                new_lat = _step_toward(amb.lat, settings.HOSPITAL_LAT, STEP_DEG)
                new_lng = _step_toward(amb.lng, settings.HOSPITAL_LNG, STEP_DEG)
                arrived = (new_lat == settings.HOSPITAL_LAT and
                           new_lng == settings.HOSPITAL_LNG)

                amb.lat = new_lat
                amb.lng = new_lng
                amb.status = "Arrived" if arrived else "EnRoute"
                if arrived:
                    amb.light_mode = "off"
                amb.updated_at = datetime.utcnow()

                # Update linked case
                if amb.assigned_case_id:
                    case = db.query(EmergencyCase).filter(
                        EmergencyCase.id == amb.assigned_case_id
                    ).first()
                    if case and case.status not in ("arrived", "closed"):
                        case.status = "arrived" if arrived else "on_the_way"
                        case.updated_at = datetime.utcnow()

                # ETA estimate
                dlat = settings.HOSPITAL_LAT - new_lat
                dlng = settings.HOSPITAL_LNG - new_lng
                dist_km = math.sqrt(dlat**2 + dlng**2) * 111
                eta = max(0, int(dist_km / 40 * 60))

                _broadcast("ambulance_moved", {
                    "ambulance_id": amb.id,
                    "callsign": amb.callsign,
                    "lat": new_lat,
                    "lng": new_lng,
                    "status": amb.status,
                    "eta_minutes": eta,
                })

            db.commit()
        except Exception as exc:
            print(f"[simulation] error: {exc}")
        finally:
            db.close()


async def location_purge_task() -> None:
    """
    Privacy background task: clears exact GPS coordinates from EmergencyCase
    rows whose location_purge_at timestamp has passed.
    Runs every 5 minutes.
    """
    from app.database import SessionLocal

    while True:
        await asyncio.sleep(300)   # 5 minutes
        try:
            db = SessionLocal()
            now = datetime.utcnow()
            expired = db.query(EmergencyCase).filter(
                EmergencyCase.location_purge_at <= now,
                EmergencyCase.lat.isnot(None),
            ).all()

            for case in expired:
                case.lat = None
                case.lng = None
                case.accuracy_m = None
                case.location_purge_at = None   # mark as purged

            if expired:
                db.commit()
                print(f"[privacy] Purged location data from {len(expired)} case(s).")
        except Exception as exc:
            print(f"[purge] error: {exc}")
        finally:
            db.close()


# Public entry points called by main.py on startup
async def start_background_tasks() -> None:
    asyncio.create_task(ambulance_simulation_task())
    asyncio.create_task(location_purge_task())
