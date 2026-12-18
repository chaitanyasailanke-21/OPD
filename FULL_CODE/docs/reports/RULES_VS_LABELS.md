# Section 8 vital rules versus training labels

- Date: 2026-12-15
- Labeled training visits: 21,455
- Scope: training data only. No validation-week or hidden-test rows were read.
- Method: apply `utils/vitals.py` cleaning and the existing Section 8 functions in engine order (Level 1; otherwise Level 2 danger-zone; otherwise Level 3 amber). For agreements, no vital rule defaults to Level 4; text, red flags, and resource rules are excluded. This is a diagnostic comparison, not a clinical validation.
- Label caveat: primer Section 1 says labels use hidden true vitals, while inputs contain recorded vitals; disagreement can reflect noisy/missing recorded values.

## Overall results

| Measure | Visits | Share of training |
|---|---:|---:|
| Section 8 vital-only output equals true level | 10,450 | 48.71% |
| Section 8 vital-only output within one level | 20,094 | 93.66% |
| No vital rule fired but true level is 1–3 (under-fired) | 2,954 | 13.77% |

## Per-rule results

Violation: the true level is less urgent than the rule floor (true level number > floor). For the top-pairs column, each pair is age band / true level.

| Rule | Floor | Fired | Violations | Violation rate | Five most common violation pairs |
|---|---:|---:|---:|---:|---|
| `DBP_PREG_110` | L2 | 13 | 0 | 0.00% | — |
| `DBP_PREG_AMBER` | L3 | 46 | 0 | 0.00% | — |
| `HR_AMBER_ADULT` | L3 | 260 | 0 | 0.00% | — |
| `HR_BRADY_CHILD` | L1 | 8 | 8 | 100.00% | Under 2/L4 (4), 2-14/L4 (2), Under 2/L2 (1), 2-14/L3 (1) |
| `HR_DANGER_ADULT` | L2 | 81 | 61 | 75.31% | 15-59/L4 (29), 15-59/L5 (22), 15-59/L3 (5), 60+/L5 (3), 60+/L4 (2) |
| `HR_DANGER_CHILD` | L2 | 381 | 335 | 87.93% | Under 2/L4 (204), Under 2/L3 (90), 2-14/L3 (20), 2-14/L4 (14), Under 2/L5 (6) |
| `HR_DANGER_INFANT` | L2 | 5 | 0 | 0.00% | — |
| `HR_DANGER_SCHOOLAGE` | L2 | 703 | 666 | 94.74% | 2-14/L4 (268), Under 2/L4 (192), 2-14/L3 (116), Under 2/L5 (32), 2-14/L5 (30) |
| `HR_DANGER_TODDLER` | L2 | 32 | 0 | 0.00% | — |
| `SBP_DANGER_HIGH` | L2 | 13 | 0 | 0.00% | — |
| `SBP_DANGER_LOW` | L2 | 19 | 0 | 0.00% | — |
| `SBP_PREG_160` | L2 | 15 | 0 | 0.00% | — |
| `SBP_PREG_AMBER` | L3 | 46 | 0 | 0.00% | — |
| `SBP_PALS_CHILD` | L1 | 0 | 0 | N/A (no fires) | — |
| `SBP_PALS_INFANT` | L1 | 0 | 0 | N/A (no fires) | — |
| `SBP_PALS_NEONATE` | L1 | 0 | 0 | N/A (no fires) | — |
| `SBP_SHOCK_80` | L1 | 30 | 0 | 0.00% | — |
| `SPO2_AMBER_9293` | L3 | 265 | 6 | 2.26% | 60+/L4 (3), 15-59/L4 (1), 2-14/L5 (1), 15-59/L5 (1) |
| `SPO2_CRITICAL_85` | L1 | 60 | 44 | 73.33% | 15-59/L4 (17), 15-59/L5 (16), 60+/L5 (4), 60+/L3 (3), 60+/L4 (2) |
| `SPO2_CRITICAL_90_RESP` | L1 | 6 | 2 | 33.33% | 60+/L2 (2) |
| `SPO2_DANGER_92` | L2 | 109 | 17 | 15.60% | 15-59/L5 (5), 15-59/L4 (5), 15-59/L3 (3), 60+/L5 (2), 60+/L4 (1) |
| `TEMP_AMBER_391` | L3 | 816 | 0 | 0.00% | — |
| `TEMP_HYPO_35` | L2 | 0 | 0 | N/A (no fires) | — |
| `TEMP_INFANT_COLD` | L2 | 0 | 0 | N/A (no fires) | — |
| `TEMP_INFANT_FEVER` | L2 | 20 | 0 | 0.00% | — |

