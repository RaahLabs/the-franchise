import { applyMeterDelta, bandOf } from "./bands";
import { resetBandwidth } from "./bandwidth";
import { createCommitment, settlePromiseLedger } from "./commitments";
import { landDelayedEffects } from "./delayed";
import type { NewEngineEvent } from "./events";
import { qualificationPath, resolveLeagueHalf } from "./league";
import { playFinal, playPreFinal } from "./knockout";
import { profitIndex, revenueIndex } from "./revenue";
import {
  SITUATIONS_PER_PHASE,
  firstSituationOfPhase,
  situationId,
  situationNumber,
} from "./situations";
import { findRole, roleKpi } from "./scorecard";
import { resetPhaseTrustDeltas } from "./trust";
import { twistLuckFor } from "./twists";
import {
  knockoutExitScore,
  missedPlayoffScore,
  trophyToDateScore,
} from "./trophy";
import {
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type KpiSnapshot,
  type KnockoutMatchRecord,
  type KnockoutState,
  type LeagueHalfRecord,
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
  halves: LeagueHalfRecord[];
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

function leagueMatchesPlayed(phase: number, config: SystemConfig): number {
  let total = 0;
  for (let index = 0; index < Math.min(phase - 1, 3); index++) {
    total += config.league.matchesPerPhase[index] ?? 0;
  }
  return total;
}

function halfMatches(matches: number): number {
  if (matches % 2 !== 0) {
    throw new Error(`League block matches must be even, got ${matches}`);
  }
  return matches / 2;
}

function halfLuckIndex(phase: number, half: 1 | 2): number {
  return (phase - 2) * 2 + (half - 1);
}

function resolveHalfForState(
  state: GameState,
  phase: number,
  half: 1 | 2,
  strength: number,
  batch: BatchConfig,
  config: SystemConfig,
): { record: LeagueHalfRecord; event: NewEngineEvent } {
  const block = config.league.matchesPerPhase[phase - 2];
  if (block === undefined) {
    throw new Error(`No league block configured for phase ${phase}`);
  }
  const twistLuck = twistLuckFor("league_half", state.twistLuck);
  const luck =
    (batch.luck.league[halfLuckIndex(phase, half)] ?? 0) + twistLuck;
  const record = resolveLeagueHalf(
    phase,
    half,
    halfMatches(block),
    strength,
    luck,
    {
      expected: state.leagueExpectedCumulative,
      wins: state.leagueWinsCumulative,
    },
    config,
  );

  return {
    record,
    event: {
      type: "league_half_resolved",
      actor: "system",
      payload: {
        phase,
        half,
        matches: record.matches,
        strength: record.strength,
        luck: record.luck,
        twistLuck,
        expected: record.expected,
        expectedCumulative: record.expectedCumulative,
        winsCumulative: record.winsCumulative,
        wins: record.wins,
        losses: record.losses,
      },
    },
  };
}

/**
 * Applies a half record to the state's running league totals. Used for the
 * first half inside `finishSituation` and for the second at phase close.
 */
function applyHalfRecord(
  state: GameState,
  record: LeagueHalfRecord,
  event: NewEngineEvent,
): { state: GameState; event: NewEngineEvent } {
  return {
    state: {
      ...state,
      leagueHalfRecords: [...state.leagueHalfRecords, record],
      leagueExpectedCumulative: record.expectedCumulative,
      leagueWinsCumulative: record.winsCumulative,
      leagueWins: state.leagueWins + record.wins,
      twistLuck: 0,
    },
    event,
  };
}

function toMatchRecord(
  match: ReturnType<typeof playPreFinal>["matches"][number],
): KnockoutMatchRecord {
  return {
    stage: match.stage,
    opponent: match.opponent,
    luck: match.luck,
    strength: match.result.strength,
    total: match.result.total,
    won: match.result.won,
  };
}

/**
 * Situation-entry rules that are not card content: the S9 escalation, the
 * S10 injury target, and the S14 contract duty and recusal. Called whenever
 * the game enters a new situation, including phase starts.
 */
export function prepareSituation(
  state: GameState,
  batch: BatchConfig,
  config: SystemConfig,
): SituationFinishResult {
  void batch;
  const working: Working = {
    meters: state.meters,
    changes: [],
    events: [],
  };
  let next = state;

  if (state.situation === "S9") {
    const choseD = state.cardChoices.some(
      (choice) => choice.cardId === "S8" && choice.optionId === "D",
    );
    if (
      choseD &&
      state.meters.cohesion < 35 &&
      state.flags.s8_escalation !== true
    ) {
      applyDelta(
        working,
        "sponsor_relationship",
        -3,
        config,
        "rule:S8-D-escalation",
        "system",
      );
      next = { ...next, flags: { ...next.flags, s8_escalation: true } };
      working.events.push({
        type: "situation_rule_applied",
        actor: "system",
        payload: {
          situation: "S9",
          rule: "S8-D-escalation",
          cohesion: state.meters.cohesion,
          sponsorRelationship: -3,
        },
      });
    }
  }

  if (state.situation === "S10" && next.flags.injured === undefined) {
    const injured =
      state.meters.star_fitness <= config.couplings.injuryAtOrBelow
        ? "star"
        : "young";
    next = { ...next, flags: { ...next.flags, injured } };
    working.events.push({
      type: "injury_target_set",
      actor: "system",
      payload: {
        injured,
        starFitness: state.meters.star_fitness,
        threshold: config.couplings.injuryAtOrBelow,
      },
    });
  }

  if (state.situation === "S14") {
    const already = next.commitments.some(
      (commitment) => commitment.contentId === "disclose_24h",
    );
    if (!already) {
      const maker = state.chair === "sponsor" ? "gm" : state.chair;
      const created = createCommitment(next, {
        from: maker,
        to: "sponsor",
        contentId: "disclose_24h",
        dueSituation: "S18",
        source: "config",
        bypassPhaseLimit: true,
      });
      next = created.state;
      working.events.push(created.event);
      if (state.chair === "sponsor") {
        working.events.push({
          type: "s14_recusal",
          actor: "system",
          payload: { chair: "sponsor", decider: "gm" },
        });
      }
    }
    next = {
      ...next,
      flags: {
        ...next.flags,
        s14_decider: state.chair === "sponsor" ? "gm" : state.chair,
      },
    };
  }

  return {
    state: { ...next, meters: working.meters },
    events: working.events,
    changes: working.changes,
  };
}

function emptyKnockout(): KnockoutState {
  return {
    preFinalResolved: false,
    finalist: false,
    finalResolved: false,
    exit: null,
    matches: [],
  };
}

export interface SituationFinishResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
}

