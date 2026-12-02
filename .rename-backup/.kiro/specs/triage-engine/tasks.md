# Implementation Plan: Triage Engine

## Overview

Refactor the monolithic `src/services/triageEngine.ts` into a focused `src/engine/` module suite
covering sanitisation, hard rules (R01–R13), logistic-regression scoring, abstention, and
explainability. The existing public symbols (`FullTriageEvaluation`, `runTriagePipeline`, etc.)
remain importable from their current path via a re-export barrel, so `hospitalLogic.ts` and all
other callers require no import-path changes. A Python evaluation script is added under `scripts/`.

The implementation language is **TypeScript** (frontend) and **Python 3.10+** (evaluation script),
matching the project stack.

---

## Tasks

- [x] 1. Create `src/engine/lexicon.json` — multilingual symptom concept dictionary
  - Define the JSON structure: `{ "version": "1.0", "entries": [...] }`
  - Add one entry per `SymptomTagId` (all 24 tags from the existing `triageEngine.ts` union, plus
    new tags required by R01–R13: `poisoning`, `snake_bite`, `vomiting_blood`, `anaphylaxis`,
    `pregnancy_related`, `poor_feeding`, `eye_symptoms`, `ear_nose_throat`)
  - Each entry must include: `id`, `severity` (1–5), and `patterns` with `en`, `te`, `hi`, and
    `transliteration` arrays
  - Telugu and Hindi patterns must cover the most common complaint phrases for each concept
  - Transliteration array must include romanised Telugu/Hindi variants (e.g. `"gunde noppi"`)
  - _Requirements: 4.1, 4.2_

- [x] 2. Create `src/engine/model.json` — logistic-regression weights and cost matrix
  - Emit the exact JSON shape from the design: `intercept`, `thresholds`, `coefficients`,
    `featureLabels`, and `costMatrix`
  - Coefficients must match the values in the design document exactly
  - Threshold keys: `l1`, `l2`, `borderlineLow`, `l3`
  - Cost matrix keys: `underTriageEmergency` (20), `underTriageOther` (3), `overTriage` (1),
    `abstain` (1.5)
  - _Requirements: 5.1, 5.6, 12.2_

- [x] 3. Create `src/engine/sanitize.ts` — vital-sign validation and Fahrenheit detection
  - Export `FahrenheitSuspect` interface and `CleanIntake` interface as defined in the design
  - Export `sanitizeIntake(intake: Intake): CleanIntake` function
  - Implement `parseNum()` helper: coerces `number | string | null | undefined` → `number |
    undefined`; rejects non-finite strings
  - Validate `heartRate` in `[20, 250]`; mark as Missing Vital if 0 or out-of-range
  - Validate `bloodPressureSys` in `[50, 300]`; mark missing if 0 or out-of-range
  - Validate `bloodPressureDia` in `[20, 200]`; mark missing if 0 or out-of-range
  - If both BP values are individually valid but `systolic <= diastolic`, mark both missing and
    attach a warning (do not substitute either value)
  - Validate `spO2`: 0 → missing; `> 100` → out-of-range warning + missing; `(0, 50]` → missing
  - Validate `temperatureC`: if outside `[30, 45]` and within `[90, 110]` → Fahrenheit suspect
    path (convert using `(F−32)×5/9`, round to 1 dp, record both values, mark temp missing,
    attach confirmation warning); if outside `[30, 45]` and outside `[90, 110]` → mark missing
  - Validate `age`: absent or outside `[0, 120]` → `age=undefined`, `ageIsEstimated=true`
  - Never substitute a Missing Vital with a default normal value
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11_

