import type { DischargeSummary, Medicine, VerificationResult } from './types';

function wfText(wf: Medicine['withFood']): string {
  return wf === 'with' ? 'After food' : wf === 'without' ? 'Before food' : 'Anytime';
}

export function buildTemplatePlan(source: DischargeSummary): string {
  const L: string[] = [];

  L.push('## My Medicines\n');
  if (!source.medicines.length) {
    L.push('No medicines prescribed.\n');
  } else {
    L.push('| Medicine | Morning | Afternoon | Evening | Night | How to take |');
    L.push('|----------|---------|-----------|---------|-------|-------------|');
    for (const m of source.medicines) {
      const t = m.timing;
      L.push(
        `| ${m.name} ${m.dose} | ${t.includes('morning') ? '✓' : ''} | ${t.includes('afternoon') ? '✓' : ''} | ${t.includes('evening') ? '✓' : ''} | ${t.includes('night') ? '✓' : ''} | ${wfText(m.withFood)} for ${m.duration} |`,
      );
    }
  }

  L.push('\n## Go to hospital immediately if\n');
  if (!source.warningSigns.length) {
    L.push('No specific warning signs provided.\n');
  } else {
    source.warningSigns.forEach(w => L.push(`- ${w}`));
  }

  L.push('\n## What to eat and do\n');
  if (source.diet.length) {
    L.push('**Diet:**');
    source.diet.forEach(d => L.push(`- ${d}`));
  }
  if (source.activity.length) {
    L.push('\n**Activity:**');
    source.activity.forEach(a => L.push(`- ${a}`));
  }

  L.push('\n## My follow-up visits\n');
  if (!source.followUps.length) {
    L.push('No follow-up visits scheduled.\n');
  } else {
    L.push('| Date | Department | Notes |');
    L.push('|------|------------|-------|');
    source.followUps.forEach(f => L.push(`| ${f.date} | ${f.department} | ${f.reason ?? ''} |`));
  }

  return L.join('\n');
}

export function verifyPlan(source: DischargeSummary, planText: string): VerificationResult {
  const lower = planText.toLowerCase();
  const result: VerificationResult = { ok: true, missing: [], altered: [], invented: [] };

  for (const med of source.medicines) {
    if (!lower.includes(med.name.toLowerCase())) {
      result.ok = false;
      result.missing.push(`${med.name} ${med.dose}`);
    } else {
      const dn = med.dose.replace(/[^0-9.]/g, '');
      if (dn && !lower.includes(dn)) {
        result.ok = false;
        result.altered.push(`${med.name}: dose ${med.dose} not found in plan`);
      }
    }
  }

  const planNums = [...planText.matchAll(/(\d+)\s*(?:mg|ml|mcg)/gi)].map(m => m[1]);
  const srcNums = source.medicines
    .map(m => m.dose.replace(/[^0-9]/g, '').trim())
    .filter(Boolean);

  for (const n of planNums) {
    if (!srcNums.includes(n)) {
      result.ok = false;
      result.invented.push(`Dose "${n}" not in source`);
    }
  }

  return result;
}

export function readabilityGrade(text: string): number {
  const c = text.replace(/[^a-zA-Z0-9\s.!?]/g, '');
  const sentences = (c.match(/[.!?]+/g) ?? []).length || 1;
  const words = c.split(/\s+/).filter(Boolean).length || 1;
  const syllables = (c.toLowerCase().match(/[aeiou]+/g) ?? []).length || 1;
  return Math.max(
    1,
    Math.round((0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59) * 10) / 10,
  );
}
