import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.core.security import require_role
from app.models.patient import Patient, Encounter, VitalSigns
from app.models.triage import TriageAssessment
from app.models.audit import AuditEvent
from app.models.user import User
from app.schemas.patient import (
    PatientCreateRequest,
    PatientResponse,
    VitalSignsSchema,
    PatientJourneyEventSchema,
)

router = APIRouter(prefix="/patients", tags=["Patients"])

def _format_patient_response(patient: Patient, encounter: Optional[Encounter] = None) -> PatientResponse:
    enc = encounter or (patient.encounters[0] if patient.encounters else None)
    
    # Retrieve vitals
    vitals_data = VitalSignsSchema(
        heartRate=75,
        bloodPressureSys=120,
        bloodPressureDia=80,
        spO2=98,
        respiratoryRate=16,
        temperatureC=36.8,
        gcs=15
    )
    if enc and enc.vitals:
        latest_vital = enc.vitals[-1]
        vitals_data = VitalSignsSchema(
            heartRate=latest_vital.heart_rate,
            bloodPressureSys=latest_vital.blood_pressure_sys,
            bloodPressureDia=latest_vital.blood_pressure_dia,
            spO2=latest_vital.spO2 if hasattr(latest_vital, 'spO2') else latest_vital.spo2,
            respiratoryRate=latest_vital.respiratory_rate,
            temperatureC=latest_vital.temperature_c,
            gcs=latest_vital.gcs
        )

    # Review status
    triage_notes = None
    review_status = "Pending Review"
    override_reason = None
    reviewed_by = None
    reviewed_at = None

    if enc and enc.triage_assessments:
        latest_triage = enc.triage_assessments[-1]
        triage_notes = latest_triage.explainability_notes
        review_status = latest_triage.clinician_review_status
        override_reason = latest_triage.clinician_override_reason
        reviewed_by = latest_triage.reviewed_by
        reviewed_at = latest_triage.reviewed_at.isoformat() + "Z" if latest_triage.reviewed_at else None

    # Journey
    journey_events = []
    if enc:
        raw_events = enc.get_journey()
        for evt in raw_events:
            journey_events.append(PatientJourneyEventSchema(
                id=evt.get("id", str(uuid.uuid4())),
                timestamp=evt.get("timestamp", datetime.utcnow().isoformat() + "Z"),
                stage=evt.get("stage", "Arrival"),
                location=evt.get("location", enc.department),
                performer=evt.get("performer", "Triage Staff"),
                notes=evt.get("notes", ""),
                completed=evt.get("completed", True)
            ))

    return PatientResponse(
        id=patient.id,
        mrn=patient.mrn,
        name=patient.name,
        age=patient.age,
        gender=patient.gender,
        department=enc.department if enc else "Emergency",
        arrivalTime=enc.arrival_time.isoformat() + "Z" if enc else patient.created_at.isoformat() + "Z",
        chiefComplaint=enc.chief_complaint if enc else "Routine evaluation",
        vitals=vitals_data,
        acuityPriority=enc.acuity_priority if enc else 3,
        status=enc.status if enc else "Waiting Triage",
        assignedBedId=enc.assigned_bed_id if enc else None,
        attendingStaff=enc.attending_staff if enc else None,
        triageNotes=triage_notes,
        clinicianReviewStatus=review_status,
        clinicianOverrideReason=override_reason,
        reviewedBy=reviewed_by,
        reviewedAt=reviewed_at,
        journey=journey_events,
        abhaId=patient.abha_id
    )

@router.get("", response_model=List[PatientResponse])
def list_patients(
    department: Optional[str] = Query(None, description="Filter by department"),
    status: Optional[str] = Query(None, description="Filter by encounter status"),
    search: Optional[str] = Query(None, description="Search by name, MRN, or ABHA"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    query = db.query(Patient)

    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (Patient.name.ilike(search_pattern)) |
            (Patient.mrn.ilike(search_pattern)) |
            (Patient.abha_id.ilike(search_pattern))
        )

    patients = query.order_by(Patient.created_at.desc()).all()

    results = []
    for p in patients:
        enc = p.encounters[0] if p.encounters else None
        if department and enc and enc.department != department:
            continue
        if status and enc and enc.status != status:
            continue
        results.append(_format_patient_response(p, enc))

    return results

@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Bed Manager", "Admin")),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Patient {patient_id} not found")
    return _format_patient_response(patient)

@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Emergency Desk", "Doctor", "Nurse", "Admin")),
):
    patient_id = f"p-{uuid.uuid4().hex[:8]}"
    mrn = f"MRN-2026-{uuid.uuid4().hex[:4].upper()}"
    encounter_id = f"enc-{uuid.uuid4().hex[:8]}"
    now = datetime.utcnow()

    new_patient = Patient(
        id=patient_id,
        mrn=mrn,
        name=payload.name,
        age=payload.age,
        gender=payload.gender,
        abha_id=payload.abhaId,
        created_at=now
    )
    db.add(new_patient)

    # Initial Journey event
    journey = [
        {
            "id": f"j-{uuid.uuid4().hex[:6]}",
            "timestamp": now.strftime("%H:%M"),
            "stage": "Arrival",
            "location": f"{payload.department} Reception",
            "performer": "Triage Nurse",
            "notes": f"Walk-in presentation with complaint: {payload.chiefComplaint}",
            "completed": True
        },
        {
            "id": f"j-{uuid.uuid4().hex[:6]}",
            "timestamp": now.strftime("%H:%M"),
            "stage": "Triage",
            "location": "Triage Desk 1",
            "performer": "Triage Nurse",
            "notes": "Vitals recorded; pending clinician priority confirmation.",
            "completed": True
        }
    ]

    new_encounter = Encounter(
        id=encounter_id,
        patient_id=patient_id,
        department=payload.department,
        arrival_time=now,
        chief_complaint=payload.chiefComplaint,
        status="Triaged",
        acuity_priority=3, # Standard baseline before clinician review
        attending_staff="Triage Team",
        created_at=now
    )
    new_encounter.set_journey(journey)
    db.add(new_encounter)

    new_vitals = VitalSigns(
        encounter_id=encounter_id,
        heart_rate=payload.vitals.heartRate,
        blood_pressure_sys=payload.vitals.bloodPressureSys,
        blood_pressure_dia=payload.vitals.bloodPressureDia,
        spo2=payload.vitals.spO2,
        respiratory_rate=payload.vitals.respiratoryRate,
        temperature_c=payload.vitals.temperatureC,
        gcs=payload.vitals.gcs,
        recorded_at=now
    )
    db.add(new_vitals)

    # Audit log entry
    audit_log = AuditEvent(
        id=f"aud-{uuid.uuid4().hex[:8]}",
        timestamp=now,
        action_type="Patient Intake",
        actor_name=current_user.name,
        actor_role=current_user.role,
        details=f"Registered synthetic intake for {payload.name} ({mrn}) in {payload.department}",
        patient_id=patient_id,
        reference_id=encounter_id
    )
    db.add(audit_log)

    db.commit()
    db.refresh(new_patient)

    return _format_patient_response(new_patient, new_encounter)
