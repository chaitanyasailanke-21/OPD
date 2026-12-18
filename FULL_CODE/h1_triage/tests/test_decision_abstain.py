import numpy as np

from FULL_CODE.h1_triage.decision import choose_action, choose_actions
from FULL_CODE.h1_triage.models.rules_engine import ABSTAIN, evaluate
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.vitals import clean
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags


def test_cap_keeps_highest_abstain_advantage_and_preserves_forced_referrals():
    # A small emergency tail makes referral preferable; the larger tail has
    # the greater expected-cost advantage and must win the limited slot.
    q = np.array([[0.40, 0.00, 0.00, 0.00, 0.60]] +
                 [[0.10, 0.00, 0.00, 0.00, 0.90]] * 8 +
                 [[0.00, 0.00, 0.00, 0.00, 1.00]])
    forced = np.zeros(10, dtype=bool)
    forced[-1] = True
    result = choose_actions(q, 1.0, [None] * 10, forced, max_abstain_rate=0.2)

    assert result[0] == 0  # higher expected-cost advantage
    assert np.all(result[1:9] != 0)
    assert result[-1] == 0  # Section 7 referral survives even at the cap
    assert int(np.sum(result == 0)) == 2


def test_hard_floor_is_never_lowered_by_cap():
    q = np.array([[0.00, 0.00, 0.00, 0.00, 1.00]])
    result = choose_actions(q, 1.0, [2], np.array([False]), max_abstain_rate=0.0)
    assert result.tolist() == [2]


def test_unassessable_rows_can_exceed_abstain_rate_cap():
    q = np.tile(np.array([[0.0, 0.0, 0.0, 0.0, 1.0]]), (3, 1))
    result = choose_actions(q, 1.0, [None] * 3, np.array([True, True, False]),
                            max_abstain_rate=0.0)
    assert result.tolist() == [0, 0, 5]


def test_primer_section_7_unassessable_forms_always_abstain():
    for complaint in ("", "?", "doctor ko dikhana hai", "pt lang not understood", "patient not able to explain"):
        features = extract(chief_complaint=complaint, age_years=40)
        result = evaluate(clean(pulse_bpm=80), [], features, age=40)
        assert result.triage_level == ABSTAIN, (complaint, result.triage_level)
        assert result.department == ""
        assert result.is_abstain


def test_primer_section_7_requires_at_most_one_usable_vital_and_no_informationless_complaint():
    no_info = extract(chief_complaint="same", age_years=40)
    two_vitals = evaluate(clean(pulse_bpm=80, temp_c=37), [], no_info, age=40)
    informative = extract(chief_complaint="mild fever", age_years=40)
    fever = evaluate(clean(temp_c=37), [], informative, age=40)

    assert not two_vitals.is_abstain
    assert not fever.is_abstain


def test_abstaining_does_not_hide_vital_red_flags():
    features = extract(chief_complaint="doctor ko dikhana hai", age_years=0, age_months=2)
    vitals = clean(temp_c=38.2)
    flags = evaluate_red_flags(features, vitals, age=2 / 12)
    result = evaluate(vitals, flags, features, age=2 / 12)

    assert result.is_abstain
    assert "RF_HIGH_FEVER_INFANT" in result.red_flags


def test_abstain_penalty_is_tunable_and_supports_fold_specific_assessability_priors():
    q = np.array([0.10, 0.0, 0.0, 0.0, 0.90])
    assert choose_action(q, 1.0, abstain_penalty=0.5) == 0
    assert choose_action(q, 1.0, abstain_penalty=3.0) != 0

    actions = choose_actions(np.tile(q, (2, 1)), np.array([0.25, 1.0]), [None, None],
                             np.array([False, False]), abstain_penalty=3.0)
    assert actions[0] == 0
    assert actions[1] != 0
