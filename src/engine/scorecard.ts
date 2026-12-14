import type { GameState, KpiTerm, Role, RoleId, SystemConfig } from "./types";
import {
  allTrustValues,
  averageIncomingTrust,
  coachAuthority,
  ownerPatience,
} from "./trust";
import { profitIndex } from "./revenue";
import { missedPlayoffScore } from "./trophy";

export interface FourCorners {
  trophy: number | null;
  revenue: number;
  runway: number;
  people: number;
}

export function runwayScore(state: GameState): number {
  return (
    (state.meters.new_era_brand +
      state.meters.young_selection_odds +
      state.meters.cohesion) /
    3
  );
}

export function peopleScore(state: GameState): number {
  const values = allTrustValues(state.trust);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function teamScorecard(state: GameState, config: SystemConfig): FourCorners {
  return {
    // Trophy-to-date is 50 before the first match, the win ratio during the
    // season, the missed-playoff score for an Out team, and the bracket exit
    // score once the knockout run ends.
    trophy:
      state.path === "out"
        ? missedPlayoffScore(state.leagueWins, config)
        : state.trophyToDate,
    revenue: profitIndex(
      state.meters,
      state.phase,
      state.spend,
      config,
      state.oneOffCosts,
    ),
    runway: runwayScore(state),
    people: peopleScore(state),
  };
}

export function evaluateKpiTerm(
  state: GameState,
  term: KpiTerm,
  config: SystemConfig,
): number {
  switch (term.kind) {
    case "meter":
      return state.meters[term.meter];
    case "averageMeters":
      return (
        term.meters.reduce((sum, meter) => sum + state.meters[meter], 0) /
        term.meters.length
      );
    case "averageIncomingTrust":
      return averageIncomingTrust(state.trust, term.role);
    case "inverseMeter":
      return 100 - state.meters[term.meter];
    case "derived":
      switch (term.derived) {
        case "profit_index":
          return profitIndex(
            state.meters,
            state.phase,
            state.spend,
            config,
            state.oneOffCosts,
          );
        case "trophy_to_date":
          return state.trophyToDate;
        case "coach_authority":
          return coachAuthority(state.trust);
        case "owner_patience":
          return ownerPatience(state.trust);
        case "face_brand":
          return state.face === "star"
            ? state.meters.star_brand
            : state.face === "young"
              ? state.meters.new_era_brand
              : (state.meters.star_brand + state.meters.new_era_brand) / 2;
      }
  }
}

export function roleKpi(state: GameState, role: Role, config: SystemConfig): number {
  return role.public.kpi.terms.reduce(
    (sum, term) => sum + term.weight * evaluateKpiTerm(state, term, config),
    0,
  );
}

export function findRole(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((candidate) => candidate.id === id);
  if (!role) throw new Error(`Unknown role ${id}`);
  return role;
}
