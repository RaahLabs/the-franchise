import type { SystemConfig } from "./types";

/** Q7: each win short of the playoff cut costs four trophy points. */
const MISS_PENALTY_PER_WIN = 4;

/**
 * Q7: a missed playoff scores 40 minus 4 per missing win, with a floor of 20.
 * The base and floor come from the system's trophy range so tuning stays in
 * content. Winning the cut or more is not a miss and fails fast here.
 */
export function missedPlayoffScore(wins: number, config: SystemConfig): number {
  if (!Number.isInteger(wins) || wins < 0) {
    throw new Error(`League wins must be a non-negative integer, got ${wins}`);
  }

  const missing = config.league.playoffCut - wins;
  if (missing <= 0) {
    throw new Error(
      `${wins} league wins reaches the ${config.league.playoffCut}-win playoff cut; this is not a missed playoff`,
    );
  }

  const [floor, base] = config.trophy.miss;
  return Math.max(floor, base - MISS_PENALTY_PER_WIN * missing);
}
