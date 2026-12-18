import definitions from './redFlagDefinitions.json';

const redFlagDefinitions = definitions as Record<string, string>;

export function redFlagDescription(code: string): string | undefined {
  return redFlagDefinitions[code];
}

/** A percentage is presented only for a valid model score, and is not certainty. */
export function modelConfidencePercent(confidence: number | undefined): number | undefined {
  if (confidence === undefined || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) return undefined;
  return Math.round(confidence * 100);
}
