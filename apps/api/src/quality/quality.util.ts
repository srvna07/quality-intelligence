import type { RunStatus } from '@quality-intelligence/shared/tokens';

const LIST_MARKER = /^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s*/;
const PERCENT = 100;

/** Splits free-text acceptance criteria into one criterion per non-empty line. */
export function splitCriteria(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARKER, '').trim())
    .filter((line) => line.length > 0);
}

export const percent = (part: number, whole: number): number | null =>
  whole === 0 ? null : Math.round((part / whole) * PERCENT);

const OUTCOMES: readonly RunStatus[] = ['passed', 'failed', 'error'];

/**
 * Counts how often consecutive finished runs switch between passing and failing. Runs must be
 * ordered oldest first. Two or more switches on the same script is the flakiness signal.
 */
export function countFlips(statuses: readonly RunStatus[]): number {
  const outcomes = statuses
    .filter((status) => OUTCOMES.includes(status))
    .map((status) => status === 'passed');
  let flips = 0;
  for (let index = 1; index < outcomes.length; index += 1) {
    if (outcomes[index] !== outcomes[index - 1]) flips += 1;
  }
  return flips;
}

/** 0 when every run agrees, 100 when every consecutive pair disagrees. */
export function flakinessScore(statuses: readonly RunStatus[]): number {
  const outcomes = statuses.filter((status) => OUTCOMES.includes(status));
  if (outcomes.length < 2) return 0;
  return Math.round((countFlips(outcomes) / (outcomes.length - 1)) * PERCENT);
}

/** Weighted average of the parts that have data; null when none do. */
export function weightedScore(parts: { value: number | null; weight: number }[]): number | null {
  const present = parts.filter((part) => part.value !== null);
  const weight = present.reduce((sum, part) => sum + part.weight, 0);
  if (weight === 0) return null;
  return Math.round(
    present.reduce((sum, part) => sum + (part.value ?? 0) * part.weight, 0) / weight,
  );
}
