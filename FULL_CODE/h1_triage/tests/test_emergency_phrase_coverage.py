from FULL_CODE.h1_triage.models.rules_engine import evaluate
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.vitals import clean


def _decision(complaint: str):
    features = extract(chief_complaint=complaint, age_years=35)
    vitals = clean()
    flags = evaluate_red_flags(features, vitals, age=35)
    return features, flags, evaluate(vitals, flags, features, age=35)


def test_severe_difficulty_breathing_emergency_phrase():
    _, flags, decision = _decision("severe difficulty breathing")
    assert "RF_RESP_DISTRESS" in flags
    assert decision.triage_level <= 2


def test_pesticide_ingestion_emergency_phrase():
    _, flags, decision = _decision("pesticide ingestion")
    assert "RF_POISONING" in flags
    assert decision.triage_level <= 2


def test_unconsciousness_gets_level_one():
    _, flags, decision = _decision("unconscious")
    assert "RF_ALTERED_SENSORIUM" in flags
    assert decision.triage_level == 1


def test_negated_and_historical_language_does_not_fire():
    _, flags, decision = _decision("not unconscious; history of pesticide ingestion years ago")
    assert "RF_ALTERED_SENSORIUM" not in flags
    assert "RF_POISONING" not in flags
    assert decision.triage_level not in (1, 2)
