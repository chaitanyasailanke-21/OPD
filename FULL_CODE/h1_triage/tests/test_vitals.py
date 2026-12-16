from FULL_CODE.h1_triage.models.rules_engine import evaluate
from FULL_CODE.h1_triage.utils.vitals import clean


def test_sbp_40_with_normal_complaint_triggers_section8_level1():
    cv = clean(bp_systolic=40)
    decision = evaluate(cv, [], {"complaint_len": 11}, age=30)

    assert cv.sbp == 40
    assert decision.triage_level == 1


def test_sbp_19_and_261_are_missing():
    assert clean(bp_systolic=19).sbp is None
    assert clean(bp_systolic=261).sbp is None


def test_sbp_20_and_260_are_accepted():
    assert clean(bp_systolic=20).sbp == 20
    assert clean(bp_systolic=260).sbp == 260
