# Design Document — Triage Engine

## Overview

The triage engine is a pure-TypeScript, deterministic clinical-decision-support pipeline for AIMS.
It replaces the monolithic `src/services/triageEngine.ts` with eight focused modules under
`src/engine/`, each responsible for one concern (sanitisation, rules, scoring, abstention,
explanation, lexicon data, model data, and the orchestrating index). The public surface is a single
`assess()` function whose output shape is a superset of the existing `FullTriageEvaluation`, so
`src/services/hospitalLogic.ts` and all callers need no import changes.

The pipeline runs entirely in-process — no network calls, no dynamic `import()`, no
`setTimeout`/`setInterval`. All data files (`lexicon.json`, `model.json`) are bundled at build time
through Vite's JSON import. The 50 ms latency target is met because the longest path
(lexicon matching over ~25 entries × ~300 complaint characters) is a linear scan with simple
string operations.

---

## Architecture

### Pipeline Stages

```
assess(intake: Intake): TriageResult

  1. sanitize(intake)         → CleanIntake
  2. localTags(intake)        → SymptomTagId[]
  3. applyRules(clean, tags)  → RuleResult
  4. scoreModel(clean, tags)  → ModelResult
  5. decide(rule, model)      → DecisionResult
  6. explain(all stages)      → explanation fields
  7. buildResult(all)         → TriageResult
```

Each stage is a pure function that depends only on its arguments. The orchestrator in `index.ts`
calls them sequentially and assembles the final `TriageResult`.

### Module Map

| File | Responsibility |
|---|---|
| `src/engine/index.ts` | Pipeline orchestrator; exports `assess`, `Intake`, `TriageResult`, plus all backward-compat re-exports |
| `src/engine/sanitize.ts` | Vital-sign validation and Fahrenheit detection; exports `sanitizeIntake` |
| `src/engine/rules.ts` | Hard rules R01–R13 and paediatric pulse zones; exports `applyRules` |
| `src/engine/score.ts` | Logistic-regression risk model; exports `scoreModel` |
| `src/engine/abstain.ts` | Abstention decision logic; exports `decide` |
| `src/engine/explain.ts` | Explanation assembly and department routing; exports `buildExplanation`, `routeDepartment` |
| `src/engine/lexicon.json` | Multilingual symptom concept dictionary |
| `src/engine/model.json` | Logistic-regression coefficients |

---

## Components and Interfaces

### Intake (input)

```typescript
// src/engine/index.ts
export interface Intake {
  age?: number;
  sex?: 'Female' | 'Male' | 'Other';
  vitals: {
    heartRate?: number | string | null;
    bloodPressureSys?: number | string | null;
    bloodPressureDia?: number | string | null;
    spO2?: number | string | null;
    respiratoryRate?: number | string | null;
    temperatureC?: number | string | null;
    gcs?: number | string | null;
  };
  complaintText: string;
  extraSymptoms?: string[];
  knownConditions?: string[];
  currentMedicines?: string[];
  geminiExtraTags?: unknown[];
  geminiAvailable?: boolean;
}
```

### CleanIntake (output of sanitize.ts)

```typescript
// src/engine/sanitize.ts
export interface FahrenheitSuspect {
  enteredValue: number;
  convertedCelsius: number;
  interpretation: string;
}

export interface CleanIntake {
  age: number | undefined;         // undefined if absent or out of [0,120]
  ageIsEstimated: boolean;         // true when age was missing/invalid
  sex: 'Female' | 'Male' | 'Other' | undefined;
  vitals: {
    heartRate?: number;            // undefined = Missing Vital
    bloodPressureSys?: number;
    bloodPressureDia?: number;
    spO2?: number;
    respiratoryRate?: number;
    temperatureC?: number;
    gcs?: number;
  };
  fahrenheitSuspect: FahrenheitSuspect | null;
  missingVitals: string[];         // human-readable names of Missing Vitals
  warnings: string[];              // all sanitisation warnings
}
```

