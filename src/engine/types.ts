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
export type StarLoad = "full" | "managed" | "rested";
export type Face = "star" | "young" | "both";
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
    topUpAmount: number;
    analystValue: number;
    overpayAbove: number;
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
  };
  trophy: {
    champion: number;
    runnerUp: number;
    qualifierExit: number;
    qualifierTwoExit: number;
    eliminatorExit: number;
    miss: [number, number];
    /** Wins at which the missed-playoff formula pays its base score. */
    missBaseWins: number;
    toDateStart: number;
  };
  bandwidth: {
    perPhase: number;
    chairPerPhase: number;
    consultCost: number;
    whisperCost: number;
    whisperMaxPerPhase: number;
    intelCost: number;
    ideaPitchCost: number;
    spreadSituationMax: number;
    focusPrioritySituationMax: number;
    focusOtherSituationMax: number;
    focusPositiveMultiplier: number;
    focusNegativeMultiplier: number;
  };
  couplings: {
    cohesionHighStrength: number;
    cohesionLowStrength: number;
    starFitnessBelowThreshold: number;
    starFitnessBelowStrength: number;
    starFitnessByLoad: Record<StarLoad, number>;
    mediaHeatDecayPerPhase: number;
    fanSentimentBlockSwing: number;
    fanSentimentExpectedPerMatch: number;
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
    benchQuality: "high" | "medium";
    rivalAuctionCap: 25 | 31;
    [key: string]: unknown;
  };
  luck: {
    /** Two scripted entries per league block, in half order. */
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
  templateId?: "T1" | "T2" | "T3" | "T4";
  topic?: string;
  /** A promise-tag code such as `face_star_season`. */
  code?: string;
  /** Log tags that break this promise when the maker picks them. */
  breakOnTags?: string[];
  /** Trust penalty if the promise breaks. Defaults to brokenPromise. */
  brokenTrust?: CardTrustDelta[];
  status: "open" | "kept" | "broken" | "renegotiated";
}

export type RestateStance =
  | "back_x"
  | "pick_y"
  | "concern"
  | "more_info"
  | "no_stance";

export type Understood = "yes" | "partly" | "no";

export interface RestateState {
  cardId: string;
  stances: Partial<Record<RoleId, RestateStance>>;
  chairRead?: Partial<Record<RoleId, RestateStance>>;
  revealed: boolean;
  understood: Partial<Record<RoleId, Understood>>;
  chairAccuracy?: number;
  feltUnderstood?: number;
}

export type SampleSource = "primary" | "secondary";

export interface BehaviourSample {
  player: RoleId;
  cardId: string;
  situation: string;
  spectrum: BehaviourId;
  pole: string;
  source: SampleSource;
}

export interface IntelPurchase {
  id: string;
  role: RoleId;
  situation: string;
  phase: number;
  target: string;
}

export type RewardKind = "auto_topup" | "bandwidth_bonus" | "free_intel";

export interface RewardGrant {
  id: string;
  earner: RoleId;
  kind: RewardKind;
  amount: number;
  phase?: number;
  expiresSituation?: string;
  used: boolean;
}

export type KnockoutStage =
  | "eliminator"
  | "qualifier_1"
  | "qualifier_2"
  | "final";

export type KnockoutExit =
  | "champion"
  | "runner_up"
  | "qualifier_exit"
  | "qualifier_two_exit"
  | "eliminator_exit";

export interface KnockoutMatchRecord {
  stage: KnockoutStage;
  opponent: number;
  luck: number;
  strength: number;
  total: number;
  won: boolean;
}

