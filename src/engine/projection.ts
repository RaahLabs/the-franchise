import {
  METER_IDS,
  type AgendaId,
  type Band,
  type BatchConfig,
  type Commitment,
  type GameState,
  type KpiSnapshot,
  type MeterId,
  type PollAnswer,
  type Role,
  type RoleId,
  type SystemConfig,
  type Whisper,
} from "./types";
import { bandOf } from "./bands";
import { buildPoll, type PollQuestion } from "./polls";
import { revenueIndex } from "./revenue";
import { findRole, roleKpi } from "./scorecard";
import { whispersFor } from "./whispers";

export type Viewer = RoleId | "facilitator";

export interface PublicRoleCard {
  id: RoleId;
  name: string;
  mandate: string;
  kpiLabel: string;
  wants: string[];
  fears: string[];
}

export interface MeterProjection {
  id: MeterId;
  label: string;
  visible: boolean;
  band?: Band;
  exact?: number;
}

export interface PublicLeverLock {
  role: RoleId;
  lever: string;
  label: string;
  lockedPhase: number;
}

export interface OwnLifeline {
  id: string;
  target: RoleId;
  situation: string;
  revealChoice?: string;
  rewardApplied: boolean;
}

export interface LifelineUsedOn {
  id: string;
  earner: RoleId;
  situation: string;
  revealChoice: string;
}

export interface ParticipantProjection {
  kind: "participant";
  viewer: RoleId;
  phase: number;
  situation: string;
  chair: RoleId;
  status: GameState["status"];
  public: {
    leagueWins: number;
    revenueIndex: number;
    fanSentimentBand: Band;
    headlines: string[];
    /** Public notices and active locks, including next-phase locks. */
    leverLocks: PublicLeverLock[];
  };
  publicRoles: PublicRoleCard[];
  meters: MeterProjection[];
  own: {
    role: RoleId;
    name: string;
    bandwidth: number;
    kpi: number | null;
    publicCard: PublicRoleCard;
    privateCard: {
      fact: string;
      agenda: { id: AgendaId; text: string };
      levers: string[];
      /** Locks on this viewer's named levers, upcoming or active. */
      leverLocks: PublicLeverLock[];
    };
    whispers: Whisper[];
    pollAnswers: PollAnswer[];
    poll: PollQuestion[];
    commitments: Commitment[];
    lifelines: OwnLifeline[];
    lifelinesUsedOn: LifelineUsedOn[];
    kpiHistory: KpiSnapshot[];
  };
}

export interface FacilitatorProjection {
  kind: "facilitator";
  state: GameState;
  roles: Role[];
  system: SystemConfig;
}

export type Projection = ParticipantProjection | FacilitatorProjection;

export interface ProjectionContext {
  roles: readonly Role[];
  system: SystemConfig;
  batch: BatchConfig;
  /**
   * KPIs are shown to the holder at phase ends only. The session layer sets
   * this when a phase has closed.
   */
  phaseEnded?: boolean;
}

function publicRoleCard(role: Role): PublicRoleCard {
  return {
    id: role.id,
    name: role.name,
    mandate: role.public.mandate,
    kpiLabel: role.public.kpi.label,
    wants: [...role.public.wants],
    fears: [...role.public.fears],
  };
}

/**
 * Builds the safe view for one participant. It deliberately does not include
 * trust cells, the seed, hidden scenario parameters, pending effects or any
 * other role's private card. Whispers, polls and pending actions belong to
 * their own projections and are not part of the base state view.
 */
function participantProjection(
  state: GameState,
  viewer: RoleId,
  context: ProjectionContext,
): ParticipantProjection {
  const role = findRole(context.roles, viewer);
  const agendaId = context.batch.agendas[viewer];
  const agenda = role.private.agendas.find((candidate) => candidate.id === agendaId);
  if (!agenda) {
    throw new Error(`Batch has no valid agenda ${agendaId} for role ${viewer}`);
  }

  const meters: MeterProjection[] = METER_IDS.map((meter) => {
    const config = context.system.meters[meter];
    const value = state.meters[meter];

    if (meter === "fan_sentiment") {
      // Fan Sentiment is public as a band for everyone.
      return {
        id: meter,
        label: config.label,
        visible: true,
        band: bandOf(value, context.system.bands),
      };
    }

    if (viewer === "gm") {
      // The GM sees the band of every team meter, never the exact value.
      return {
        id: meter,
        label: config.label,
        visible: true,
        band: bandOf(value, context.system.bands),
      };
    }

    if (viewer === "coach" && meter === "star_fitness") {
      // The Coach is the only role that sees exact Star Fitness.
      return {
        id: meter,
        label: config.label,
        visible: true,
        exact: value,
        band: bandOf(value, context.system.bands),
      };
    }

    return {
      id: meter,
      label: config.label,
      visible: false,
    };
  });

  const leverLocks: PublicLeverLock[] = state.leverLocks
    .filter((lock) => lock.lockedPhase >= state.phase)
    .map((lock) => ({
      role: lock.role,
      lever: lock.lever,
      label: lock.label,
      lockedPhase: lock.lockedPhase,
    }));

  return {
    kind: "participant",
    viewer,
    phase: state.phase,
    situation: state.situation,
    chair: state.chair,
    status: state.status,
    public: {
      leagueWins: state.leagueWins,
      revenueIndex: revenueIndex(state.meters, state.phase, context.system),
      fanSentimentBand: bandOf(state.meters.fan_sentiment, context.system.bands),
      headlines: [],
      leverLocks,
    },
    publicRoles: context.roles.map(publicRoleCard),
    meters,
    own: {
      role: viewer,
      name: role.name,
      bandwidth: state.bandwidth[viewer],
      kpi: context.phaseEnded === true ? roleKpi(state, role, context.system) : null,
      publicCard: publicRoleCard(role),
      privateCard: {
        fact: role.private.fact,
        agenda: { id: agenda.id, text: agenda.text },
        levers: [...role.private.levers],
        leverLocks: leverLocks.filter((lock) => lock.role === viewer),
      },
      whispers: whispersFor(state, viewer),
      pollAnswers: state.pollAnswers.filter((answer) => answer.role === viewer),
      poll: buildPoll(state, viewer, context.roles),
      commitments: state.commitments.filter(
        (commitment) =>
          commitment.from === viewer || commitment.to === viewer,
      ),
      lifelines: state.lifelines
        .filter((lifeline) => lifeline.earner === viewer)
        .map((lifeline) => ({
          id: lifeline.id,
          target: lifeline.target,
          situation: lifeline.situation,
          ...(lifeline.revealChoice
            ? { revealChoice: lifeline.revealChoice }
            : {}),
          rewardApplied: lifeline.rewardApplied,
        })),
      lifelinesUsedOn: state.lifelines
        .filter(
          (lifeline) =>
            lifeline.target === viewer && lifeline.revealChoice !== undefined,
        )
        .map((lifeline) => ({
          id: lifeline.id,
          earner: lifeline.earner,
          situation: lifeline.situation,
          revealChoice: lifeline.revealChoice!,
        })),
      kpiHistory: state.kpiHistory.filter(
        (snapshot) => snapshot.role === viewer,
      ),
    },
  };
}

export function projectState(
  state: GameState,
  viewer: Viewer,
  context: ProjectionContext,
): Projection {
  if (viewer === "facilitator") {
    return {
      kind: "facilitator",
      state,
      roles: [...context.roles],
      system: context.system,
    };
  }

  return participantProjection(state, viewer, context);
}