### RuleResult (output of rules.ts)

```typescript
// src/engine/rules.ts
export interface FiredRule {
  id: string;             // "R01"–"R13" or "PAED_PULSE"
  description: string;    // plain-language sentence
  level: AcuityPriority;  // level this rule assigns
  redFlagTags: SymptomTagId[];
}

export interface RuleResult {
  ruleIds: string[];                    // identifiers of all fired rules
  minLevel: AcuityPriority | null;      // most urgent level across all fired rules; null if none fired
  criticalRuleFired: boolean;           // true if any Level 1 rule fired
  selfHarmFlag: boolean;                // true if R12 fired
  firedRules: FiredRule[];              // full details of every fired rule
  redFlags: string[];                   // union of all redFlagTags labels
}
```

### ModelResult (output of score.ts)

```typescript
// src/engine/score.ts
export interface ModelDriver {
  feature: string;        // human-readable feature name
  contribution: number;   // signed contribution to log-odds
}

export interface ModelResult {
  emergencyProbability: number;    // calibrated probability in [0, 1]
  suggestedLevel: AcuityPriority;  // level derived from probability thresholds
  drivers: ModelDriver[];          // top-3 feature drivers (descending contribution)
}
```

### DecisionResult (output of abstain.ts)

```typescript
// src/engine/abstain.ts
export interface DecisionResult {
  finalLevel: AcuityPriority;      // effective priority (never null; 2 when abstaining)
  abstain: boolean;
  abstainReason: string | null;    // headline if abstaining, null otherwise
}
```

### TriageResult (output of assess())

```typescript
// src/engine/index.ts
export interface TriageResult {
  // Core clinical output
  recommendedPriority: AcuityPriority;
  priorityLabel: string;
  suggestedDepartment: AimsDepartment;
  routingReason: string;

  // Explain fields
  plainReasons: string[];
  redFlags: string[];
  warnings: string[];
  matchedSymptomTags: SymptomTagId[];
  geminiExtraTags: SymptomTagId[];
  drivers: ModelDriver[];

  // Abstention
  abstained: boolean;
  abstentionHeadline: string | null;

  // Confidence
  uncertaintyScore: number;          // 0–100
  uncertaintyRationale: string;

  // Safety
  clinicalAdvisoryNotice: string;

  // Traceability
  ruleBasedPriority: AcuityPriority | null;
  criticalRuleFired: boolean;
  selfHarmFlag: boolean;
  modelPriority: AcuityPriority;
  emergencyProbability: number;
  missingFactors: string[];

  // Audit
  auditEntry: TriageAuditEntry;

  // Backward-compat aliases kept for callers that read these fields
  contributingFactors: string[];
  riskScore: number;
  abstentionReasons: string[];
  sanitization: ReturnType<typeof import('./sanitize').sanitizeIntake>;
  localSymptomTags: SymptomTagId[];
  geminiAvailable: boolean;
}
```

---

## Data Models

### CleanIntake (output of sanitize.ts)

```typescript
export interface FahrenheitSuspect {
  enteredValue: number;      // original value that looked like Fahrenheit
  convertedCelsius: number;  // (enteredValue − 32) × 5/9, rounded to 1 dp
  interpretation: string;    // e.g. "indicates fever if meant in Fahrenheit"
}

export interface CleanIntake {
  age: number | undefined;         // undefined if absent or out of [0,120]
  ageIsEstimated: boolean;         // true when age was missing/invalid
  sex: 'Female' | 'Male' | 'Other' | undefined;
  vitals: {
    heartRate?: number;            // undefined = Missing Vital
    bloodPressureSys?: number;
    bloodPressureDia?: number;
    spO2?: number;
    respiratoryRate?: number;
    temperatureC?: number;
    gcs?: number;
  };
  fahrenheitSuspect: FahrenheitSuspect | null;
  missingVitals: string[];         // human-readable names of Missing Vitals
  warnings: string[];              // all sanitisation warnings accumulated
}
```

