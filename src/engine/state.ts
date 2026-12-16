import { createCommitment } from "./commitments";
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

export function startingMeters(
  config: SystemConfig,
  batch?: BatchConfig,
): Meters {
  const meters = {} as Meters;
  for (const meter of METER_IDS) meters[meter] = config.meters[meter].start;
  if (batch) {
    meters.star_fitness =
      config.couplings.starFitnessStarts[batch.scenario.starFitness];
  }
  return meters;
}

export function createInitialState(batch: BatchConfig, config: SystemConfig): GameState {
  const chair = batch.chairOrder[0];
  if (!chair) throw new Error(`Batch ${batch.id} has an empty chair order`);

  const bandwidth = {} as Record<RoleId, number>;
  for (const role of ROLE_IDS) bandwidth[role] = config.bandwidth.perPhase;
  bandwidth[chair] = config.bandwidth.chairPerPhase;

  const state: GameState = {
    schemaVersion: 1,
    batchId: batch.id,
    seed: batch.seed,
    phase: 1,
    situation: "S1",
    chair,
    status: "in_progress",
    face: "star",
    starLoad: "full",
    spend: "mid",
    spendApplied: false,
    purse: 0,
    oneOffCosts: 0,
    topUpRequested: false,
    topUpGranted: false,
    topUpBasePurse: null,
    topUpProfitRate: config.auction.topUpProfitCostPerUnit,
    dial: "spread",
    focusSituation: null,
    meters: startingMeters(config, batch),
    trust: createTrustMatrix(config),
    bandwidth,
    commitments: [],
    pendingEffects: [],
    triggerProgress: [],
    lifelines: [],
    whispers: [],
    pollAnswers: [],
    intelPurchases: [],
    consults: [],
    claims: [],
    ideas: [],
    samples: [],
    rewardGrants: [],
    restate: null,
    knockout: null,
    resolvedCards: [],
    cardChoices: [],
    replyChoices: [],
    kpiHistory: [],
    revenueHistory: [],
    leagueHalfRecords: [],
    leagueExpectedCumulative: 0,
    leagueWinsCumulative: 0,
    closedPhases: [],
    path: null,
    trophyToDate: config.trophy.toDateStart,
    leagueWins: 0,
    twists: [],
    twistLuck: 0,
    leverLocks: [],
    flags: {
      owner_agenda: batch.agendas.owner,
      captain: "star",
    },
  };

  // The Owner's private promise to the Sponsor is fixed per batch. It breaks
  // only on the Owner's own later change_face action.
  const ownerPromise = createCommitment(state, {
    from: "owner",
    to: "sponsor",
    contentId: "owner_face_season",
    dueSituation: "S18",
    breakOnTags: ["change_face"],
    brokenTrust: [{ from: "sponsor", to: "owner", delta: -12 }],
    brokenOneOffCost: 4,
    source: "config",
    bypassPhaseLimit: true,
  });
  return ownerPromise.state;
}
