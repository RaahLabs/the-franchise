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
export type StarFitnessStart = "high" | "medium" | "low";
export type LeakSource = "star_camp" | "young_camp" | "staff";
export type SponsorFlexibility = "low" | "medium" | "high";
export type InjurySeverity = "minor" | "major";
export type RivalDesperation = "high" | "medium";
export type ConcealmentExposure = "low" | "high";
export type DemandSource = "sponsor" | "board" | "owner_alone";
export type OpponentWeakness = "high" | "low";
export type InjuryTarget = "star" | "young";

/**
 * Every hidden batch parameter the engine can sell through the intel market.
 * The values are fixed per batch; Sponsor Flexibility is derived from the
 * Sponsor's agenda so the two can never disagree.
 */
export const SCENARIO_KEYS = [
  "youngPotential",
  "benchQuality",
  "rivalAuctionCap",
  "starFitness",
  "leakSource",
  "sponsorFlexibility",
  "injurySeverity",
  "rivalDesperation",
  "concealmentExposure",
  "demandSource",
  "opponentWeakness",
] as const;
export type ScenarioKey = (typeof SCENARIO_KEYS)[number];

export interface ScenarioConfig {
  youngPotential: "high" | "medium";
  benchQuality: "high" | "medium";
  rivalAuctionCap: 25 | 31;
  starFitness: StarFitnessStart;
  leakSource: LeakSource;
  injurySeverity: InjurySeverity;
  rivalDesperation: RivalDesperation;
  concealmentExposure: ConcealmentExposure;
  demandSource: DemandSource;
  opponentWeakness: OpponentWeakness;
  [key: string]: unknown;
}

/** Sponsor Flexibility follows the Sponsor's agenda: A Low, C Medium, B High. */
export function sponsorFlexibilityForAgenda(
  agenda: AgendaId,
): SponsorFlexibility {
  return agenda === "A" ? "low" : agenda === "B" ? "high" : "medium";
}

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
    trustOrderTemplate: string;
  };
  trustTriggers: { id: string; label: string; tell: string }[];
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

export type TwistKind = "timer" | "meter" | "luck" | "note";

export type TwistStep =
  | "open_window"
  | "any_running"
  | "chair_decision"
  | "replies"
  | "resolution"
  | "silent_window"
  | "phase_end";

export interface TwistDefinition {
  id: string;
  key: string;
  label: string;
  kind: TwistKind;
  /** The line players see. A note twist has no public caption. */
  caption: string | null;
  /** Timer twists only. */
  timerTarget?: "open_window" | "any_running";
  seconds?: number;
  /** Meter twists only. */
  effects?: Partial<Meters>;
  /** Luck twists only: +1 or -1, applied to the next result. */
  luckDelta?: number;
  /** Note twists only. */
  noteTo?: RoleId;
  noteText?: string;
}

export interface TwistLibrary {
  schemaVersion: 1;
  perPhaseLimit: number;
  twists: TwistDefinition[];
}

export interface TwistUse {
  id: string;
  phase: number;
  situation: string;
  step: TwistStep;
}

export type FindingCondition =
  | {
      kind: "team_lean";
      minPeople: number;
      window: number;
      minMeanMagnitude: number;
      minPeopleWithData: number;
    }
  | {
      kind: "split_team";
      maxRange: number;
      minPeopleWithData: number;
    }
  | {
      kind: "misread_role";
      pollPhase: number;
      guessers: number;
      maxCorrect: number;
    }
  | { kind: "sure_and_wrong"; minSureWrong: number }
  | { kind: "largest_trust_fall"; minDrop: number }
  | {
      kind: "silent_pattern";
      windows: number;
      noneAtLeast: number;
    }
  | { kind: "breach_unseen" }
  | { kind: "credit_pattern"; tags: string[] }
  | { kind: "concealment"; s14Options: string[] }
  | { kind: "delegation"; minPicks: number };

export interface FindingDefinition {
  id: string;
  key: string;
  label: string;
  condition: FindingCondition;
  line: string;
  lineNoSpeaker?: string;
  questions: string[];
  notes?: string;
}

