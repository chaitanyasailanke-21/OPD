import { AcuityPriority, Bed, CareLevel, EquipmentType, VitalSigns } from '../types';
import { FullTriageEvaluation, runTriagePipeline } from '../engine/index';

export interface TriageEvaluationResult {
  recommendedPriority: AcuityPriority;
  priorityLabel: string;
  contributingFactors: string[];
  missingFactors: string[];
  uncertaintyScore: number; // 0 - 100%
  uncertaintyRationale: string;
  clinicalAdvisoryNotice: string;
  fullEvaluation?: FullTriageEvaluation;
}

/**
 * Advisory Triage Evaluation Logic
 * STRICT RULE: Only generates advisory decision-support suggestions.
 * Never diagnoses, prescribes, or makes final clinical determinations.
 */
export function evaluateTriageCase(params: {
  age: number;
  symptoms: string[];
  vitals: Partial<VitalSigns>;
  history?: string[];
  medicines?: string[];
}): TriageEvaluationResult {
  const { age, symptoms = [], vitals = {}, history = [], medicines = [] } = params;
  const full = runTriagePipeline({
    age,
    vitals,
    complaintText: symptoms.join('; '),
    extraSymptoms: symptoms,
    knownConditions: history,
    currentMedicines: medicines,
  });

  const missingFactors = Array.from(
    new Set([
      ...(full.missingFactors.some(m => m === 'Systolic BP' || m === 'Diastolic BP')
        ? ['Blood Pressure']
        : []),
      ...full.missingFactors,
    ]),
  );

  return {
    recommendedPriority: full.recommendedPriority,
    priorityLabel: full.priorityLabel,
    contributingFactors: full.plainReasons,
    missingFactors,
    uncertaintyScore: full.uncertaintyScore,
    uncertaintyRationale: full.uncertaintyRationale,
    clinicalAdvisoryNotice: full.clinicalAdvisoryNotice,
    fullEvaluation: full,
  };
}

/**
 * Bed Matching Engine
 * Ranks suitable local beds based on care level, specialty and required medical equipment.
 */
export interface BedMatchResult {
  bed: Bed;
  score: number;
  isPerfectMatch: boolean;
  matchReasons: string[];
  missingEquipment: EquipmentType[];
}

export function matchLocalBeds(
  beds: Bed[],
  criteria: {
    careLevel: CareLevel;
    specialty?: string;
    requiredEquipment?: EquipmentType[];
    mustBeAvailableNow?: boolean;
  }
): BedMatchResult[] {
  const { careLevel, specialty, requiredEquipment = [], mustBeAvailableNow = false } = criteria;

  const results: BedMatchResult[] = beds
    .filter(bed => {
      if (mustBeAvailableNow && bed.status !== 'Available') return false;
      return true;
    })
    .map(bed => {
      let score = 0;
      const matchReasons: string[] = [];
      const missingEquipment: EquipmentType[] = [];

      // Availability Status weight
      if (bed.status === 'Available') {
        score += 50;
        matchReasons.push('Available immediately for placement');
      } else if (bed.status === 'Cleaning') {
        score += 25;
        matchReasons.push(`Cleaning underway (~${bed.cleaningProgressMinutes || 15} mins remaining)`);
      } else {
        score += 0;
        matchReasons.push(`Status currently ${bed.status}`);
      }

      // Care level match
      if (bed.careLevel === careLevel) {
        score += 40;
        matchReasons.push(`Exact care level match: ${careLevel}`);
      } else if (careLevel === 'General Medical' && bed.careLevel === 'Step-Down') {
        score += 20;
        matchReasons.push('Step-Down care can accommodate General Medical requirement');
      } else if (careLevel === 'HDU' && bed.careLevel === 'ICU') {
        score += 30;
        matchReasons.push('ICU bed can handle HDU intensity (if capacity permits)');
      }

      // Specialty match
      if (specialty && bed.specialty.toLowerCase().includes(specialty.toLowerCase())) {
        score += 15;
        matchReasons.push(`Specialty alignment: ${bed.specialty}`);
      }

      // Equipment match
      requiredEquipment.forEach(eq => {
        if (bed.equipment.includes(eq)) {
          score += 15;
          matchReasons.push(`Equipped with ${eq}`);
        } else {
          missingEquipment.push(eq);
        }
      });

      const isPerfectMatch =
        bed.status === 'Available' &&
        bed.careLevel === careLevel &&
        missingEquipment.length === 0;

      return {
        bed,
        score,
        isPerfectMatch,
        matchReasons,
        missingEquipment,
      };
    });

  // Sort descending by score
  return results.sort((a, b) => b.score - a.score);
}
