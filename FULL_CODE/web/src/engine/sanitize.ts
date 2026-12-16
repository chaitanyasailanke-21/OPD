/**
 * src/engine/sanitize.ts
 *
 * Step 1 of the GH triage pipeline — vital-sign validation and Fahrenheit detection.
 *
 * Responsibilities:
 *  - Coerce raw string/number/null inputs to typed numerics
 *  - Mark out-of-range, zero, or absent vitals as "Missing Vitals" (never substitute defaults)
 *  - Detect temperatures entered in Fahrenheit (90–110 range) and convert them, without
 *    silently using the impossible Celsius value
 *  - Detect inverted blood-pressure pairs and mark both as missing
 *  - Validate patient age; flag absent/out-of-range age as estimated
 *
 * Requirements addressed: 2.1 – 2.11
 */

// ---------------------------------------------------------------------------
// Raw vitals input shape (accepted from Intake before the pipeline runs)
// ---------------------------------------------------------------------------

/**
 * Raw vital-sign values as they arrive from the form layer.
 * Each field may be a number, a stringified number, null, or absent.
 */
export interface RawVitals {
  heartRate?: number | string | null;
  bloodPressureSys?: number | string | null;
  bloodPressureDia?: number | string | null;
  spO2?: number | string | null;
  respiratoryRate?: number | string | null;
  temperatureC?: number | string | null;
  gcs?: number | string | null;
}

/**
 * Minimal portion of the Intake object that sanitizeIntake requires.
 * src/engine/index.ts extends this with the full Intake interface.
 */
export interface SanitizeInput {
  age?: number | string | null;
  sex?: 'Female' | 'Male' | 'Other';
  vitals: RawVitals;
}

// ---------------------------------------------------------------------------
// Output types
// ---------------------------------------------------------------------------

/**
 * Recorded when a temperature value looks like it was entered in Fahrenheit
 * (falls in the 90–110 °F range that is physiologically impossible as °C).
 */
export interface FahrenheitSuspect {
  /** The original value entered by the user */
  enteredValue: number;
  /** Conversion result: (enteredValue − 32) × 5/9, rounded to 1 decimal place */
  convertedCelsius: number;
  /**
   * Plain-language interpretation of the converted value
   * e.g. "indicates fever if meant in Fahrenheit"
   */
  interpretation: string;
}

/**
 * Cleaned and validated vital-signs snapshot.
 * Any field that is undefined here is a "Missing Vital" — it was absent, zero,
 * out-of-range, or physiologically impossible and must never be substituted with
 * a default or median value downstream (Requirement 2.11).
 */
export interface CleanVitals {
  heartRate?: number;        // bpm, integers only
  bloodPressureSys?: number; // mmHg, integers only
  bloodPressureDia?: number; // mmHg, integers only
  spO2?: number;             // %, integers only
  respiratoryRate?: number;  // breaths/min, integers only
  temperatureC?: number;     // °C, 1 decimal place
  gcs?: number;              // Glasgow Coma Scale 3–15, integers only
}

/**
 * Result of sanitizing one triage Intake.
 * This is the "CleanIntake" referenced throughout the design document.
 */
export interface CleanIntake {
  /** Patient age in integer years; undefined when absent or outside [0, 120] */
  age: number | undefined;
  /** true when age was missing, non-numeric, or outside the valid range */
  ageIsEstimated: boolean;
  sex: 'Female' | 'Male' | 'Other' | undefined;

  /** Cleaned vital signs; any undefined field is a Missing Vital */
  vitals: CleanVitals;

  /**
   * Populated when a temperature value is in the Fahrenheit Suspect Range [90, 110].
   * null means no Fahrenheit issue was detected.
   */
  fahrenheitSuspect: FahrenheitSuspect | null;

  /** Human-readable labels of all vitals that could not be used (Requirement 2.11) */
  missingVitals: string[];

  /** All sanitisation warnings accumulated during this call */
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/**
 * Coerce a raw value to a finite number.
 * Returns undefined for: undefined, null, empty string, non-finite strings, NaN, ±Infinity.
 */
function parseNum(val: number | string | null | undefined): number | undefined {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : undefined;
  }
  return Number.isFinite(val) ? val : undefined;
}

/**
 * Derive a plain-language interpretation of a Fahrenheit-to-Celsius conversion result.
 */
