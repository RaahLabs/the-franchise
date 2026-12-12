export const ROLE_IDS = ["owner", "gm", "coach", "star", "young", "sponsor"] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export const METER_IDS = [
  "team_strength",
  "cohesion",
  "fan_sentiment",
  "star_brand",
  "new_era_brand",
  "sponsor_relationship",
  "media_heat",
  "star_fitness",
  "young_selection_odds",
] as const;
export type MeterId = (typeof METER_IDS)[number];
export type Meters = Record<MeterId, number>;

export const REVENUE_METER_IDS = [
  "star_brand",
  "new_era_brand",
  "fan_sentiment",
  "sponsor_relationship",
] as const;
export type RevenueMeterId = (typeof REVENUE_METER_IDS)[number];

export type Band = "low" | "mid" | "high";
export type SpendLevel = "low" | "mid" | "high";
export type AgendaId = "A" | "B" | "C";
export type QualificationPath = "out" | "bubble" | "contender";

export type DerivedId =
  | "profit_index"
  | "trophy_to_date"
  | "coach_authority"
  | "owner_patience"
  | "face_brand";

export type KpiTerm =
  | { kind: "meter"; meter: MeterId; weight: number }
  | { kind: "averageMeters"; meters: MeterId[]; weight: number }
  | { kind: "derived"; derived: DerivedId; weight: number }
  | { kind: "averageIncomingTrust"; role: RoleId; weight: number }
  | { kind: "inverseMeter"; meter: MeterId; weight: number };

export interface Role {
  id: RoleId;
  name: string;
  public: {
    mandate: string;
    kpi: {
      label: string;
      terms: KpiTerm[];
    };
    wants: string[];
    fears: string[];
  };
  private: {
    fact: string;
    agendas: { id: AgendaId; text: string }[];
    levers: string[];
  };
  trustTriggers: { id: string; label: string }[];
  lifelineReward: LifelineReward;
}

export interface LifelineReward {
  id: string;
  label: string;
  type: "meter" | "info" | "bandwidth" | "budget" | "mechanic" | "choice";
  meter?: MeterId;
  amount?: number;
  options?: string[];
  notes?: string;
}

export interface TrustBias {
  from: RoleId;
  to: RoleId;
  delta: number;
}

export type TrustDeltaKey =
  | "keptPromise"
  | "consultedFirst"
  | "creditShared"
  | "privateInfoShared"
  | "privateSupport"
  | "explainedOverrule"
  | "unexplainedOverrule"
  | "brokenPromise"
  | "publicCriticism"
  | "caughtConcealing"
  | "blamePushed";

export interface MeterConfig {
  label: string;
  start: number;
  visibility: "public_band" | "gm_band" | "coach_exact";
  hidden: boolean;
}

export interface SystemConfig {
  schemaVersion: 1;
  meters: Record<MeterId, MeterConfig>;
  bands: {
    low: [number, number];
    mid: [number, number];
    high: [number, number];
  };
  spiral: {
    lowDropMultiplier: number;
    highDropMultiplier: number;
  };
  rounding: {
    mode: "half_away_from_zero";
    pendingQuestion?: string;
  };
  trust: {
    start: number;
    min: number;
    max: number;
    phaseCap: number;
    bandLowBelow: number;
    bandHighAbove: number;
    biases: TrustBias[];
    deltas: Record<TrustDeltaKey, number>;
  };
  revenue: {
    startWeights: Record<RevenueMeterId, number>;
    endWeights: Record<RevenueMeterId, number>;
    startPhase: number;
    endPhase: number;
  };
  spend: Record<SpendLevel, { spendIndex: number; startingStrength: number }>;
  auction: {
    topUpRequestBelow: number;
    topUpProfitCostPerUnit: number;
    walkAwayStrengthPerPurse: number;
  };
  league: {
    matchesPerPhase: number[];
    base: number;
    strengthFactor: number;
    playoffCut: number;
    contenderCut: number;
  };
  knockouts: {
    opponents: number[];
    luckRange: number;
    pendingQuestion?: string;
  };
  trophy: {
    champion: number;
    runnerUp: number;
    playoffExit: [number, number];
    miss: [number, number];
    pendingQuestion?: string;
  };
  bandwidth: {
    perPhase: number;
    chairPerPhase: number;
    consultCost: number;
    whisperCost: number;
    whisperMaxPerPhase: number;
    intelCost: number;
    ideaPitchCost: number;
  };
  couplings: {
    cohesionHighStrength: number;
    cohesionLowStrength: number;
    starFitnessBelowThreshold: number;
    starFitnessBelowStrength: number;
    mediaHeatDecayPerPhase: number;
    fanSentimentBlockSwing: number;
  };
}

export interface BatchConfig {
  schemaVersion: 1;
  id: string;
  seed: number;
  skin: "cricket" | "startup";
  conflictTag: "standard" | "hot";
  reverseHierarchy: boolean;
  players: Record<RoleId, string>;
  chairOrder: RoleId[];
  agendas: Record<RoleId, AgendaId>;
  activeTrustTriggers: Record<RoleId, string[]>;
  scenario: {
    youngPotential: "high" | "medium";
    rivalAuctionCap: 25 | 31;
    [key: string]: unknown;
  };
  luck: {
    league: number[];
    knockouts: number[];
  };
  surfaces: Record<string, string>;
}

