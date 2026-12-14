import type {
  LeagueHalfRecord,
  QualificationPath,
  SystemConfig,
} from "./types";
import { clamp, roundHalfAwayFromZero } from "./bands";

export type { QualificationPath } from "./types";

/**
 * One half of a league block. The expected-win total runs across the whole
 * season so two half-roundings cannot lose a win relative to one block
 * rounding. Strength is the value at the moment the half resolves.
 */
export function resolveLeagueHalf(
  phase: number,
  half: 1 | 2,
  matches: number,
  strength: number,
  luck: number,
  previous: { expected: number; wins: number },
  config: SystemConfig,
): LeagueHalfRecord {
  if (!Number.isInteger(matches) || matches < 0) {
    throw new Error(`Matches must be a non-negative integer, got ${matches}`);
  }
  const expected =
    matches *
      (config.league.base + config.league.strengthFactor * (strength / 100)) +
    luck;
  const expectedCumulative = previous.expected + expected;
  const winsCumulative = roundHalfAwayFromZero(expectedCumulative);
  const wins = clamp(winsCumulative - previous.wins, 0, matches);

  return {
    phase,
    half,
    matches,
    strength,
    luck,
    expected,
    expectedCumulative,
    winsCumulative,
    wins,
    losses: matches - wins,
  };
}

/**
 * Old block helper retained for tooling that only needs a quick estimate.
 * Phase play uses `resolveLeagueHalf`.
 */
export function blockWins(
  matches: number,
  strength: number,
  luck: number,
  config: SystemConfig,
): number {
  const raw =
    matches *
      (config.league.base + config.league.strengthFactor * (strength / 100)) +
    luck;
  return clamp(roundHalfAwayFromZero(raw), 0, matches);
}

export function leagueWinsFromBlocks(
  strength: number,
  luck: number[],
  config: SystemConfig,
): number {
  return config.league.matchesPerPhase.reduce(
    (sum, matches, index) => sum + blockWins(matches, strength, luck[index] ?? 0, config),
    0,
  );
}

export function qualificationPath(wins: number, config: SystemConfig): QualificationPath {
  if (wins >= config.league.contenderCut) return "contender";
  if (wins >= config.league.playoffCut) return "bubble";
  return "out";
}
