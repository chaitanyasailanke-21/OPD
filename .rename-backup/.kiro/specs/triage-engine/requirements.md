# Requirements Document

## Introduction

The AIMS Triage Engine is a deterministic, explainable, clinical-decision-support module for the Arundhathi Institute of Medical Sciences & Hospital emergency coordination platform. It replaces the monolithic `src/services/triageEngine.ts` file by splitting responsibility across focused modules inside `src/engine/`. The engine sanitises vital-sign inputs, executes thirteen hard-coded escalation rules, runs a local logistic-regression risk model, applies an asymmetric cost matrix, decides whether to abstain, and routes patients to real AIMS departments — all within 50 ms in the browser with no network calls. A Gemini API integration is available as an optional online enhancement for symptom-tag extraction. The engine is advisory only: qualified staff make all final clinical decisions. A Python evaluation script (`scripts/evaluate.py`) measures triage cost and emergency recall and drives a golden-test runner against a 50-case CSV placeholder.

---

## Glossary

- **AcuityPriority**: Integer 1–5 representing triage urgency (1 = Immediate/Resuscitation, 2 = Emergency, 3 = Urgent, 4 = Semi-Urgent, 5 = Non-Urgent), as defined in `src/types/index.ts`.
- **Abstention**: The engine's declared inability to reach a confident level assignment; the patient is treated as Level 2 priority pending nurse review.
- **AIMS Department**: One of the ten real AIMS departments used for routing: Emergency, Cardiology, General Medicine, Pulmonology, Obstetrics & Gynaecology, Paediatrics, Orthopaedics, Dermatology, Ophthalmology, ENT.
- **Borderline Band**: Model probability in the range 0.25–0.60 (inclusive) where the engine cannot confidently assign a level.
- **Cost Matrix**: Asymmetric penalty weights — under-triage of an emergency: 20×; other under-triage: 3×; over-triage: 1×; abstain: 1.5 fixed.
- **D3 Spec**: The authoritative escalation-rule set R01–R13 and paediatric pulse zones described in the Part D specification provided with this feature request.
- **Escalate-Only Constraint**: The risk model may only raise the urgency level returned by hard rules, never lower it.
- **Fahrenheit Suspect Range**: A temperature value between 90 °F and 110 °F that is likely entered in Fahrenheit and must be converted to Celsius before use.
- **FullTriageEvaluation**: The existing public interface exported from `src/services/triageEngine.ts` and consumed by `src/services/hospitalLogic.ts`. Its shape must remain stable after refactoring.
- **Golden Test**: A CSV-driven regression test that runs each row in `scripts/golden_cases.csv` through the engine and asserts expected level, abstention flag, and routed department.
- **Hard Rule**: One of R01–R13 or the paediatric pulse zone rules; these always override a lower model-suggested level.
- **Intake**: The input interface accepted by `src/engine/index.ts`; a superset of `FullTriageInput`.
- **Local Path**: Execution path that uses only lexicon.json and model.json without any network call.
- **Missing Vital**: A vital sign that is absent, zero (where zero is clinically invalid), or out of valid range; treated as unknown and never silently substituted with a normal value.
- **Risk Model**: The logistic-regression classifier whose coefficients are stored in `src/engine/model.json`.
- **SymptomTagId**: A fixed string union enumerated in `src/engine/index.ts` (and re-exported for callers) identifying a recognised clinical symptom concept.
- **Triage Engine**: The combined pipeline implemented across `src/engine/` modules.
- **TriageResult**: The output interface returned by the `assess` function in `src/engine/index.ts`.

---

## Requirements

### Requirement 1: Module decomposition and backward-compatible refactor

**User Story:** As a platform engineer, I want the triage logic split into focused modules under `src/engine/` so that each concern (sanitisation, rules, scoring, abstention, explanation) can be maintained and tested independently.

#### Acceptance Criteria

