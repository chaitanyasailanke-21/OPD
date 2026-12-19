"""
red_flags.py — All 30 official red-flag code detectors.

Codes are EXACTLY the ones from data/red_flag_codes.csv and evaluate.py:
  RF_CHEST_PAIN_CARDIAC, RF_STROKE_SIGNS, RF_RESP_DISTRESS,
  RF_ALTERED_SENSORIUM, RF_SEIZURE, RF_SEVERE_BLEEDING,
  RF_PREGNANCY_BLEEDING, RF_ECLAMPSIA_SIGNS, RF_REDUCED_FETAL_MOVEMENT,
  RF_POISONING, RF_SNAKEBITE, RF_SCORPION_STING, RF_SEVERE_DEHYDRATION,
  RF_HIGH_FEVER_INFANT, RF_CHILD_DANGER_SIGNS, RF_SEPSIS_SIGNS,
  RF_MENINGITIS_SIGNS, RF_DENGUE_WARNING, RF_SUICIDAL,
  RF_ACUTE_PSYCHOSIS_AGITATION, RF_TRAUMA_MAJOR, RF_ANAPHYLAXIS,
  RF_DKA_SIGNS, RF_HYPOGLYCAEMIA, RF_HEAT_STROKE, RF_ACUTE_ABDOMEN,
  RF_THUNDERCLAP_HEADACHE, RF_TESTICULAR_TORSION, RF_EYE_EMERGENCY,
  RF_BURNS_MAJOR

Logic:
  Each detector gets (features_dict, cleaned_vitals, age, sex, pregnant).
  Every fired code is returned.  Any fired code → minimum Level 2.
"""
from __future__ import annotations
from typing import Optional
from .vitals import CleanVitals

ALL_RF_CODES = [
    "RF_CHEST_PAIN_CARDIAC", "RF_STROKE_SIGNS", "RF_RESP_DISTRESS",
    "RF_ALTERED_SENSORIUM", "RF_SEIZURE", "RF_SEVERE_BLEEDING",
    "RF_PREGNANCY_BLEEDING", "RF_ECLAMPSIA_SIGNS", "RF_REDUCED_FETAL_MOVEMENT",
    "RF_POISONING", "RF_SNAKEBITE", "RF_SCORPION_STING", "RF_SEVERE_DEHYDRATION",
    "RF_HIGH_FEVER_INFANT", "RF_CHILD_DANGER_SIGNS", "RF_SEPSIS_SIGNS",
    "RF_MENINGITIS_SIGNS", "RF_DENGUE_WARNING", "RF_SUICIDAL",
    "RF_ACUTE_PSYCHOSIS_AGITATION", "RF_TRAUMA_MAJOR", "RF_ANAPHYLAXIS",
    "RF_DKA_SIGNS", "RF_HYPOGLYCAEMIA", "RF_HEAT_STROKE", "RF_ACUTE_ABDOMEN",
    "RF_THUNDERCLAP_HEADACHE", "RF_TESTICULAR_TORSION", "RF_EYE_EMERGENCY",
    "RF_BURNS_MAJOR",
]


