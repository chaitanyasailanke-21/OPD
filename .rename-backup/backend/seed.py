import os
import sys
from datetime import datetime, timedelta

# Add backend directory to sys.path so app modules can be imported
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.config import settings
from app.core.security import DEMO_STAFF_ACCOUNTS, hash_password
from app.database import engine, SessionLocal, Base
from app.models.patient import Patient, Encounter, VitalSigns
from app.models.triage import TriageAssessment
from app.models.bed import Ward, Bed, BedStatusEvent
from app.models.queue import QueueItem
from app.models.lab import LabOrder
from app.models.transfer import PartnerHospital, TransferRequest
from app.models.alert import Alert
from app.models.audit import AuditEvent
from app.models.inflow import HourlyInflow
from app.models.emergency import Ambulance, EmergencyCase
from app.models.user import User

def seed_database():
    print("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        print("Clearing existing records...")
        db.query(AuditEvent).delete()
        db.query(Alert).delete()
        db.query(TransferRequest).delete()
        db.query(PartnerHospital).delete()
        db.query(LabOrder).delete()
        db.query(QueueItem).delete()
        db.query(BedStatusEvent).delete()
        db.query(Bed).delete()
        db.query(Ward).delete()
        db.query(TriageAssessment).delete()
        db.query(VitalSigns).delete()
        db.query(Encounter).delete()
        db.query(Patient).delete()
        db.query(HourlyInflow).delete()
        db.query(EmergencyCase).delete()
        db.query(Ambulance).delete()
        db.query(User).delete()
        db.commit()

        if settings.DEMO_MODE:
            print("Seeding Demo Staff Accounts (DEMO_MODE=True)...")
            for acct in DEMO_STAFF_ACCOUNTS:
                db.add(User(
                    id=acct["id"],
                    name=acct["name"],
                    email=acct["email"].lower(),
                    password_hash=hash_password(acct["password"]),
                    role=acct["role"],
                    active=True,
                    failed_attempts=0,
                    locked_until=None,
                ))
            db.commit()
        else:
            print("DEMO_MODE is False — skipping demo staff user seeding.")

        print("Seeding Wards and Beds...")
        wards_data = [
            {"id": "w-ed", "name": "Emergency Bay", "care_level": "ICU", "specialty": "Trauma & Resuscitation"},
            {"id": "w-micu", "name": "Medical ICU", "care_level": "ICU", "specialty": "Critical Care Medicine"},
            {"id": "w-sicu", "name": "Surgical ICU", "care_level": "ICU", "specialty": "Post-Op Surgery"},
            {"id": "w-med", "name": "Ward A (Medical)", "care_level": "General Medical", "specialty": "Internal Medicine"},
            {"id": "w-surg", "name": "Ward B (Surgical)", "care_level": "Surgical", "specialty": "General Surgery"},
            {"id": "w-sdu", "name": "Step-Down Unit", "care_level": "Step-Down", "specialty": "Sub-acute Step Down"},
            {"id": "w-iso", "name": "Isolation Ward", "care_level": "Isolation", "specialty": "Infectious Disease"},
        ]
        for w in wards_data:
            db.add(Ward(id=w["id"], name=w["name"], care_level=w["care_level"], specialty=w["specialty"]))
        db.commit()

        beds_data = [
            {"id": "b-ed-01", "code": "ED-BAY-01", "ward_id": "w-ed", "care_level": "ICU", "specialty": "Resuscitation / Trauma", "equip": ["Ventilator", "Telemetry Monitor", "Defibrillator"], "status": "Occupied", "patient_name": "Rajesh Varma (MRN-881)"},
            {"id": "b-ed-02", "code": "ED-BAY-02", "ward_id": "w-ed", "care_level": "ICU", "specialty": "Resuscitation", "equip": ["Ventilator", "Telemetry Monitor"], "status": "Available"},
            {"id": "b-ed-03", "code": "ED-BAY-03", "ward_id": "w-ed", "care_level": "HDU", "specialty": "Acute Observation", "equip": ["Telemetry Monitor", "Infusion Pumps"], "status": "Occupied", "patient_name": "Pooja Reddy (MRN-884)"},
            {"id": "b-ed-04", "code": "ED-BAY-04", "ward_id": "w-ed", "care_level": "HDU", "specialty": "Acute Observation", "equip": ["Telemetry Monitor"], "status": "Cleaning", "cleaning": 12},
            {"id": "b-ed-05", "code": "ED-BAY-05", "ward_id": "w-ed", "care_level": "General Medical", "specialty": "Rapid Triage", "equip": ["Oxygen Concentrator"], "status": "Available"},
            {"id": "b-ed-06", "code": "ED-BAY-06", "ward_id": "w-ed", "care_level": "General Medical", "specialty": "Rapid Triage", "equip": ["Oxygen Concentrator"], "status": "Occupied", "patient_name": "Suresh Rao (MRN-890)"},

            {"id": "b-icu-01", "code": "MICU-01", "ward_id": "w-micu", "care_level": "ICU", "specialty": "Cardiology / STEMI", "equip": ["Ventilator", "Telemetry Monitor", "Infusion Pumps", "Defibrillator"], "status": "Occupied", "patient_name": "Mohammad Ali (MRN-872)"},
            {"id": "b-icu-02", "code": "MICU-02", "ward_id": "w-micu", "care_level": "ICU", "specialty": "Sepsis & Shock", "equip": ["Ventilator", "Telemetry Monitor", "Dialysis Machine", "Infusion Pumps"], "status": "Occupied", "patient_name": "Ananya Deshmukh (MRN-877)"},
            {"id": "b-icu-03", "code": "MICU-03", "ward_id": "w-micu", "care_level": "ICU", "specialty": "Pulmonology / ARDS", "equip": ["Ventilator", "BiPAP / CPAP", "Telemetry Monitor"], "status": "Available"},
            {"id": "b-icu-04", "code": "MICU-04", "ward_id": "w-micu", "care_level": "ICU", "specialty": "Cardiology", "equip": ["Ventilator", "Telemetry Monitor", "Infusion Pumps"], "status": "Reserved", "patient_name": "Reserved: Cath Lab Inflow"},
            {"id": "b-icu-05", "code": "MICU-05", "ward_id": "w-micu", "care_level": "ICU", "specialty": "Nephrology Critical", "equip": ["Ventilator", "Dialysis Machine", "Telemetry Monitor"], "status": "Cleaning", "cleaning": 8},
            {"id": "b-icu-06", "code": "MICU-06", "ward_id": "w-micu", "care_level": "ICU", "specialty": "General Critical", "equip": ["Ventilator", "Telemetry Monitor"], "status": "Occupied", "patient_name": "Kavita Nayak (MRN-869)"},

            {"id": "b-sicu-01", "code": "SICU-01", "ward_id": "w-sicu", "care_level": "ICU", "specialty": "Post-Op Cardiothoracic", "equip": ["Ventilator", "Telemetry Monitor", "Defibrillator"], "status": "Occupied", "patient_name": "Balu Goud (MRN-865)"},
            {"id": "b-sicu-02", "code": "SICU-02", "ward_id": "w-sicu", "care_level": "ICU", "specialty": "Neurotrauma", "equip": ["Ventilator", "Telemetry Monitor", "Infusion Pumps"], "status": "Occupied", "patient_name": "Arjun Sen (MRN-868)"},
            {"id": "b-sicu-03", "code": "SICU-03", "ward_id": "w-sicu", "care_level": "ICU", "specialty": "Polytrauma", "equip": ["Ventilator", "Telemetry Monitor"], "status": "Available"},

            {"id": "b-med-01", "code": "MED-A-101", "ward_id": "w-med", "care_level": "General Medical", "specialty": "Internal Medicine", "equip": ["Oxygen Concentrator"], "status": "Occupied", "patient_name": "Venkatesh Rao (MRN-845)"},
            {"id": "b-med-02", "code": "MED-A-102", "ward_id": "w-med", "care_level": "General Medical", "specialty": "Gastroenterology", "equip": ["Oxygen Concentrator"], "status": "Available"},
            {"id": "b-med-03", "code": "MED-A-103", "ward_id": "w-med", "care_level": "General Medical", "specialty": "Endocrinology", "equip": ["Infusion Pumps"], "status": "Occupied", "patient_name": "Lakshmi Bai (MRN-849)"},
            {"id": "b-med-06", "code": "MED-A-106", "ward_id": "w-med", "care_level": "General Medical", "specialty": "Internal Medicine", "equip": ["Oxygen Concentrator"], "status": "Unknown/Stale", "stale": True},

            {"id": "b-surg-01", "code": "SURG-B-201", "ward_id": "w-surg", "care_level": "Surgical", "specialty": "General Surgery", "equip": ["Infusion Pumps"], "status": "Occupied", "patient_name": "Manjula K (MRN-859)"},
            {"id": "b-surg-03", "code": "SURG-B-203", "ward_id": "w-surg", "care_level": "Surgical", "specialty": "Urology Post-Op", "equip": ["Infusion Pumps"], "status": "Available"},

            {"id": "b-sdu-01", "code": "SDU-301", "ward_id": "w-sdu", "care_level": "Step-Down", "specialty": "Post-ICU Weaning", "equip": ["Telemetry Monitor", "Oxygen Concentrator"], "status": "Occupied", "patient_name": "Sunil Jadhav (MRN-842)"},
            {"id": "b-sdu-02", "code": "SDU-302", "ward_id": "w-sdu", "care_level": "Step-Down", "specialty": "Cardiac Step-Down", "equip": ["Telemetry Monitor", "Infusion Pumps"], "status": "Available"},

            {"id": "b-iso-01", "code": "ISO-NEG-01", "ward_id": "w-iso", "care_level": "Isolation", "specialty": "Airborne Infection", "equip": ["Negative Pressure", "Ventilator", "Telemetry Monitor"], "status": "Occupied", "patient_name": "Harish Mehta (MRN-838)"},
            {"id": "b-iso-03", "code": "ISO-NEG-03", "ward_id": "w-iso", "care_level": "Isolation", "specialty": "Multi-Drug Resistant (MDR)", "equip": ["Negative Pressure", "Infusion Pumps"], "status": "Available"},
        ]
        for b in beds_data:
            bed = Bed(
                id=b["id"],
                code=b["code"],
                ward_id=b["ward_id"],
                care_level=b["care_level"],
                specialty=b["specialty"],
                status=b["status"],
                assigned_patient_name=b.get("patient_name"),
                cleaning_progress_minutes=b.get("cleaning", 0),
                stale_feed_alert=b.get("stale", False),
                last_updated=datetime.utcnow()
            )
            bed.set_equipment(b.get("equip", []))
            db.add(bed)
        db.commit()

        print("Seeding Partner Hospitals...")
        partners_data = [
            {
                "id": "ph-1", "name": "Demo Partner Hospital A", "short_code": "DPH-A", "loc": "Kompally Hub, North Sector",
                "dist": 6.2, "travel": 16, "fresh": 3, "beds": 340, "avail": 24, "icu_tot": 38, "icu_av": 5,
                "specs": ["Cardiology", "Cath Lab", "Emergency Trauma", "Neurology"],
                "caps": ["Ventilator", "Telemetry Monitor", "Dialysis Machine", "BiPAP / CPAP"],
                "accepting": True, "contact": "+91 (040) 555-0192"
            },
            {
                "id": "ph-2", "name": "Sunshine Care Centre", "short_code": "SUN-SEC", "loc": "Secunderabad Metro Corridor",
                "dist": 9.8, "travel": 24, "fresh": 7, "beds": 220, "avail": 31, "icu_tot": 24, "icu_av": 6,
                "specs": ["General Surgery", "Orthopedics", "Internal Medicine", "Rehabilitation"],
                "caps": ["Ventilator", "Infusion Pumps", "Telemetry Monitor"],
                "accepting": True, "contact": "+91 (040) 555-0248"
            },
            {
                "id": "ph-3", "name": "St. Jude Medical Institute", "short_code": "SJM-BAN", "loc": "Banjara Hills Medical Enclave",
                "dist": 14.5, "travel": 35, "fresh": 12, "beds": 460, "avail": 12, "icu_tot": 54, "icu_av": 2,
                "specs": ["Pediatric ICU", "Oncology", "Organ Transplant", "Cardiac Surgery"],
                "caps": ["Ventilator", "Dialysis Machine", "Negative Pressure", "Defibrillator", "BiPAP / CPAP"],
                "accepting": False, "contact": "+91 (040) 555-0377"
            },
            {
                "id": "ph-4", "name": "Lotus Regional Trauma & Critical Care", "short_code": "LOT-GAC", "loc": "Gachibowli Outer Ring Corridor",
                "dist": 18.2, "travel": 42, "fresh": 4, "beds": 290, "avail": 26, "icu_tot": 40, "icu_av": 8,
                "specs": ["Trauma Resuscitation", "Neurosurgery", "Burn Critical Care", "Toxicology"],
                "caps": ["Ventilator", "Negative Pressure", "Telemetry Monitor", "Dialysis Machine"],
                "accepting": True, "contact": "+91 (040) 555-0481"
            },
            {
                "id": "ph-5", "name": "Demo Partner Hospital E", "short_code": "DPH-E", "loc": "Begumpet Central Junction",
                "dist": 11.0, "travel": 27, "fresh": 38, "beds": 410, "avail": 19, "icu_tot": 46, "icu_av": 3,
                "specs": ["Pulmonology", "Infectious Disease", "Gastroenterology", "Vascular"],
                "caps": ["Ventilator", "Negative Pressure", "BiPAP / CPAP", "Oxygen Concentrator"],
                "accepting": True, "contact": "+91 (040) 555-0599"
            }
        ]
        for p in partners_data:
            partner = PartnerHospital(
                id=p["id"], name=p["name"], short_code=p["short_code"], location=p["loc"],
                distance_km=p["dist"], estimated_travel_mins=p["travel"], data_freshness_mins=p["fresh"],
                total_beds=p["beds"], available_beds=p["avail"], icu_total=p["icu_tot"], icu_available=p["icu_av"],
                accepting_transfers=p["accepting"], contact_emergency=p["contact"]
            )
            partner.set_specialties(p["specs"])
            partner.set_capabilities(p["caps"])
            db.add(partner)
        db.commit()

        print("Seeding Patients, Encounters, and Vitals...")
        patients_data = [
            {
                "id": "pt-881", "mrn": "MRN-2026-881", "name": "Rajesh Varma", "age": 58, "gender": "Male",
                "dept": "Emergency", "chief": "Acute retrosternal crushing chest pain radiating to left arm with diaphoresis",
                "vitals": {"hr": 112, "sys": 96, "dia": 64, "spo2": 91, "rr": 24, "temp": 36.9, "gcs": 15},
                "priority": 2, "status": "In Consultation", "bed": "b-ed-01", "doctor": "Dr. Vikram Malhotra (ED Senior Registrar)",
                "notes": "ECG demonstrates ST elevation in leads V2-V5. Emergent cardiology consult paged.",
                "review": "Clinician Confirmed", "reviewed_by": "Dr. Vikram Malhotra",
                "journey": [
                    {"id": "j1", "timestamp": "08:15", "stage": "Arrival", "location": "Ambulance Bay", "performer": "Triage Paramedic", "notes": "Ambulance transfer with ongoing chest pain", "completed": True},
                    {"id": "j2", "timestamp": "08:18", "stage": "Triage", "location": "Emergency Triage 1", "performer": "Staff Nurse Suma", "notes": "Advisory priority 2 confirmed by clinician", "completed": True},
                    {"id": "j3", "timestamp": "08:24", "stage": "Doctor Consultation", "location": "ED Resuscitation Bay 01", "performer": "Dr. Vikram Malhotra", "notes": "Immediate antiplatelet therapy started", "completed": True},
                    {"id": "j4", "timestamp": "08:30", "stage": "Lab Order", "location": "Stat Lab", "performer": "Stat Phlebotomy", "notes": "Stat Troponin-I and ABG drawn", "completed": True},
                    {"id": "j5", "timestamp": "08:48", "stage": "Lab Results", "location": "Lab Diagnostic", "performer": "Automated LIS", "notes": "Troponin-I elevated at 4.2 ng/mL (Critical)", "completed": True},
                ]
            },
            {
                "id": "pt-884", "mrn": "MRN-2026-884", "name": "Pooja Reddy", "age": 34, "gender": "Female",
                "dept": "Emergency", "chief": "Acute shortness of breath, audible wheezing, past history of brittle asthma",
                "vitals": {"hr": 118, "sys": 128, "dia": 78, "spo2": 89, "rr": 28, "temp": 37.2, "gcs": 15},
                "priority": 2, "status": "Awaiting Lab", "bed": "b-ed-03", "doctor": "Dr. Neha Patel",
                "notes": "Moderate intercostal retractions, continuous bronchodilator nebulisation initiated.",
                "review": "Clinician Confirmed", "reviewed_by": "Dr. Neha Patel",
                "journey": [
                    {"id": "j11", "timestamp": "08:32", "stage": "Arrival", "location": "Emergency Entrance", "performer": "Reception Desk", "notes": "Self-presentation in respiratory distress", "completed": True},
                    {"id": "j12", "timestamp": "08:35", "stage": "Triage", "location": "Triage Room 2", "performer": "Nurse Priya", "notes": "SpO2 89% on room air; supplemental O2 started", "completed": True},
                ]
            },
            {
                "id": "pt-889", "mrn": "MRN-2026-889", "name": "Karthik Narayanan", "age": 71, "gender": "Male",
                "dept": "Internal Medicine", "chief": "Fever (39.2°C) x 3 days, altered sensorium, chills and urinary incontinence",
                "vitals": {"hr": 126, "sys": 84, "dia": 52, "spo2": 93, "rr": 26, "temp": 39.2, "gcs": 13},
                "priority": 1, "status": "Awaiting Bed", "doctor": "Dr. Vikram Malhotra",
                "notes": "Severe sepsis protocol triggered. Fluid resuscitation in progress. Urgent ICU bed needed.",
                "review": "Clinician Confirmed", "reviewed_by": "Dr. Vikram Malhotra",
                "journey": [
                    {"id": "j21", "timestamp": "08:45", "stage": "Arrival", "location": "Emergency Bay", "performer": "Triage Nurse", "notes": "Lethargic with severe rigors", "completed": True},
                ]
            },
            {
                "id": "pt-890", "mrn": "MRN-2026-890", "name": "Suresh Rao", "age": 46, "gender": "Male",
                "dept": "Trauma", "chief": "Blunt trauma to right thorax following two-wheeler skid; localized tenderness",
                "vitals": {"hr": 98, "sys": 132, "dia": 82, "spo2": 96, "rr": 18, "temp": 36.7, "gcs": 15},
                "priority": 3, "status": "In Consultation", "bed": "b-ed-06", "doctor": "Dr. Arvind Swamy",
                "notes": "Chest radiography ordered. No paradoxical chest wall movement.",
                "review": "Clinician Confirmed", "reviewed_by": "Dr. Arvind Swamy",
                "journey": [
                    {"id": "j31", "timestamp": "08:55", "stage": "Arrival", "location": "ED Walk-in", "performer": "Security/Desk", "notes": "Walk-in with family support", "completed": True},
                ]
            },
            {
                "id": "pt-894", "mrn": "MRN-2026-894", "name": "Deepa Krishnan", "age": 29, "gender": "Female",
                "dept": "Outpatient", "chief": "Mild lower abdominal cramping and mild dysuria x 24 hours",
                "vitals": {"hr": 76, "sys": 118, "dia": 74, "spo2": 99, "rr": 14, "temp": 37.1, "gcs": 15},
                "priority": 4, "status": "Waiting Triage", "notes": "Vitals stable. Standard outpatient clinic queue.",
                "review": "Pending Review",
                "journey": [
                    {"id": "j41", "timestamp": "09:05", "stage": "Arrival", "location": "OPD Reception", "performer": "Front Desk", "notes": "Token generated OPD-104", "completed": True},
                ]
            },
            {
                "id": "pt-898", "mrn": "MRN-2026-898", "name": "Aditya Srinivas", "age": 8, "gender": "Male",
                "dept": "Pediatrics", "chief": "High-grade fever (39.5°C), lethargy, refuses oral feeds",
                "vitals": {"hr": 138, "sys": 98, "dia": 60, "spo2": 95, "rr": 32, "temp": 39.5, "gcs": 14},
                "priority": 2, "status": "Waiting Triage", "notes": "Pediatric rapid evaluation required. Advisory alert for high fever & elevated HR.",
                "review": "Pending Review",
                "journey": [
                    {"id": "j51", "timestamp": "09:12", "stage": "Arrival", "location": "Pediatric ED", "performer": "Triage Desk", "notes": "Presented by parents", "completed": True},
                ]
            }
        ]

        for p in patients_data:
            pt = Patient(
                id=p["id"], mrn=p["mrn"], name=p["name"], age=p["age"], gender=p["gender"],
                created_at=datetime.utcnow() - timedelta(minutes=45)
            )
            db.add(pt)

            enc = Encounter(
                id=f"enc-{p['id']}",
                patient_id=p["id"],
                department=p["dept"],
                arrival_time=datetime.utcnow() - timedelta(minutes=40),
                chief_complaint=p["chief"],
                status=p["status"],
                acuity_priority=p["priority"],
                assigned_bed_id=p.get("bed"),
                attending_staff=p.get("doctor"),
                created_at=datetime.utcnow() - timedelta(minutes=40)
            )
            enc.set_journey(p.get("journey", []))
            db.add(enc)

            v = p["vitals"]
            vit = VitalSigns(
                encounter_id=enc.id,
                heart_rate=v["hr"],
                blood_pressure_sys=v["sys"],
                blood_pressure_dia=v["dia"],
                spo2=v["spo2"],
                respiratory_rate=v["rr"],
                temperature_c=v["temp"],
                gcs=v.get("gcs", 15),
                recorded_at=datetime.utcnow() - timedelta(minutes=35)
            )
            db.add(vit)

            triage = TriageAssessment(
                id=f"trg-{p['id']}",
                encounter_id=enc.id,
                advisory_priority=p["priority"],
                final_priority=p["priority"],
                uncertainty_score=0.1,
                explainability_notes=p.get("notes"),
                clinician_review_status=p["review"],
                reviewed_by=p.get("reviewed_by"),
                reviewed_at=datetime.utcnow() - timedelta(minutes=30) if p.get("reviewed_by") else None
            )
            db.add(triage)
        db.commit()

        print("Seeding Queues...")
        queues_data = [
            {"id": "q-opd-01", "tok": "OPD-101", "type": "OPD", "pt_id": "pt-894", "pt_name": "Deepa Krishnan", "prio": 4, "stage": "Waiting Call", "wait": 14, "doc": "Room 3 — Dr. Archana Rao", "stat": "Active"},
            {"id": "q-opd-02", "tok": "OPD-102", "type": "OPD", "pt_id": "pt-895", "pt_name": "Maheshwari B", "prio": 4, "stage": "Waiting Call", "wait": 22, "doc": "Room 3 — Dr. Archana Rao", "stat": "Active"},
            {"id": "q-opd-03", "tok": "OPD-103", "type": "OPD", "pt_id": "pt-896", "pt_name": "Farhan Akhtar", "prio": 5, "stage": "Waiting Call", "wait": 35, "doc": "Room 4 — Dr. S. K. Gupta", "stat": "Active"},
            {"id": "q-opd-04", "tok": "OPD-100", "type": "OPD", "pt_id": "pt-892", "pt_name": "Nagesh Bandari", "prio": 4, "stage": "In Consultation", "wait": 0, "doc": "Room 3 — Dr. Archana Rao", "stat": "Called"},

            {"id": "q-ipd-01", "tok": "ADM-011", "type": "IPD Admission", "pt_id": "pt-889", "pt_name": "Karthik Narayanan (Sepsis)", "prio": 1, "stage": "Awaiting Bed", "wait": 8, "doc": "Medical ICU Bay", "stat": "Fast-Track"},
            {"id": "q-ipd-02", "tok": "ADM-012", "type": "IPD Admission", "pt_id": "pt-881", "pt_name": "Rajesh Varma (STEMI)", "prio": 2, "stage": "Awaiting Bed", "wait": 12, "doc": "Cath Lab Post-Procedure Bed", "stat": "Active"},

            {"id": "q-lab-01", "tok": "LAB-201", "type": "Diagnostic Lab", "pt_id": "pt-884", "pt_name": "Pooja Reddy (ABG Analysis)", "prio": 2, "stage": "Under Investigation", "wait": 6, "doc": "Analyzer Station 2", "stat": "Fast-Track"},
            {"id": "q-lab-02", "tok": "LAB-202", "type": "Diagnostic Lab", "pt_id": "pt-889", "pt_name": "Karthik Narayanan (Blood Cultures)", "prio": 1, "stage": "Waiting Call", "wait": 10, "doc": "Microbiology Bench", "stat": "Active"},
        ]
        for q in queues_data:
            item = QueueItem(
                id=q["id"], token=q["tok"], queue_type=q["type"], patient_id=q["pt_id"],
                patient_name=q["pt_name"], priority=q["prio"], arrival_time=datetime.utcnow() - timedelta(minutes=30),
                stage=q["stage"], estimated_wait_mins=q["wait"], assigned_doctor_or_station=q["doc"], status=q["stat"]
            )
            db.add(item)
        db.commit()

        print("Seeding Lab Orders...")
        labs_data = [
            {"id": "ls-01", "code": "SMP-901", "pt_id": "pt-881", "pt_name": "Rajesh Varma", "test": "Troponin-I (Cardiac)", "stage": "Reporting", "prio": "Stat / Emergency", "elapsed": 42, "target": 45, "bottleneck": False, "notes": "Critical elevation verified on secondary run."},
            {"id": "ls-02", "code": "SMP-902", "pt_id": "pt-884", "pt_name": "Pooja Reddy", "test": "Arterial Blood Gas (ABG)", "stage": "Processing", "prio": "Stat / Emergency", "elapsed": 18, "target": 20, "bottleneck": False, "notes": "Calibrating electrode cartridge."},
            {"id": "ls-03", "code": "SMP-903", "pt_id": "pt-889", "pt_name": "Karthik Narayanan", "test": "Renal & Electrolyte Panel", "stage": "Sample Collection", "prio": "Stat / Emergency", "elapsed": 14, "target": 30, "bottleneck": False, "notes": "Phlebotomist dispatched to Resus."},
            {"id": "ls-05", "code": "SMP-905", "pt_id": "pt-877", "pt_name": "Ananya Deshmukh", "test": "CBC (Hematology)", "stage": "Processing", "prio": "Routine", "elapsed": 62, "target": 45, "bottleneck": True, "notes": "Processing backlog: Hematology analyzer batch #3 queued."},
        ]
        for l in labs_data:
            order = LabOrder(
                id=l["id"], sample_code=l["code"], patient_id=l["pt_id"], patient_name=l["pt_name"],
                test_name=l["test"], stage=l["stage"], priority=l["prio"],
                ordered_at=datetime.utcnow() - timedelta(minutes=l["elapsed"]),
                collected_at=datetime.utcnow() - timedelta(minutes=l["elapsed"] - 5),
                elapsed_mins=l["elapsed"], target_mins=l["target"], is_bottleneck=l["bottleneck"],
                technician_notes=l.get("notes")
            )
            db.add(order)
        db.commit()

        print("Seeding Transfers...")
        transfers_data = [
            {
                "id": "trf-01", "ref": "TRF-2026-081", "pt_id": "pt-868", "pt_name": "Arjun Sen", "age": 42,
                "origin": "Surgical ICU", "target_id": "ph-4", "target_name": "Lotus Regional Trauma & Critical Care",
                "care": "ICU", "equip": ["Ventilator", "Negative Pressure"],
                "indication": "Specialized Complex Neurovascular intervention following base of skull injury.",
                "urgency": "Urgent", "mode": "Critical Care Transport (CCT)", "status": "In-Transit",
                "authorized": "Dr. Ramesh Bose (Chief Medical Officer)"
            },
            {
                "id": "trf-02", "ref": "TRF-2026-082", "pt_id": "pt-889", "pt_name": "Karthik Narayanan", "age": 71,
                "origin": "Emergency Bay", "target_id": "ph-1", "target_name": "Demo Partner Hospital A",
                "care": "ICU", "equip": ["Ventilator", "Dialysis Machine"],
                "indication": "Contingency transfer standby if local MICU dialysis machine remains committed.",
                "urgency": "Urgent", "mode": "Advanced Life Support (ALS)", "status": "Pending Review",
                "authorized": None
            }
        ]
        for t in transfers_data:
            trf = TransferRequest(
                id=t["id"], reference_no=t["ref"], patient_id=t["pt_id"], patient_name=t["pt_name"], age=t["age"],
                origin_ward=t["origin"], target_hospital_id=t["target_id"], target_hospital_name=t["target_name"],
                required_care_level=t["care"], clinical_indication=t["indication"], urgency=t["urgency"],
                transport_mode=t["mode"], status=t["status"], authorized_by=t.get("authorized"),
                created_at=datetime.utcnow() - timedelta(minutes=45), updated_at=datetime.utcnow() - timedelta(minutes=15)
            )
            trf.set_required_equipment(t["equip"])
            db.add(trf)
        db.commit()

        print("Seeding Alerts...")
        alerts_data = [
            {"id": "alt-01", "title": "Critical Bed Occupancy Approaching Threshold", "msg": "Staffed beds at 87.9% capacity (341/388). ICU beds available: 4. Surge plan level 2 recommended.", "sev": "Critical", "cat": "Capacity", "role": "Bed Manager", "link": "/bed-board"},
            {"id": "alt-02", "title": "Emergency Wait Time Exceeding SLA", "msg": "Average wait time for Priority 3 (Urgent) encounters is currently 38 mins (Target: < 30 mins).", "sev": "Warning", "cat": "Wait Time", "role": "Doctor", "link": "/queues"},
            {"id": "alt-03", "title": "Stale Bed Telemetry Feed in Ward A & B", "msg": "Sensors for beds MED-A-106 and SURG-B-205 have not synced occupancy telemetry for > 105 mins.", "sev": "Warning", "cat": "Stale Feed", "role": "Nurse", "ack": True, "ack_by": "Nurse Supervisor Shanti", "link": "/bed-board"},
            {"id": "alt-04", "title": "Diagnostic Lab Processing Bottleneck", "msg": "Hematology analyzer batch queue running 17 mins past target turnaround time.", "sev": "Warning", "cat": "Lab Bottleneck", "role": "Lab Technician", "link": "/lab-workflow"},
        ]
        for a in alerts_data:
            alt = Alert(
                id=a["id"], title=a["title"], message=a["msg"], severity=a["sev"], category=a["cat"],
                timestamp=datetime.utcnow() - timedelta(minutes=15),
                acknowledged=a.get("ack", False), acknowledged_by=a.get("ack_by"),
                resolved=False, assigned_role=a.get("role"), target_link=a.get("link")
            )
            db.add(alt)
        db.commit()

        print("Seeding Audit Log baseline...")
        audits_data = [
            {"id": "aud-01", "type": "Triage Recommendation", "name": "System Advisory Engine", "role": "Nurse", "details": "Generated Priority 2 advisory for Rajesh Varma (HR 112, BP 96/64, SpO2 91%). Uncertainty penalty: 0.1.", "pt": "pt-881"},
            {"id": "aud-02", "type": "Clinician Confirmation", "name": "Dr. Vikram Malhotra", "role": "Doctor", "details": "Confirmed advisory priority 2 for Rajesh Varma. Initiated emergent STEMI protocol.", "pt": "pt-881"},
            {"id": "aud-03", "type": "Bed Status Change", "name": "Bed Coordinator Balu", "role": "Bed Manager", "details": "Bed ED-BAY-04 transitioned from Occupied to Cleaning.", "ref": "b-ed-04"},
            {"id": "aud-04", "type": "Transfer Request", "name": "Bed Coordinator Balu", "role": "Bed Manager", "details": "Created transfer request TRF-2026-081 for Arjun Sen to Lotus Regional Trauma.", "ref": "trf-01"},
        ]
        for aud in audits_data:
            entry = AuditEvent(
                id=aud["id"], timestamp=datetime.utcnow() - timedelta(minutes=30),
                action_type=aud["type"], actor_name=aud["name"], actor_role=aud["role"],
                details=aud["details"], patient_id=aud.get("pt"), reference_id=aud.get("ref")
            )
            db.add(entry)
        db.commit()

        print("Seeding Hourly Inflow history...")
        inflows = [
            ("00:00", 3, 1, 0), ("01:00", 2, 0, 0), ("02:00", 1, 1, 0), ("03:00", 4, 1, 0),
            ("04:00", 2, 0, 0), ("05:00", 5, 2, 0), ("06:00", 8, 3, 1), ("07:00", 14, 4, 2),
            ("08:00", 22, 6, 4), ("09:00", 28, 8, 7), ("10:00", 24, 7, 6), ("11:00", 18, 5, 5),
            ("12:00", 16, 4, 6), ("13:00", 12, 3, 4), ("14:00", 15, 4, 3), ("15:00", 19, 5, 4),
        ]
        for hour, arr, adm, dis in inflows:
            db.add(HourlyInflow(hour=hour, arrivals=arr, admissions=adm, discharges=dis))
        db.commit()

        print("Seeding Demo Ambulances...")
        # Hospital: 17.5939, 78.3990  (Dundigal, Hyderabad)
        ambulances_data = [
            {
                "id": "amb-01", "callsign": "AIMS-ALS-01", "type": "ALS",
                "status": "Available", "lat": 17.5939, "lng": 78.3990,
                "light_mode": "off", "assigned_case_id": None,
            },
            {
                "id": "amb-02", "callsign": "AIMS-ALS-02", "type": "ALS",
                "status": "EnRoute",  "lat": 17.5820, "lng": 78.3851,
                "light_mode": "critical", "assigned_case_id": "em-demo-002",
            },
            {
                "id": "amb-03", "callsign": "AIMS-BLS-01", "type": "BLS",
                "status": "Available", "lat": 17.5939, "lng": 78.3990,
                "light_mode": "off", "assigned_case_id": None,
            },
            {
                "id": "amb-04", "callsign": "AIMS-BLS-02", "type": "BLS",
                "status": "Dispatched", "lat": 17.6010, "lng": 78.4055,
                "light_mode": "moderate", "assigned_case_id": "em-demo-004",
            },
            {
                "id": "amb-05", "callsign": "AIMS-BLS-03", "type": "BLS",
                "status": "Offline", "lat": 17.5939, "lng": 78.3990,
                "light_mode": "off", "assigned_case_id": None,
            },
        ]
        for a in ambulances_data:
            db.add(Ambulance(
                id=a["id"], callsign=a["callsign"], type=a["type"],
                status=a["status"], lat=a["lat"], lng=a["lng"],
                light_mode=a["light_mode"],
                assigned_case_id=a["assigned_case_id"],
                updated_at=datetime.utcnow(),
            ))
        db.commit()

        print("Seeding Demo Emergency Cases...")
        em_now = datetime.utcnow()
        em_cases = [
            {
                "id": "em-demo-001",
                "tracking_code": "EM-A1B2C",
                "self_severity": "CRITICAL",
                "confirmed_severity": "CRITICAL",
                "status": "reviewing",
                "patient_name": "Demo Patient Alpha",
                "age": 58, "sex": "male", "phone": "+91 90000 00001",
                "reporter_type": "bystander",
                "symptoms": ["Chest pain", "Difficulty breathing"],
                "conscious": True, "breathing": False,
                "lat": 17.5900, "lng": 78.3950, "accuracy_m": 15,
                "address_text": "Near MLRIT Gate, Dundigal",
                "location_consent": True,
                "assigned_ambulance_id": None,
                "created_at": em_now - timedelta(minutes=12),
            },
            {
                "id": "em-demo-002",
                "tracking_code": "EM-D3E4F",
                "self_severity": "CRITICAL",
                "confirmed_severity": "CRITICAL",
                "status": "on_the_way",
                "patient_name": "Demo Patient Beta",
                "age": 34, "sex": "female", "phone": "+91 90000 00002",
                "reporter_type": "family",
                "symptoms": ["Fainting / unconscious"],
                "conscious": False, "breathing": True,
                "lat": 17.5820, "lng": 78.3851, "accuracy_m": 22,
                "address_text": "Kompally Road Junction",
                "location_consent": True,
                "assigned_ambulance_id": "amb-02",
                "created_at": em_now - timedelta(minutes=20),
            },
            {
                "id": "em-demo-003",
                "tracking_code": "EM-G5H6I",
                "self_severity": "MODERATE",
                "confirmed_severity": None,
                "status": "received",
                "patient_name": "Demo Patient Gamma",
                "age": 42, "sex": "female", "phone": "+91 90000 00003",
                "reporter_type": "patient",
                "symptoms": ["Fracture / broken bone", "Severe pain"],
                "conscious": True, "breathing": True,
                "lat": None, "lng": None, "accuracy_m": None,
                "address_text": "Beside petrol bunk, Medchal Road",
                "location_consent": False,
                "assigned_ambulance_id": None,
                "created_at": em_now - timedelta(minutes=5),
            },
            {
                "id": "em-demo-004",
                "tracking_code": "EM-J7K8L",
                "self_severity": "MODERATE",
                "confirmed_severity": "MODERATE",
                "status": "ambulance_assigned",
                "patient_name": "Demo Patient Delta",
                "age": 67, "sex": "male", "phone": "+91 90000 00004",
                "reporter_type": "family",
                "symptoms": ["High fever"],
                "conscious": True, "breathing": True,
                "lat": 17.6010, "lng": 78.4055, "accuracy_m": 40,
                "address_text": "Plot 22, Gandimaisamma",
                "location_consent": True,
                "assigned_ambulance_id": "amb-04",
                "created_at": em_now - timedelta(minutes=8),
            },
            {
                "id": "em-demo-005",
                "tracking_code": "EM-M9N0P",
                "self_severity": "MILD",
                "confirmed_severity": "MILD",
                "status": "arrived",
                "patient_name": "Demo Patient Epsilon",
                "age": 25, "sex": "male", "phone": "+91 90000 00005",
                "reporter_type": "patient",
                "symptoms": ["Minor injury or illness"],
                "conscious": True, "breathing": True,
                "lat": None, "lng": None, "accuracy_m": None,
                "address_text": "Dundigal village centre",
                "location_consent": False,
                "assigned_ambulance_id": None,
                "created_at": em_now - timedelta(hours=1),
            },
            {
                "id": "em-demo-006",
                "tracking_code": "EM-Q1R2S",
                "self_severity": "CRITICAL",
                "confirmed_severity": "CRITICAL",
                "status": "closed",
                "patient_name": "Demo Patient Zeta",
                "age": 71, "sex": "female", "phone": "+91 90000 00006",
                "reporter_type": "bystander",
                "symptoms": ["Stroke signs"],
                "conscious": False, "breathing": False,
                "lat": None, "lng": None, "accuracy_m": None,
                "address_text": "AIMS OPD car park (purged)",
                "location_consent": True,
                "assigned_ambulance_id": None,
                "created_at": em_now - timedelta(hours=3),
            },
        ]
        for c in em_cases:
            ec = EmergencyCase(
                id=c["id"],
                tracking_code=c["tracking_code"],
                self_severity=c["self_severity"],
                confirmed_severity=c["confirmed_severity"],
                status=c["status"],
                patient_name=c["patient_name"],
                age=c["age"], sex=c["sex"], phone=c["phone"],
                reporter_type=c["reporter_type"],
                conscious=c["conscious"], breathing=c["breathing"],
                lat=c["lat"], lng=c["lng"], accuracy_m=c["accuracy_m"],
                address_text=c["address_text"],
                location_consent=c["location_consent"],
                assigned_ambulance_id=c["assigned_ambulance_id"],
                destination_hospital="Arundathi Institute of Medical Sciences & Hospital",
                location_purge_at=(
                    datetime.utcnow() + timedelta(hours=24)
                    if c["location_consent"] and c["lat"] is not None
                    else None
                ),
                created_at=c["created_at"],
                updated_at=c["created_at"],
            )
            ec.set_symptoms(c["symptoms"])
            db.add(ec)
        db.commit()

        print("Database seeded successfully with synthetic demo data!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
