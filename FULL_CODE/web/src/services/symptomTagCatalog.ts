import catalog from '../data/symptom-tags.json';

/** Tag IDs are UI metadata only; triage recommendations come from the uploaded model API. */
export type SymptomTagId = string;

export const VALID_SYMPTOM_TAG_IDS: readonly SymptomTagId[] = catalog.entries.map(entry => entry.id);
