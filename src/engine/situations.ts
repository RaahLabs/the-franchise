export const TOTAL_SITUATIONS = 18;

export function situationNumber(situation: string): number {
  const match = /^S(\d{1,2})$/.exec(situation);
  if (!match) throw new Error(`Invalid situation id ${situation}`);
  return Number(match[1]);
}

export function situationId(number: number): string {
  if (!Number.isInteger(number) || number < 1 || number > TOTAL_SITUATIONS) {
    throw new Error(
      `Situation number must be an integer from 1 to ${TOTAL_SITUATIONS}, got ${number}`,
    );
  }
  return `S${number}`;
}

/**
 * Delayed effects are counted in situations, not phases. S1 plus 2 lands at
 * S3. The exact per-card delay is content; this is only the arithmetic.
 */
export function dueSituation(from: string, after: number): string {
  if (!Number.isInteger(after) || after < 1) {
    throw new Error(`A delay must be a positive integer, got ${after}`);
  }
  return situationId(situationNumber(from) + after);
}

export function compareSituations(a: string, b: string): number {
  return situationNumber(a) - situationNumber(b);
}
