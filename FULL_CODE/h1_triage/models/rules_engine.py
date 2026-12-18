"""
rules_engine.py — Deterministic triage rules engine.

Implements Primer Steps A → B → C → D exactly:

  Step A: Level 1 — any critical vital sign
  Step B: Level 2 — any red flag OR any danger-zone vital sign
  Step C: Level 3 — amber vital sign (regardless of text)
           Level 3 — ≥2 resources implied by text (heuristic)
  Step D: Level 4 or 5

ABSTAIN logic (Primer Section 7):
  complaint blank/meaningless AND ≤1 usable vital → ABSTAIN

Department routing (Primer Section 5):
  Level 1/2 → Emergency/Casualty (always)
  Level 3–5 → complaint-driven department
  Children < 12 y with medical complaint → Paediatrics

Exact department names from data/departments.csv (13 departments):
  Emergency/Casualty | General Medicine | Paediatrics |
  Obstetrics & Gynaecology | General Surgery | Orthopaedics |
  ENT | Ophthalmology | Dermatology | Psychiatry | Dental |
  Cardiology | Pulmonology/Chest & TB
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Optional

from ..utils.vitals import (
    CleanVitals, level1_vital, danger_zone_vitals, amber_vitals,
    RULE_DESCRIPTIONS,
)
from ..utils.red_flags import ALL_RF_CODES

ABSTAIN = "ABSTAIN"

# Exact department names as in evaluate.py
DEPARTMENTS = [
    "Emergency/Casualty",
    "General Medicine",
    "Paediatrics",
    "Obstetrics & Gynaecology",
    "General Surgery",
    "Orthopaedics",
    "ENT",
    "Ophthalmology",
    "Dermatology",
    "Psychiatry",
    "Dental",
    "Cardiology",
    "Pulmonology/Chest & TB",
]

MEDICAL_DEPTS = {"General Medicine", "Pulmonology/Chest & TB"}

# Complaints that are essentially non-informative
UNINFORMATIVE_COMPLAINTS = {
    "", "-", "--", ".", "?", "??", "na", "nan", "opd",
    "same", "check", "xx", "....", "checkup", "check up",
    "doctor ko dikhana", "doctor ko dikhana hai",
}


# ─── Department routing ───────────────────────────────────────────────────────

def route_department(feat: dict[str, float], age: float) -> str:
    """Return the appropriate department for a Level 3-5 patient."""
    f = feat

    def has(k: str) -> bool: return bool(f.get(k, 0.0))

    if has("dept_obs_gynaec") or has("ctx_pregnancy") or has("is_pregnant"):
        return "Obstetrics & Gynaecology"
    if has("dept_dental"):
        return "Dental"
    if has("dept_ophtho"):
        return "Ophthalmology"
    if has("dept_ent"):
        return "ENT"
    if has("dept_derma"):
        return "Dermatology"
    if has("dept_ortho"):
        return "Orthopaedics"
    if has("dept_surgery"):
        return "General Surgery"
    if has("dept_psychiatry"):
        return "Psychiatry"
    if has("dept_pulmo_tb"):
        return "Pulmonology/Chest & TB"
    if has("dept_cardiology"):
        return "Cardiology"
    if age < 12 and (has("ctx_fever") or has("ctx_diarrhoea") or has("ctx_vomiting") or has("rf_resp_distress")):
        return "Paediatrics"
    return "General Medicine"


# ─── Result container ─────────────────────────────────────────────────────────

@dataclass
class RulesDecision:
    triage_level: int | str    # 1–5 or ABSTAIN
    department:   str
    red_flags:    list[str]    # fired RF codes
    vital_rules:  list[str]    # fired vital rule IDs
    reasoning:    list[str] = field(default_factory=list)

    @property
    def is_emergency(self) -> bool:
        return self.triage_level in (1, 2)

    @property
    def is_abstain(self) -> bool:
        return self.triage_level == ABSTAIN


# ─── Main engine ──────────────────────────────────────────────────────────────

def evaluate(
    cv:          CleanVitals,
    red_flags:   list[str],
    feat:        dict[str, float],
    age:         float,
    pregnant:    str = "",
    resp_distress: bool = False,
) -> RulesDecision:
    """
    Apply primer steps A → B → C → D and return a RulesDecision.
    """
    reasoning: list[str] = []
    all_vital_rules: list[str] = []

    # ── ABSTAIN check (Section 7) ─────────────────────────────────────────
    uninformative = bool(feat.get("is_unassessable_complaint",
                                 bool(feat.get("is_empty", 0.0)) or int(feat.get("complaint_len", 0)) < 3))
    if uninformative and cv.n_usable <= 1:
        reasoning.append("ABSTAIN: primer Section 7; uninformative complaint and ≤1 usable vital")
        return RulesDecision(
            triage_level=ABSTAIN,
            department="",
            red_flags=red_flags,
            vital_rules=[],
            reasoning=reasoning,
        )

    # ── Step A: Level 1 ──────────────────────────────────────────────────
    l1_rule = level1_vital(cv, age, resp_distress=resp_distress)
    if l1_rule:
        all_vital_rules.append(l1_rule)
        reasoning.append(f"Level 1: vital rule {l1_rule} — {RULE_DESCRIPTIONS.get(l1_rule, l1_rule)}")
        return RulesDecision(
            triage_level=1,
            department="Emergency/Casualty",
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # Also Level 1 for certain text indicators (RF_POISONING + altered sensorium,
    # or uncontrolled bleeding, or convulsing now described in text)
    text_l1 = []
    if "RF_POISONING" in red_flags and "RF_ALTERED_SENSORIUM" in red_flags:
        text_l1.append("Poisoning with altered sensorium → Level 1")
    if feat.get("l1_unresponsive", 0.0):
        text_l1.append("Unresponsive or responds only to pain → Level 1")
    if feat.get("l1_active_convulsions", 0.0):
        text_l1.append("Convulsing now → Level 1")
    if feat.get("l1_uncontrolled_major_bleeding", 0.0):
        text_l1.append("Uncontrolled major bleeding → Level 1")
    if "RF_ANAPHYLAXIS" in red_flags:
        text_l1.append("Anaphylaxis → Level 1")
    if "RF_HYPOGLYCAEMIA" in red_flags and "RF_ALTERED_SENSORIUM" in red_flags:
        text_l1.append("Diabetic with low sugar + altered sensorium → Level 1")
    if "RF_DKA_SIGNS" in red_flags and "RF_ALTERED_SENSORIUM" in red_flags:
        text_l1.append("DKA with altered sensorium → Level 1")

    if text_l1:
        reasoning.extend(text_l1)
        return RulesDecision(
            triage_level=1,
            department="Emergency/Casualty",
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # ── Step B: Level 2 ──────────────────────────────────────────────────
    dz = danger_zone_vitals(cv, age, pregnant=pregnant)
    all_vital_rules.extend(dz)

    if dz:
        for r in dz:
            reasoning.append(f"Level 2: danger-zone vital {r} — {RULE_DESCRIPTIONS.get(r, r)}")
        return RulesDecision(
            triage_level=2,
            department="Emergency/Casualty",
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # Primer Section 4 makes every red flag, including eclampsia and dengue warnings, a Level 2 floor.
    if red_flags:
        reasoning.append(f"Level 2: red flag(s) {', '.join(red_flags)}")
        return RulesDecision(
            triage_level=2,
            department="Emergency/Casualty",
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # ── Step C: Level 3 ──────────────────────────────────────────────────
    amb = amber_vitals(cv, age, pregnant=pregnant)
    all_vital_rules.extend(amb)

    if amb:
        for r in amb:
            reasoning.append(f"Level 3: amber vital {r} — {RULE_DESCRIPTIONS.get(r, r)}")
        dept = route_department(feat, age)
        return RulesDecision(
            triage_level=3,
            department=dept,
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # Heuristic 2-resource check for Level 3
    # (TB workup, appendicitis, fracture, kidney stone, pneumonia, jaundice…)
    has = lambda k: bool(feat.get(k, 0.0))
    l3_heuristics = []
    if has("dept_surgery") and has("ctx_severity_amplifier"): l3_heuristics.append("Surgical complaint + severity → 2 resources")
    if has("dept_pulmo_tb"):                                   l3_heuristics.append("Suspected TB → sputum + X-ray = 2 resources")
    if has("ctx_diarrhoea") and has("ctx_vomiting") and age >= 12: l3_heuristics.append("Adult dehydration + IV fluids = 2 resources")
    if has("dept_ortho") and has("ctx_severity_amplifier"):    l3_heuristics.append("Fracture/ortho + imaging = 2 resources")
    if has("rf_dengue_warning") and not red_flags:             l3_heuristics.append("Dengue workup = 2 resources")

    if l3_heuristics:
        reasoning.extend(l3_heuristics)
        dept = route_department(feat, age)
        return RulesDecision(
            triage_level=3,
            department=dept,
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # ── Step D: Level 4 or 5 ─────────────────────────────────────────────
    # Infants < 3 m are never Level 5
    if age < 0.25:
        reasoning.append("Infant < 3 months: minimum Level 4")
        dept = route_department(feat, age)
        return RulesDecision(
            triage_level=4,
            department=dept,
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # Level 5 heuristic: purely non-urgent complaints
    # Use extracted complaint features below; raw string heuristics were unused.
    l5_text = (
        has("dept_derma") or has("dept_dental") or has("dept_ophtho")
    ) and not has("ctx_severity_amplifier") and not has("ctx_fever")

    if l5_text:
        reasoning.append("Non-urgent complaint — Level 5")
        dept = route_department(feat, age)
        return RulesDecision(
            triage_level=5,
            department=dept,
            red_flags=red_flags,
            vital_rules=all_vital_rules,
            reasoning=reasoning,
        )

    # Default: Level 4
    reasoning.append("No escalation triggers — Level 4 (default)")
    dept = route_department(feat, age)
    return RulesDecision(
        triage_level=4,
        department=dept,
        red_flags=red_flags,
        vital_rules=all_vital_rules,
        reasoning=reasoning,
    )