function fahrenheitInterpretation(celsius: number): string {
  if (celsius < 35.0) return 'indicates low body temperature (hypothermia) if meant in Fahrenheit';
  if (celsius < 38.0) return 'within typical body temperature range if meant in Fahrenheit';
  if (celsius < 39.0) return 'indicates fever if meant in Fahrenheit';
  return 'indicates high fever if meant in Fahrenheit';
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validate and clean a triage Intake's vital signs and demographics.
 *
 * Key invariants enforced:
 *  - Zero is treated as missing for every vital (never clinically valid as 0 bpm / 0 % SpO₂)
 *  - Values outside the physiological range are discarded and surfaced as warnings
 *  - Temperature values in [90, 110] are flagged as probable Fahrenheit entries
 *  - Inverted BP pairs (systolic ≤ diastolic) are both discarded
 *  - Missing Vitals are never substituted with normal or median values (Req 2.11)
 *
 * @param intake - raw triage input containing vitals and demographics
 * @returns CleanIntake with validated vitals and accumulated warnings
 */
export function sanitizeIntake(intake: SanitizeInput): CleanIntake {
  const vitals: CleanVitals = {};
  const missingVitals: string[] = [];
  const warnings: string[] = [];
  let fahrenheitSuspect: FahrenheitSuspect | null = null;

  // ------------------------------------------------------------------
  // Helper: validate a numeric vital against a [min, max] range.
  //
  // Outcomes:
  //   - undefined/null/empty → missing (no warning, absence is not an error)
  //   - 0 → missing + warning (Req 2.1, 2.2, 2.4, 2.7)
  //   - out of [min, max] → missing + warning (Req 2.1, 2.2, 2.4, 2.8, 2.9)
  //   - valid → stored (integers rounded; temperatures kept to 1 dp)
  //
  // Returns the parsed-but-unclamped value for callers that need it (e.g. BP pair check).
  // ------------------------------------------------------------------
  const validateVital = (
    key: keyof CleanVitals,
    rawVal: number | string | null | undefined,
    label: string,
    min: number,
    max: number,
    unit: string,
    integerOnly = true,
  ): number | undefined => {
    const parsed = parseNum(rawVal);

    if (parsed === undefined) {
      // Absent field — missing but no warning (the form just didn't have it)
      missingVitals.push(label);
      return undefined;
    }

    if (parsed === 0) {
      missingVitals.push(label);
      warnings.push(`${label} recorded as 0: treated as missing.`);
      return undefined;
    }

    if (parsed < min || parsed > max) {
      missingVitals.push(label);
      warnings.push(
        `${label} (${parsed}${unit ? ' ' + unit : ''}) is outside the physiologically valid range ` +
          `(${min}–${max}${unit ? ' ' + unit : ''}) and has been treated as missing.`,
      );
      return undefined;
    }

    const clean = integerOnly ? Math.round(parsed) : Number(parsed.toFixed(1));
    (vitals as Record<string, number>)[key] = clean;
    return clean;
  };

  // ------------------------------------------------------------------
  // 1. Heart Rate  — valid range: [20, 250] bpm (Req 2.4)
  // ------------------------------------------------------------------
  validateVital('heartRate', intake.vitals.heartRate, 'Heart Rate', 20, 250, 'bpm');

  // ------------------------------------------------------------------
  // 2. Systolic and Diastolic BP
  //    Validate individually first, then check for inversion. (Req 2.1–2.3)
  // ------------------------------------------------------------------

  // Individual range checks — results written directly into vitals{}
  // Primer Section 7 defines usable BP values as 20–260 mmHg.
  validateVital('bloodPressureSys', intake.vitals.bloodPressureSys, 'Systolic BP', 20, 260, 'mmHg');
  validateVital('bloodPressureDia', intake.vitals.bloodPressureDia, 'Diastolic BP', 20, 200, 'mmHg');

  // Inversion check: both individually valid but diastolic ≥ systolic (Req 2.3)
  if (
    vitals.bloodPressureSys !== undefined &&
    vitals.bloodPressureDia !== undefined &&
    vitals.bloodPressureSys <= vitals.bloodPressureDia
  ) {
    warnings.push(
      `Blood pressure ${vitals.bloodPressureSys}/${vitals.bloodPressureDia} mmHg is a possible entry error ` +
        `(diastolic is not lower than systolic). Both values have been treated as missing for re-check.`,
    );
    // Discard both — do not substitute (Req 2.3, 2.11)
    vitals.bloodPressureSys = undefined;
    vitals.bloodPressureDia = undefined;
    if (!missingVitals.includes('Systolic BP')) missingVitals.push('Systolic BP');
    if (!missingVitals.includes('Diastolic BP')) missingVitals.push('Diastolic BP');
  }

  // ------------------------------------------------------------------
  // 3. SpO₂ — multi-tier validation (Req 2.7, 2.8, 2.9)
  //
  //   - 0 → missing + warning
  //   - (0, 50] → missing + warning (physiologically incompatible with consciousness)
  //   - > 100 → out-of-range warning + missing (Req 2.8)
  //   - (50, 100] → valid
  // ------------------------------------------------------------------
  const parsedSpO2 = parseNum(intake.vitals.spO2);

  if (parsedSpO2 === undefined) {
    missingVitals.push('Pulse Oximetry (SpO2)');
  } else if (parsedSpO2 === 0) {
    missingVitals.push('Pulse Oximetry (SpO2)');
    warnings.push('Pulse Oximetry (SpO2) recorded as 0: treated as missing.');
  } else if (parsedSpO2 > 100) {
    // Req 2.8 — flag as out-of-range but still mark missing (cannot use >100%)
    missingVitals.push('Pulse Oximetry (SpO2)');
    warnings.push(
      `Pulse Oximetry (SpO2) value ${parsedSpO2}% exceeds 100%: out-of-range, treated as missing.`,
    );
  } else if (parsedSpO2 <= 50) {
    // Req 2.9 — values 1–50% are physiologically impossible as a resting awake reading
    missingVitals.push('Pulse Oximetry (SpO2)');
    warnings.push(
      `Pulse Oximetry (SpO2) value ${parsedSpO2}% is in an impossible range (1–50%) and has been treated as missing.`,
    );
  } else {
    // Valid: (50, 100]
    vitals.spO2 = Math.round(parsedSpO2);
  }

  // ------------------------------------------------------------------
  // 4. Temperature — Fahrenheit detection + range check (Req 2.5, 2.6)
  //
  //   Valid Celsius range: [30, 45]
  //   Fahrenheit Suspect Range: [90, 110]  (impossible as °C, but reasonable as °F)
  //   Outside both → plain missing
  // ------------------------------------------------------------------
  const parsedTemp = parseNum(intake.vitals.temperatureC);

  if (parsedTemp === undefined) {
    missingVitals.push('Body Temperature');
  } else if (parsedTemp === 0) {
    missingVitals.push('Body Temperature');
    warnings.push('Body Temperature recorded as 0: treated as missing.');
  } else if (parsedTemp >= 30 && parsedTemp <= 45) {
    // Valid Celsius
    vitals.temperatureC = Number(parsedTemp.toFixed(1));
  } else if (parsedTemp >= 90 && parsedTemp <= 110) {
    // Fahrenheit Suspect Range (Req 2.5)
    const convertedC = Number((((parsedTemp - 32) * 5) / 9).toFixed(1));
    const interpretation = fahrenheitInterpretation(convertedC);

    fahrenheitSuspect = {
      enteredValue: parsedTemp,
      convertedCelsius: convertedC,
      interpretation,
    };

    // Mark temperature as missing — do NOT use the impossible °C value (Req 2.5, 2.11)
    missingVitals.push('Body Temperature');
    warnings.push(
      `Body Temperature ${parsedTemp}°C is not possible in Celsius. ` +
        `Checked as Fahrenheit: ${parsedTemp}°F = ${convertedC}°C (${interpretation}). ` +
        `Please re-measure or confirm the unit — the entered value was not used.`,
    );
  } else {
    // Outside valid Celsius and outside Fahrenheit suspect range (Req 2.6)
    missingVitals.push('Body Temperature');
    warnings.push(
      `Body Temperature ${parsedTemp}°C is outside the physiologically valid range ` +
        `(30–45°C) and has been treated as missing.`,
    );
  }

  // ------------------------------------------------------------------
  // 5. Respiratory Rate — valid range: [4, 70] breaths/min
  //    (not in the requirements list but needed for the pipeline and rules)
  // ------------------------------------------------------------------
  validateVital('respiratoryRate', intake.vitals.respiratoryRate, 'Respiratory Rate', 4, 70, '/min');

  // ------------------------------------------------------------------
  // 6. GCS — valid range: [3, 15]
  // ------------------------------------------------------------------
  validateVital('gcs', intake.vitals.gcs, 'Glasgow Coma Scale (GCS)', 3, 15, '');

  // ------------------------------------------------------------------
  // 7. Age validation (Req 2.10)
  //    Absent, non-numeric, or outside [0, 120] → age=undefined, ageIsEstimated=true
  // ------------------------------------------------------------------
  const parsedAge = parseNum(intake.age);
  let age: number | undefined;
  let ageIsEstimated = false;

  if (parsedAge === undefined || parsedAge < 0 || parsedAge > 120) {
    age = undefined;
    ageIsEstimated = true;
    if (parsedAge !== undefined) {
      // Age was present but invalid
      warnings.push(
        `Patient age ${parsedAge} is outside the valid range (0–120 years). ` +
          `Adult escalation rules will be applied.`,
      );
    } else {
      warnings.push('Patient age is missing. Adult escalation rules will be applied.');
    }
  } else {
    age = Math.floor(parsedAge);
  }

  return {
    age,
    ageIsEstimated,
    sex: intake.sex,
    vitals,
    fahrenheitSuspect,
    missingVitals,
    warnings,
  };
}