### RuleResult (output of rules.ts)

```typescript
export interface FiredRule {
  id: string;             // "R01"–"R13" or "PAED_PULSE"
  description: string;    // plain-language sentence surfaced in plainReasons
  level: AcuityPriority;  // the level this individual rule assigns
  redFlagTags: SymptomTagId[];
}

export interface RuleResult {
  ruleIds: string[];                    // identifiers of all fired rules
  minLevel: AcuityPriority | null;      // most urgent level; null if no rules fired
  criticalRuleFired: boolean;           // true if any Level 1 rule fired
  selfHarmFlag: boolean;                // true if R12 (suicidal_ideation) fired
  firedRules: FiredRule[];              // full details of every fired rule
  redFlags: string[];                   // union of all redFlagTag labels
}
```

### ModelResult (output of score.ts)

```typescript
export interface ModelDriver {
  feature: string;        // human-readable label from model.json featureLabels
  contribution: number;   // |βᵢ × fᵢ| — unsigned magnitude for display ranking
}

export interface ModelResult {
  emergencyProbability: number;    // calibrated probability in [0, 1]
  suggestedLevel: AcuityPriority;  // level derived from probability thresholds
  drivers: ModelDriver[];          // top-3 feature drivers, descending contribution
}
```

### DecisionResult (output of abstain.ts)

```typescript
export interface DecisionResult {
  finalLevel: AcuityPriority;      // effective priority (always 2 when abstaining)
  abstain: boolean;
  abstainReason: string | null;    // headline if abstaining, null otherwise
}
```

### TriageAuditEntry

```typescript
export interface TriageAuditEntry {
  assessmentId: string;            // UUID v4
  timestamp: string;               // ISO 8601
  sanitisedInputSnapshot: CleanIntake;
  finalLevel: AcuityPriority;
  abstained: boolean;
  routedDepartment: AimsDepartment;
  latencyMs: number;
  firedRuleIds: string[];
  modelProbability: number;
}
```

---

## Module Designs

### sanitize.ts

Accepts the raw `Intake` vitals object (values may be `number | string | null | undefined`) and
returns a `CleanIntake`. Rules applied in order:

1. Parse each field with a local `parseNum()` helper: `null`/`undefined`/empty-string → `undefined`;
   non-finite strings → `undefined`.
2. Validate heartRate in `[20, 250]`, mark as Missing Vital if 0 or out-of-range.
3. Validate systolicBP in `[50, 300]`, mark missing if 0 or out-of-range.
4. Validate diastolicBP in `[20, 200]`, mark missing if 0 or out-of-range.
5. If both BP values are present and `systolic <= diastolic`, emit warning and mark both missing.
6. Validate spO2: 0 → missing; >100 → out-of-range warning, mark missing; (0, 50] → missing.
7. Validate temperatureC: if outside `[30, 45]` and within `[90, 110]` → Fahrenheit suspect path
   (convert, record, mark temperatureC as missing, attach confirmation warning). If outside `[30,
   45]` and outside `[90, 110]` → mark missing.
8. Validate age: absent or outside `[0, 120]` → `age=undefined`, `ageIsEstimated=true`, attach
   warning.
9. Never substitute a Missing Vital with a default normal value.

### rules.ts

Contains the thirteen hard rules plus the paediatric pulse zone table. Each rule is a closure over
the `CleanIntake` and the matched `SymptomTagId[]` array. Rules are evaluated independently (not
short-circuit); all firing rules contribute to the result.

**Paediatric Pulse Zone Lookup Table:**

```typescript
// src/engine/rules.ts
const PAED_PULSE_ZONES = [
  // [maxAgeMonths, Level1PulseHigh, Level1PulseLow, Level2PulseHigh, Level2PulseLow]
  { maxAgeMonths:  12, l1High: 180, l1Low:  90, l2High: 180, l2Low:  90 },
  { maxAgeMonths:  60, l1High: 160, l1Low:  70, l2High: 160, l2Low:  70 },
  { maxAgeMonths: 144, l1High: 140, l1Low:  60, l2High: 140, l2Low:  60 },
] as const;
```

