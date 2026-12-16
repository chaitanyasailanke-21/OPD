# M7 — Training OOF operating curve

Rows: 6608 time-forward OOF visits from M6. No validation or hidden-test rows were used. M5 expected-cost ABSTAIN caps were recomputed from the same calibrated OOF probabilities.

## Marked points

| Point | Target / actual flag rate | Strict recall | ABSTAIN share | Workload / 800 day | Cost | Recall lost vs optimum | Workload saved vs optimum |
|---|---:|---:|---:|---:|---:|---:|---:|
| Metric optimum | 19% / 18.99% | 87.59% | 1.26% | 162.0 | 5608.5 | 0.00% | 0.0 |
| Chosen point (15% target, 10% ABSTAIN cap) | 15% / 15.00% | 75.56% | 4.15% | 153.1 | 5936.5 | 12.03% | 8.8 |
| Hospital alternative (10% target, 10% ABSTAIN cap) | 10% / 13.98% | 60.53% | 4.31% | 146.4 | 6583.5 | 27.07% | 15.6 |

Section 8 emergency floors alone flagged 13.98% of this OOF sample, so target rates below that are raised to the floor. The selected presentation point is 15% target; the hospital alternative is 10% target. The chosen operating rate is an explicit presentation assumption, not an observed hospital policy.

## README paragraph

The scoring metric makes a missed emergency 20 times worse than over-triage, so the best score flags anyone above about 8 to 10 percent risk. A real hospital would choose its own balance; here is the curve.
In this training OOF run, the hard rule floor raises the minimum explicit Level 1/2 share to 13.98%; 8–10% targets are therefore not attainable without weakening rules, which this system does not do.
