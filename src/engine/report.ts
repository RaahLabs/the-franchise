import { pollAccuracy } from "./polls";
import {
  spectrumReading,
  teamSpectrumReading,
  type SpectrumDots,
} from "./sampling";
import {
  roleKpi,
  teamScorecard,
  type FourCorners,
} from "./scorecard";
import { createTrustMatrix } from "./trust";
import {
  findingsFacts,
  selectFindings,
  type Finding,
  type SilentWindowFact,
} from "./findings";
import {
  ROLE_IDS,
  type BatchConfig,
  type BehaviourId,
  type ClaimRecord,
  type Commitment,
  type EngineEvent,
  type FindingLibrary,
  type GameState,
  type IdeaRecord,
  type KpiSnapshot,
  type Role,
  type RoleId,
  type TrustCell,
  type SystemConfig,
} from "./types";

import { REPORT_SPECTRA } from "./spectra";

export { REPORT_SPECTRA };

export interface TurningPoint {
  source: string;
  situation: string | null;
  actor: RoleId | "system" | "facilitator" | null;
  /** Sum of absolute meter changes attributed to this source. */
  meterEffect: number;
  /** Sum of absolute applied trust changes attributed to this source. */
  trustEffect: number;
  totalEffect: number;
  firstSeq: number;
  lastSeq: number;
}

export interface PollReportRow {
  role: RoleId;
  subject: RoleId;
  phase: number;
  optionId: string;
  truth: string;
  matched: boolean;
  confidence: "sure" | "think" | "guess";
}

export interface TrustMove {
  from: RoleId;
  to: RoleId;
  start: number;
  end: number;
  change: number;
}

export interface RevealRole {
  role: RoleId;
  name: string;
  agendaId: string;
  agendaText: string;
  fact: string;
  triggers: { id: string; label: string }[];
}

export interface RouteRecord {
  cardId: string;
  actor: RoleId;
  optionId: string;
  route: string;
}

export interface CreditRecord {
  cardId: string;
  actor: RoleId | "system" | "facilitator";
  optionId?: string;
  tag: string;
  serves: string[];
}

export interface BlameRecord {
  cardId: string;
  actor: RoleId | "system" | "facilitator";
  target?: RoleId;
  tags: Record<string, string>;
  optionId?: string;
}

export interface ReportDataset {
  batchId: string;
  seed: number;
  status: "complete";
  spectra: Record<RoleId, SpectrumDots[]>;
  teamSpectra: SpectrumDots[];
  scoreboard: {
    corners: FourCorners;
    kpis: { role: RoleId; label: string; value: number }[];
  };
  /** Up to eight largest effect groups, derived from the event log. */
  turningPoints: TurningPoint[];
  reveal: {
    roles: RevealRole[];
    /** Commitments a breach of which the group found out about. */
    discovered: string[];
  };
  polls: {
    answers: PollReportRow[];
    accuracy: { correct: number; total: number; accuracy: number };
    /** Pending L8: the public-card baseline is not defined yet. */
    baseline: null;
    restateAccuracy: number | null;
    understood: Record<string, "yes" | "partly" | "no">;
  };
  trust: {
    start: TrustCell[];
    end: TrustCell[];
    largestMoves: TrustMove[];
  };
  routes: RouteRecord[];
  commitments: Commitment[];
  creditBlame: {
    credit: CreditRecord[];
    blame: BlameRecord[];
  };
  claims: ClaimRecord[];
  ideas: IdeaRecord[];
  /** Debrief callouts selected from the findings library. */
  findings: Finding[];
  /** Pre-game expectations, when the facilitator supplies them. */
  expectedProfile: Record<string, unknown> | null;
}

export interface ReportInput {
  state: GameState;
  events: readonly EngineEvent[];
  roles: readonly Role[];
  batch: BatchConfig;
  config: SystemConfig;
  findingsLibrary?: FindingLibrary;
  silentWindows?: readonly SilentWindowFact[];
  expectedProfile?: Record<string, unknown> | null;
}

function onlyComplete(state: GameState): void {
  if (state.status !== "complete") {
    throw new Error("Reports unlock only after the game is complete");
  }
}

function sourceSituation(
  source: string,
  events: readonly EngineEvent[],
): string | null {
  const direct = source.match(/^S\d+/);
  if (direct) return direct[0];

  const pending = events.find(
    (event) =>
      event.type === "delayed_effect_landed" &&
      (event.payload as { pendingId?: string }).pendingId === source,
  );
  const sourceCard = (pending?.payload as { sourceCard?: string } | undefined)
    ?.sourceCard;
  return sourceCard && /^S\d+$/.test(sourceCard) ? sourceCard : null;
}

/**
 * Groups meter and trust changes by their logged source. Each source is one
 * decision, delayed landing, coupling or aftermath block, so the eight groups
 * with the largest absolute total are the deck's turning points.
 */