def evaluate_red_flags(
    feat:     dict[str, float],
    cv:       CleanVitals,
    age:      float,
    sex:      str = "",
    pregnant: str = "",
) -> list[str]:
    """
    Return sorted list of fired RF codes.
    Uses both text features and cleaned vitals.
    """
    f = feat          # shorthand
    fired: list[str] = []

    def has(key: str) -> bool:
        return bool(f.get(key, 0.0))

    preg = str(pregnant).strip().upper() == "Y"
    sex_m = str(sex).strip().upper() == "M"

    # 1. RF_CHEST_PAIN_CARDIAC
    if has("rf_chest_pain_cardiac"):
        fired.append("RF_CHEST_PAIN_CARDIAC")
    # Atypical only when BOTH diabetes/elderly AND explicit sweating/ghabrahat
    elif has("ctx_diabetes") and age >= 55 and has("ctx_severity_amplifier") and has("rf_chest_pain_cardiac"):
        fired.append("RF_CHEST_PAIN_CARDIAC")

    # 2. RF_STROKE_SIGNS
    if has("rf_stroke_signs"):
        fired.append("RF_STROKE_SIGNS")

    # Primer Section 4 defines this flag by severe breathing symptoms. Low SpO2
    # is handled by Section 8 for urgency, but does not independently prove distress.
    if has("rf_resp_distress"):
        fired.append("RF_RESP_DISTRESS")

    # 4. RF_ALTERED_SENSORIUM
    if has("rf_altered_sensorium"):
        fired.append("RF_ALTERED_SENSORIUM")

    # 5. RF_SEIZURE
    if has("rf_seizure"):
        fired.append("RF_SEIZURE")

    # 6. RF_SEVERE_BLEEDING
    if has("rf_severe_bleeding"):
        fired.append("RF_SEVERE_BLEEDING")

    # 7. RF_PREGNANCY_BLEEDING
    if not sex_m and has("rf_pregnancy_bleeding") and (preg or has("ctx_pregnancy")):
        fired.append("RF_PREGNANCY_BLEEDING")

    # 8. RF_ECLAMPSIA_SIGNS
    # Primer Section 4 requires a pregnancy danger symptom; Section 8 handles high BP urgency.
    if has("rf_eclampsia_signs"):
        fired.append("RF_ECLAMPSIA_SIGNS")
    # A generic seizure remains RF_SEIZURE; without gestational/postpartum context it does not
    # independently prove the primer's pregnancy-specific eclampsia criterion.

    # 9. RF_REDUCED_FETAL_MOVEMENT
    if not sex_m and has("rf_reduced_fetal_movement") and (preg or has("ctx_pregnancy")):
        fired.append("RF_REDUCED_FETAL_MOVEMENT")

    # 10. RF_POISONING
    if has("rf_poisoning"):
        fired.append("RF_POISONING")

    # 11. RF_SNAKEBITE
    if has("rf_snakebite"):
        fired.append("RF_SNAKEBITE")

    # 12. RF_SCORPION_STING
    if has("rf_scorpion_sting"):
        fired.append("RF_SCORPION_STING")

    # 13. RF_SEVERE_DEHYDRATION
    if has("rf_severe_dehydration"):
        fired.append("RF_SEVERE_DEHYDRATION")
    # Only if both diarrhoea/vomiting AND explicit altered sensorium
    elif (has("ctx_diarrhoea") or has("ctx_vomiting")) and has("rf_altered_sensorium") and has("ctx_severity_amplifier"):
        fired.append("RF_SEVERE_DEHYDRATION")

    # 14. RF_HIGH_FEVER_INFANT — vitals-driven
    if age < 0.25 and cv.temp is not None and cv.temp >= 38.0:
        fired.append("RF_HIGH_FEVER_INFANT")
    elif has("rf_high_fever_infant") and age < 0.25:
        fired.append("RF_HIGH_FEVER_INFANT")

    # 15. RF_CHILD_DANGER_SIGNS
    if age < 5 and has("rf_child_danger_signs"):
        fired.append("RF_CHILD_DANGER_SIGNS")
    elif age < 5 and has("rf_seizure") and has("ctx_fever"):
        # fits + fever in a child < 5 → check: RF_CHILD_DANGER_SIGNS
        # (febrile seizure is RF_SEIZURE, not necessarily RF_CHILD_DANGER_SIGNS
        #  unless also lethargic/not drinking; we include both)
        fired.append("RF_CHILD_DANGER_SIGNS")

    # 16. RF_SEPSIS_SIGNS
    if has("rf_sepsis_signs"):
        fired.append("RF_SEPSIS_SIGNS")
    elif has("ctx_fever") and cv.sbp is not None and cv.sbp <= 90:
        # Fever + hypotension = sepsis
        fired.append("RF_SEPSIS_SIGNS")
    # (Don't add RF_SEPSIS_SIGNS purely from HR — too noisy)

    # 17. RF_MENINGITIS_SIGNS
    if has("rf_meningitis_signs"):
        fired.append("RF_MENINGITIS_SIGNS")

    # 18. RF_DENGUE_WARNING
    if has("rf_dengue_warning"):
        fired.append("RF_DENGUE_WARNING")

    # 19. RF_SUICIDAL
    if has("rf_suicidal"):
        fired.append("RF_SUICIDAL")

    # 20. RF_ACUTE_PSYCHOSIS_AGITATION
    if has("rf_acute_psychosis_agitation"):
        fired.append("RF_ACUTE_PSYCHOSIS_AGITATION")

    # 21. RF_TRAUMA_MAJOR
    if has("rf_trauma_major"):
        fired.append("RF_TRAUMA_MAJOR")

    # 22. RF_ANAPHYLAXIS
    if has("rf_anaphylaxis"):
        fired.append("RF_ANAPHYLAXIS")

    # 23. RF_DKA_SIGNS
    if has("rf_dka_signs"):
        fired.append("RF_DKA_SIGNS")
    # Only if DM + vomiting + drowsiness explicitly stated
    elif has("ctx_diabetes") and has("ctx_vomiting") and has("rf_altered_sensorium") and has("ctx_severity_amplifier"):
        fired.append("RF_DKA_SIGNS")

    # 24. RF_HYPOGLYCAEMIA
    if has("rf_hypoglycaemia"):
        fired.append("RF_HYPOGLYCAEMIA")
    # Only if on insulin/tablets AND explicitly confused
    elif has("ctx_diabetes") and has("rf_altered_sensorium") and not has("rf_dka_signs") and "RF_DKA_SIGNS" not in fired:
        fired.append("RF_HYPOGLYCAEMIA")

    # 25. RF_HEAT_STROKE
    if has("rf_heat_stroke"):
        fired.append("RF_HEAT_STROKE")
    elif cv.temp is not None and cv.temp >= 40.0 and has("rf_altered_sensorium"):
        fired.append("RF_HEAT_STROKE")

    # 26. RF_ACUTE_ABDOMEN
    if has("rf_acute_abdomen"):
        fired.append("RF_ACUTE_ABDOMEN")

    # 27. RF_THUNDERCLAP_HEADACHE
    if has("rf_thunderclap_headache"):
        fired.append("RF_THUNDERCLAP_HEADACHE")

    # 28. RF_TESTICULAR_TORSION
    if has("rf_testicular_torsion") and sex_m:
        fired.append("RF_TESTICULAR_TORSION")

    # 29. RF_EYE_EMERGENCY
    if has("rf_eye_emergency"):
        fired.append("RF_EYE_EMERGENCY")

    # 30. RF_BURNS_MAJOR
    if has("rf_burns_major"):
        fired.append("RF_BURNS_MAJOR")

    # Deduplicate, preserve order
    seen: set[str] = set()
    result: list[str] = []
    for c in fired:
        if c not in seen and c in set(ALL_RF_CODES):
            seen.add(c)
            result.append(c)
    return sorted(result)