/**
 * Finishes the current situation: delayed effects due here land, then the
 * Final resolves after S16. The pre-final is resolved by `closePhase` after
 * the phase-5 couplings, because the pitstop-3 phase order puts couplings
 * before knockout results.
 */
export function finishSituation(
  state: GameState,
  batch: BatchConfig,
  config: SystemConfig,
): SituationFinishResult {
  const landing = landDelayedEffects(state, state.situation, config);
  let next = landing.state;
  const events: NewEngineEvent[] = [...landing.events];
  const changes: MeterChange[] = [...landing.changes];

  let knockout = next.knockout ?? emptyKnockout();

  if (next.situation === "S18") {
    const ledger = settlePromiseLedger(next, config);
    next = ledger.state;
    events.push(...ledger.events);
  }

  // The first half of a league block resolves right after the first
  // situation of the phase, using the Strength reached by that card.
  if (
    next.phase >= 2 &&
    next.phase <= 4 &&
    next.situation === firstSituationOfPhase(next.phase) &&
    !next.leagueHalfRecords.some(
      (record) => record.phase === next.phase && record.half === 1,
    )
  ) {
    const resolved = resolveHalfForState(
      next,
      next.phase,
      1,
      next.meters.team_strength,
      batch,
      config,
    );
    const applied = applyHalfRecord(next, resolved.record, resolved.event);
    next = applied.state;
    events.push(applied.event);
  }

  if (
    next.situation === "S16" &&
    knockout.preFinalResolved &&
    knockout.finalist &&
    !knockout.finalResolved
  ) {
    const twistLuck = twistLuckFor("knockout", next.twistLuck);
    const finalLuck = [...batch.luck.knockouts.slice(knockout.matches.length)];
    if (twistLuck !== 0) {
      finalLuck[0] = (finalLuck[0] ?? 0) + twistLuck;
    }
    const run = playFinal(
      next.meters.team_strength,
      finalLuck,
      config,
    );
    const record = toMatchRecord(run.match);
    knockout = {
      ...knockout,
      finalResolved: true,
      exit: run.exit,
      matches: [...knockout.matches, record],
    };
    const trophyToDate = knockoutExitScore(run.exit, config);
    next = {
      ...next,
      knockout,
      trophyToDate,
      ...(twistLuck === 0 ? {} : { twistLuck: 0 }),
    };

    events.push({
      type: "knockout_match_resolved",
      actor: "system",
      payload: {
        stage: record.stage,
        opponent: record.opponent,
        luck: record.luck,
        strength: record.strength,
        total: record.total,
        won: record.won,
      },
    });
    events.push({
      type: "knockout_final_resolved",
      actor: "system",
      payload: { exit: run.exit, trophyToDate },
    });

    const aftermath: Partial<Record<MeterId, number>> =
      run.exit === "champion"
        ? {
            fan_sentiment: 8,
            star_brand: 4,
            new_era_brand: 4,
            sponsor_relationship: 5,
            cohesion: 4,
            media_heat: -3,
          }
        : run.exit === "runner_up"
          ? { fan_sentiment: 2, cohesion: -2, media_heat: 2 }
          : {};
    const aftermathWorking: Working = {
      meters: next.meters,
      changes: [],
      events: [],
    };
    for (const meter of Object.keys(aftermath) as MeterId[]) {
      applyDelta(
        aftermathWorking,
        meter,
        aftermath[meter] ?? 0,
        config,
        `aftermath:${run.exit}`,
        "system",
      );
    }
    next = {
      ...next,
      meters: aftermathWorking.meters,
      flags: {
        ...next.flags,
        ...(run.exit === "champion" || run.exit === "runner_up"
          ? { season_result: run.exit }
          : { season_result: "out" }),
      },
    };
    changes.push(...aftermathWorking.changes);
    events.push(...aftermathWorking.events);
    if (Object.keys(aftermath).length > 0) {
      events.push({
        type: "aftermath_applied",
        actor: "system",
        payload: { result: run.exit, effects: aftermath },
      });
    }
  }

  return { state: next, events, changes };
}