- [x] 4. Create `src/engine/rules.ts` — hard rules R01–R13 and paediatric pulse zones
  - Import `CleanIntake` from `./sanitize` and `SymptomTagId` / `AcuityPriority` from the types
  - Export `FiredRule` and `RuleResult` interfaces as defined in the design
  - Export `applyRules(clean: CleanIntake, tags: SymptomTagId[]): RuleResult` function
  - Implement the `PAED_PULSE_ZONES` lookup table exactly as specified in the design
  - Implement all 13 rules (R01–R13) plus `PAED_PULSE` as independent closures — do not
    short-circuit; all rules evaluate and all results contribute
  - R01: SpO2 < 90 → Level 1
  - R02: systolicBP < 80 → Level 1
  - R03: pulse > 150 or < 40 (adult) → Level 1
  - R04: tags ∈ {`unresponsive`, `cardiac_arrest`, `seizure`, `shortness_of_breath`+severe} → Level 1
  - R05: SpO2 ∈ [90, 93] → Level 2
  - R06a: systolicBP ∈ [80, 89] → Level 2
  - R06b: systolicBP ≥ 180 AND tag ∈ {`chest_pain`, `stroke_signs`, neurological tag} → Level 2
  - R07: pulse ∈ [120, 150] or [40, 50] → Level 2
  - R08: temp ≥ 39.5°C or temp < 35°C → Level 2
  - R09: tags ∈ {`chest_pain`, `stroke_signs`, `poisoning`, `snake_bite`, `severe_bleeding`,
    `vomiting_blood`, `anaphylaxis`} → Level 2; escalate to Level 1 if any critical vital
    simultaneously abnormal
  - R10: pregnancy tags (bleeding, seizure, severe headache, reduced fetal movement) → Level 2
  - R11: age < 3 months AND (fever or `poor_feeding` tag) → Level 2
  - R12: `suicidal_ideation` tag → Level 2 + set `selfHarmFlag = true`
  - R13: diabetes in `knownConditions` AND (`drowsiness` or `confusion` tag) → Level 2
  - `PAED_PULSE`: age < 12 years AND pulse in paediatric danger zone → Level 1 or 2
  - Assign most urgent (numerically lowest) level across all fired rules as `minLevel`
  - Record `firedRules` array with `id`, `description`, `level`, and `redFlagTags` for every
    fired rule
  - _Requirements: 3.1–3.17_

- [x] 5. Create `src/engine/score.ts` — logistic-regression risk model
  - Import `model.json` as a static JSON import (no dynamic import, no network call)
  - Export `ModelDriver` and `ModelResult` interfaces as defined in the design
  - Export `scoreModel(clean: CleanIntake, tags: SymptomTagId[]): ModelResult` function
  - Extract the nine features: `spO2Norm`, `systolicNorm`, `pulseNorm`, `tempNorm`, `ageRisk`,
    `tagSeverity`, `missingCriticalVitals`, `knownConditionsRisk`, `medicationRisk`
  - Compute logistic function: `p = 1 / (1 + exp(-(β₀ + Σ βᵢfᵢ)))`
  - Map probability to level using thresholds from `model.json`
  - Identify top-3 feature drivers sorted by `|βᵢ × fᵢ|` descending; include human-readable
    labels from `model.json`
  - Enforce escalate-only constraint: `suggestedLevel` from model can raise but never lower the
    rule-derived floor (this is the caller's responsibility in `index.ts`, but `scoreModel` must
    return an unconstrained `suggestedLevel` for the orchestrator to compare)
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 10.3_

- [x] 6. Create `src/engine/abstain.ts` — abstention decision logic
  - Export `DecisionResult` interface as defined in the design
  - Export `decide(params: { clean: CleanIntake; ruleResult: RuleResult; modelResult: ModelResult; complaintText: string; tags: SymptomTagId[] }): DecisionResult` function
  - Implement the four abstention triggers in priority order:
    1. Complaint text `trim().length < 3` → abstain
    2. All three critical vitals (SpO2, systolicBP, pulse) are Missing Vitals AND `tags.length === 0` → abstain
    3. `emergencyProbability ∈ [0.25, 0.60]` AND no Level 1 hard rule fired → abstain
    4. `ruleMinLevel ∈ {1, 2}` AND `modelSuggestedLevel ∈ {4, 5}` → abstain
  - If Level 1 hard rule fired, return `{ finalLevel: 1, abstain: false }` immediately
  - When abstaining: `finalLevel = 2`, `abstain = true`, `abstainReason` = plain-language headline
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 10.1_

