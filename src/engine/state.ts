import { createTrustMatrix } from "./trust";
import {
  METER_IDS,
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type Meters,
  type RoleId,
  type SystemConfig,
} from "./types";

export function startingMeters(config: SystemConfig): Meters {
  const meters = {} as Meters;
  for (const meter of METER_IDS) meters[meter] = config.meters[meter].start;
  return meters;
}

export function createInitialState(batch: BatchConfig, config: SystemConfig): GameState {
  const chair = batch.chairOrder[0];
  if (!chair) throw new Error(`Batch ${batch.id} has an empty chair order`);

  const bandwidth = {} as Record<RoleId, number>;
  for (const role of ROLE_IDS) bandwidth[role] = config.bandwidth.perPhase;
  bandwidth[chair] = config.bandwidth.chairPerPhase;

  return {
    schemaVersion: 1,
    batchId: batch.id,
    seed: batch.seed,
    phase: 1,
    situation: "S1",
    chair,
    status: "in_progress",
    face: "star",
    spend: "mid",
    meters: startingMeters(config),
    trust: createTrustMatrix(config),
    bandwidth,
    commitments: [],
    pendingEffects: [],
    triggerProgress: [],
    lifelines: [],
    whispers: [],
    pollAnswers: [],
    resolvedCards: [],
    cardChoices: [],
    replyChoices: [],
    kpiHistory: [],
    revenueHistory: [],
    closedPhases: [],
    path: null,
    trophyToDate: 0,
    leagueWins: 0,
    flags: {},
  };
}