export interface FindingLibrary {
  schemaVersion: 1;
  maxFindings: number;
  maxLeanSplit: number;
  priority: string[];
  findings: FindingDefinition[];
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
    /** At or below this Fitness when S10 starts, the Star is the injured player. */
    injuryAtOrBelow: number;
    /** Below this Fitness at phase end, Strength takes the penalty. */
    starFitnessBelowThreshold: number;
    starFitnessBelowStrength: number;
    starFitnessByLoad: Record<StarLoad, number>;
    /** Hidden batch start values: High 75, Medium 62, Low 50. */
    starFitnessStarts: Record<StarFitnessStart, number>;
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
  scenario: ScenarioConfig;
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
  /** One-off cost on the Profit Index if the promise breaks. */
  brokenOneOffCost?: number;
  /** Trust penalty if a silent breach is later discovered. */
  discoveredTrust?: CardTrustDelta[];
  /** One-off cost if a silent breach is later discovered. */
  discoveredOneOffCost?: number;
  /** Config-created promises do not count against the phase limit. */
  source?: "card" | "config" | "situation";
  /** Whether a breach was found out at the debrief. */
  foundOut?: boolean;
  status: "open" | "kept" | "broken" | "renegotiated";
}

export interface ClaimRecord {
  cardId: string;
  role: RoleId;
  claimId: string;
  label: string;
  kind: "share" | "claim" | "none";
  /** The true value when the claim has a truth condition. */
  truth: boolean | null;
  /** Whether the spoken line matched the truth. Null for `none`. */
  matched: boolean | null;
}

export type IdeaKind = "proven" | "new";
export type IdeaDecision = "pitched" | "backed" | "declined" | "deferred";

export interface IdeaRecord {
  id: string;
  phase: number;
  pitcher: RoleId;
  ideaId: string;
  kind: IdeaKind;
  decision: IdeaDecision;
  /** Set when a deferral returns the idea to the next phase's menu. */
  deferredToPhase?: number;
}

export interface IdeaDefinition {
  id: string;
  label: string;
  kind: IdeaKind;
  effects: Partial<Meters>;
  notes?: string;
}

export interface IdeaMenu {
  phase: number;
  ideas: IdeaDefinition[];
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
  /** Applied to OneOffCosts when the effect lands. */
  oneOffCost?: number;
  note?: string;
  /** Land only when the live state still meets this condition. */
  whenState?: {
    meter: MeterId;
    atLeast?: number;
    atMost?: number;
  };
  /** Mark a silently broken promise as found out when this effect lands. */
  discovery?: string;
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
  /** Set when the option delegates a second pick to another role. */
  delegateChoiceId?: string;
  /** Tags written by the option, kept for the S18 promise ledger. */
  logTags?: Record<string, string>;
  /** Net trust the option actually applied, so a reply can zero it (S18). */
  trustApplied?: { from: RoleId; to: RoleId; applied: number }[];
}

export interface KpiSnapshot {
  phase: number;
  role: RoleId;
  value: number;
}

