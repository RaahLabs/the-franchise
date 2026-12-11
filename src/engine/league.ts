import type { QualificationPath, SystemConfig } from "./types";
import { clamp, roundHalfAwayFromZero } from "./bands";

export type { QualificationPath } from "./types";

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
