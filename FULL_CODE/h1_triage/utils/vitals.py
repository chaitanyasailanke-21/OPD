"""
vitals.py — Vital-sign cleaning + escalation rules (Primer Section 8).

Exact primer rules implemented here:
  Level-1 triggers (Step A):
    • SpO2 < 85 % (any age)
    • SpO2 < 90 % together with severe respiratory distress flag
    • Systolic BP < 80 (age ≥ 10)
    • PALS paediatric hypotension (age < 10)
    • Heart rate < 60 (child < 8 y)

  Danger-zone vitals → Level 2 floor (Step B):
    • SpO2 < 92 %
    • Temperature ≤ 35.0 °C
    • Age-based HR: <3m >180, 3m-3y >160, 3-8y >140, 8-16y >120 or ≤40, ≥16y ≥131 or ≤40
    • SBP ≤ 90 (age ≥ 10)
    • SBP ≥ 220 (age ≥ 16)
    • Pregnant: SBP ≥ 160 or DBP ≥ 110
    • Infant < 3 m: temp ≥ 38.0 (also fires RF_HIGH_FEVER_INFANT)
    • Infant < 3 m: temp < 36.0

  Amber vitals → Level 3 floor (Step C):
    • SpO2 92–93 %
    • Temp ≥ 39.1 (age ≥ 3m)
    • HR 111–130 (age ≥ 16)
    • Pregnant: SBP 140–159 or DBP 90–109

Cleaning rules:
    • BP 0/0 → missing
    • SBP < DBP → swap
    • SBP outside 20–260 → missing (Primer Section 7)
    • DBP outside 20–160 → missing
    • Temp 86–113 → assume °F, convert: (F-32)*5/9
    • Temp outside 30–45 after conversion → missing
    • SpO2 outside 50–100 → missing
    • Pulse outside 25–250 → missing
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Optional
import numpy as np


# ─── Clean a single row of vitals ────────────────────────────────────────────

def _safe(val, lo: float, hi: float) -> Optional[float]:
    try:
        f = float(val)
        if np.isnan(f): return None
        return f if lo <= f <= hi else None
    except (TypeError, ValueError):
        return None


@dataclass
class CleanVitals:
    sbp:   Optional[float] = None
    dbp:   Optional[float] = None
    hr:    Optional[float] = None
    temp:  Optional[float] = None   # always °C
    spo2:  Optional[float] = None
    n_usable: int = 0               # how many of sbp/hr/temp/spo2 are present


def clean(bp_systolic=None, bp_diastolic=None, pulse_bpm=None,
          temp_c=None, spo2_pct=None) -> CleanVitals:
    cv = CleanVitals()

    # BP
    s = _safe(bp_systolic,  0, 9999)
    d = _safe(bp_diastolic, 0, 9999)
    if s is not None and d is not None and s < d:
        s, d = d, s          # swap
    # Primer Section 7 defines usable BP values as 20–260 mmHg.
    cv.sbp = _safe(s, 20, 260) if s is not None else None
    cv.dbp = _safe(d, 20, 160) if d is not None else None

    # HR
    cv.hr = _safe(pulse_bpm, 25, 250)

    # Temperature (°F detection)
    t = _safe(temp_c, -9999, 9999)
    if t is not None:
        if 86 <= t <= 113:
            t = (t - 32) * 5 / 9
        cv.temp = t if 30 <= t <= 45 else None
    else:
        cv.temp = None

    # SpO2
    cv.spo2 = _safe(spo2_pct, 50, 100)

    cv.n_usable = sum(1 for x in [cv.sbp, cv.hr, cv.temp, cv.spo2] if x is not None)
    return cv


# ─── Escalation levels ────────────────────────────────────────────────────────

def _age_years(age_years_raw, age_months_raw=None) -> float:
    """Return age in decimal years."""
    try:
        ay = float(age_years_raw)
    except (TypeError, ValueError):
        ay = 0.0
    try:
        am = float(age_months_raw)
        if not np.isnan(am) and am > 0:
            return am / 12.0
    except (TypeError, ValueError):
        pass
    return ay


def level1_vital(cv: CleanVitals, age: float,
                 resp_distress: bool = False) -> Optional[str]:
    """
    Return a rule-ID string if any Level-1 vital trigger fires, else None.
    Rule IDs match our internal naming; they are shown in the demo.
    """
    if cv.spo2 is not None:
        if cv.spo2 < 85:
            return "SPO2_CRITICAL_85"
        if cv.spo2 < 90 and resp_distress:
            return "SPO2_CRITICAL_90_RESP"

    if cv.sbp is not None:
        if age >= 10 and cv.sbp < 80:
            return "SBP_SHOCK_80"
        if age < 10:
            # PALS paediatric hypotension
            if age < 1/12 and cv.sbp < 60:    return "SBP_PALS_NEONATE"
            if age < 1    and cv.sbp < 70:    return "SBP_PALS_INFANT"
            if cv.sbp < (70 + 2 * age):       return "SBP_PALS_CHILD"

    if cv.hr is not None and age < 8 and cv.hr < 60:
        return "HR_BRADY_CHILD"

    return None


def danger_zone_vitals(cv: CleanVitals, age: float,
                       pregnant: str = "") -> list[str]:
    """
    Return list of danger-zone rule IDs (→ Level 2 floor).
    Returns empty list if none fire.
    """
    rules: list[str] = []

    if cv.spo2 is not None and cv.spo2 < 92:
        rules.append("SPO2_DANGER_92")

    if cv.temp is not None:
        if cv.temp <= 35.0:
            rules.append("TEMP_HYPO_35")
        if age < 0.25 and cv.temp >= 38.0:   # infant < 3 m with fever
            rules.append("TEMP_INFANT_FEVER")
        if age < 0.25 and cv.temp < 36.0:
            rules.append("TEMP_INFANT_COLD")

    if cv.hr is not None:
        if age < 0.25 and cv.hr > 180:  rules.append("HR_DANGER_INFANT")
        elif age < 3   and cv.hr > 160: rules.append("HR_DANGER_TODDLER")
        elif age < 8   and cv.hr > 140: rules.append("HR_DANGER_CHILD")
        elif age < 16  and (cv.hr > 120 or cv.hr <= 40): rules.append("HR_DANGER_SCHOOLAGE")
        elif age >= 16 and (cv.hr >= 131 or cv.hr <= 40): rules.append("HR_DANGER_ADULT")

    if cv.sbp is not None:
        if age >= 10 and cv.sbp <= 90:  rules.append("SBP_DANGER_LOW")
        if age >= 16 and cv.sbp >= 220: rules.append("SBP_DANGER_HIGH")

    preg = str(pregnant).strip().upper()
    if preg == "Y":
        if cv.sbp is not None and cv.sbp >= 160: rules.append("SBP_PREG_160")
        if cv.dbp is not None and cv.dbp >= 110: rules.append("DBP_PREG_110")

    return rules


def amber_vitals(cv: CleanVitals, age: float,
                 pregnant: str = "") -> list[str]:
    """Return amber rule IDs (→ Level 3 floor if no danger already)."""
    rules: list[str] = []

    if cv.spo2 is not None and 92 <= cv.spo2 <= 93:
        rules.append("SPO2_AMBER_9293")
    if cv.temp is not None and age >= 0.25 and cv.temp >= 39.1:
        rules.append("TEMP_AMBER_391")
    if cv.hr is not None and age >= 16 and 111 <= cv.hr <= 130:
        rules.append("HR_AMBER_ADULT")

    preg = str(pregnant).strip().upper()
    if preg == "Y":
        if cv.sbp is not None and 140 <= cv.sbp <= 159: rules.append("SBP_PREG_AMBER")
        if cv.dbp is not None and 90  <= cv.dbp <= 109:  rules.append("DBP_PREG_AMBER")

    return rules


# ─── Human-readable rule descriptions (shown in demo) ─────────────────────────

RULE_DESCRIPTIONS: dict[str, str] = {
    "SPO2_CRITICAL_85":    "SpO₂ < 85 % — Level 1 (critical hypoxia)",
    "SPO2_CRITICAL_90_RESP": "SpO₂ < 90 % + resp. distress — Level 1",
    "SBP_SHOCK_80":        "SBP < 80 mmHg (age ≥ 10) — Level 1 (shock)",
    "SBP_PALS_NEONATE":    "SBP < 60 (neonate) — Level 1 PALS",
    "SBP_PALS_INFANT":     "SBP < 70 (infant 1–12 m) — Level 1 PALS",
    "SBP_PALS_CHILD":      "SBP < 70+2×age (child < 10 y) — Level 1 PALS",
    "HR_BRADY_CHILD":      "HR < 60 bpm (child < 8 y) — Level 1",
    "SPO2_DANGER_92":      "SpO₂ < 92 % — Danger zone → Level 2",
    "TEMP_HYPO_35":        "Temp ≤ 35 °C — Danger zone → Level 2",
    "TEMP_INFANT_FEVER":   "Infant < 3 m, temp ≥ 38 °C — Danger zone → Level 2",
    "TEMP_INFANT_COLD":    "Infant < 3 m, temp < 36 °C — Danger zone → Level 2",
    "HR_DANGER_INFANT":    "HR > 180 (< 3 m) — Danger zone → Level 2",
    "HR_DANGER_TODDLER":   "HR > 160 (3 m–3 y) — Danger zone → Level 2",
    "HR_DANGER_CHILD":     "HR > 140 (3–8 y) — Danger zone → Level 2",
    "HR_DANGER_SCHOOLAGE": "HR > 120 or ≤ 40 (8–16 y) — Danger zone → Level 2",
    "HR_DANGER_ADULT":     "HR ≥ 131 or ≤ 40 (≥ 16 y) — Danger zone → Level 2",
    "SBP_DANGER_LOW":      "SBP ≤ 90 mmHg (age ≥ 10) — Danger zone → Level 2",
    "SBP_DANGER_HIGH":     "SBP ≥ 220 mmHg (age ≥ 16) — Danger zone → Level 2",
    "SBP_PREG_160":        "SBP ≥ 160 (pregnant) — Danger zone → Level 2",
    "DBP_PREG_110":        "DBP ≥ 110 (pregnant) — Danger zone → Level 2",
    "SPO2_AMBER_9293":     "SpO₂ 92–93 % — Amber → Level 3",
    "TEMP_AMBER_391":      "Temp ≥ 39.1 °C (age ≥ 3 m) — Amber → Level 3",
    "HR_AMBER_ADULT":      "HR 111–130 bpm (adult) — Amber → Level 3",
    "SBP_PREG_AMBER":      "SBP 140–159 (pregnant) — Amber → Level 3",
    "DBP_PREG_AMBER":      "DBP 90–109 (pregnant) — Amber → Level 3",
}