export interface KnockoutState {
  preFinalResolved: boolean;
  finalist: boolean;
  finalResolved: boolean;
  exit: KnockoutExit | null;
  matches: KnockoutMatchRecord[];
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
  /** T3 metadata: the intel purchase this whisper carries, never its text. */
  intelRef?: string;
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
  tag?: string;
  logTags?: Record<string, string>;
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

/**
 * One half of a league block. Wins are derived from a running expected-win
 * total so rounding never loses a win across the two halves.
 */
export interface LeagueHalfRecord {
  phase: number;
  half: 1 | 2;
  matches: number;
  strength: number;
  luck: number;
  expected: number;
  expectedCumulative: number;
  winsCumulative: number;
  wins: number;
  losses: number;
}

/** A consult is chair-to-role, one stance menu pick, hidden until used. */
export interface ConsultRecord {
  cardId: string;
  chair: RoleId;
  role: RoleId;
  stance: string;
  phase: number;
}

export interface GameState {
  schemaVersion: 1;
  batchId: string;
  seed: number;
  phase: number;
  situation: string;
  chair: RoleId;
  status: "not_started" | "in_progress" | "complete";
  face: Face;
  starLoad: StarLoad;
  spend: SpendLevel;
  spendApplied: boolean;
  purse: number;
  oneOffCosts: number;
  topUpRequested: boolean;
  topUpGranted: boolean;
  topUpBasePurse: number | null;
  topUpProfitRate: number;
  dial: "spread" | "focus";
  focusSituation: string | null;
  meters: Meters;
  trust: TrustMatrix;
  bandwidth: Record<RoleId, number>;
  commitments: Commitment[];
  pendingEffects: PendingEffect[];
  triggerProgress: TriggerProgress[];
  lifelines: LifelineOpening[];
  whispers: Whisper[];
  pollAnswers: PollAnswer[];
  intelPurchases: IntelPurchase[];
  consults: ConsultRecord[];
  samples: BehaviourSample[];
  rewardGrants: RewardGrant[];
  restate: RestateState | null;
  knockout: KnockoutState | null;
  resolvedCards: string[];
  cardChoices: CardChoice[];
  replyChoices: ReplyRecord[];
  kpiHistory: KpiSnapshot[];
  revenueHistory: RevenueSnapshot[];
  leagueHalfRecords: LeagueHalfRecord[];
  leagueExpectedCumulative: number;
  leagueWinsCumulative: number;
  closedPhases: number[];
  path: QualificationPath | null;
  trophyToDate: number;
  leagueWins: number;
  flags: Record<string, string | number | boolean>;
}

export interface MeterChange {
  meter: MeterId;
  before: number;
  /** The rounded amount actually applied to the meter. */
  delta: number;
  /** Sum of the base deltas before dial and spiral. */
  baseDelta?: number;
  /** Effective multiplier after dial and spiral, for audit only. */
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
  /** Conditional on the Star Load resolved by this option. */
  whenLoad?: StarLoad;
  /** Conditional on the Star Load not being this value. */
  whenLoadNot?: StarLoad;
  /** Conditional on the face announced by this option. */
  whenFace?: Face;
}

export interface CardDelayedEffect {
  after: number;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  note?: string;
  /** Scheduled only when the batch scenario value matches. */
  when?: { scenario: string; equals: string | number | boolean };
}

export type CardAuction =
  | {
      kind: "cap";
      /** The chair's private maximum bid. */
      cap: number;
      loseEffects: Partial<Meters>;
      loseTrust?: CardTrustDelta[];
      overpayTrust?: CardTrustDelta[];
    }
  | { kind: "walk_away" };

export interface CardPromise {
  /** Defaults to the chair for an option promise. */
  from?: RoleId | "chair";
  contentId: string;
  to: RoleId | "chair";
  dueSituation: string;
  /** Picking an option or reply with one of these log tags breaks it. */
  breakOnTags?: string[];
  /** Trust applied to the maker when it breaks, if different from the default. */
  brokenTrust?: CardTrustDelta[];
}

export interface BehaviourSampleTag {
  spectrum: BehaviourId;
  pole: string;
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
  spend?: SpendLevel;
  purse?: number;
  freeAddons?: number;
  promise?: CardPromise;
  auction?: CardAuction;
  sampling?: BehaviourSampleTag[];
  logTags?: Record<string, string>;
  /** Sets the Star Load. `auto` derives it from current Star Fitness. */
  load?: StarLoad | "auto";
  /** S5 C: Full becomes Managed; every other load becomes Full. */
  loadFlip?: boolean;
  /** Sets the announced face for the sponsor KPI. */
  face?: Face;
  /** Added to OneOffCosts when the option resolves (S6 re-shoot). */
  oneOffCost?: number;
  /** Roles this option serves. `none` is allowed. */
  serves?: (RoleId | "none")[];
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
  sampling?: BehaviourSampleTag[];
  logTags?: Record<string, string>;
  promise?: CardPromise;
  notes?: string;
}

export interface CardReplyChoice {
  id: string;
  label: string;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  tag?: string;
  logTags?: Record<string, string>;
  sampling?: BehaviourSampleTag[];
  promise?: CardPromise;
}

export interface CardReply {
  toOption: string;
  role: RoleId;
  choices: CardReplyChoice[];
  /** Replies that only open after another role used this tag. */
  requiresTag?: string;
}

export interface ReplyCombo {
  when: { role: RoleId; tag: string }[];
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  logTags?: Record<string, string>;
}

export interface CardOptionOverride {
  label?: string;
  effects?: Partial<Meters>;
  trust?: CardTrustDelta[];
  delayed?: CardDelayedEffect[];
  load?: StarLoad | "auto";
  face?: Face;
}

export interface CardAddonOverride {
  label?: string;
  effects?: Partial<Meters>;
  trust?: CardTrustDelta[];
}

export interface CardVariant {
  id: string;
  when: { firstHalfRecord: string };
  title?: string;
  scene?: string;
  optionOverrides?: Record<string, CardOptionOverride>;
  addonOverrides?: Record<string, CardAddonOverride>;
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
  stanceMenu?: string[];
  testOnly?: boolean;
  /** State-selected surface variants, currently by first-half record. */
  variants?: CardVariant[];
  options: CardOption[];
  addons?: CardAddon[];
  replies?: CardReply[];
  replyCombos?: ReplyCombo[];
  outcomes?: Record<string, CardOutcomeSet>;
  logTags?: Record<string, Record<string, string>>;
  facilitator: {
    watch: string;
    debriefQuestions: string[];
  };
  openQuestions?: string[];
}