- [x] 7. Create `src/engine/explain.ts` — explanation assembly and department routing
  - Export `AimsDepartment` type (the ten valid AIMS departments as a string union)
  - Export `buildExplanation` and `routeDepartment` functions
  - Implement `routeDepartment` with the priority order from the design:
    1. Level 1 or 2 → `'Emergency'` (unconditional override)
    2. `abstained` → `'Emergency'`
    3. Tag-to-department table (`TAG_DEPT_MAP`) — first match wins
    4. If `age < 16` and level ≤ 4 → `'Paediatrics'`
    5. Model's top driver → map to relevant department
    6. Default → `'General Medicine'`
  - Implement `computeUncertainty(clean, prob, abstained)` using the formula from the design
  - `buildExplanation` must assemble: `plainReasons`, `redFlags`, `warnings`, `matchedSymptomTags`,
    `geminiExtraTags`, `drivers`, `uncertaintyScore`, `uncertaintyRationale`, `routingReason`,
    `selfHarmFlag`
  - `TriageResult.clinicalAdvisoryNotice` must be a fixed non-empty string on every call
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 8.1–8.8_

- [x] 8. Create `src/engine/index.ts` — pipeline orchestrator and public API
  - Define and export `Intake` interface (superset of existing `FullTriageInput`)
  - Define and export `TriageResult` interface (superset of existing `FullTriageEvaluation`)
  - Export the `SymptomTagId` union (extended with all new tags from lexicon)
  - Implement `assess(intake: Intake): TriageResult` following the seven pipeline stages:
    `sanitize → localTags → applyRules → scoreModel → decide → explain → buildResult`
  - Implement `matchLexicon(text, lexicon)` using the normalise-then-includes strategy from
    the design (lowercase, strip accents, collapse whitespace); no RegExp, no new dependencies
  - Enforce escalate-only: `finalLevel = min(ruleResult.minLevel ?? modelResult.suggestedLevel, modelResult.suggestedLevel)`
  - Build `TriageAuditEntry` with all required fields including `assessmentId` (UUID v4 via
    `crypto.randomUUID()`), ISO 8601 timestamp, `latencyMs` measured with `performance.now()`
  - Re-export all backward-compatible symbols needed by the barrel:
    `FullTriageInput`, `FullTriageEvaluation`, `RawVitalInputs`, `VitalSanitizationResult`,
    `FahrenheitCheckInfo`, `HardRuleResult`, `RiskModelResult`, `AbstentionDecision`,
    `SymptomLexiconEntry`, `TriageDepartment`, `SYMPTOM_LEXICON`, `VALID_SYMPTOM_TAG_IDS`,
    `sanitizeVitals`, `matchSymptomsLocally`, `sanitizeGeminiTags`, `runHardRules`,
    `scorePatientRisk`, `evaluateAbstention`, `inferSuggestedDepartment`, `runTriagePipeline`
  - `runTriagePipeline` must delegate to `assess()` and return a `FullTriageEvaluation`-shaped
    object so that `hospitalLogic.ts` continues to work without changes
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 9.1, 9.3, 10.1, 10.2, 10.3, 10.4_

- [x] 9. Write unit tests: `src/engine/rules.test.ts`
  - Use `node:test` and `node:assert/strict`; no new npm dependencies
  - Exactly one test per rule: R01, R02, R03, R04, R05, R06a, R06b, R07, R08, R09, R10, R11,
    R12, R13, and PAED_PULSE (infant, 1–5 y, 6–12 y zones)
  - Each test must supply the minimum input that fires the rule and assert:
    - `minLevel` equals the expected AcuityPriority
    - `ruleIds` includes the expected rule identifier
    - For R12: `selfHarmFlag === true`
  - Add a test for escalate-only: provide input that fires R01 (Level 1) and pass a `ModelResult`
    with `suggestedLevel: 4`; assert `finalLevel === 1`
  - _Requirements: 11.1, 11.4_

- [x] 10. Write unit tests: `src/engine/sanitize.test.ts`, `src/engine/abstain.test.ts`, `src/engine/score.test.ts`
  - `sanitize.test.ts`:
    - Test systolic BP = 0 → `bloodPressureSys` is `undefined` in `CleanIntake.vitals` and
      `missingVitals` includes `'Systolic BP'`
    - Test temperature = 96 → `fahrenheitSuspect` populated with `enteredValue: 96`,
      `convertedCelsius ≈ 35.6`, warning string present
    - Test impossible BP pair (systolic = 80, diastolic = 90) → both marked missing, warning attached
    - Test SpO2 = 0 → missing; SpO2 = 30 → missing; SpO2 = 101 → out-of-range + missing
    - Test age = 150 → `ageIsEstimated === true`, `age === undefined`
  - `abstain.test.ts`:
    - Test complaint `""` with no tags → `abstain === true`
    - Test all three critical vitals missing, no tags → `abstain === true`
    - Test borderline probability 0.42, no Level 1 rule → `abstain === true`
    - Test rule Level 2 + model Level 4 → `abstain === true`
    - Test Level 1 hard rule → `abstain === false` regardless of probability
    - Test abstained result → `finalLevel === 2`
  - `score.test.ts`:
    - Test `emergencyProbability ∈ [0, 1]` for a minimal intake
    - Test that model `suggestedLevel` is a value in `{1, 2, 3, 4, 5}`
    - Test that `drivers` has at most 3 entries
  - _Requirements: 11.2, 11.3, 11.4_

