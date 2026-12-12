import { applyMeterDelta, bandOf, roundHalfAwayFromZero } from "./bands";
import { resetBandwidth } from "./bandwidth";
import { landDelayedEffects } from "./delayed";
import type { NewEngineEvent } from "./events";
import { blockWins, qualificationPath } from "./league";
import { profitIndex, revenueIndex } from "./revenue";
import {
  SITUATIONS_PER_PHASE,
  firstSituationOfPhase,
  situationId,
  situationNumber,
} from "./situations";
import { findRole, roleKpi } from "./scorecard";
import { resetPhaseTrustDeltas } from "./trust";
import { missedPlayoffScore } from "./trophy";
import {
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type KpiSnapshot,
  type MeterChange,
  type MeterId,
  type QualificationPath,
  type Role,
  type SystemConfig,
} from "./types";

export interface BlockResult {
  phase: number;
  matches: number;
  luck: number;
  strength: number;
  expectedWins: number;
  wins: number;
  fanSentimentDelta: number;
}

export interface PhaseCloseResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  block?: BlockResult;
  path?: QualificationPath;
}

interface Working {
  meters: GameState["meters"];
  changes: MeterChange[];
  events: NewEngineEvent[];
}

function applyDelta(
  working: Working,
  meter: MeterId,
  delta: number,
  config: SystemConfig,
  source: string,
  actor: "system",
): void {
  if (delta === 0) return;
  const change = applyMeterDelta(meter, working.meters[meter], delta, config);
  if (change.delta === 0) return;

  working.meters = { ...working.meters, [meter]: change.after };
  working.changes.push(change);
  working.events.push({
    type: "meter_changed",
    actor,
    payload: {
      meter: change.meter,
      before: change.before,
      delta: change.delta,
      after: change.after,
      source,
    },
  });
}

/**
 * Closes the current phase: resolves the league block (phases 2-4), moves Fan
 * Sentiment by results against expectation, applies the cohesion and fitness
 * couplings to Strength, decays Media Heat, and sets the qualification path
 * after phase 4.
 *
 * Matching happens before the couplings, so this phase's results use this
 * phase's Strength and the couplings affect the next block. This ordering is
 * provisional (pending Q6/Q7).
 */