export function turningPoints(
  events: readonly EngineEvent[],
  limit = 8,
): TurningPoint[] {
  const groups = new Map<string, TurningPoint>();

  for (const event of events) {
    const source = (event.payload as { source?: unknown }).source;
    if (typeof source !== "string" || source.length === 0) continue;
    const existing = groups.get(source) ?? {
      source,
      situation: sourceSituation(source, events),
      actor: event.actor ?? null,
      meterEffect: 0,
      trustEffect: 0,
      totalEffect: 0,
      firstSeq: event.seq,
      lastSeq: event.seq,
    };

    if (event.type === "meter_changed") {
      const delta = Number((event.payload as { delta?: unknown }).delta ?? 0);
      if (Number.isFinite(delta)) existing.meterEffect += Math.abs(delta);
    } else if (event.type === "trust_changed") {
      const applied = Number(
        (event.payload as { applied?: unknown }).applied ?? 0,
      );
      if (Number.isFinite(applied)) existing.trustEffect += Math.abs(applied);
    } else {
      continue;
    }

    existing.totalEffect = existing.meterEffect + existing.trustEffect;
    existing.firstSeq = Math.min(existing.firstSeq, event.seq);
    existing.lastSeq = Math.max(existing.lastSeq, event.seq);
    groups.set(source, existing);
  }

  return [...groups.values()]
    .sort(
      (a, b) =>
        b.totalEffect - a.totalEffect || a.firstSeq - b.firstSeq,
    )
    .slice(0, limit);
}

function revealFor(
  roles: readonly Role[],
  batch: BatchConfig,
): RevealRole[] {
  return roles.map((role) => {
    const agendaId = batch.agendas[role.id];
    const agenda = role.private.agendas.find(
      (candidate) => candidate.id === agendaId,
    );
    if (!agenda) {
      throw new Error(`Batch has no agenda ${agendaId} for ${role.id}`);
    }
    const triggers = (batch.activeTrustTriggers[role.id] ?? []).map((id) => {
      const trigger = role.trustTriggers.find((candidate) => candidate.id === id);
      if (!trigger) {
        throw new Error(`Role ${role.id} has no trust trigger ${id}`);
      }
      return { id, label: trigger.label };
    });
    return {
      role: role.id,
      name: role.name,
      agendaId,
      agendaText: agenda.text,
      fact: role.private.fact,
      triggers,
    };
  });
}

function trustMoves(
  start: readonly TrustCell[],
  end: readonly TrustCell[],
  limit = 5,
): TrustMove[] {
  const moves: TrustMove[] = [];
  for (const cell of end) {
    const before = start.find(
      (candidate) => candidate.from === cell.from && candidate.to === cell.to,
    );
    const startValue = before?.value ?? cell.value;
    moves.push({
      from: cell.from,
      to: cell.to,
      start: startValue,
      end: cell.value,
      change: cell.value - startValue,
    });
  }
  return moves
    .sort(
      (a, b) =>
        Math.abs(b.change) - Math.abs(a.change) ||
        a.from.localeCompare(b.from) ||
        a.to.localeCompare(b.to),
    )
    .slice(0, limit);
}

function creditBlameFor(events: readonly EngineEvent[]): {
  credit: CreditRecord[];
  blame: BlameRecord[];
} {
  const credit: CreditRecord[] = [];
  const blame: BlameRecord[] = [];

  for (const event of events) {
    const actor = event.actor ?? "system";
    const payload = event.payload as {
      cardId?: string;
      optionId?: string;
      target?: RoleId;
      tag?: string;
      serves?: string[];
      logTags?: Record<string, string>;
    };

    if (event.type === "goal_tagged" && payload.cardId) {
      credit.push({
        cardId: payload.cardId,
        actor,
        ...(payload.optionId ? { optionId: payload.optionId } : {}),
        tag: payload.tag ?? "",
        serves: payload.serves ?? [],
      });
    }

    if (!payload.cardId || !payload.logTags) continue;
    const tags = payload.logTags;
    if (Object.keys(tags).some((key) => key.includes("credit"))) {
      credit.push({
        cardId: payload.cardId,
        actor,
        ...(payload.optionId ? { optionId: payload.optionId } : {}),
        tag: Object.entries(tags)
          .filter(([key]) => key.includes("credit"))
          .map(([, value]) => value)
          .join(","),
        serves: [],
      });
    }
    if (
      payload.target ||
      Object.keys(tags).some((key) => key.includes("blame"))
    ) {
      blame.push({
        cardId: payload.cardId,
        actor,
        ...(payload.target ? { target: payload.target } : {}),
        ...(payload.optionId ? { optionId: payload.optionId } : {}),
        tags: { ...tags },
      });
    }
  }

  return { credit, blame };
}

function routesFor(events: readonly EngineEvent[]): RouteRecord[] {
  const routes: RouteRecord[] = [];
  for (const event of events) {
    if (event.type !== "option_selected") continue;
    const payload = event.payload as {
      cardId?: string;
      optionId?: string;
      route?: unknown;
    };
    if (
      !payload.cardId ||
      !payload.optionId ||
      typeof payload.route !== "string"
    ) {
      continue;
    }
    routes.push({
      cardId: payload.cardId,
      actor: (event.actor ?? "system") as RoleId,
      optionId: payload.optionId,
      route: payload.route,
    });
  }
  return routes;
}