- [x] 11. Update `src/services/hospitalLogic.ts` to import from `src/engine/`
  - Change the import on line 2 from `'./triageEngine'` to `'../engine/index'`
  - Verify that `FullTriageEvaluation` and `runTriagePipeline` resolve correctly from the new path
  - Run `tsc --noEmit` to confirm zero type errors after the change
  - _Requirements: 1.3, 1.4_

- [x] 12. Replace `src/services/triageEngine.ts` with a re-export barrel
  - After confirming that `hospitalLogic.ts` imports from `src/engine/index`, rewrite
    `src/services/triageEngine.ts` as the re-export barrel described in the design
  - The barrel must re-export every symbol that was previously exported from the original file so
    that any other caller (views, context, tests) continues to work without changes
  - Do NOT delete the file — replace its content with the barrel
  - Run `tsc --noEmit` and `npm run lint` to confirm zero errors
  - _Requirements: 1.3, 1.5_

- [x] 13. Create `scripts/evaluate.py` and `scripts/golden_cases.csv`
  - Create `scripts/evaluate.py` with:
    - `triage_cost(predicted: list[int], actual: list[int]) -> float`: applies the asymmetric
      cost matrix (under-triage emergency = 20, under-triage other = 3, over-triage = 1,
      abstain = 1.5)
    - `emergency_recall(predicted: list[int], actual: list[int]) -> float`: fraction of actual
      Level 1 cases correctly identified as Level 1
    - CSV golden runner that reads `scripts/golden_cases.csv` row-by-row, compares
      `expected_level`, `expected_abstain`, and `expected_department` against engine assertions,
      and reports pass/fail counts
    - Graceful exit (code 0) with informational message when CSV contains only the header row
  - Create `scripts/golden_cases.csv` with the header row:
    `case_id,age,systolic_bp,diastolic_bp,pulse,spo2,temperature_c,complaint,known_conditions,expected_level,expected_abstain,expected_department`
    and zero data rows
  - Script must be runnable with standard Python 3.10+ and `numpy` only (no other third-party
    packages)
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 11.5_

- [x] 14. Run build, lint, and tests — fix all issues
  - Run `tsc --noEmit` and confirm zero TypeScript type errors
  - Run `npm run lint` and confirm zero ESLint errors or warnings
  - Run `npm run build` (Vite) and confirm a clean production build
  - Run all co-located tests with `node --experimental-transform-types --test
    src/engine/*.test.ts` (or the project's existing test command) and confirm all pass
  - Fix any type errors, lint warnings, or test failures discovered
  - _Requirements: 1.4, 11.6_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- The escalate-only constraint (Req 5.3–5.4, 10.3) is enforced in `index.ts`, not in
  `score.ts` — `scoreModel` returns its unconstrained suggestion for the orchestrator to compare
- `runTriagePipeline` in `src/engine/index.ts` must map `TriageResult` back to
  `FullTriageEvaluation`'s shape so the existing `hospitalLogic.ts` call site compiles unchanged
- The `src/services/triageEngine.ts` barrel (Task 12) keeps the file; it is not deleted
- `scripts/evaluate.py` is a standalone Python file and does not call the TypeScript engine
  directly — it operates on pre-computed result data from the CSV

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3"] },
    { "id": 2, "tasks": ["4", "5"] },
    { "id": 3, "tasks": ["6", "7"] },
    { "id": 4, "tasks": ["8"] },
    { "id": 5, "tasks": ["9", "10"] },
    { "id": 6, "tasks": ["11"] },
    { "id": 7, "tasks": ["12"] },
    { "id": 8, "tasks": ["13"] },
    { "id": 9, "tasks": ["14"] }
  ]
}
```