/**
 * Resolves the pre-final bracket at the end of phase 5, after the phase-end
 * couplings have changed Strength. The Final itself waits until the end of
 * S16 so it uses the Strength at that moment.
 */
function resolvePreFinalBracket(
  state: GameState,
  working: Working,
  batch: BatchConfig,
  config: SystemConfig,
): { knockout: KnockoutState; trophyToDate: number; twistLuckUsed: number } {
  let knockout = state.knockout ?? emptyKnockout();
  if (
    state.path === null ||
    state.path === "out" ||
    knockout.preFinalResolved
  ) {
    return {
      knockout,
      trophyToDate: state.trophyToDate,
      twistLuckUsed: 0,
    };
  }

  const twistLuckUsed = twistLuckFor("knockout", state.twistLuck);
  const scriptedLuck = [...batch.luck.knockouts];
  if (twistLuckUsed !== 0) {
    scriptedLuck[0] = (scriptedLuck[0] ?? 0) + twistLuckUsed;
  }
  const run = playPreFinal(
    state.path,
    working.meters.team_strength,
    scriptedLuck,
    config,
  );
  const records = run.matches.map(toMatchRecord);
  for (const match of records) {
    working.events.push({
      type: "knockout_match_resolved",
      actor: "system",
      payload: {
        stage: match.stage,
        opponent: match.opponent,
        luck: match.luck,
        strength: match.strength,
        total: match.total,
        won: match.won,
      },
    });
  }

  const trophyToDate =
    run.exit === null
      ? state.trophyToDate
      : knockoutExitScore(run.exit, config);

  knockout = {
    ...knockout,
    preFinalResolved: true,
    finalist: run.finalist,
    exit: run.exit,
    matches: [...knockout.matches, ...records],
  };

  working.events.push({
    type: "knockout_prefinal_resolved",
    actor: "system",
    payload: {
      path: run.path,
      finalist: run.finalist,
      exit: run.exit,
      matches: records.length,
      trophyToDate,
    },
  });

  return { knockout, trophyToDate, twistLuckUsed };
}