## Cause checks and proposed changes

Examples are synthetic. A boundary-near mismatch is a review lead, not proof of a wrong clinical threshold. Cleaning and context fields are checked in violating examples where possible. Counterfactuals remove one rule from the training-only vital rule output; they are estimates, not applied changes.

### `HR_BRADY_CHILD` (8/8; 100.0%)

**Potential threshold/age-band cause:** visit `OPD-44AYZTSZ`: true L4, age=2.0y (2-14), clean SBP/DBP=None/None, HR=26.0, Temp=38.8C, SpO2=100.0%; raw SBP/DBP/temp=None/None/38.8; pregnant=blank, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-16VC9NKO`: true L4, age=0.6666666666666666y (Under 2), clean SBP/DBP=None/None, HR=54.0, Temp=38.2C, SpO2=97.0%; raw SBP/DBP/temp=0.0/0.0/38.2; pregnant=blank, age_months=8.0, arrival_mode=walk-in. Detected: zero BP pair.

**Potential omitted-context cause:** visit `OPD-44AYZTSZ`: true L4, age=2.0y (2-14), clean SBP/DBP=None/None, HR=26.0, Temp=38.8C, SpO2=100.0%; raw SBP/DBP/temp=None/None/38.8; pregnant=blank, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 7 training visits closer to their label (19 level steps) and 1 farther away (1 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `HR_DANGER_ADULT` (61/81; 75.3%)

**Potential threshold/age-band cause:** visit `OPD-9XXVQRFF`: true L4, age=25.0y (15-59), clean SBP/DBP=110.0/66.0, HR=188.0, Temp=38.2C, SpO2=98.0%; raw SBP/DBP/temp=110.0/66.0/38.2; pregnant=N, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-3XHHRIHJ`: true L5, age=54.0y (15-59), clean SBP/DBP=160.0/100.0, HR=180.0, Temp=36.9C, SpO2=None%; raw SBP/DBP/temp=100.0/160.0/36.9; pregnant=blank, age_months=None, arrival_mode=walk-in. Detected: SBP/DBP swap.

