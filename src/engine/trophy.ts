import { roundHalfAwayFromZero } from "./bands";
import type {
  KnockoutExit,
  SystemConfig,
} from "./types";

/** Q7: each win short of the playoff cut costs four trophy points. */
const MISS_PENALTY_PER_WIN = 4;

/**
 * Pitstop 3: a missed playoff scores `max(20, 40 - 4 * (7 - wins))`. The base
 * and floor come from the system's trophy range so tuning stays in content.
 * Seven wins is the base value even though the playoff cut is eight, so seven
 * wins still counts as a miss for 40 points. Winning the cut or more is not a
 * miss and fails fast here.
 */
export function missedPlayoffScore(wins: number, config: SystemConfig): number {
  if (!Number.isInteger(wins) || wins < 0) {
    throw new Error(`League wins must be a non-negative integer, got ${wins}`);
  }

  if (wins >= config.league.playoffCut) {
    throw new Error(
      `${wins} league wins reaches the ${config.league.playoffCut}-win playoff cut; this is not a missed playoff`,
    );
  }

  const missing = Math.max(0, config.trophy.missBaseWins - wins);
  const [floor, base] = config.trophy.miss;
  return Math.max(floor, base - MISS_PENALTY_PER_WIN * missing);
}

/**
 * Before the season is decided, GM and Coach see Trophy-to-date as
 * round(100 x wins / matches played). With no matches played it is the
 * configured 50.
 */
export function trophyToDateScore(
  wins: number,
  matchesPlayed: number,
  config: SystemConfig,
): number {
  if (!Number.isInteger(wins) || wins < 0) {
    throw new Error(`League wins must be a non-negative integer, got ${wins}`);
  }
  if (!Number.isInteger(matchesPlayed) || matchesPlayed < 0) {
    throw new Error(
      `Matches played must be a non-negative integer, got ${matchesPlayed}`,
    );
  }
  if (matchesPlayed === 0) return config.trophy.toDateStart;
  return roundHalfAwayFromZero((100 * wins) / matchesPlayed);
}

export function knockoutExitScore(
  exit: KnockoutExit,
  config: SystemConfig,
): number {
  switch (exit) {
    case "champion":
      return config.trophy.champion;
    case "runner_up":
      return config.trophy.runnerUp;
    case "qualifier_exit":
      return config.trophy.qualifierExit;
    case "qualifier_two_exit":
      return config.trophy.qualifierTwoExit;
    case "eliminator_exit":
      return config.trophy.eliminatorExit;
  }
}