/**
 * Closes the current phase. The pitstop-3 order is:
 *
 * 1. finish the last situation (delayed effects);
 * 2. Cohesion coupling, then the below-40 Star Fitness coupling;
 * 3. the pre-final bracket after phase 5, using the coupled Strength;
 * 4. the league block and its Fan Sentiment result;
 * 5. the Star's -3 Fitness workload for a league block;
 * 6. Media Heat -4;
 * 7. qualification path and Trophy-to-date;
 * 8. Revenue/Profit snapshot, then role KPIs.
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

  const finished = finishSituation(state, batch, config);

  const working: Working = {
    meters: finished.state.meters,
    changes: [...finished.changes],
    events: [
      ...finished.events,
      {
        type: "phase_closed",
        actor: "system",
        payload: { phase: state.phase, situation: state.situation },
      },
    ],
  };

  let leagueWins = finished.state.leagueWins;
  let trophyToDate = finished.state.trophyToDate;
  let knockout = finished.state.knockout;
  let leagueTotals = finished.state;
  let block: BlockResult | undefined;
  let twistLuckUsed = 0;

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

  if (working.meters.star_fitness < config.couplings.starFitnessBelowThreshold) {
    applyDelta(
      working,
      "team_strength",
      config.couplings.starFitnessBelowStrength,
      config,
      "coupling:star_fitness",
      "system",
    );
  }

  // The pre-final reads the Strength after the phase-5 couplings, not the
  // Strength that entered the phase.
  if (
    state.phase === 5 &&
    finished.state.path !== null &&
    finished.state.path !== "out" &&
    knockout?.preFinalResolved !== true
  ) {
    const bracket = resolvePreFinalBracket(
      finished.state,
      working,
      batch,
      config,
    );
    knockout = bracket.knockout;
    trophyToDate = bracket.trophyToDate;
    twistLuckUsed = bracket.twistLuckUsed;
  }

  if (state.phase >= 2 && state.phase <= 4) {
    const index = state.phase - 2;
    const matches = config.league.matchesPerPhase[index];
    if (matches === undefined) {
      throw new Error(`No league block configured for phase ${state.phase}`);
    }

    let halves = finished.state.leagueHalfRecords.filter(
      (record) => record.phase === state.phase,
    );
    if (!halves.some((record) => record.half === 1)) {
      throw new Error(
        `Phase ${state.phase} closed without its first-half league record`,
      );
    }

    if (!halves.some((record) => record.half === 2)) {
      const resolved = resolveHalfForState(
        finished.state,
        state.phase,
        2,
        working.meters.team_strength,
        batch,
        config,
      );
      const applied = applyHalfRecord(
        finished.state,
        resolved.record,
        resolved.event,
      );
      halves = [...halves, resolved.record];
      leagueWins = applied.state.leagueWins;
      leagueTotals = applied.state;
      working.events.push(resolved.event);
    } else {
      leagueWins = finished.state.leagueWins;
      leagueTotals = finished.state;
    }

    const expectedWins =
      matches * config.couplings.fanSentimentExpectedPerMatch;
    const wins = halves.reduce((sum, record) => sum + record.wins, 0);
    const losses = halves.reduce((sum, record) => sum + record.losses, 0);

    let fanSentimentDelta = 0;
    if (wins > expectedWins + 1) {
      fanSentimentDelta = config.couplings.fanSentimentBlockSwing;
    } else if (wins < expectedWins - 1) {
      fanSentimentDelta = -config.couplings.fanSentimentBlockSwing;
    }

    block = {
      phase: state.phase,
      matches,
      luck: halves.reduce((sum, record) => sum + record.luck, 0),
      strength: working.meters.team_strength,
      expectedWins,
      wins,
      fanSentimentDelta,
      halves,
    };

    working.events.push({
      type: "league_block_resolved",
      actor: "system",
      payload: {
        phase: state.phase,
        matches,
        strength: working.meters.team_strength,
        expectedWins,
        wins,
        losses,
        leagueWins,
        halves: halves.map((record) => ({
          half: record.half,
          strength: record.strength,
          luck: record.luck,
          wins: record.wins,
          losses: record.losses,
        })),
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

    applyDelta(
      working,
      "star_fitness",
      config.couplings.starFitnessByLoad[finished.state.starLoad],
      config,
      "coupling:star_fitness_workload",
      "system",
    );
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

  if (state.phase === 4) {
    path = qualificationPath(leagueWins, config);
    if (path === "out") {
      trophyToDate = missedPlayoffScore(leagueWins, config);
    } else {
      trophyToDate = trophyToDateScore(
        leagueWins,
        leagueMatchesPlayed(state.phase, config),
        config,
      );
      knockout = knockout ?? emptyKnockout();
    }
    working.events.push({
      type: "path_set",
      actor: "system",
      payload: { path, leagueWins, trophyToDate },
    });
  } else if (state.phase >= 2 && state.phase <= 3) {
    trophyToDate = trophyToDateScore(
      leagueWins,
      leagueMatchesPlayed(state.phase, config),
      config,
    );
  }

  const revenueSnapshot = {
    phase: state.phase,
    revenueIndex: revenueIndex(working.meters, state.phase, config),
    profitIndex: profitIndex(
      working.meters,
      state.phase,
      state.spend,
      config,
      state.oneOffCosts,
    ),
  };

  const closedState: GameState = {
    ...leagueTotals,
    meters: working.meters,
    leagueWins,
    trophyToDate,
    ...(twistLuckUsed === 0 ? {} : { twistLuck: 0 }),
    ...(knockout ? { knockout } : {}),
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
 * Finishes the current situation and moves one slot inside the phase. The
 * phase boundary is crossed with closePhase then advancePhase; end-of-phase
 * polls run against the closing phase.
 */