export interface TrustCell {
  from: RoleId;
  to: RoleId;
  value: number;
  phaseDelta: number;
}

export type TrustMatrix = TrustCell[];

export interface Commitment {
  id: string;
  from: RoleId;
  to: RoleId;
  contentId: string;
  madeAtSituation: string;
  dueSituation: string;
  optionId?: string;
  status: "open" | "kept" | "broken" | "renegotiated";
}

export interface PendingTrustDelta {
  from: RoleId | "chair";
  to: RoleId | "chair";
  delta: number;
}

export interface PendingEffect {
  id: string;
  dueSituation: string;
  sourceCard: string;
  effects: Partial<Meters>;
  trust?: PendingTrustDelta[];
  note?: string;
}

export interface TriggerProgress {
  actor: RoleId;
  target: RoleId;
  triggerIds: string[];
}

export interface Whisper {
  id: string;
  from: RoleId;
  to: RoleId;
  text: string;
  phase: number;
  situation: string;
}

export type PollConfidence = "sure" | "think" | "guess";

export interface PollAnswer {
  id: string;
  role: RoleId;
  subject: RoleId;
  phase: number;
  optionId: string;
  confidence: PollConfidence;
}

export interface ReplyRecord {
  cardId: string;
  role: RoleId;
  choiceId: string;
}

export interface CardChoice {
  cardId: string;
  optionId: string;
  addonIds: string[];
}

export interface KpiSnapshot {
  phase: number;
  role: RoleId;
  value: number;
}

/**
 * Phase-end Revenue and Profit samples. Section 5.6 calls the Revenue corner
 * an "average Profit Index"; the averaging window is pending L10, so the
 * engine records both indexes at each phase close without using them yet.
 */
export interface RevenueSnapshot {
  phase: number;
  revenueIndex: number;
  profitIndex: number;
}

export interface LifelineOpening {
  id: string;
  earner: RoleId;
  target: RoleId;
  situation: string;
  revealChoice?: string;
  rewardApplied: boolean;
}

export interface GameState {
  schemaVersion: 1;
  batchId: string;
  seed: number;
  phase: number;
  situation: string;
  chair: RoleId;
  status: "not_started" | "in_progress" | "complete";
  face: "star" | "young";
  spend: SpendLevel;
  meters: Meters;
  trust: TrustMatrix;
  bandwidth: Record<RoleId, number>;
  commitments: Commitment[];
  pendingEffects: PendingEffect[];
  triggerProgress: TriggerProgress[];
  lifelines: LifelineOpening[];
  whispers: Whisper[];
  pollAnswers: PollAnswer[];
  resolvedCards: string[];
  cardChoices: CardChoice[];
  replyChoices: ReplyRecord[];
  kpiHistory: KpiSnapshot[];
  revenueHistory: RevenueSnapshot[];
  closedPhases: number[];
  path: QualificationPath | null;
  trophyToDate: number;
  leagueWins: number;
  flags: Record<string, string | number | boolean>;
}

export interface MeterChange {
  meter: MeterId;
  before: number;
  delta: number;
  multiplier: number;
  after: number;
  bandBefore: Band;
  bandAfter: Band;
}

export interface EngineEvent {
  seq: number;
  type: string;
  actor?: RoleId | "system" | "facilitator";
  payload: Record<string, unknown>;
}

export type BehaviourId =
  | "probing"
  | "perspective_taking"
  | "sharing"
  | "commitments"
  | "confrontation"
  | "dialogue"
  | "risk"
  | "ideas"
  | "goal"
  | "quality_vs_quantity"
  | "ego"
  | "power";

export type Route = "direct_private" | "direct_public" | "third_party" | "avoid";

export interface CardTrustDelta {
  from: RoleId | "chair";
  to: RoleId | "chair";
  delta: number;
}

export interface CardDelayedEffect {
  after: number;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  note?: string;
}

export interface CardOption {
  id: string;
  label: string;
  bandwidthCost: number;
  route?: Route | null;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  delayed?: CardDelayedEffect[];
  satisfies?: string[];
  requires?: string | null;
  outcomeMeter?: MeterId;
  notes?: string;
}

export interface CardAddon {
  id: string;
  label: string;
  cost: number;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  satisfies?: string[];
  requires?: string | null;
  notes?: string;
}

export interface CardReplyChoice {
  id: string;
  label: string;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  tag?: string;
}

export interface CardReply {
  toOption: string;
  role: RoleId;
  choices: CardReplyChoice[];
}

export interface CardOutcomeSet {
  low?: string;
  mid?: string;
  high?: string;
}

export interface Card {
  id: string;
  phase: number;
  title: string;
  status: "draft" | "reviewed" | "frozen";
  targets: BehaviourId[];
  selectWhen?: Record<string, unknown>;
  timeBoxMin: number;
  scene: string;
  inserts: { role: RoleId; text: string }[];
  restateStep?: boolean;
  options: CardOption[];
  addons?: CardAddon[];
  replies?: CardReply[];
  outcomes?: Record<string, CardOutcomeSet>;
  logTags?: Record<string, Record<string, string>>;
  facilitator: {
    watch: string;
    debriefQuestions: string[];
  };
  openQuestions?: string[];
}