1. THE Triage Engine SHALL provide the following source files upon completion of the refactor: `src/engine/index.ts`, `src/engine/sanitize.ts`, `src/engine/rules.ts`, `src/engine/score.ts`, `src/engine/abstain.ts`, `src/engine/explain.ts`, `src/engine/lexicon.json`, and `src/engine/model.json`.
2. THE Triage Engine SHALL export from `src/engine/index.ts` an `assess` function, an `Intake` interface, and a `TriageResult` interface.
3. THE Triage Engine SHALL re-export `FullTriageEvaluation` and `runTriagePipeline` from `src/engine/index.ts` so that `src/services/hospitalLogic.ts` requires no import-path changes after the refactor.
4. WHEN the refactor is complete, THE Platform Build SHALL produce zero TypeScript type errors when `tsc --noEmit` is run.
5. WHEN the refactor is complete, THE old file `src/services/triageEngine.ts` SHALL be removed and replaced by a re-export barrel that forwards all previously exported symbols from `src/engine/index.ts`.
6. THE Triage Engine SHALL complete a full assessment via the local path in under 50 milliseconds in the browser environment without making any network requests; any network request made during local-path execution SHALL automatically fail this requirement even if the 50 ms timing budget is not exceeded.

---

### Requirement 2: Input sanitisation

**User Story:** As a triage nurse, I want the engine to safely handle out-of-range, zero, or Fahrenheit vital-sign values so that bad data never silently produces a falsely reassuring triage level.

#### Acceptance Criteria

1. WHEN systolic BP is 0 or outside the range 50–300 mmHg, THE Sanitizer SHALL mark systolic BP as a Missing Vital and attach a warning to the result.
2. WHEN diastolic BP is 0 or outside the range 20–200 mmHg, THE Sanitizer SHALL mark diastolic BP as a Missing Vital and attach a warning to the result.
3. WHEN systolic BP is present and diastolic BP is present but systolic BP is not greater than diastolic BP, THE Sanitizer SHALL flag the pair as a possible entry error and attach a warning, without substituting either value.
4. WHEN pulse is 0 or outside the range 20–250 bpm, THE Sanitizer SHALL mark pulse as a Missing Vital and attach a warning.
5. WHEN temperature is outside the range 30–45 °C and also within the Fahrenheit Suspect Range 90–110, THE Sanitizer SHALL convert the value to Celsius using the formula `(F − 32) × 5/9`, record both the original Fahrenheit value and the converted Celsius value, and attach a warning asking the nurse to confirm.
6. WHEN temperature is outside the range 30–45 °C and not within the Fahrenheit Suspect Range, THE Sanitizer SHALL mark temperature as a Missing Vital and attach a warning.
7. WHEN SpO2 is 0, THE Sanitizer SHALL mark SpO2 as a Missing Vital and attach a warning.
8. WHEN SpO2 exceeds 100 %, THE Sanitizer SHALL flag the value as out-of-range and attach a warning.
9. WHEN SpO2 is in the range 1–50 % (exclusive of 0), THE Sanitizer SHALL mark SpO2 as a Missing Vital and attach a warning.
10. WHEN patient age is absent or not in the range 0–120 years, THE Sanitizer SHALL apply adult escalation rules and attach a warning that age is missing.
11. IF a vital sign is marked as a Missing Vital, THEN THE Sanitizer SHALL never replace it with a normal or median value.
12. IF one or more critical vitals (SpO2, systolic BP, pulse) are Missing Vitals and no clear symptom tags are present, THEN THE Abstention Module SHALL treat the case as a candidate for abstention (see Requirement 7).

---

### Requirement 3: Hard-coded escalation rules R01–R13

**User Story:** As a clinician, I want thirteen deterministic escalation rules to run before any model scoring so that life-threatening presentations are always caught regardless of model output.

#### Acceptance Criteria

