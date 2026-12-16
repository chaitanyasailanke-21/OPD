import pandas as pd
import numpy as np

from FULL_CODE.h1_triage.models.rules_engine import evaluate
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.utils.red_flag_text import apply_red_flag_policies
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.vitals import clean


def _decision(complaint, *, pregnant="N", sbp=None, dbp=None):
    features = extract(chief_complaint=complaint, age_years=28, pregnant=pregnant)
    vitals = clean(bp_systolic=sbp, bp_diastolic=dbp)
    flags = evaluate_red_flags(features, vitals, age=28, sex="F", pregnant=pregnant)
    return features, flags, evaluate(vitals, flags, features, age=28, pregnant=pregnant)


def test_hinglish_breathing_emergency_is_flagged():
    _, flags, decision = _decision("saans nahi aa rahi")

    assert "RF_RESP_DISTRESS" in flags
    assert decision.triage_level == 2

    _, english_flags, english_decision = _decision("breathing difficulty")
    assert "RF_RESP_DISTRESS" in english_flags
    assert english_decision.triage_level == 2


def test_pregnancy_danger_signs_flag_even_below_the_bp_cutoff_example():
    _, flags, decision = _decision(
        "pregnant with headache, blurred vision and BP 150/100",
        pregnant="Y", sbp=150, dbp=100
    )

    assert "RF_ECLAMPSIA_SIGNS" in flags
    assert decision.triage_level == 2


def test_dengue_warning_signs_follow_primer_duration_and_alternate_source_checks():
    features, flags, decision = _decision("fever for 4 days with bleeding gums")

    assert features["rf_dengue_warning"] == 1.0
    assert "RF_DENGUE_WARNING" in flags
    assert decision.triage_level == 2

    alternate, alternate_flags, _ = _decision(
        "fever for 4 days with bleeding gums and loose motions"
    )
    assert alternate["rf_dengue_warning"] == 0.0
    assert "RF_DENGUE_WARNING" not in alternate_flags


def test_sms_chest_pain_alias_is_flagged_but_ambiguous_cp_is_not_added():
    _, flags, decision = _decision("chest pn")
    assert "RF_CHEST_PAIN_CARDIAC" in flags
    assert decision.triage_level == 2

    _, ambiguous_flags, _ = _decision("cp")
    assert "RF_CHEST_PAIN_CARDIAC" not in ambiguous_flags


def test_low_spo2_raises_level_without_creating_respiratory_distress_label():
    for spo2, expected_level in ((84, 1), (88, 2)):
        features = extract(chief_complaint="routine visit", age_years=30)
        vitals = clean(spo2_pct=spo2)
        flags = evaluate_red_flags(features, vitals, age=30)
        result = evaluate(vitals, flags, features, age=30)

        assert "RF_RESP_DISTRESS" not in flags
        assert result.triage_level == expected_level


def test_pregnancy_hypertension_raises_level_without_eclampsia_label_alone():
    features = extract(chief_complaint="routine visit", age_years=28, pregnant="Y")
    vitals = clean(bp_systolic=165, bp_diastolic=112)
    flags = evaluate_red_flags(features, vitals, age=28, sex="F", pregnant="Y")
    result = evaluate(vitals, flags, features, age=28, pregnant="Y")

    assert "RF_ECLAMPSIA_SIGNS" not in flags
    assert result.triage_level == 2


def test_text_model_cannot_emit_symptom_flags_without_the_symptom():
    class IdentityVectorizer:
        def transform(self, values):
            return values

    class AlwaysPositiveModel:
        def predict_proba(self, values):
            return np.array([[0.0, 1.0] for _ in values])

    bundle = {
        "rf_vectorizer": IdentityVectorizer(),
        "rf": {
            "RF_RESP_DISTRESS": {"mode": "model", "model": AlwaysPositiveModel(), "thr": 0.5},
            "RF_ECLAMPSIA_SIGNS": {"mode": "model", "model": AlwaysPositiveModel(), "thr": 0.5},
        },
    }
    frame = pd.DataFrame([
        {"chief_complaint": "routine visit", "pregnant": "Y", "spo2_pct": 84,
         "bp_systolic": 165, "bp_diastolic": 112},
        {"chief_complaint": "struggling to breathe", "pregnant": "N"},
        {"chief_complaint": "pregnant with blurred vision", "pregnant": "Y"},
    ])

    flags = apply_red_flag_policies(frame, bundle)
    assert "RF_RESP_DISTRESS" not in flags[0]
    assert "RF_ECLAMPSIA_SIGNS" not in flags[0]
    assert "RF_RESP_DISTRESS" in flags[1]
    assert "RF_ECLAMPSIA_SIGNS" in flags[2]
