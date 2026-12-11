export interface KnockoutResult {
  strength: number;
  opponent: number;
  luck: number;
  total: number;
  won: boolean;
}

/**
 * Section 5.4: a knockout is won when Strength plus the scripted luck is at
 * least the opponent's fixed strength. The bracket and opponent mapping are
 * open (Q7); this is only the result arithmetic.
 */
export function knockoutResult(
  strength: number,
  opponent: number,
  luck: number,
): KnockoutResult {
  if (!Number.isFinite(strength)) throw new Error("Strength must be a number");
  if (!Number.isFinite(opponent)) throw new Error("Opponent must be a number");
  if (!Number.isFinite(luck)) throw new Error("Luck must be a number");

  const total = strength + luck;
  return { strength, opponent, luck, total, won: total >= opponent };
}