1. WHEN SpO2 is below 90 %, THE Rules Engine SHALL assign Level 1 (R01).
2. WHEN systolic BP is below 80 mmHg, THE Rules Engine SHALL assign Level 1 (R02).
3. WHEN pulse is above 150 bpm or below 40 bpm (using adult thresholds), THE Rules Engine SHALL assign Level 1 (R03).
4. WHEN any of the following symptom tags are present — `unresponsive`, `cardiac_arrest`, `seizure`, `shortness_of_breath` with severity tagged as severe — THE Rules Engine SHALL assign Level 1 (R04).
5. WHEN SpO2 is in the range 90–93 % (inclusive), THE Rules Engine SHALL assign exactly Level 2 (R05).
6. WHEN systolic BP is in the range 80–89 mmHg, THE Rules Engine SHALL assign at minimum Level 2 (R06a).
7. WHEN systolic BP is 180 mmHg or above and any of the symptom tags `chest_pain`, `stroke_signs`, or a neurological tag is present, THE Rules Engine SHALL assign at minimum Level 2 (R06b).
8. WHEN pulse is in the range 120–150 bpm or in the range 40–50 bpm (inclusive), THE Rules Engine SHALL assign at minimum Level 2 (R07).
9. WHEN temperature is 39.5 °C or above, or below 35 °C, THE Rules Engine SHALL assign exactly Level 2 (R08); any escalation beyond Level 2 must be contributed by a separate rule (e.g., R03 or R04), not R08 itself.
10. WHEN any of the following symptom tags are present — `chest_pain`, `stroke_signs`, `poisoning`, `snake_bite`, `severe_bleeding`, `vomiting_blood`, `anaphylaxis` — THE Rules Engine SHALL assign exactly Level 2 as R09's own contributed level, independent of other rules' influence; and if any critical vital is simultaneously abnormal, THE Rules Engine SHALL escalate to Level 1 (R09).
11. WHEN pregnancy-related tags indicating bleeding, seizure, severe headache, or reduced fetal movement are present, THE Rules Engine SHALL assign at minimum Level 2 (R10).
12. WHEN patient age is under 3 months and any fever tag or poor-feeding tag is present, THE Rules Engine SHALL assign at minimum Level 2 (R11).
13. WHEN the `suicidal_ideation` symptom tag is present, THE Rules Engine SHALL assign at minimum Level 2 and set a nurse-contact flag on the result (R12).
14. WHEN the patient has diabetes in known conditions and either a drowsiness or confusion symptom tag is present, THE Rules Engine SHALL assign exactly Level 2 (R13).
15. THE Rules Engine SHALL apply paediatric pulse danger zones: for patients under 1 year, pulse above 180 or below 90 bpm triggers Level 1 or 2; for patients aged 1–5 years, pulse above 160 or below 70 bpm triggers Level 1 or 2; for patients aged 6–12 years, pulse above 140 or below 60 bpm triggers Level 1 or 2.
16. WHEN multiple hard rules fire simultaneously, THE Rules Engine SHALL assign the most urgent (numerically lowest) level among all triggered rules.
17. THE Rules Engine SHALL record the identifier (R01–R13) and a plain-language description of every rule that fired; a rule identifier SHALL be recorded if and only if that rule actually fired during the assessment (biconditional: every fired rule is recorded and no unfired rule is recorded).

---

### Requirement 4: Symptom lexicon and tag extraction

**User Story:** As a triage coordinator, I want the engine to recognise symptom descriptions in English, Telugu, Hindi, and common transliterations so that multilingual patients are not undertriaged due to language.

#### Acceptance Criteria

1. THE Lexicon SHALL be stored as `src/engine/lexicon.json` and SHALL contain entries for each SymptomTagId with concept identifiers, English patterns, Telugu patterns, Hindi patterns, and common transliterated variants.
2. THE Local Lexicon Matcher SHALL run offline without any network calls and SHALL return matched SymptomTagId values for a given complaint text string.
3. WHEN the Gemini API is available and enabled, THE Tag Extractor SHALL call the Gemini API to obtain additional SymptomTagId values from free-text complaint input.
4. WHEN Gemini returns tag candidates, THE Tag Extractor SHALL accept only tags whose identifiers exist in the fixed SymptomTagId union; unrecognised strings SHALL be discarded.
5. THE final set of active tags SHALL be the union of local lexicon matches and Gemini-returned tags; Gemini SHALL NOT remove any tag already identified by the local lexicon.
6. WHEN the Gemini API is unavailable or disabled, THE Triage Engine SHALL complete assessment using local lexicon tags only, with no degradation to core rule evaluation.

---

### Requirement 5: Risk scoring model

**User Story:** As a clinical informatician, I want a logistic-regression risk model to run after hard rules so that borderline cases receive a calibrated probability estimate that can only increase urgency.

#### Acceptance Criteria

