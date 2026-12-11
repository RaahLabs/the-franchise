import { eventLogHash, stateHash } from "../engine/replay";
import { findRole, roleKpi, teamScorecard } from "../engine/scorecard";
import { createInitialState } from "../engine/state";
import {
  METER_IDS,
  ROLE_IDS,
  type EngineEvent,
  type GameState,
  type MeterId,
  type QualificationPath,
  type RoleId,
} from "../engine/types";
import type { BotStrategyId } from "./bots";
import { runScript, simulateGame, type RunContext } from "./runner";

export interface RangeStats {
  min: number;
  max: number;
  mean: number;
}

export interface BalanceRun {
  strategy: BotStrategyId;
  seed: number;
  path: QualificationPath | null;
  leagueWins: number;
  corners: {
    revenue: number;
    runway: number;
    people: number;
  };
  meters: Record<MeterId, number>;
  roleKpi: Record<RoleId, number>;
  stateHash: string;
  eventLogHash: string;
}

export interface BalanceSummary {
  strategy: BotStrategyId;
  runs: number;
  paths: Record<QualificationPath, number>;
  leagueWins: RangeStats;
  corners: {
    revenue: RangeStats;
    runway: RangeStats;
    people: RangeStats;
  };
  meters: Record<MeterId, RangeStats>;
  roleKpi: Record<RoleId, RangeStats>;
}

export interface BalanceOptions {
  context: RunContext;
  strategies: readonly BotStrategyId[];
  runsPerStrategy: number;
  /** Defaults to the batch seed. Run i uses baseSeed + i. */
  baseSeed?: number;
  /** Replay every recorded action script and compare both hashes. */
  verify?: boolean;
}

export interface BalanceResult {
  baseSeed: number;
  runsPerStrategy: number;
  summaries: BalanceSummary[];
  runs: BalanceRun[];
  verifiedRuns: number;
}

function rangeStats(values: readonly number[]): RangeStats {
  const first = values[0];
  if (first === undefined) {
    throw new Error("Cannot summarise an empty run set");
  }

  let min = first;
  let max = first;
  let sum = 0;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
    sum += value;
  }
  return { min, max, mean: sum / values.length };
}

/** Flattens one finished game into the fields a balance report aggregates. */
export function recordBalanceRun(
  strategy: BotStrategyId,
  seed: number,
  state: GameState,
  log: readonly EngineEvent[],
  context: RunContext,
): BalanceRun {
  const scorecard = teamScorecard(state, context.config);

  const meters = {} as Record<MeterId, number>;
  for (const meter of METER_IDS) meters[meter] = state.meters[meter];

  const kpis = {} as Record<RoleId, number>;
  for (const roleId of ROLE_IDS) {
    kpis[roleId] = roleKpi(state, findRole(context.roles, roleId), context.config);
  }

  return {
    strategy,
    seed,
    path: state.path,
    leagueWins: state.leagueWins,
    corners: {
      revenue: scorecard.revenue,
      runway: scorecard.runway,
      people: scorecard.people,
    },
    meters,
    roleKpi: kpis,
    stateHash: stateHash(state),
    eventLogHash: eventLogHash(log),
  };
}

/**
 * Aggregates runs of one strategy. Min/max and mean are reported, but the
 * final report must show spectra and sample counts, not decimals; this is
 * balance tooling, not a participant-facing score.
 */
export function summarizeRuns(
  strategy: BotStrategyId,
  runs: readonly BalanceRun[],
): BalanceSummary {
  if (runs.length === 0) {
    throw new Error(`No runs to summarise for ${strategy}`);
  }
  for (const run of runs) {
    if (run.strategy !== strategy) {
      throw new Error(
        `Run for ${run.strategy} cannot be summarised under ${strategy}`,
      );
    }
  }

  const paths: Record<QualificationPath, number> = {
    out: 0,
    bubble: 0,
    contender: 0,
  };
  for (const run of runs) {
    if (run.path !== null) paths[run.path] += 1;
  }

  const meters = {} as Record<MeterId, RangeStats>;
  for (const meter of METER_IDS) {
    meters[meter] = rangeStats(runs.map((run) => run.meters[meter]));
  }

  const kpis = {} as Record<RoleId, RangeStats>;
  for (const roleId of ROLE_IDS) {
    kpis[roleId] = rangeStats(runs.map((run) => run.roleKpi[roleId]));
  }

  return {
    strategy,
    runs: runs.length,
    paths,
    leagueWins: rangeStats(runs.map((run) => run.leagueWins)),
    corners: {
      revenue: rangeStats(runs.map((run) => run.corners.revenue)),
      runway: rangeStats(runs.map((run) => run.corners.runway)),
      people: rangeStats(runs.map((run) => run.corners.people)),
    },
    meters,
    roleKpi: kpis,
  };
}

/**
 * Plays every strategy over consecutive seeds. Deterministic strategies will
 * repeat exactly; the random strategy varies with the seed. With `verify`,
 * each run's recorded actions are replayed from the same initial state and
 * both hashes must match.
 */
export function runBalance(options: BalanceOptions): BalanceResult {
  const { context } = options;
  if (!Number.isInteger(options.runsPerStrategy) || options.runsPerStrategy <= 0) {
    throw new Error(
      `runsPerStrategy must be a positive integer, got ${options.runsPerStrategy}`,
    );
  }
  if (options.strategies.length === 0) {
    throw new Error("At least one strategy is required");
  }
  if (new Set(options.strategies).size !== options.strategies.length) {
    throw new Error("Balance strategies must be unique");
  }

  const baseSeed = options.baseSeed ?? context.batch.seed;
  if (!Number.isInteger(baseSeed) || baseSeed < 0) {
    throw new Error(`baseSeed must be a non-negative integer, got ${baseSeed}`);
  }

  const runs: BalanceRun[] = [];
  let verifiedRuns = 0;

  for (const strategy of options.strategies) {
    for (let index = 0; index < options.runsPerStrategy; index++) {
      const seed = baseSeed + index;
      const initial = createInitialState(context.batch, context.config);
      const game = simulateGame({ state: initial, context, strategy, seed });

      if (options.verify === true) {
        const replay = runScript(initial, game.actions, context);
        if (
          stateHash(game.state) !== stateHash(replay.state) ||
          eventLogHash(game.log) !== eventLogHash(replay.log)
        ) {
          throw new Error(
            `Replay mismatch for ${strategy} at seed ${seed}`,
          );
        }
        verifiedRuns += 1;
      }

      runs.push(recordBalanceRun(strategy, seed, game.state, game.log, context));
    }
  }

  return {
    baseSeed,
    runsPerStrategy: options.runsPerStrategy,
    summaries: options.strategies.map((strategy) =>
      summarizeRuns(
        strategy,
        runs.filter((run) => run.strategy === strategy),
      ),
    ),
    runs,
    verifiedRuns,
  };
}