function pollsFor(
  state: GameState,
  batch: BatchConfig,
): ReportDataset["polls"] {
  return {
    answers: state.pollAnswers.map((answer) => {
      const truth = batch.agendas[answer.subject];
      return {
        role: answer.role,
        subject: answer.subject,
        phase: answer.phase,
        optionId: answer.optionId,
        truth,
        matched: answer.optionId === truth,
        confidence: answer.confidence,
      };
    }),
    accuracy: pollAccuracy(state.pollAnswers, batch),
    baseline: null,
    restateAccuracy: state.restate?.chairAccuracy ?? null,
    understood: { ...(state.restate?.understood ?? {}) },
  };
}

export function buildReport(input: ReportInput): ReportDataset {
  const { state, events, roles, batch, config } = input;
  onlyComplete(state);

  const spectra = {} as Record<RoleId, SpectrumDots[]>;
  for (const role of ROLE_IDS) {
    spectra[role] = REPORT_SPECTRA.map((spectrum) =>
      spectrumReading(state.samples, role, spectrum),
    );
  }
  const teamSpectra = REPORT_SPECTRA.map((spectrum) =>
    teamSpectrumReading(state.samples, spectrum),
  );

  const startTrust = createTrustMatrix(config);
  const commitments = state.commitments.map((commitment) => ({
    ...commitment,
  }));

  return {
    batchId: state.batchId,
    seed: state.seed,
    status: "complete",
    spectra,
    teamSpectra,
    scoreboard: {
      corners: teamScorecard(state, config),
      kpis: roles.map((role) => ({
        role: role.id,
        label: role.public.kpi.label,
        value: roleKpi(state, role, config),
      })),
    },
    turningPoints: turningPoints(events),
    reveal: {
      roles: revealFor(roles, batch),
      discovered: commitments
        .filter((commitment) => commitment.foundOut === true)
        .map((commitment) => commitment.id),
    },
    polls: pollsFor(state, batch),
    trust: {
      start: startTrust,
      end: state.trust.map((cell) => ({ ...cell })),
      largestMoves: trustMoves(startTrust, state.trust),
    },
    routes: routesFor(events),
    commitments,
    creditBlame: creditBlameFor(events),
    claims: state.claims.map((claim) => ({ ...claim })),
    ideas: state.ideas.map((idea) => ({ ...idea })),
    findings: input.findingsLibrary
      ? selectFindings(
          findingsFacts(
            state,
            batch,
            config,
            roles,
            input.silentWindows ?? [],
          ),
          input.findingsLibrary,
        )
      : [],
    expectedProfile: input.expectedProfile ?? null,
  };
}

export interface IndividualMoment {
  spectrum: BehaviourId;
  cardId: string;
  situation: string;
  pole: string;
}

export interface IndividualReport {
  role: RoleId;
  spectra: SpectrumDots[];
  kpiHistory: KpiSnapshot[];
  /**
   * Up to three logged moments in different spectra. The UI supplies the
   * authored moment text; this dataset only names where to look.
   */
  moments: IndividualMoment[];
  /**
   * The two most mixed spectra for this person. Prompt text comes from the
   * findings library (TODO: source text not available yet).
   */
  reflectionRows: BehaviourId[];
}

/**
 * The per-person slice of the report. A marker is only drawn with three or
 * more samples; moments and reflection rows are still returned so the UI can
 * show "not enough data" without inventing a score.
 */
export function buildIndividualReport(
  state: GameState,
  role: RoleId,
  spectra: readonly SpectrumDots[],
): IndividualReport {
  onlyComplete(state);
  const ownSamples = state.samples.filter((sample) => sample.player === role);
  const seen = new Set<BehaviourId>();
  const moments: IndividualMoment[] = [];
  for (const sample of [...ownSamples].sort(
    (a, b) =>
      a.situation.localeCompare(b.situation) ||
      a.spectrum.localeCompare(b.spectrum),
  )) {
    if (seen.has(sample.spectrum)) continue;
    seen.add(sample.spectrum);
    moments.push({
      spectrum: sample.spectrum,
      cardId: sample.cardId,
      situation: sample.situation,
      pole: sample.pole,
    });
    if (moments.length === 3) break;
  }

  const reflectionRows = [...spectra]
    .filter((row) => row.samples >= 3 && row.poles.length > 1)
    .sort((a, b) => {
      const aMinor = Math.min(...a.poles.map((pole) => pole.count));
      const bMinor = Math.min(...b.poles.map((pole) => pole.count));
      return bMinor - aMinor || a.spectrum.localeCompare(b.spectrum);
    })
    .slice(0, 2)
    .map((row) => row.spectrum);

  return {
    role,
    spectra: spectra.map((row) => ({
      ...row,
      poles: row.poles.map((pole) => ({ ...pole })),
    })),
    kpiHistory: state.kpiHistory
      .filter((snapshot) => snapshot.role === role)
      .map((snapshot) => ({ ...snapshot })),
    moments,
    reflectionRows,
  };
}