For pulse exactly at a boundary (e.g., pulse === 180 for infant), the more urgent zone applies
(Level 1). The Level 1 boundary is "above" or "below"; Level 2 is a one-step softer band used when
the pulse is within a secondary danger zone (see D3 Spec details — the existing test harness
already differentiates these).

**Rule listing (R01–R13 + PAED_PULSE):**

| ID | Trigger | Level |
|---|---|---|
| R01 | SpO2 < 90% | 1 |
| R02 | systolicBP < 80 mmHg | 1 |
| R03 | pulse > 150 or < 40 (adult) | 1 |
| R04 | tags ∈ {unresponsive, cardiac_arrest, seizure, shortness_of_breath+severe} | 1 |
| R05 | SpO2 ∈ [90, 93] | 2 |
| R06a | systolicBP ∈ [80, 89] | 2 |
| R06b | systolicBP ≥ 180 AND tag ∈ {chest_pain, stroke_signs, neuro tag} | 2 |
| R07 | pulse ∈ [120, 150] or [40, 50] | 2 |
| R08 | temp ≥ 39.5°C or temp < 35°C | 2 |
| R09 | tags ∈ {chest_pain, stroke_signs, poisoning, snake_bite, severe_bleeding, vomiting_blood, anaphylaxis} [+critical vital → L1] | 2 (or 1) |
| R10 | pregnancy tags (bleeding, seizure, severe headache, reduced fetal movement) | 2 |
| R11 | age < 3 months AND (fever or poor_feeding tag) | 2 |
| R12 | suicidal_ideation tag | 2 + selfHarmFlag |
| R13 | diabetes in knownConditions AND (drowsiness or confusion tag) | 2 |
| PAED_PULSE | age < 12 years AND pulse in paediatric danger zone | 1 or 2 |

### score.ts

Loads `model.json` once at module level using a static `import`. The model is a logistic regression
with the following feature groups:

```typescript
// Features extracted from CleanIntake
type ModelFeatures = {
  spO2Norm: number;         // (spO2 - 95) / 5, clamped [-3,0]
  systolicNorm: number;     // (120 - systolicBP) / 40, clamped [0,3]
  pulseNorm: number;        // |pulse - 85| / 30, clamped [0,3]
  tempNorm: number;         // |temp - 37| / 1.5, clamped [0,3]
  ageRisk: number;          // 0-1 score from age bands
  tagSeverity: number;      // sum of per-tag severity weights, clamped [0,5]
  missingCriticalVitals: number; // 0-3 count of missing SpO2/systolic/pulse
  knownConditionsRisk: number;   // 0-2 from condition keywords
  medicationRisk: number;        // 0-2 from medication keywords
};
```

The logistic function: `p = 1 / (1 + exp(-(β₀ + β₁f₁ + ... + βₙfₙ)))`.

Probability-to-level thresholds (from `model.json`):
- p ≥ 0.80 → Level 1
- p ∈ [0.60, 0.80) → Level 2
- p ∈ [0.25, 0.60) → Borderline (triggers abstention check in decide())
- p ∈ [0.10, 0.25) → Level 3
- p < 0.10 → Level 4 or 5 (determined by tag count)

Drivers are the top-3 features sorted by `|βᵢ × fᵢ|` descending.

**model.json shape:**

