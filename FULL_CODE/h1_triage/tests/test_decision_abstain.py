import numpy as np

from FULL_CODE.h1_triage.decision import choose_actions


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
