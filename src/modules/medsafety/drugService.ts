import drugsRaw from '../../data/drugs.json';
import interactionsRaw from '../../data/interactions.json';

export interface Drug {
  generic: string;
  brands: string[];
  class: string;
  renalAdjustment: boolean;
  eGFRThreshold?: number;
  pregnancyCategory: string;
}

export interface Interaction {
  drug1?: string;
  drug2?: string;
  class1?: string;
  class2?: string;
  severity: 'major' | 'moderate' | 'minor';
  issue: string;
  action: string;
}

export interface ResolvedMedicine {
  input: string;
  generic?: string;
  drugClass?: string;
  confidence: number;
  matched: boolean;
}

export interface SafetyAlert {
  id: string;
  severity: 'major' | 'moderate' | 'minor';
  type: 'interaction' | 'duplicate' | 'renal' | 'pregnancy' | 'unresolved';
  drugsInvolved: string[];
  issue: string;
  action: string;
  confidence: string;
  limitations: string;
}

const DRUGS = drugsRaw as Drug[];
const INTERACTIONS = interactionsRaw as Interaction[];

export function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function jaroWinkler(s1: string, s2: string): number {
  if (s1 === s2) return 1;
  if (!s1.length || !s2.length) return 0;

  const md = Math.max(Math.floor(Math.max(s1.length, s2.length) / 2) - 1, 0);
  const m1 = new Array<boolean>(s1.length).fill(false);
  const m2 = new Array<boolean>(s2.length).fill(false);
  let matches = 0;
  let trans = 0;

  for (let i = 0; i < s1.length; i++) {
    const st = Math.max(0, i - md);
    const en = Math.min(i + md + 1, s2.length);
    for (let j = st; j < en; j++) {
      if (m2[j] || s1[i] !== s2[j]) continue;
      m1[i] = m2[j] = true;
      matches++;
      break;
    }
  }

  if (!matches) return 0;

  let k = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!m1[i]) continue;
    while (!m2[k]) k++;
    if (s1[i] !== s2[k]) trans++;
    k++;
  }

  const jaro =
    (matches / s1.length + matches / s2.length + (matches - trans / 2) / matches) / 3;

  const pfIdx = [...s1].findIndex((c, i) => c !== s2[i]);
  const p = Math.min(
    pfIdx < 0 ? Math.min(s1.length, s2.length, 4) : Math.min(pfIdx, 4),
    4,
  );
  return jaro + p * 0.1 * (1 - jaro);
}

export function resolveDrug(input: string): ResolvedMedicine {
  const norm = normalize(input.replace(/\s*\d.*$/, ''));

  for (const d of DRUGS) {
    if (d.brands.some(b => normalize(b) === norm)) {
      return { input, generic: d.generic, drugClass: d.class, confidence: 1, matched: true };
    }
  }
  for (const d of DRUGS) {
    if (normalize(d.generic) === norm) {
      return { input, generic: d.generic, drugClass: d.class, confidence: 1, matched: true };
    }
  }

  let best: { drug: Drug; score: number } | null = null;
  for (const d of DRUGS) {
    for (const n of [d.generic, ...d.brands]) {
      const sc = jaroWinkler(norm, normalize(n));
      if (!best || sc > best.score) best = { drug: d, score: sc };
    }
  }

  if (best && best.score >= 0.8) {
    return {
      input,
      generic: best.drug.generic,
      drugClass: best.drug.class,
      confidence: best.score,
      matched: true,
    };
  }

  return { input, matched: false, confidence: 0 };
}

export function checkPatient(params: {
  age: number;
  weight?: number;
  eGFR?: number;
  pregnant: boolean;
  resolvedMeds: ResolvedMedicine[];
}): SafetyAlert[] {
  const { eGFR, pregnant, resolvedMeds } = params;
  const alerts: SafetyAlert[] = [];

  const rwd = resolvedMeds
    .filter(m => m.matched && m.generic)
    .map(m => ({ resolved: m, drug: DRUGS.find(d => d.generic === m.generic)! }))
    .filter(x => x.drug);

  // Interaction / duplicate checks
  for (let i = 0; i < rwd.length; i++) {
    for (let j = i + 1; j < rwd.length; j++) {
      const a = rwd[i].drug;
      const b = rwd[j].drug;
      for (const ix of INTERACTIONS) {
        const sm =
          (ix.drug1 === a.generic && ix.drug2 === b.generic) ||
          (ix.drug1 === b.generic && ix.drug2 === a.generic);
        const cm =
          ix.class1 &&
          ix.class2 &&
          ((ix.class1 === a.class && ix.class2 === b.class) ||
            (ix.class1 === b.class && ix.class2 === a.class));
        if (sm || cm) {
          const dup = ix.class1 === ix.class2 || a.class === b.class;
          alerts.push({
            id: `ix_${i}_${j}`,
            severity: ix.severity,
            type: dup ? 'duplicate' : 'interaction',
            drugsInvolved: [a.generic, b.generic],
            issue: ix.issue,
            action: ix.action,
            confidence: 'Demo reference data',
            limitations:
              'Does not account for dose, timing, or individual patient factors. A clinician decides.',
          });
        }
      }
    }
  }

  // Renal alerts
  if (eGFR !== undefined) {
    for (const { drug } of rwd) {
      if (drug.renalAdjustment && eGFR < (drug.eGFRThreshold ?? 30)) {
        alerts.push({
          id: `renal_${drug.generic}`,
          severity: 'major',
          type: 'renal',
          drugsInvolved: [drug.generic],
          issue: `Dose adjustment or contraindication at eGFR ${eGFR}`,
          action: `Review ${drug.generic} dosing for renal impairment.`,
          confidence: 'Demo reference data',
          limitations: 'eGFR estimate varies by formula.',
        });
      }
    }
  }

  // Pregnancy alerts
  if (pregnant) {
    for (const { drug } of rwd) {
      if (drug.pregnancyCategory === 'D' || drug.pregnancyCategory === 'X') {
        alerts.push({
          id: `preg_${drug.generic}`,
          severity: 'major',
          type: 'pregnancy',
          drugsInvolved: [drug.generic],
          issue: `Pregnancy category ${drug.pregnancyCategory}`,
          action: `Consider an alternative to ${drug.generic} during pregnancy.`,
          confidence: 'FDA pregnancy categories',
          limitations: 'Individual circumstances vary.',
        });
      }
    }
  }

  // Unresolved medicines
  for (const m of resolvedMeds.filter(m => !m.matched)) {
    alerts.push({
      id: `unresolved_${normalize(m.input)}`,
      severity: 'minor',
      type: 'unresolved',
      drugsInvolved: [m.input],
      issue: 'Medicine not recognised in demo reference',
      action: 'Verify spelling or enter the generic name.',
      confidence: 'N/A',
      limitations: 'Demo reference covers 40 medicines only.',
    });
  }

  const ord: { [k: string]: number } = { major: 0, moderate: 1, minor: 2 };
  alerts.sort((a, b) => ord[a.severity] - ord[b.severity]);

  const seen = new Set<string>();
  return alerts.filter(a => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

export function alertBurden(alerts: SafetyAlert[]): number {
  const w = { major: 10, moderate: 5, minor: 1 };
  return Math.min(
    alerts.reduce((s, a) => s + w[a.severity], 0),
    100,
  );
}
