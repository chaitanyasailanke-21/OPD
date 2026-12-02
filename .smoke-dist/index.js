"use strict";
/**
 * src/engine/index.ts
 *
 * Pipeline orchestrator and public API for the AIMS triage engine.
 *
 * Responsibility: Wire together the seven pipeline stages, enforce the
 * escalate-only constraint, build the TriageAuditEntry, and re-export
 * every backward-compatible symbol that callers depend on through
 * src/services/triageEngine.ts.
 *
 * Requirements addressed: 1.1, 1.2, 1.3, 1.4, 1.6, 9.1, 9.3, 10.1–10.4
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VALID_SYMPTOM_TAG_IDS = exports.SYMPTOM_LEXICON = void 0;
exports.matchLexicon = matchLexicon;
exports.assess = assess;
exports.sanitizeVitals = sanitizeVitals;
exports.matchSymptomsLocally = matchSymptomsLocally;
exports.sanitizeGeminiTags = sanitizeGeminiTags;
exports.runHardRules = runHardRules;
exports.scorePatientRisk = scorePatientRisk;
exports.evaluateAbstention = evaluateAbstention;
exports.inferSuggestedDepartment = inferSuggestedDepartment;
exports.runTriagePipeline = runTriagePipeline;
// ---------------------------------------------------------------------------
// Stage imports
// ---------------------------------------------------------------------------
const sanitize_1 = require("./sanitize");
const rules_1 = require("./rules");
const score_1 = require("./score");
const abstain_1 = require("./abstain");
const explain_1 = require("./explain");
const lexicon_json_1 = __importDefault(require("./lexicon.json"));
// Typed reference to imported JSON
const lexicon = lexicon_json_1.default.entries;
// ---------------------------------------------------------------------------
// matchLexicon — normalize-then-includes strategy (Req 4.2)
// No RegExp, no new dependencies.
// ---------------------------------------------------------------------------
/**
 * Normalise a text string: lowercase, collapse multiple whitespace chars to a
 * single space, trim leading/trailing space. No accent stripping needed because
 * the lexicon patterns are already written to match the natural form.
 */
function normalizeText(text) {
    return text.toLowerCase().replace(/\s+/g, ' ').trim();
}
/**
 * Match a free-text complaint (and any extra symptom strings) against every
 * entry in the lexicon. Returns the array of matched SymptomTagIds.
 *
 * @param text   - combined complaint string (may include extra symptom phrases)
 * @param entries - lexicon entries to match against
 */
function matchLexicon(text, entries) {
    const normalised = normalizeText(text);
    if (!normalised)
        return [];
    const matched = [];
    for (const entry of entries) {
        const allPatterns = [
            ...entry.patterns.en,
            ...entry.patterns.te,
            ...entry.patterns.hi,
            ...entry.patterns.transliteration,
        ];
        if (allPatterns.some((p) => normalised.includes(p.toLowerCase()))) {
            matched.push(entry.id);
        }
    }
    return matched;
}
// ---------------------------------------------------------------------------
// unionTags — merge local and extra tags without duplicates (Req 4.5)
// ---------------------------------------------------------------------------
/**
 * Merge localTags with any extra tags (e.g. from Gemini), keeping the local
 * tags at the front and de-duplicating. Extra tags that are not in the valid
 * SymptomTagId set are silently dropped (Req 4.4).
 */
function unionTags(localTags, extraTags) {
    const validIds = new Set(lexicon.map((e) => e.id));
    const result = [...localTags];
    const seen = new Set(localTags);
    for (const tag of extraTags) {
        if (validIds.has(tag) && !seen.has(tag)) {
            result.push(tag);
            seen.add(tag);
        }
    }
    return result;
}
// ---------------------------------------------------------------------------
// assess() — main pipeline (Req 1.2)
// ---------------------------------------------------------------------------
/**
 * Run the full 7-stage triage pipeline and return a TriageResult.
 *
 * Safety invariants (Req 10.1–10.4):
 *  - If a Level 1 hard rule fires, finalLevel is always 1.
 *  - finalLevel is the minimum of ruleResult.minLevel and modelResult.suggestedLevel
 *    (escalate-only constraint, Req 5.3–5.4, 10.3).
 *  - clinicalAdvisoryNotice is attached to every result (Req 10.4).
 *
 * @param intake    - raw clinical intake
 * @param extraTags - optional pre-validated symptom tag strings from Gemini or other sources
 */