```json
{
  "intercept": -1.8,
  "thresholds": { "l1": 0.80, "l2": 0.60, "borderlineLow": 0.25, "l3": 0.10 },
  "coefficients": {
    "spO2Norm": 2.1,
    "systolicNorm": 1.9,
    "pulseNorm": 1.3,
    "tempNorm": 0.9,
    "ageRisk": 0.8,
    "tagSeverity": 1.6,
    "missingCriticalVitals": 0.5,
    "knownConditionsRisk": 0.7,
    "medicationRisk": 0.6
  },
  "featureLabels": {
    "spO2Norm": "Low blood oxygen",
    "systolicNorm": "Low blood pressure",
    "pulseNorm": "Abnormal heart rate",
    "tempNorm": "Abnormal temperature",
    "ageRisk": "Age-related vulnerability",
    "tagSeverity": "Symptom severity",
    "missingCriticalVitals": "Missing vital signs",
    "knownConditionsRisk": "Known medical conditions",
    "medicationRisk": "Medication interactions"
  }
}
```

### abstain.ts

The `decide()` function implements a priority decision tree:

```
1. If criticalRuleFired (Level 1 hard rule) → { finalLevel: 1, abstain: false }
2. If complaintText.trim().length < 3 → abstain
3. If all three critical vitals (SpO2, systolicBP, pulse) are Missing AND tags.length === 0 → abstain
4. If emergencyProbability in [0.25, 0.60] AND !criticalRuleFired → abstain (borderline band)
5. If ruleMinLevel ∈ {1,2} AND modelSuggestedLevel ∈ {4,5} → abstain (rule-model disagreement)
6. Otherwise → { finalLevel: min(ruleMinLevel ?? modelLevel, modelLevel), abstain: false }
```

When abstaining, `finalLevel` is always 2 and the department is always Emergency.

The asymmetric cost matrix is used in `scripts/evaluate.py` for offline model evaluation, not in
the runtime `decide()` function. The cost matrix weights are also encoded in `model.json` for
reference by the Python script:

```json
// model.json addition
"costMatrix": {
  "underTriageEmergency": 20,
  "underTriageOther": 3,
  "overTriage": 1,
  "abstain": 1.5
}
```

### explain.ts

Assembles all explanation fields from the pipeline's intermediate results.

**Department Routing Logic:**

```typescript
// src/engine/explain.ts

// AIMS departments valid for routing
export type AimsDepartment =
  | 'Emergency'
  | 'Cardiology'
  | 'General Medicine'
  | 'Pulmonology'
  | 'Obstetrics & Gynaecology'
  | 'Paediatrics'
  | 'Orthopaedics'
  | 'Dermatology'
  | 'Ophthalmology'
  | 'ENT';

// Routing is evaluated in priority order:
// 1. Level 1 or 2 → Emergency (unconditional override)
// 2. abstained → Emergency
// 3. Tag-to-department table (first match wins):
const TAG_DEPT_MAP: Partial<Record<SymptomTagId, AimsDepartment>> = {
  cardiac_arrest:         'Emergency',
  chest_pain:             'Cardiology',
  palpitations:           'Cardiology',
  stroke_signs:           'Emergency',
  shortness_of_breath:    'Pulmonology',
  wheezing_asthma:        'Pulmonology',
  suicidal_ideation:      'Emergency',
  anaphylaxis:            'Emergency',
  seizure:                'Emergency',
  severe_bleeding:        'Emergency',
  vomiting_blood:         'Emergency',
  trauma_injury:          'Orthopaedics',
  poisoning:              'Emergency',
  snake_bite:             'Emergency',
  rash_allergy:           'Dermatology',
  eye_symptoms:           'Ophthalmology',
  ear_nose_throat:        'ENT',
  pregnancy_related:      'Obstetrics & Gynaecology',
  // paediatric age override handled separately
};
// 4. If age < 16 and level <= 4 → Paediatrics
// 5. Model's top driver → map to relevant department
// 6. Default → General Medicine
```

**Uncertainty Score Computation:**

```typescript
function computeUncertainty(clean: CleanIntake, prob: number, abstained: boolean): number {
  let score = 10;
  score += clean.missingVitals.length * 10;
  if (clean.fahrenheitSuspect) score += 20;
  if (abstained) score += 25;
  // Borderline probability band
  if (prob >= 0.25 && prob <= 0.60) score += 20;
  return Math.min(100, score);
}
```

