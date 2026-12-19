from FULL_CODE.h1_triage.utils.text_features import extract


def test_negated_chest_pain_alias_does_not_set_cardiac_red_flag():
    features = extract("no chest pn", age_years=42)
    assert features["rf_chest_pain_cardiac"] == 0.0


def test_positive_chest_pain_alias_sets_cardiac_red_flag():
    features = extract("chest pn since morning", age_years=42)
    assert features["rf_chest_pain_cardiac"] == 1.0


def test_negated_chest_pain_with_sweating_does_not_set_cardiac_flag():
    features = extract("no chest pain, sweating after exercise", age_years=42)
    assert features["rf_chest_pain_cardiac"] == 0.0