export function advanceSituation(
  state: GameState,
  batch: BatchConfig,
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

  const finished = finishSituation(state, batch, config);
  const next = situationId(number + 1);
  const prepared = prepareSituation(
    { ...finished.state, situation: next },
    batch,
    config,
  );

  return {
    state: prepared.state,
    events: [
      ...finished.events,
      {
        type: "situation_advanced",
        actor: "system",
        payload: { from: state.situation, to: next, phase: state.phase },
      },
      ...prepared.events,
    ],
    changes: [...finished.changes, ...prepared.changes],
    landed: finished.state.pendingEffects.length === state.pendingEffects.length
      ? []
      : state.pendingEffects
          .filter(
            (pending) =>
              !finished.state.pendingEffects.some(
                (candidate) => candidate.id === pending.id,
              ),
          )
          .map((pending) => pending.id),
  };
}

export interface PhaseAdvanceResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  landed: string[];
}

/**
 * Advances to the next phase after it has been closed. The chair rotates,
 * bandwidth resets, phase trust deltas clear and deferred bandwidth rewards
 * for the new phase are applied. Advancing after phase 6 completes the game.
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
  const prepared = prepareSituation(reset, batch, config);

  const events: NewEngineEvent[] = [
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
  ];
  const bandwidth = { ...reset.bandwidth };
  const rewardGrants = reset.rewardGrants.map((grant) => {
    if (
      grant.kind === "bandwidth_bonus" &&
      grant.phase === nextPhase &&
      !grant.used
    ) {
      bandwidth[grant.earner] += grant.amount;
      events.push({
        type: "reward_applied",
        actor: grant.earner,
        payload: {
          rewardId: grant.id,
          kind: grant.kind,
          amount: grant.amount,
          bandwidth: bandwidth[grant.earner],
        },
      });
      return { ...grant, used: true };
    }
    return grant;
  });

  return {
    state: { ...prepared.state, bandwidth, rewardGrants },
    events: [...events, ...prepared.events],
    changes: prepared.changes,
    landed: [],
  };
}