### lexicon.json

Each entry maps a `SymptomTagId` to pattern arrays across four language tiers. The local matcher
uses a normalise-then-includes strategy (lowercase, strip accents, collapse whitespace) rather than
compiled RegExp, so no new dependencies are needed.

```jsonc
// lexicon.json (abbreviated shape)
{
  "version": "1.0",
  "entries": [
    {
      "id": "chest_pain",
      "severity": 2,
      "patterns": {
        "en": ["chest pain", "chest tightness", "chest pressure", "crushing chest", "retrosternal"],
        "te": ["చెస్ట్ పెయిన్", "గుండె నొప్పి", "రొమ్ము నొప్పి"],
        "hi": ["सीने में दर्द", "छाती में दर्द", "सीने में जकड़न"],
        "transliteration": ["seene mein dard", "chhati mein dard", "chest noppi", "gunde noppi"]
      }
    }
    // ... 24 more entries for all SymptomTagIds
  ]
}
```

Matching algorithm in `index.ts` (runs on the combined `complaintText + extraSymptoms` string):

```typescript
function matchLexicon(text: string, lexicon: LexiconEntry[]): SymptomTagId[] {
  const normalised = text.toLowerCase().trim().replace(/\s+/g, ' ');
  const matched: SymptomTagId[] = [];
  for (const entry of lexicon) {
    const allPatterns = [
      ...entry.patterns.en,
      ...entry.patterns.te,
      ...entry.patterns.hi,
      ...entry.patterns.transliteration,
    ];
    if (allPatterns.some(p => normalised.includes(p.toLowerCase()))) {
      matched.push(entry.id);
    }
  }
  return matched;
}
```

No external fuzzy-matching library is introduced. The `includes` check covers prefix/infix matches;
the transliteration tier handles common romanised Telugu/Hindi variants.

---

## Backward-Compatible Refactor

`src/services/triageEngine.ts` is replaced with a re-export barrel:

```typescript
// src/services/triageEngine.ts (barrel after refactor)
export type {
  FullTriageInput,
  FullTriageEvaluation,
  SymptomTagId,
  RawVitalInputs,
  VitalSanitizationResult,
  FahrenheitCheckInfo,
  HardRuleResult,
  RiskModelResult,
  AbstentionDecision,
  SymptomLexiconEntry,
  TriageDepartment,
} from '../engine/index';

export {
  SYMPTOM_LEXICON,
  VALID_SYMPTOM_TAG_IDS,
  sanitizeVitals,
  matchSymptomsLocally,
  sanitizeGeminiTags,
  runHardRules,
  scorePatientRisk,
  evaluateAbstention,
  inferSuggestedDepartment,
  runTriagePipeline,
} from '../engine/index';
```

`src/services/hospitalLogic.ts` imports remain unchanged (line 2 reads
`from './triageEngine'` which now resolves to the barrel).

---

## Test Strategy

Tests are co-located as `src/engine/*.test.ts` using `node:test` and `node:assert/strict`,
matching the existing project pattern. No new npm dependencies are introduced.

Each hard rule (R01–R13 + PAED_PULSE) has exactly one dedicated test. Additional tests cover:
- Sanitisation edge cases (Fahrenheit detection, 0-valued vitals, impossible BP pair)
- Escalate-only constraint (model cannot lower a Level 1 hard rule)
- Abstention trigger conditions
- Gemini tag filtering (only valid SymptomTagIds survive)
- Output invariants (advisory notice present, audit entry fields complete, department in valid set)

The golden-test runner in `scripts/evaluate.py` reads `scripts/golden_cases.csv` and skips
gracefully when only the header row is present.

---

## Testing Strategy

Tests are co-located as `src/engine/*.test.ts` using `node:test` and `node:assert/strict`,
matching the existing project pattern. No new npm dependencies are introduced.