1. THE Risk Scorer SHALL load model coefficients from `src/engine/model.json` at module initialisation and SHALL not make any network requests.
2. THE Risk Scorer SHALL compute a calibrated probability score in the range [0, 1] for each assessment.
3. WHEN the model-derived level is more urgent than the rule-derived level, THE Risk Scorer SHALL raise the final level to the model-derived level.
4. WHEN the model-derived level is equal to or less urgent than the rule-derived level, THE Risk Scorer SHALL preserve the rule-derived level unchanged (Escalate-Only Constraint).
5. THE Risk Scorer SHALL identify the top three feature drivers contributing to the probability score and include them in the TriageResult.
6. THE Risk Scorer SHALL apply the asymmetric Cost Matrix: under-triage of an emergency carries a penalty weight of 20, other under-triage carries 3, over-triage carries 1, and abstention carries 1.5; IF the cost matrix values in `model.json` do not satisfy the required ordering (under_triage_emergency > under_triage_other > abstention_cost > over_triage), THEN THE Risk Scorer SHALL reject the configuration and fail initialisation rather than clamping or normalising the values.

---

### Requirement 6: Department routing

**User Story:** As an emergency desk operator, I want each triaged patient automatically routed to a real AIMS department so that the correct clinical team is notified without manual lookup.

#### Acceptance Criteria

1. THE Department Router SHALL map symptom tags to departments using tag-to-department rules evaluated first; a matched tag-to-department rule is final and cannot be overridden by the Risk Model or other downstream logic, with the sole exception of the Level 1/2 override defined in AC 6.2; when no tag-to-department rule matches, THE Department Router SHALL use the Risk Model's top feature, and finally default to General Medicine.
2. WHEN the final AcuityPriority is Level 1 or Level 2, THE Department Router SHALL override any other routing decision and assign the patient to Emergency.
3. THE Department Router SHALL select only from the ten real AIMS departments: Emergency, Cardiology, General Medicine, Pulmonology, Obstetrics & Gynaecology, Paediatrics, Orthopaedics, Dermatology, Ophthalmology, ENT.
4. THE Department Router SHALL record the routing reason in the TriageResult explanation.

---

### Requirement 7: Abstention

**User Story:** As a nurse, I want the engine to signal when it cannot reach a confident level assignment so that uncertain cases are escalated to human review immediately rather than silently assigned a low priority.

#### Acceptance Criteria

1. WHEN critical vitals (SpO2, systolic BP, pulse) are all Missing Vitals and no clear symptom tags are matched, THE Abstention Module SHALL declare abstention.
2. WHEN the complaint text is absent or below 3 characters in length, THE Abstention Module SHALL declare abstention.
3. WHEN the model probability falls within the Borderline Band 0.25–0.60 (inclusive) and no Level 1 hard rule has fired, THE Abstention Module SHALL declare abstention.
4. WHEN hard rules assign Level 1 or Level 2 and the model assigns Level 4 or 5, THE Abstention Module SHALL declare abstention due to strong rule–model disagreement.
5. WHEN abstention is declared, THE Triage Engine SHALL assign the abstained patient an effective AcuityPriority of 2.
6. WHEN abstention is declared, THE TriageResult SHALL include an `abstained` flag set to `true` and an `abstentionHeadline` string explaining the reason in plain language.
7. WHEN abstention is declared, THE Triage Engine SHALL route the patient to Emergency.

---

### Requirement 8: Explainability

**User Story:** As a clinician reviewing a triage recommendation, I want each result to list the exact rules and reasons in plain words so that I can quickly confirm or override the suggestion with full context.

#### Acceptance Criteria

1. THE Explain Module SHALL produce a `plainReasons` array containing one plain-language sentence for each hard rule that fired; WHEN plainReasons generation fails or the array is missing despite one or more hard rules having fired, THE Triage Engine SHALL block the TriageResult from being released to clinicians until plainReasons are successfully produced.
2. THE Explain Module SHALL produce a `redFlags` array listing the SymptomTagIds of all symptom tags that triggered a hard rule.
3. THE Explain Module SHALL produce a `warnings` array containing all sanitisation warnings accumulated during the assessment.
4. THE Explain Module SHALL produce a `matchedSymptomTags` array listing all tags matched by the local lexicon.
5. THE Explain Module SHALL produce a `geminiExtraTags` array listing only the tags contributed by Gemini (empty when Gemini is not used).
6. THE Explain Module SHALL include the top three risk model feature drivers in the TriageResult.
7. THE TriageResult SHALL include an `uncertaintyScore` integer in the range 0–100 representing the engine's confidence, and an `uncertaintyRationale` string.
8. THE TriageResult SHALL include a `clinicalAdvisoryNotice` string reminding reviewers that the result is advisory only and that qualified staff make all final clinical decisions.