function assess(intake, extraTags = []) {
    const t0 = performance.now();
    // -------------------------------------------------------------------------
    // Stage 1: Sanitise vitals — remap Intake field names → SanitizeInput shape
    // -------------------------------------------------------------------------
    const sexMap = {
        M: 'Male',
        F: 'Female',
        O: 'Other',
    };
    const clean = (0, sanitize_1.sanitizeIntake)({
        age: intake.age,
        sex: intake.sex ? sexMap[intake.sex] : undefined,
        vitals: {
            heartRate: intake.pulse,
            bloodPressureSys: intake.sbp,
            bloodPressureDia: intake.dbp,
            spO2: intake.spo2,
            temperatureC: intake.tempC,
        },
    });
    // -------------------------------------------------------------------------
    // Stage 2: Local lexicon matching
    // -------------------------------------------------------------------------
    const localTags = matchLexicon(intake.complaint, lexicon);
    // -------------------------------------------------------------------------
    // Stage 3: Union local + extra tags (Gemini or other), drop invalid extras
    // -------------------------------------------------------------------------
    const tags = unionTags(localTags, extraTags);
    // Filter extraTags to only the ones that made it into the union beyond local
    const geminiTags = tags.filter((t) => !localTags.includes(t));
    // -------------------------------------------------------------------------
    // Stage 4: Hard rules
    // -------------------------------------------------------------------------
    const ruleResult = (0, rules_1.applyRules)(clean, tags, {
        conditions: intake.conditions,
        medications: intake.medications,
        pregnant: intake.pregnant,
        age: clean.age,
        sex: clean.sex,
    });
    // -------------------------------------------------------------------------
    // Stage 5: Logistic-regression risk model
    // -------------------------------------------------------------------------
    const modelResult = (0, score_1.scoreModel)(clean, tags, intake.conditions, intake.medications);
    // -------------------------------------------------------------------------
    // Stage 6: Abstention / final-level decision
    // -------------------------------------------------------------------------
    const decisionResult = (0, abstain_1.decide)({
        clean,
        ruleResult,
        modelResult,
        complaintText: intake.complaint,
        tags,
    });
    // -------------------------------------------------------------------------
    // Escalate-only verification (Req 5.3–5.4, 10.3)
    //
    // decide() already enforces this internally, but we double-check here:
    // if ruleResult.minLevel is set, the finalLevel must be ≤ ruleResult.minLevel.
    // This is the safety backstop — it must hold regardless of abstention logic.
    // -------------------------------------------------------------------------
    let finalLevel = decisionResult.finalLevel;
    if (ruleResult.criticalRuleFired) {
        // Level 1 rule overrides everything (Req 10.1)
        finalLevel = 1;
    }
    else if (ruleResult.minLevel !== null && finalLevel !== null) {
        // Escalate-only: finalLevel must never be worse (higher) than the rule floor
        finalLevel = Math.min(ruleResult.minLevel, finalLevel);
    }
    // -------------------------------------------------------------------------
    // Stage 7: Explanation assembly
    // -------------------------------------------------------------------------
    const explanation = (0, explain_1.buildExplanation)({
        clean,
        ruleResult,
        modelResult,
        decision: {
            finalLevel: finalLevel ?? 2,
            abstain: decisionResult.abstain,
            abstainReason: decisionResult.abstainReason,
        },
        tags,
        localTags,
        geminiTags,
    });
    // -------------------------------------------------------------------------
    // Stage 8: Build TriageResult
    // -------------------------------------------------------------------------
    const latencyMs = Math.round(performance.now() - t0);
    const auditEntry = {
        assessmentId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        inputSnapshot: intake,
        finalLevel,
        abstained: decisionResult.abstain,
        department: explanation.department,
        latencyMs,
        ruleIds: ruleResult.ruleIds,
        emergencyProbability: modelResult.emergencyProbability,
    };
    return {
        level: finalLevel,
        abstained: decisionResult.abstain,
        abstainHeadline: decisionResult.abstainHeadline,
        department: explanation.department,
        redFlags: explanation.redFlags,
        ruleIds: ruleResult.ruleIds,
        reasons: explanation.plainReasons,
        warnings: explanation.warnings,
        emergencyProbability: modelResult.emergencyProbability,
        latencyMs,
        matchedSymptomTags: explanation.matchedSymptomTags,
        geminiExtraTags: explanation.geminiExtraTags,
        drivers: explanation.drivers,
        uncertaintyScore: explanation.uncertaintyScore,
        uncertaintyRationale: explanation.uncertaintyRationale,
        selfHarmFlag: explanation.selfHarmFlag,
        clinicalAdvisoryNotice: explanation.clinicalAdvisoryNotice,
        auditEntry,
    };
}
// ---------------------------------------------------------------------------
// SYMPTOM_LEXICON — built from lexicon.json, maintaining backward compat shape
// (views and tests may import SYMPTOM_LEXICON by name)
// ---------------------------------------------------------------------------
const DEPT_MAP = {
    cardiac_arrest: 'Emergency',
    unresponsive: 'Emergency',
    anaphylaxis: 'Emergency',
    chest_pain: 'Cardiology',
    shortness_of_breath: 'Emergency',
    stroke_signs: 'Emergency',
    severe_bleeding: 'Emergency',
    seizure: 'Emergency',
    suicidal_ideation: 'Emergency',
    poisoning: 'Emergency',
    snake_bite: 'Emergency',
    vomiting_blood: 'Emergency',
    palpitations: 'Cardiology',
    wheezing_asthma: 'Emergency',
    trauma_injury: 'Trauma',
    high_fever: 'Internal Medicine',
    altered_mental_status: 'Emergency',
    syncope: 'Emergency',
    vomiting_dehydration: 'Internal Medicine',
    abdominal_pain: 'Internal Medicine',
    dizziness_vertigo: 'Internal Medicine',
    severe_pain: 'Emergency',
    urinary_symptoms: 'Outpatient',
    rash_allergy: 'Outpatient',
    minor_wound: 'Outpatient',
    sore_throat_uri: 'Outpatient',
    medication_refill: 'Outpatient',
    pregnancy_related: 'Emergency',
    poor_feeding: 'Emergency',
    reduced_fetal_movement: 'Emergency',
    severe_headache: 'Emergency',
    drowsiness: 'Emergency',
    confusion: 'Emergency',
    eye_symptoms: 'Outpatient',
    ear_nose_throat: 'Outpatient',
};
const MIN_ACUITY_MAP = {
    cardiac_arrest: 1, unresponsive: 1, anaphylaxis: 1, seizure: 1,
    poisoning: 1, snake_bite: 1, vomiting_blood: 1,
    chest_pain: 2, shortness_of_breath: 2, stroke_signs: 2, severe_bleeding: 2,
    suicidal_ideation: 2, pregnancy_related: 2, poor_feeding: 2,
    reduced_fetal_movement: 2, severe_headache: 2, drowsiness: 2, confusion: 2,
    altered_mental_status: 2, palpitations: 3, wheezing_asthma: 3, trauma_injury: 3,
    high_fever: 3, syncope: 3, vomiting_dehydration: 3, abdominal_pain: 3,
    dizziness_vertigo: 3, severe_pain: 3, eye_symptoms: 3,
    urinary_symptoms: 4, rash_allergy: 5, minor_wound: 5, sore_throat_uri: 5,
    medication_refill: 5, ear_nose_throat: 4,
};
/** Build a RegExp array for each lexicon entry for backward-compat consumers */
function buildPatternsForEntry(entry) {
    return [
        ...entry.patterns.en,
        ...entry.patterns.transliteration,
    ].map((p) => new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
}
exports.SYMPTOM_LEXICON = lexicon.map((entry) => ({
    id: entry.id,
    label: entry.id.replace(/_/g, ' '),
    plainDescription: `${entry.id.replace(/_/g, ' ')} presentation`,
    redFlag: (MIN_ACUITY_MAP[entry.id] ?? 5) <= 2,
    minAcuity: (MIN_ACUITY_MAP[entry.id] ?? 4),
    departmentHint: (DEPT_MAP[entry.id] ?? 'Emergency'),
    patterns: buildPatternsForEntry(entry),
}));
exports.VALID_SYMPTOM_TAG_IDS = exports.SYMPTOM_LEXICON.map((e) => e.id);
// ---------------------------------------------------------------------------
// Priority labels
// ---------------------------------------------------------------------------
const PRIORITY_LABELS = {
    1: 'L1 Resuscitation',
    2: 'L2 Emergent',
    3: 'L3 Urgent',
    4: 'L4 Less urgent',
    5: 'L5 Non-urgent',
};
// ---------------------------------------------------------------------------
// sanitizeVitals — backward-compat shim wrapping sanitizeIntake
// ---------------------------------------------------------------------------
function sanitizeVitals(raw = {}) {
    const clean = (0, sanitize_1.sanitizeIntake)({
        vitals: {
            heartRate: raw.heartRate,
            bloodPressureSys: raw.bloodPressureSys,
            bloodPressureDia: raw.bloodPressureDia,
            spO2: raw.spO2,
            respiratoryRate: raw.respiratoryRate,
            temperatureC: raw.temperatureC,
            gcs: raw.gcs,
        },
    });
    // Reconstruct sanitizedVitals from CleanIntake into Partial<VitalSigns>
    const sanitizedVitals = {};
    if (clean.vitals.heartRate !== undefined)
        sanitizedVitals.heartRate = clean.vitals.heartRate;
    if (clean.vitals.bloodPressureSys !== undefined)
        sanitizedVitals.bloodPressureSys = clean.vitals.bloodPressureSys;
    if (clean.vitals.bloodPressureDia !== undefined)
        sanitizedVitals.bloodPressureDia = clean.vitals.bloodPressureDia;
    if (clean.vitals.spO2 !== undefined)
        sanitizedVitals.spO2 = clean.vitals.spO2;
    if (clean.vitals.respiratoryRate !== undefined)
        sanitizedVitals.respiratoryRate = clean.vitals.respiratoryRate;
    if (clean.vitals.temperatureC !== undefined)
        sanitizedVitals.temperatureC = clean.vitals.temperatureC;
    if (clean.vitals.gcs !== undefined)
        sanitizedVitals.gcs = clean.vitals.gcs;
    // Map FahrenheitSuspect → FahrenheitCheckInfo
    const fahrenheitCheck = clean.fahrenheitSuspect
        ? {
            enteredValue: clean.fahrenheitSuspect.enteredValue,
            convertedCelsius: clean.fahrenheitSuspect.convertedCelsius,
            interpretation: clean.fahrenheitSuspect.interpretation,
        }
        : null;
    // zeroedVitals and impossibleVitals are not separately tracked in the new sanitizer;
    // we reconstruct them from warnings for callers that read these arrays.
    const zeroedVitals = clean.warnings
        .filter((w) => w.includes('recorded as 0'))
        .map((w) => w.split(' recorded as 0')[0]);
    const impossibleVitals = clean.warnings
        .filter((w) => w.includes('outside the physiologically valid range') || w.includes('impossible range') || w.includes('out-of-range') || (fahrenheitCheck !== null && w.includes('not possible in Celsius')))
        .map((w) => {
        // Extract the vital name from the warning string
        const match = w.match(/^([^(]+?)\s*\(/);
        return match ? match[1].trim() : 'Unknown';
    });
    return {
        sanitizedVitals,
        missingVitals: clean.missingVitals,
        zeroedVitals,
        impossibleVitals,
        warnings: clean.warnings,
        fahrenheitCheck,
    };
}
// ---------------------------------------------------------------------------
// matchSymptomsLocally — backward-compat shim
// ---------------------------------------------------------------------------
function matchSymptomsLocally(complaintText, extraSymptoms = []) {
    const combined = [complaintText, ...extraSymptoms].filter(Boolean).join(' ').trim();
    return matchLexicon(combined, lexicon);
}
// ---------------------------------------------------------------------------
// sanitizeGeminiTags — backward-compat shim
// ---------------------------------------------------------------------------
function sanitizeGeminiTags(rawTags, localBaseline) {
    const validSet = new Set(exports.VALID_SYMPTOM_TAG_IDS);
    const localSet = new Set(localBaseline);
    const extraTags = [];
    if (Array.isArray(rawTags)) {
        for (const candidate of rawTags) {
            if (typeof candidate === 'string' && validSet.has(candidate)) {
                const tag = candidate;
                if (!localSet.has(tag) && !extraTags.includes(tag)) {
                    extraTags.push(tag);
                }
            }
        }
    }
    return {
        extraTags,
        mergedTags: [...localBaseline, ...extraTags],
    };
}
// ---------------------------------------------------------------------------
// runHardRules — backward-compat shim wrapping applyRules
// ---------------------------------------------------------------------------
function runHardRules(params) {
    const { age, vitals, tags } = params;
    // Build a minimal CleanIntake from the already-sanitized vitals
    const clean = (0, sanitize_1.sanitizeIntake)({
        age,
        vitals: {
            heartRate: vitals.heartRate,
            bloodPressureSys: vitals.bloodPressureSys,
            bloodPressureDia: vitals.bloodPressureDia,
            spO2: vitals.spO2,
            respiratoryRate: vitals.respiratoryRate,
            temperatureC: vitals.temperatureC,
            gcs: vitals.gcs,
        },
    });
    const ruleResult = (0, rules_1.applyRules)(clean, [...tags], {
        conditions: [],
        medications: [],
        age,
    });
    return {
        ruleBasedPriority: ruleResult.minLevel,
        criticalRuleFired: ruleResult.criticalRuleFired,
        redFlags: ruleResult.redFlags,
        reasons: ruleResult.firedRules.map((r) => r.description),
    };
}
// ---------------------------------------------------------------------------
// scorePatientRisk — backward-compat shim wrapping scoreModel
// ---------------------------------------------------------------------------
function scorePatientRisk(params) {
    const { age, vitals, tags, knownConditions, currentMedicines } = params;
    const clean = (0, sanitize_1.sanitizeIntake)({
        age,
        vitals: {
            heartRate: vitals.heartRate,
            bloodPressureSys: vitals.bloodPressureSys,
            bloodPressureDia: vitals.bloodPressureDia,
            spO2: vitals.spO2,
            respiratoryRate: vitals.respiratoryRate,
            temperatureC: vitals.temperatureC,
            gcs: vitals.gcs,
        },
    });
    const modelResult = (0, score_1.scoreModel)(clean, [...tags], [...knownConditions], [...currentMedicines]);
    return {
        riskScore: Math.round(modelResult.emergencyProbability * 100),
        modelPriority: modelResult.suggestedLevel,
        reasons: modelResult.drivers.map((d) => `${d.label} ${d.direction === 'up' ? 'increases' : 'decreases'} risk estimate.`),
        interactionWarnings: [],
        interactionRedFlags: [],
    };
}
// ---------------------------------------------------------------------------
// evaluateAbstention — backward-compat shim wrapping decide()
// ---------------------------------------------------------------------------
function evaluateAbstention(params) {
    const { sanitization, hardRules, complaintText } = params;
    // If a critical L1 rule fired, never abstain
    if (hardRules.ruleBasedPriority === 1 && hardRules.criticalRuleFired) {
        return { abstained: false, headline: null, reasons: [] };
    }
    // Short complaint
    if (complaintText.trim().length < 3) {
        return {
            abstained: true,
            headline: 'Cannot assess. Complaint not understood. Nurse to ask again.',
            reasons: ['Complaint text too short to assess.'],
        };
    }
    // Too many missing vitals with no symptom context
    const coreMissing = sanitization.missingVitals.filter((v) => ['Heart Rate', 'Systolic BP', 'Pulse Oximetry (SpO2)'].includes(v));
    if (coreMissing.length === 3 && params.tags.length === 0) {
        return {
            abstained: true,
            headline: 'Cannot assess. Send to nurse now. Vitals incomplete.',
            reasons: ['All critical vitals missing and no symptom tags matched.'],
        };
    }
    // High uncertainty with no rule
    if (params.uncertaintyScore >= 75 && hardRules.ruleBasedPriority === null) {
        return {
            abstained: true,
            headline: 'Cannot assess. Too uncertain for safe automated level.',
            reasons: [`Uncertainty ${params.uncertaintyScore}% with no hard-rule signal.`],
        };
    }
    return { abstained: false, headline: null, reasons: [] };
}
// ---------------------------------------------------------------------------
// inferSuggestedDepartment — backward-compat shim wrapping routeDepartment
// ---------------------------------------------------------------------------
function inferSuggestedDepartment(params) {
    const { age, priority, tags } = params;
    const tagSet = new Set(tags);
    if (priority <= 2)
        return 'Emergency';
    if (tagSet.has('trauma_injury') && priority <= 3)
        return 'Trauma';
    if (tagSet.has('chest_pain') || tagSet.has('palpitations'))
        return 'Cardiology';
    if (age < 16 && priority <= 4)
        return 'Pediatrics';
    if (tagSet.has('high_fever') ||
        tagSet.has('abdominal_pain') ||
        tagSet.has('vomiting_dehydration')) {
        return 'Internal Medicine';
    }
    if (priority === 5 || priority === 4)
        return 'Outpatient';
    return 'Emergency';
}
// ---------------------------------------------------------------------------
// runTriagePipeline — backward-compat shim (Req 1.3)
//
// Delegates to assess() and maps TriageResult → FullTriageEvaluation.
// hospitalLogic.ts imports this by name and must compile unchanged.
// ---------------------------------------------------------------------------
function runTriagePipeline(input) {
    const { age, sex, vitals = {}, complaintText = '', extraSymptoms = [], knownConditions = [], currentMedicines = [], geminiExtraTags: rawGeminiTags = [], geminiAvailable = false, } = input;
    // Build the new Intake shape
    const sexShort = sex === 'Female' ? 'F' : sex === 'Male' ? 'M' : sex === 'Other' ? 'O' : undefined;
    const intake = {
        age,
        sex: sexShort,
        sbp: vitals.bloodPressureSys,
        dbp: vitals.bloodPressureDia,
        pulse: vitals.heartRate,
        tempC: vitals.temperatureC,
        spo2: vitals.spO2,
        complaint: [complaintText, ...extraSymptoms].filter(Boolean).join(' '),
        conditions: [...knownConditions],
        medications: [...currentMedicines],
    };
    // Validate and filter Gemini extra tags
    const validIds = new Set(exports.VALID_SYMPTOM_TAG_IDS);
    const geminiFiltered = Array.isArray(rawGeminiTags)
        ? rawGeminiTags.filter((t) => typeof t === 'string' && validIds.has(t))
        : [];
    const result = assess(intake, geminiFiltered);
    // Build the sanitization shim (expected by callers like TriagePage.tsx)
    const sanitizationShim = sanitizeVitals(vitals);
    // Reconstruct localSymptomTags and geminiExtraTags for FullTriageEvaluation
    const localSymTags = result.matchedSymptomTags;
    const geminiSymTags = result.geminiExtraTags;
    const allTags = [...localSymTags, ...geminiSymTags];
    // Build the suggested department using backward-compat routing
    const finalPriority = (result.level ?? 2);
    const suggestedDepartment = inferSuggestedDepartment({
        age,
        priority: finalPriority,
        tags: allTags,
        redFlags: result.redFlags,
    });
    // missingFactors: derive from sanitization missingVitals (original behaviour)
    const missingFactors = sanitizationShim.missingVitals;
    // abstentionReasons: derive from abstainHeadline
    const abstentionReasons = result.abstainHeadline ? [result.abstainHeadline] : [];
    const warnings = [...result.warnings];
    if (result.ruleIds.length > 0) {
        const modelPriority = Math.round(result.emergencyProbability * 4) + 1;
        if (modelPriority > finalPriority) {
            warnings.push(`Safety lock active: clinical hard rule locked urgency at P${finalPriority}; ` +
                `risk model was prevented from lowering it.`);
        }
    }
    return {
        recommendedPriority: finalPriority,
        priorityLabel: PRIORITY_LABELS[finalPriority],
        suggestedDepartment,
        redFlags: result.redFlags,
        plainReasons: result.reasons.length > 0
            ? result.reasons
            : ['Entered vital signs are within normal ranges with no emergency red-flag symptoms detected.'],
        warnings,
        contributingFactors: result.reasons,
        missingFactors,
        uncertaintyScore: result.uncertaintyScore,
        uncertaintyRationale: result.uncertaintyRationale,
        clinicalAdvisoryNotice: result.clinicalAdvisoryNotice,
        sanitization: sanitizationShim,
        localSymptomTags: localSymTags,
        geminiExtraTags: geminiSymTags,
        matchedSymptomTags: allTags,
        geminiAvailable,
        ruleBasedPriority: result.ruleIds.length > 0 ? finalPriority : null,
        criticalRuleFired: result.ruleIds.some((id) => ['R01', 'R02', 'R03', 'R04', 'R09'].includes(id)),
        modelPriority: Math.min(5, Math.max(1, Math.round((1 - result.emergencyProbability) * 4) + 1)),
        riskScore: Math.round(result.emergencyProbability * 100),
        abstained: result.abstained,
        abstentionHeadline: result.abstainHeadline,
        abstentionReasons,
    };
}