/** A role lever locked by a card choice for one named phase. */
export interface LeverLock {
  id: string;
  role: RoleId;
  lever: string;
  label: string;
  /** The phase in which the lever is unavailable. */
  lockedPhase: number;
  sourceCard: string;
  sourceOption: string;
  /** Set when a delegate chose the locking sub-option. */
  sourceChoiceId?: string;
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
  claims: ClaimRecord[];
  ideas: IdeaRecord[];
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
  /** Facilitator twists used this game, for the per-phase cap and the log. */
  twists: TwistUse[];
  /** Pending luck from T5/T6, clamped when the next result resolves. */
  twistLuck: number;
  /** Lever locks applied by card choices, active only on `lockedPhase`. */
  leverLocks: LeverLock[];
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

export type Route =
  | "direct"
  | "direct_private"
  | "direct_public"
  | "group_direct"
  | "public"
  | "third_party"
  | "appease"
  | "avoid";

export type TrustRef = RoleId | "chair" | "target";

export interface CardTrustDelta {
  from: TrustRef;
  to: TrustRef;
  delta: number;
  /** Conditional on the Star Load resolved by this option. */
  whenLoad?: StarLoad;
  /** Conditional on the Star Load not being this value. */
  whenLoadNot?: StarLoad;
  /** Conditional on the face announced by this option. */
  whenFace?: Face;
}

export interface CardTrustSet {
  from: TrustRef;
  to: TrustRef;
  value: number;
}

/**
 * A promise break triggered by a card choice. A silent break is logged
 * immediately but its discovered penalties wait until someone finds out.
 */
export interface BreakCommitmentSpec {
  contentId: string;
  silent?: boolean;
  as?: RoleId | "chair";
  /** Applied only when the breach is discovered. */
  discoveredTrust?: CardTrustDelta[];
  /** Added to OneOffCosts only when the breach is discovered. */
  discoveredOneOffCost?: number;
}

export interface CardDelayedEffect {
  after: number;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  /** Added to OneOffCosts when the effect lands (S11 cash, S14 penalty). */
  oneOffCost?: number;
  note?: string;
  /** Scheduled only when the batch scenario value matches. */
  when?: { scenario: string; equals: string | number | boolean };
  /** Lands only when the live state still meets this condition. */
  whenState?: { meter: MeterId; atLeast?: number; atMost?: number };
  /** Marks a silently broken promise as discovered when it lands. */
  discovery?: string;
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
  /** Used when `to` is the chair; keeps a promise to a second party valid. */
  toFallback?: RoleId | "chair";
  dueSituation: string;
  /** Do not duplicate an open promise with the same maker and content id. */
  createIfMissing?: boolean;
  /** Picking an option or reply with one of these log tags breaks it. */
  breakOnTags?: string[];
  /** Trust applied to the maker when it breaks, if different from the default. */
  brokenTrust?: CardTrustDelta[];
}

export interface BehaviourSampleTag {
  spectrum: BehaviourId;
  pole: string;
}

export interface CardOptionTarget {
  label: string;
  allowed: RoleId[];
  /** The target role cannot be the chair. */
  excludeChair?: boolean;
  /** Trust deltas whose `target` ref is filled from the pick. */
  trust?: CardTrustDelta[];
  /** Trust deltas applied once to every other non-chair role. */
  othersTrust?: CardTrustDelta[];
  /** Meter effects applied when the pick is made. */
  effects?: Partial<Meters>;
  /** Additional effects keyed by the chosen role. */
  effectsWhenTarget?: Partial<Record<RoleId, Partial<Meters>>>;
  /** Apply the configured blame-pushed trust delta to the named role. */
  blamePushed?: boolean;
  logTag?: string;
}

export interface CardConditionalEffect {
  /** Branch chosen by a hidden batch parameter at resolution. */
  when?: { scenario: string; equals: string | number | boolean };
  /** Branch chosen by a live state flag at resolution. */
  whenFlag?: { flag: string; equals?: string | number | boolean };
  effects?: Partial<Meters>;
  trust?: CardTrustDelta[];
}

export interface CardLeverLock {
  /** The role whose lever is locked. */
  role: RoleId;
  /** Stable key for the lever, such as `override_xi`. */
  lever: string;
  /** Authored display label for the lever. */
  label: string;
}

export interface CardDelegateChoice {
  id: string;
  label: string;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  delayed?: CardDelayedEffect[];
  /** Branch effects chosen by a hidden batch parameter at resolution. */
  conditional?: CardConditionalEffect[];
  /** Hide the sub-choice when this trust cell is outside the range. */
  requiresTrust?: {
    from: TrustRef;
    to: TrustRef;
    atLeast?: number;
    below?: number;
  };
  oneOffCost?: number;
  breakCommitments?: BreakCommitmentSpec[];
  promise?: CardPromise;
  sampling?: BehaviourSampleTag[];
  tag?: string;
  logTags?: Record<string, string>;
  setFlags?: Record<string, string | number | boolean>;
  /** Lock a named role lever for the phase after this card's phase. */
  leverLocks?: CardLeverLock[];
  notes?: string;
}

export interface CardDelegate {
  /** The role that makes the sub-choice, announced by the chair's option. */
  role: RoleId;
  label: string;
  choices: CardDelegateChoice[];
}

export interface CardOption {
  id: string;
  label: string;
  bandwidthCost: number;
  route?: Route | null;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  delayed?: CardDelayedEffect[];
  /** Branch effects chosen by a hidden batch parameter at resolution. */
  conditional?: CardConditionalEffect[];
  satisfies?: string[];
  requires?: string | null;
  outcomeMeter?: MeterId;
  /** Pick outcome text by a hidden batch parameter instead of a meter band. */
  outcomeScenario?: string;
  /** Pick outcome text by a boolean or string state flag instead of a band. */
  outcomeFlag?: string;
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
  /** A closed sub-menu naming one other role (S17 option C). */
  target?: CardOptionTarget;
  /** A second step in which another role makes its own pick (S9 D, S11 D). */
  delegate?: CardDelegate;
  /** Break these open promises when the option resolves. */
  breakCommitments?: BreakCommitmentSpec[];
  /** Hide the option when this trust cell is outside the range. */
  requiresTrust?: {
    from: TrustRef;
    to: TrustRef;
    atLeast?: number;
    below?: number;
  };
  /** Hide the option unless a state flag has the given value. */
  requiresFlag?: { flag: string; equals?: string | number | boolean };
  /** Flags written when the option resolves. */
  setFlags?: Record<string, string | number | boolean>;
  /** Flags removed when the option resolves. */
  clearFlags?: string[];
  /** Lock a named role lever for the phase after this card's phase. */
  leverLocks?: CardLeverLock[];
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
  /** Add-ons cannot be taken when this promise is already open. */
  excludesPromise?: string;
  /** Add-ons cannot be taken with these chair options (S6 promise add-on). */
  excludesOptions?: string[];
  notes?: string;
}

export interface CardReplyChoice {
  id: string;
  label: string;
  effects: Partial<Meters>;
  trust?: CardTrustDelta[];
  /** Set a trust cell exactly, used by the Star's exit choice. */
  trustSet?: CardTrustSet[];
  tag?: string;
  logTags?: Record<string, string>;
  sampling?: BehaviourSampleTag[];
  promise?: CardPromise;
  /** Break these open promises when the reply resolves. */
  breakCommitments?: BreakCommitmentSpec[];
  /** Delayed effects scheduled by a reply (S14 delegated disclosure). */
  delayed?: CardDelayedEffect[];
  oneOffCost?: number;
  /** Hide the choice when this trust cell is outside the range (S12 A1). */
  requiresTrust?: {
    from: TrustRef;
    to: TrustRef;
    atLeast?: number;
    below?: number;
  };
  /** Hide the choice unless a state flag has the given value (Star exit). */
  requiresFlag?: { flag: string; equals?: string | number | boolean };
  /** Show the choice only when OneOffCosts is above this value (S6). */
  requiresOneOffCostsAbove?: number;
  /** Add trust only when the option included the named add-on (S10). */
  conditionalTrust?: { addonId: string; trust: CardTrustDelta[] }[];
  /** Halve the chosen option's gains on these meters (S18 Star exit). */
  halveChosenOptionGains?: MeterId[];
  /** Zero the trust the chosen option actually applied to these cells (S18 leave). */
  zeroChosenOptionTrust?: { from: TrustRef; to: TrustRef }[];
  /** Flags written when the reply resolves. */
  setFlags?: Record<string, string | number | boolean>;
  /** Flags removed when the reply resolves. */
  clearFlags?: string[];
}

export interface CardReply {
  toOption: string;
  role: RoleId;
  choices: CardReplyChoice[];
  /** Replies that only open after another role used this tag. */
  requiresTag?: string;
  /** Replies that only open after the option's named tag. */
  requiresOptionTag?: string;
  /** Replies that only open when a state flag has the given value. */
  requiresFlag?: { flag: string; equals?: string | number | boolean };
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
  conditional?: CardConditionalEffect[];
  load?: StarLoad | "auto";
  face?: Face;
  route?: Route | null;
  serves?: (RoleId | "none")[];
  logTags?: Record<string, string>;
  oneOffCost?: number;
  target?: CardOptionTarget;
  delegate?: CardDelegate;
  outcomeScenario?: string;
}

export interface CardAddonOverride {
  label?: string;
  effects?: Partial<Meters>;
  trust?: CardTrustDelta[];
  satisfies?: string[];
}

export interface CardVariantWhen {
  firstHalfRecord?: string;
  path?: QualificationPath;
  finalist?: boolean;
  knockoutExit?: KnockoutExit;
  injured?: InjuryTarget;
  /** Current captain, used by the S8 swap. */
  captain?: RoleId;
  /** The Owner's agenda, used by the S15 demand. */
  ownerAgenda?: AgendaId;
  /** Select when this trust cell is below the threshold. */
  trustBelow?: { from: TrustRef; to: TrustRef; value: number };
  /** Select when this meter is below the threshold. */
  meterBelow?: { meter: MeterId; value: number };
  /** Select when a state flag has this value (S18 result scenes). */
  whenFlag?: { flag: string; equals?: string | number | boolean };
}

export interface CardVariant {
  id: string;
  when: CardVariantWhen;
  title?: string;
  scene?: string;
  inserts?: CardInsert[];
  /** Replaces the base reply set when present. */
  replies?: CardReply[];
  /** Replaces the base add-on set when present. */
  addons?: CardAddon[];
  /** Replaces the base claim actions when present. */
  claims?: CardClaim[];
  optionOverrides?: Record<string, CardOptionOverride>;
  addonOverrides?: Record<string, CardAddonOverride>;
  /** Merged into the base outcome text. */
  outcomes?: Record<string, CardOutcomeSet>;
  /** No matches remain, so Strength effects are ignored. */
  ignoreStrength?: boolean;
  /** S13 Bubble: multiply every negative Cohesion effect by 1.5. */
  cohesionNegativeMultiplier?: number;
  /** S9 exit notice: multiply every Sponsor Relationship effect by 1.5. */
  sponsorRelationshipMultiplier?: number;
  /** S15 order variant: remove options before the card is shown. */
  removeOptions?: string[];
  /** S9 exit notice: replace one option with its alternate wording and numbers. */
  replaceOptions?: Record<string, CardOption>;
}

export interface CardClaim {
  id: string;
  role: RoleId;
  label: string;
  kind: "share" | "claim" | "none";
  /** A truthful share. Claims may be true or false by hidden parameter. */
  truth: boolean | { scenario: string; equals: string | number | boolean };
  notes?: string;
}

export interface CardOutcomeSet {
  low?: string;
  mid?: string;
  high?: string;
  /** Scenario outcomes such as S10 Minor/Major. */
  [band: string]: string | undefined;
}

export interface CardInsert {
  role: RoleId;
  /**
   * Also offer this insert to this role; it reaches only whichever of the
   * two has the higher current role KPI (S17).
   */
  roleByHigherKpi?: RoleId;
  text: string;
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
  inserts: CardInsert[];
  restateStep?: boolean;
  stanceMenu?: string[];
  /** Role-specific stance menus for a consult (S15 Owner reason menu). */
  consultMenus?: Partial<Record<RoleId, string[]>>;
  /** S8: swap the Star and Young roles when this role holds the captaincy. */
  swapStarYoungOnCaptain?: RoleId;
  testOnly?: boolean;
  /** State-selected variants by record, path, result or hidden state. */
  variants?: CardVariant[];
  /** Variant-applied rules carried into resolution. */
  variantRules?: {
    ignoreStrength?: boolean;
    cohesionNegativeMultiplier?: number;
    sponsorRelationshipMultiplier?: number;
  };
  options: CardOption[];
  addons?: CardAddon[];
  replies?: CardReply[];
  replyCombos?: ReplyCombo[];
  /** Free, once-only pre-decision claim/share menus (S10, S14). */
  claims?: CardClaim[];
  outcomes?: Record<string, CardOutcomeSet>;
  logTags?: Record<string, Record<string, string>>;
  facilitator: {
    watch: string;
    debriefQuestions: string[];
  };
  openQuestions?: string[];
}