export function closePhase(
  state: GameState,
  batch: BatchConfig,
  config: SystemConfig,
  roles?: readonly Role[],
): PhaseCloseResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot close a phase while the game is ${state.status}`);
  }
  if (state.closedPhases.includes(state.phase)) {
    throw new Error(`Phase ${state.phase} is already closed`);
  }

  const working: Working = {
    meters: state.meters,
    changes: [],
    events: [
      {
        type: "phase_closed",
        actor: "system",
        payload: { phase: state.phase, situation: state.situation },
      },
    ],
  };

  let leagueWins = state.leagueWins;
  let block: BlockResult | undefined;

  if (state.phase >= 2 && state.phase <= 4) {
    const index = state.phase - 2;
    const matches = config.league.matchesPerPhase[index];
    if (matches === undefined) {
      throw new Error(`No league block configured for phase ${state.phase}`);
    }
    const luck = batch.luck.league[index] ?? 0;
    const strength = working.meters.team_strength;
    const expectedRaw =
      matches * (config.league.base + config.league.strengthFactor * (strength / 100));
    const expectedWins = roundHalfAwayFromZero(expectedRaw);
    const wins = blockWins(matches, strength, luck, config);
    leagueWins += wins;

    const fanSentimentDelta =
      wins > expectedWins
        ? config.couplings.fanSentimentBlockSwing
        : wins < expectedWins
          ? -config.couplings.fanSentimentBlockSwing
          : 0;

    block = {
      phase: state.phase,
      matches,
      luck,
      strength,
      expectedWins,
      wins,
      fanSentimentDelta,
    };

    working.events.push({
      type: "league_block_resolved",
      actor: "system",
      payload: {
        phase: state.phase,
        matches,
        strength,
        luck,
        expectedWins,
        wins,
        leagueWins,
      },
    });

    applyDelta(
      working,
      "fan_sentiment",
      fanSentimentDelta,
      config,
      "block:fan_sentiment",
      "system",
    );
  }

  if (state.phase >= 2 && state.phase <= 4) {
    const cohesionBand = bandOf(working.meters.cohesion, config.bands);
    if (cohesionBand === "high") {
      applyDelta(
        working,
        "team_strength",
        config.couplings.cohesionHighStrength,
        config,
        "coupling:cohesion",
        "system",
      );
    } else if (cohesionBand === "low") {
      applyDelta(
        working,
        "team_strength",
        config.couplings.cohesionLowStrength,
        config,
        "coupling:cohesion",
        "system",
      );
    }

    if (
      working.meters.star_fitness < config.couplings.starFitnessBelowThreshold
    ) {
      applyDelta(
        working,
        "team_strength",
        config.couplings.starFitnessBelowStrength,
        config,
        "coupling:star_fitness",
        "system",
      );
    }
  }

  applyDelta(
    working,
    "media_heat",
    config.couplings.mediaHeatDecayPerPhase,
    config,
    "coupling:media_heat_decay",
    "system",
  );

  let path: QualificationPath | undefined;
  let trophyToDate = state.trophyToDate;
  if (state.phase === 4) {
    path = qualificationPath(leagueWins, config);
    if (path === "out") {
      trophyToDate = missedPlayoffScore(leagueWins, config);
    }
    working.events.push({
      type: "path_set",
      actor: "system",
      payload: { path, leagueWins, trophyToDate },
    });
  }

  const revenueSnapshot = {
    phase: state.phase,
    revenueIndex: revenueIndex(working.meters, state.phase, config),
    profitIndex: profitIndex(working.meters, state.phase, state.spend, config),
  };

  const closedState: GameState = {
    ...state,
    meters: working.meters,
    leagueWins,
    trophyToDate,
    closedPhases: [...state.closedPhases, state.phase],
    revenueHistory: [...state.revenueHistory, revenueSnapshot],
    ...(path ? { path } : {}),
  };

  let kpiHistory: KpiSnapshot[] = state.kpiHistory;
  if (roles) {
    kpiHistory = [
      ...state.kpiHistory,
      ...ROLE_IDS.map((roleId) => ({
        phase: state.phase,
        role: roleId,
        value: roleKpi(closedState, findRole(roles, roleId), config),
      })),
    ];
  }

  return {
    state: { ...closedState, kpiHistory },
    events: working.events,
    changes: working.changes,
    ...(block ? { block } : {}),
    ...(path ? { path } : {}),
  };
}

export interface SituationAdvanceResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  landed: string[];
}

/**
 * Moves to the next situation inside the current phase after the current card
 * has been resolved. Delayed effects due at the new situation land as it
 * starts. Crossing a phase boundary needs closePhase then advancePhase, so
 * end-of-phase polls still run against the closing phase.
 */
export function advanceSituation(
  state: GameState,
  config: SystemConfig,
): SituationAdvanceResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot advance while the game is ${state.status}`);
  }
  if (!state.resolvedCards.includes(state.situation)) {
    throw new Error(
      `Situation ${state.situation} must be resolved before advancing`,
    );
  }

  const number = situationNumber(state.situation);
  if (number % SITUATIONS_PER_PHASE === 0) {
    throw new Error(
      `Phase ${state.phase} is at its last situation; close the phase before advancing`,
    );
  }

  const next = situationId(number + 1);
  const landing = landDelayedEffects(state, next, config);

  return {
    state: { ...landing.state, situation: next },
    events: [
      {
        type: "situation_advanced",
        actor: "system",
        payload: { from: state.situation, to: next, phase: state.phase },
      },
      ...landing.events,
    ],
    changes: landing.changes,
    landed: landing.landed,
  };
}

export interface PhaseAdvanceResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  landed: string[];
}

/**
 * Advances to the next phase after it has been closed. The chair rotates in
 * the configured order, bandwidth resets, trust phase deltas clear, and the
 * situation moves to the first slot of the new phase. Phase 6 closes the game.
 */
export function advancePhase(
  state: GameState,
  batch: BatchConfig,
  config: SystemConfig,
): PhaseAdvanceResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot advance while the game is ${state.status}`);
  }
  if (!state.closedPhases.includes(state.phase)) {
    throw new Error(`Phase ${state.phase} must be closed before advancing`);
  }

  if (state.phase >= 6) {
    return {
      state: { ...state, status: "complete" },
      events: [
        {
          type: "game_complete",
          actor: "system",
          payload: { phase: state.phase, leagueWins: state.leagueWins },
        },
      ],
      changes: [],
      landed: [],
    };
  }

  const nextPhase = state.phase + 1;
  const nextChair = batch.chairOrder[nextPhase - 1];
  if (!nextChair) {
    throw new Error(`Batch ${batch.id} has no chair for phase ${nextPhase}`);
  }

  const nextSituation = firstSituationOfPhase(nextPhase);
  const withChair: GameState = {
    ...state,
    phase: nextPhase,
    situation: nextSituation,
    chair: nextChair,
    trust: resetPhaseTrustDeltas(state.trust),
  };
  const reset = resetBandwidth(withChair, config);
  const landing = landDelayedEffects(reset, nextSituation, config);

  return {
    state: landing.state,
    events: [
      {
        type: "phase_advanced",
        actor: "system",
        payload: {
          from: state.phase,
          to: nextPhase,
          situation: nextSituation,
          chair: nextChair,
        },
      },
      ...landing.events,
    ],
    changes: landing.changes,
    landed: landing.landed,
  };
}