**Potential omitted-context cause:** visit `OPD-9XXVQRFF`: true L4, age=25.0y (15-59), clean SBP/DBP=110.0/66.0, HR=188.0, Temp=38.2C, SpO2=98.0%; raw SBP/DBP/temp=110.0/66.0/38.2; pregnant=N, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 56 training visits closer to their label (112 level steps) and 18 farther away (36 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `HR_DANGER_CHILD` (335/381; 87.9%)

**Potential threshold/age-band cause:** visit `OPD-GJFZ44FB`: true L4, age=1.5y (Under 2), clean SBP/DBP=90.0/60.0, HR=144.0, Temp=38.4C, SpO2=99.0%; raw SBP/DBP/temp=60.0/90.0/38.4; pregnant=blank, age_months=18.0, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-GJFZ44FB`: true L4, age=1.5y (Under 2), clean SBP/DBP=90.0/60.0, HR=144.0, Temp=38.4C, SpO2=99.0%; raw SBP/DBP/temp=60.0/90.0/38.4; pregnant=blank, age_months=18.0, arrival_mode=walk-in. Detected: SBP/DBP swap.

**Potential omitted-context cause:** visit `OPD-GJFZ44FB`: true L4, age=1.5y (Under 2), clean SBP/DBP=90.0/60.0, HR=144.0, Temp=38.4C, SpO2=99.0%; raw SBP/DBP/temp=60.0/90.0/38.4; pregnant=blank, age_months=18.0, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 225 training visits closer to their label (450 level steps) and 35 farther away (70 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `HR_DANGER_SCHOOLAGE` (666/703; 94.7%)

**Potential threshold/age-band cause:** visit `OPD-U83M6KNY`: true L4, age=2.0y (2-14), clean SBP/DBP=90.0/52.0, HR=124.0, Temp=36.9C, SpO2=100.0%; raw SBP/DBP/temp=90.0/52.0/36.9; pregnant=blank, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-Q3NHZHKH`: true L4, age=5.0y (2-14), clean SBP/DBP=None/None, HR=122.0, Temp=38.22222222222222C, SpO2=96.0%; raw SBP/DBP/temp=None/None/100.8; pregnant=blank, age_months=None, arrival_mode=walk-in. Detected: Fahrenheit conversion.

**Potential omitted-context cause:** visit `OPD-U83M6KNY`: true L4, age=2.0y (2-14), clean SBP/DBP=90.0/52.0, HR=124.0, Temp=36.9C, SpO2=100.0%; raw SBP/DBP/temp=90.0/52.0/36.9; pregnant=blank, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 522 training visits closer to their label (1,044 level steps) and 28 farther away (56 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `SPO2_CRITICAL_85` (44/60; 73.3%)

**Potential threshold/age-band cause:** visit `OPD-YS75H24T`: true L4, age=40.0y (15-59), clean SBP/DBP=130.0/80.0, HR=98.0, Temp=36.7C, SpO2=69.0%; raw SBP/DBP/temp=130.0/80.0/36.7; pregnant=N, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-W3FUEQL9`: true L4, age=71.0y (60+), clean SBP/DBP=140.0/80.0, HR=99.0, Temp=37.888888888888886C, SpO2=84.0%; raw SBP/DBP/temp=140.0/80.0/100.2; pregnant=blank, age_months=None, arrival_mode=walk-in. Detected: Fahrenheit conversion.

**Potential omitted-context cause:** visit `OPD-YS75H24T`: true L4, age=40.0y (15-59), clean SBP/DBP=130.0/80.0, HR=98.0, Temp=36.7C, SpO2=69.0%; raw SBP/DBP/temp=130.0/80.0/36.7; pregnant=N, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 43 training visits closer to their label (121 level steps) and 17 farther away (49 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `SPO2_CRITICAL_90_RESP` (2/6; 33.3%)

**Potential threshold/age-band cause:** visit `OPD-DQP1HMRF`: true L2, age=85.0y (60+), clean SBP/DBP=110.0/74.0, HR=96.0, Temp=38.9C, SpO2=87.0%; raw SBP/DBP/temp=110.0/74.0/38.9; pregnant=blank, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** visit `OPD-JPAGVLC5`: true L2, age=62.0y (60+), clean SBP/DBP=130.0/80.0, HR=104.0, Temp=38.8C, SpO2=88.0%; raw SBP/DBP/temp=80.0/130.0/38.8; pregnant=blank, age_months=None, arrival_mode=walk-in. Detected: SBP/DBP swap.

**Potential omitted-context cause:** visit `OPD-DQP1HMRF`: true L2, age=85.0y (60+), clean SBP/DBP=110.0/74.0, HR=96.0, Temp=38.9C, SpO2=87.0%; raw SBP/DBP/temp=110.0/74.0/38.9; pregnant=blank, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 0 training visits closer to their label (0 level steps) and 6 farther away (14 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

### `SPO2_DANGER_92` (17/109; 15.6%)

**Potential threshold/age-band cause:** visit `OPD-R29JXJQU`: true L5, age=19.0y (15-59), clean SBP/DBP=110.0/70.0, HR=99.0, Temp=37.0C, SpO2=85.0%; raw SBP/DBP/temp=110.0/70.0/37.0; pregnant=blank, age_months=None, arrival_mode=walk-in.
The recorded cleaned value triggers this rule while the label is less urgent. Because the target uses hidden true vitals, this does not establish that the threshold or age band is wrong.

**Potential cleaning cause:** No violating fired case had a swap, Fahrenheit conversion, or zero BP pair. Example transformed firing, not a violation: visit `OPD-LYMO6WYL`: true L2, age=2.0y (2-14), clean SBP/DBP=None/None, HR=140.0, Temp=38.111111111111114C, SpO2=90.0%; raw SBP/DBP/temp=None/None/100.6; pregnant=blank, age_months=None, arrival_mode=walk-in. (Fahrenheit conversion).

**Potential omitted-context cause:** visit `OPD-R29JXJQU`: true L5, age=19.0y (15-59), clean SBP/DBP=110.0/70.0, HR=99.0, Temp=37.0C, SpO2=85.0%; raw SBP/DBP/temp=110.0/70.0/37.0; pregnant=blank, age_months=None, arrival_mode=walk-in.
Pregnancy/month-based age are inputs to relevant rules; arrival mode is not a Section 8 vital trigger. Presence is not evidence of causality.

**Proposed change (not applied):** Review this rule and source-label generation with the rubric owner. Removing only this trigger would move 14 training visits closer to their label (28 level steps) and 74 farther away (148 level steps), with other rules unchanged. This is not a recommendation to weaken a safety floor.

## Focused cause scan for rules above 10%

The counts below are co-occurrences among that rule's violations, not causal attribution. Example IDs are synthetic. A zero in a cause column means no such violating example was observed.

| Rule | SBP/DBP swapped | BP 0/0 | Fahrenheit conversion | pregnant=Y | age_months present | non-walk-in arrival |
|---|---|---|---|---|---|---|
| `HR_BRADY_CHILD` | 0 | 1 (`OPD-16VC9NKO`) | 0 | 0 | 4 (`OPD-H61V642L`) | 1 (`OPD-TLEBC8LJ`) |
| `HR_DANGER_ADULT` | 1 (`OPD-3XHHRIHJ`) | 0 | 1 (`OPD-RIIQLRSJ`) | 3 (`OPD-FHY4U2LI`) | 0 | 6 (`OPD-HEPINKA8`) |
| `HR_DANGER_CHILD` | 6 (`OPD-GJFZ44FB`) | 3 (`OPD-Z606206E`) | 16 (`OPD-6T890XYX`) | 0 | 300 (`OPD-GJFZ44FB`) | 57 (`OPD-H5246ZQ7`) |
| `HR_DANGER_SCHOOLAGE` | 11 (`OPD-5UF9BTQC`) | 9 (`OPD-4Z3RO05A`) | 30 (`OPD-Q3NHZHKH`) | 0 | 252 (`OPD-ULPG5CXZ`) | 91 (`OPD-KJNYM4PG`) |
| `SPO2_CRITICAL_85` | 1 (`OPD-Z15UBSEG`) | 0 | 1 (`OPD-W3FUEQL9`) | 2 (`OPD-UY3A5NPX`) | 0 | 5 (`OPD-F9035ZHH`) |
| `SPO2_CRITICAL_90_RESP` | 1 (`OPD-JPAGVLC5`) | 0 | 0 | 0 | 0 | 0 |
| `SPO2_DANGER_92` | 0 | 0 | 0 | 0 | 0 | 1 (`OPD-FULS3MII`) |

Age-month presence may be expected for young children rather than an error. Arrival mode does not alter Section 8 vital thresholds. The transform counts are included to guide review of the raw-to-cleaned path; the firing rules in this table are heart-rate and SpO2 rules, so unrelated BP or temperature transformations do not by themselves explain their violations.

## Limitations

This synthetic-data audit cannot determine whether a clinical threshold is incorrect: labels are generated from latent true state, but the rule layer evaluates recorded values after cleaning. Any rule change requires review against the primer and label-generation logic. No rule, cleaner, threshold, or training data was changed.