---

### Requirement 9: Audit logging

**User Story:** As a compliance officer, I want every triage assessment input, output, override, and latency to be logged so that the system satisfies clinical audit requirements.

#### Acceptance Criteria

1. THE Triage Engine SHALL record the following fields for each assessment: a unique assessment ID, ISO 8601 timestamp, sanitised input snapshot, final AcuityPriority, abstention flag, routed department, latency in milliseconds, all fired rule identifiers, and the model probability score.
2. WHEN a clinician overrides a triage recommendation, THE Audit Log SHALL record the override reason, the overriding clinician's identifier, and the original recommended level alongside the new level.
3. THE Triage Engine SHALL expose the assessment log entry as a field on TriageResult so that callers can persist it via the existing audit infrastructure.

---

### Requirement 10: Safety invariants

**User Story:** As a patient-safety officer, I want the engine to enforce non-negotiable safety invariants so that software defects cannot silently produce a dangerously low triage level.

#### Acceptance Criteria

1. IF a Level 1 hard rule fires, THEN THE Triage Engine SHALL assign AcuityPriority 1 regardless of model output or abstention logic.
2. IF a Missing Vital is present, THEN THE Triage Engine SHALL never assign a level more reassuring than it would assign for a known-normal value of that vital.
3. THE Triage Engine SHALL never reduce an AcuityPriority established by a hard rule; the final level SHALL be the minimum (most urgent) of the rule level and any model escalation.
4. THE Triage Engine SHALL attach the `clinicalAdvisoryNotice` to every TriageResult without exception, affirming that the output is advisory and that all clinical decisions must be made by qualified staff.

---

### Requirement 11: Unit tests

**User Story:** As a developer, I want one unit test per escalation rule and tests for known edge-case inputs so that every hard rule and safety invariant is covered before the code ships.

#### Acceptance Criteria

1. THE Test Suite SHALL contain exactly one test case verifying each of rules R01 through R13 using the `node:test` and `node:assert/strict` modules, co-located with the source files they test.
2. THE Test Suite SHALL include a test verifying that a systolic BP input of 0 is treated as a Missing Vital and does not lower urgency.
3. THE Test Suite SHALL include a test verifying that a temperature input of 96 (Fahrenheit Suspect Range) is converted to Celsius and a nurse-confirmation warning is attached.
4. THE Test Suite SHALL include a test verifying that a model output of Level 4 or 5 does not lower a Level 1 or Level 2 established by a hard rule.
5. WHEN `scripts/golden_cases.csv` contains a header row and zero data rows, THE Golden Test Runner SHALL execute, detect zero data rows, report the test as explicitly skipped or passed with a message visible in test output, and exit with code 0.
6. THE Test Suite SHALL include no new test-runner dependencies beyond the existing `node:test` and `tsx` toolchain.

---

### Requirement 12: Python evaluation script

**User Story:** As a clinical data scientist, I want a Python script that measures triage cost and emergency recall so that model quality can be tracked against labelled data.

#### Acceptance Criteria

1. THE Evaluation Script SHALL be located at `scripts/evaluate.py` and SHALL be runnable with standard Python 3.10+ without installing packages beyond the Python standard library and `numpy`.
2. THE Evaluation Script SHALL implement a `triage_cost(predicted: list[int], actual: list[int]) -> float` function applying the asymmetric Cost Matrix weights defined in Requirement 5.6.
3. THE Evaluation Script SHALL implement an `emergency_recall(predicted: list[int], actual: list[int]) -> float` function computing the fraction of actual Level 1 cases correctly identified as Level 1.
4. THE Evaluation Script SHALL implement a CSV-driven golden test runner that reads `scripts/golden_cases.csv`, runs each row through the engine result assertions, and reports pass/fail counts.
5. WHEN `scripts/golden_cases.csv` contains only the header row and no data rows, THE Evaluation Script SHALL exit with code 0 and print a message indicating zero cases were evaluated.
6. THE golden_cases.csv file SHALL contain a header row with at minimum the columns: `case_id`, `age`, `systolic_bp`, `diastolic_bp`, `pulse`, `spo2`, `temperature_c`, `complaint`, `known_conditions`, `expected_level`, `expected_abstain`, `expected_department`.