**Unit tests (example-based):**
- One test per hard rule (R01–R13 + PAED_PULSE), verifying the exact trigger and assigned level
- Sanitisation edge cases: Fahrenheit detection, 0-valued vitals, impossible BP pair, SpO2 ranges
- Escalate-only: model at Level 4/5 cannot lower a Level 1/2 hard rule
- Abstention trigger conditions: missing vitals, short complaint, borderline probability, rule-model disagreement
- Gemini tag filtering: valid tags added, invalid/hallucinated tags dropped, local tags never removed
- Output invariants: advisory notice non-empty, audit entry complete, department in valid set

**Property tests (universal):**
The 20 correctness properties above translate directly to property-based tests. Each generates
random inputs within the relevant parameter space and asserts the invariant holds across all
generated cases. See `src/engine/index.test.ts` for the property test harness.

**Golden test runner (`scripts/evaluate.py`):**
- Reads `scripts/golden_cases.csv`
- Skips gracefully (exit 0) when only the header row is present
- Applies the asymmetric cost matrix to measure under-triage cost
- Reports emergency recall (fraction of Level 1 cases correctly identified)

---

## Error Handling

- Any JSON parse error loading `lexicon.json` or `model.json` causes the module to throw at import
  time (Vite will catch this during build), not silently at assessment time.
- If `assess()` is called with a structurally invalid `Intake` (e.g., missing `vitals` key), the
  sanitizer returns all vitals as missing and the abstention gate fires.
- The engine never throws at runtime for clinical input edge cases; unexpected values are always
  routed through the Missing Vital path and surfaced in `warnings`.

---

## Performance

Worst-case local path at 50 ms budget:
- Sanitisation: O(1) — fixed 7 vital fields
- Lexicon match: O(entries × patterns × |complaint|) ≈ 25 × 20 × 300 chars = 150 k char comparisons
  — sub-millisecond with native `String.prototype.includes`
- Rule evaluation: O(13) — fixed rule count
- Model scoring: O(features) = O(9) — matrix multiply
- Explain/route: O(tags) — typically < 10 tags

Total estimated wall time: < 2 ms in V8.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a
system — essentially, a formal statement about what the system should do. Properties serve as the
bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Invalid vitals are always marked missing

*For any* vital sign input whose value is 0, out of the physiologically valid range, or absent, the
sanitizer's `CleanIntake` for that field must be `undefined` and `missingVitals` must contain its
label. The sanitizer must never substitute a default or median value.

**Validates: Requirements 2.1, 2.2, 2.4, 2.6, 2.7, 2.9, 2.11**

### Property 2: Fahrenheit suspect values are converted and warned

*For any* temperature input in `[90, 110]`, the sanitizer must (a) set `vitals.temperatureC` to
`undefined`, (b) populate `fahrenheitSuspect` with `enteredValue`, `convertedCelsius =
round((F−32)×5/9, 1)`, and (c) include a warning string referencing both values.

**Validates: Requirements 2.5**

### Property 3: BP inversion is flagged without substitution

*For any* input where both `bloodPressureSys` and `bloodPressureDia` are individually in-range but
`systolic <= diastolic`, both fields must be set to `undefined` in `CleanIntake` and a warning must
be attached.

**Validates: Requirements 2.3**

### Property 4: SpO2 out-of-range values are always marked missing

*For any* SpO2 input that is 0, in `(0, 50]`, or above 100, the sanitizer must mark it as a
Missing Vital with an appropriate warning. SpO2 values in `(50, 100]` must pass through unchanged.

**Validates: Requirements 2.7, 2.8, 2.9**

### Property 5: Level 1 hard rules always win

*For any* Intake that triggers a Level 1 hard rule (R01–R04, R09 with critical vital, PAED_PULSE
L1), the final `recommendedPriority` in `TriageResult` must be 1, regardless of model probability
or abstention logic.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 10.1**

### Property 6: All Level 2 hard rules set a floor

*For any* Intake that triggers a Level 2 hard rule (R05–R13) and no Level 1 rule fires, the final
`recommendedPriority` must be ≤ 2 (i.e., 1 or 2 — never 3, 4, or 5).

