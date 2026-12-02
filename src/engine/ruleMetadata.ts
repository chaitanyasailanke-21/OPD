/**
 * src/engine/ruleMetadata.ts
 *
 * Plain-language descriptions and metadata for all triage rules (R01–R13).
 * Used by the Rules and Safety page for display and self-testing.
 */

export interface RuleMetadata {
  id: string;
  description: string;
  level: 1 | 2;
  testFile: string;
}

export const RULE_METADATA: RuleMetadata[] = [
  {
    id: 'R01',
    description: 'Blood oxygen saturation (SpO₂) below 90% indicates severe hypoxia requiring immediate resuscitation-level response.',
    level: 1,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R02',
    description: 'Systolic blood pressure below 80 mmHg indicates shock-level hypotension requiring immediate intervention.',
    level: 1,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R03',
    description: 'Adult heart rate above 150 bpm or below 40 bpm is dangerously outside the normal range and requires immediate evaluation.',
    level: 1,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R04',
    description: 'Critical presentation (unresponsive, cardiac arrest, seizure) or severe shortness of breath with falling oxygen saturation requires immediate resuscitation-level response.',
    level: 1,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R05',
    description: 'Blood oxygen saturation in the 90–93% caution band indicates respiratory compromise requiring emergency evaluation.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R06a',
    description: 'Systolic blood pressure in the 80–89 mmHg low band indicates borderline hypotension requiring emergency monitoring.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R06b',
    description: 'Systolic blood pressure ≥180 mmHg with chest pain, stroke signs, or neurological symptoms suggests hypertensive emergency.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R07',
    description: 'Adult heart rate in caution bands (120–150 bpm or 40–50 bpm) requires emergency evaluation for tachycardia or bradycardia.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R08',
    description: 'Body temperature ≥39.5°C (high fever) or <35°C (hypothermia) requires emergency evaluation for infection or exposure.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R09',
    description: 'Red-flag symptoms (chest pain, stroke signs, poisoning, snake bite, severe bleeding, vomiting blood, anaphylaxis) require emergency evaluation, escalating to Level 1 when accompanied by abnormal critical vitals.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R10',
    description: 'Pregnant patient with bleeding, seizure, severe headache, or reduced fetal movement requires emergency obstetric review.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R11',
    description: 'Infant under 3 months with fever or poor feeding is a young-infant emergency requiring immediate evaluation.',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R12',
    description: 'Patient expressing suicidal ideation or self-harm intent requires immediate nurse contact and safety observation (mental health emergency).',
    level: 2,
    testFile: 'rules.test.ts',
  },
  {
    id: 'R13',
    description: 'Known diabetes with drowsiness or confusion suggests possible hypoglycemic or hyperglycemic emergency requiring immediate evaluation (fixed at Level 2, never escalates to Level 1).',
    level: 2,
    testFile: 'rules.test.ts',
  },
];
