# M5 abstention-cap policy

## Selection rule (frozen before OOF cap results)

Use training-only out-of-fold predictions for every comparison. Treat the uncapped expected-cost policy as the reference. Among the fixed caps 15%, 10%, and 5%, choose the **smallest cap** whose official primary score is no more than 0.01 below the uncapped training-OOF primary score. If no capped option meets that limit, choose the capped option with the highest training-OOF primary score; break ties in favour of the smaller cap. Do not use validation results to change this choice.

## Application rule

Primer Section 7 unassessable cases always ABSTAIN and are protected even when their count alone exceeds the selected cap. The cap applies to total ABSTAIN calls, so the discretionary budget is `max(0, floor(cap × batch_size) - forced_unassessable_count)`. For all other cases where expected-cost selection chooses ABSTAIN, compute its advantage as the lowest expected cost among numeric levels allowed by the Section 8 floor minus the expected cost of ABSTAIN. Keep ABSTAIN for the cases with the largest advantages up to the remaining budget. Assign every displaced case its lowest-expected-cost numeric level subject to the same hard floor. Resolve equal advantages by stable input order.

## Reporting definitions

- Strict emergency recall: true emergencies assigned explicit Level 1 or 2 divided by all true emergencies.
- Inclusive emergency recall: strict catches plus true emergencies assigned ABSTAIN, divided by all true emergencies.
- Share flagged: predictions at Level 1 or 2, plus ABSTAIN referrals, divided by all visits.
- The four cap comparisons and cap selection are training-OOF results. The selected cap is applied once to the untouched validation week and scored once with the official evaluator; that score is a report, not a tuning signal.

## Frozen selection

The training-OOF comparison selected **10%** under the rule above: it is the smallest tested cap with a primary-score loss of at most 0.01 versus uncapped. This choice is frozen before validation scoring. Section 7 forced referrals remain even if they alone exceed the cap.

## Corrected OOF selection

An initial run was superseded after I found that its calibrator was evaluated on rows whose labels had trained that calibrator. The corrected run cross-fits the calibrator as well as the level estimator. It again selected **10%** under the frozen rule: uncapped primary 0.564536, 15% 0.566707, 10% 0.557396, and 5% 0.544527. The 10% cap was frozen before the corrected validation score. Full cap metrics are in `FULL_CODE/h1_triage/reports/M5_ABSTAIN_OOF_V2.md`.

## Validation result and judge answer

The earlier validation result is retained only as superseded history in `FULL_CODE/h1_triage/reports/M5_ABSTAIN_VALIDATION.json`; it is not the corrected experiment result. The corrected selected-cap run in `FULL_CODE/h1_triage/reports/M5_ABSTAIN_VALIDATION_V2.json` scored primary 0.560278, strict recall 0.627907, inclusive recall 0.800000, and 553 ABSTAIN referrals out of 5,533 (9.9946%). It was scored once after the cap was frozen and was not used to change the cap.

> We abstain on 10.0% of patients because, for those cases, the calibrated expected cost of assigning a triage level is higher than referring the patient to a nurse. We also always refer cases the primer says cannot be assessed. The cap was chosen using training-only cross-validation before the validation week was scored. ABSTAIN means clinician review; it is not an automated diagnosis or care decision.