**Validates: Requirements 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15**

### Property 7: Multiple rules — most urgent wins

*For any* Intake that fires multiple hard rules of different levels, the `ruleBasedPriority` in
`TriageResult` must equal the minimum (most urgent) level among all fired rules.

**Validates: Requirements 3.16**

### Property 8: All fired rule identifiers are recorded

*For any* Intake that fires N hard rules, `TriageResult.auditEntry.firedRuleIds` must contain
exactly those N rule IDs (no extras, none missing).

**Validates: Requirements 3.17, 9.1**

### Property 9: Local lexicon tags survive Gemini processing

*For any* set of locally matched tags `L` and any array of Gemini-returned strings `G`, the final
`matchedSymptomTags` must satisfy `L ⊆ matchedSymptomTags`, i.e., Gemini processing never removes
a locally matched tag.

**Validates: Requirements 4.5**

### Property 10: Gemini-only valid tags are added; invalid ones are discarded

*For any* Gemini response array, only strings whose value exists in the fixed `SymptomTagId` union
(and are not already in the local set) must appear in `geminiExtraTags`. Strings that do not exist
in the union, or that are not strings at all, must be silently dropped.

**Validates: Requirements 4.4, 4.5**

### Property 11: Model probability is always in [0, 1]

*For any* `CleanIntake`, the `emergencyProbability` field of `TriageResult` must satisfy
`0 ≤ emergencyProbability ≤ 1`.

**Validates: Requirements 5.2**

### Property 12: Escalate-only constraint

*For any* Intake where the hard rules assign a level `R` and the risk model suggests a level `M`,
the `recommendedPriority` must equal `min(R, M)` when no abstention occurs. The model can raise
urgency (lower the number) but never lower it (raise the number) below the rule floor.

**Validates: Requirements 5.3, 5.4, 10.3**

### Property 13: Level 1 or 2 results are always routed to Emergency

*For any* Intake whose `recommendedPriority` is 1 or 2 (including abstention cases), the
`suggestedDepartment` in `TriageResult` must be `'Emergency'`.

**Validates: Requirements 6.2, 7.7**

### Property 14: Routing department is always a valid AIMS department

*For any* Intake, `TriageResult.suggestedDepartment` must be one of the ten valid AIMS department
strings.

**Validates: Requirements 6.3**

### Property 15: Short complaint triggers abstention

*For any* Intake where `complaintText.trim().length < 3` and no Level 1 hard rule fires, the
`TriageResult` must have `abstained === true`.

**Validates: Requirements 7.2**

### Property 16: Borderline probability triggers abstention

*For any* Intake where `emergencyProbability` is in `[0.25, 0.60]` and no Level 1 hard rule fires,
the `TriageResult` must have `abstained === true`.

**Validates: Requirements 7.3**

### Property 17: Rule-model disagreement triggers abstention

*For any* Intake where the hard rules assign Level 1 or 2 and the model suggests Level 4 or 5, the
`TriageResult` must have `abstained === true`.

**Validates: Requirements 7.4**

### Property 18: Abstention sets effective priority to 2

*For any* `TriageResult` where `abstained === true`, `recommendedPriority` must be 2.

**Validates: Requirements 7.5, 7.6**

### Property 19: Every result carries the advisory notice

*For any* Intake, `TriageResult.clinicalAdvisoryNotice` must be a non-empty string affirming that
the output is advisory and that qualified staff make all final clinical decisions.

**Validates: Requirements 8.8, 10.4**

### Property 20: Audit entry is complete on every result

*For any* call to `assess()`, `TriageResult.auditEntry` must contain all required fields:
`assessmentId`, `timestamp` (ISO 8601), `sanitisedInputSnapshot`, `finalLevel`, `abstained`,
`routedDepartment`, `latencyMs`, `firedRuleIds`, and `modelProbability`.

**Validates: Requirements 9.1, 9.3**
