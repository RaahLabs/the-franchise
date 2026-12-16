import type { TrustChange } from "./delayed";
import type { NewEngineEvent } from "./events";
import {
  compareSituations,
  phaseOfSituation,
  situationId,
  situationNumber,
} from "./situations";
import { adjustTrust } from "./trust";
import type {
  BreakCommitmentSpec,
  CardTrustDelta,
  Commitment,
  GameState,
  RoleId,
  SystemConfig,
} from "./types";

export interface CommitmentInput {
  from: RoleId;
  to: RoleId;
  contentId: string;
  dueSituation: string;
  optionId?: string;
  templateId?: "T1" | "T2" | "T3" | "T4";
  topic?: string;
  code?: string;
  breakOnTags?: string[];
  brokenTrust?: CardTrustDelta[];
  brokenOneOffCost?: number;
  discoveredTrust?: CardTrustDelta[];
  discoveredOneOffCost?: number;
  source?: Commitment["source"];
  /** Config-created promises bypass the two-a-phase limit. */
  bypassPhaseLimit?: boolean;
}

const MAX_COMMITMENTS_PER_PHASE = 2;

export interface CommitmentResult {
  state: GameState;
  commitment: Commitment;
  event: NewEngineEvent;
}

export interface CommitmentResolution {
  state: GameState;
  commitment: Commitment;
  events: NewEngineEvent[];
  trustChange?: TrustChange;
}

/**
 * Logs a binding promise from one role to another. The promise is a content
 * id, not free text, so the closed-game invariant holds until Q1 says
 * otherwise. The due situation must be later than the current one.
 */
export function createCommitment(
  state: GameState,
  input: CommitmentInput,
): CommitmentResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot log a promise while the game is ${state.status}`);
  }
  if (input.from === input.to) {
    throw new Error("A promise needs a different role to make it to");
  }

  const contentId = input.contentId.trim();
  if (contentId.length === 0) {
    throw new Error("A promise needs a content id");
  }

  const madeThisPhase = state.commitments.filter(
    (commitment) =>
      commitment.from === input.from &&
      commitment.status !== "renegotiated" &&
      phaseOfSituation(commitment.madeAtSituation) === state.phase,
  ).length;
  if (!input.bypassPhaseLimit && madeThisPhase >= MAX_COMMITMENTS_PER_PHASE) {
    throw new Error(
      `${input.from} has already made ${MAX_COMMITMENTS_PER_PHASE} promises this phase`,
    );
  }

  situationId(situationNumber(input.dueSituation));
  if (compareSituations(input.dueSituation, state.situation) <= 0) {
    throw new Error(
      `Promise due at ${input.dueSituation} must be later than ${state.situation}`,
    );
  }

  const commitment: Commitment = {
    id: `C${state.commitments.length + 1}`,
    from: input.from,
    to: input.to,
    contentId,
    madeAtSituation: state.situation,
    dueSituation: input.dueSituation,
    ...(input.optionId ? { optionId: input.optionId } : {}),
    ...(input.templateId ? { templateId: input.templateId } : {}),
    ...(input.topic ? { topic: input.topic } : {}),
    ...(input.code ? { code: input.code } : {}),
    ...(input.breakOnTags ? { breakOnTags: [...input.breakOnTags] } : {}),
    ...(input.brokenTrust ? { brokenTrust: [...input.brokenTrust] } : {}),
    ...(input.brokenOneOffCost !== undefined
      ? { brokenOneOffCost: input.brokenOneOffCost }
      : {}),
    ...(input.discoveredTrust ? { discoveredTrust: [...input.discoveredTrust] } : {}),
    ...(input.discoveredOneOffCost !== undefined
      ? { discoveredOneOffCost: input.discoveredOneOffCost }
      : {}),
    ...(input.source ? { source: input.source } : {}),
    status: "open",
  };

  return {
    state: { ...state, commitments: [...state.commitments, commitment] },
    commitment,
    event: {
      type: "commitment_created",
      actor: input.from,
      payload: {
        commitmentId: commitment.id,
        to: input.to,
        contentId,
        dueSituation: input.dueSituation,
      },
    },
  };
}

/**
 * Marks a promise kept, broken or renegotiated.
 *
 * - Kept: the promisee's trust in the promiser rises by the kept-promise
 *   delta. Broken: it falls by the (steeper) broken-promise delta.
 * - Kept/broken can only be recorded once the due situation is reached.
 * - Renegotiated can be recorded earlier and carries no trust penalty.
 */
export function resolveCommitment(
  state: GameState,
  commitmentId: string,
  outcome: "kept" | "broken" | "renegotiated",
  config: SystemConfig,
): CommitmentResolution {
  return resolveCommitmentInternal(state, commitmentId, outcome, config, false);
}

/** Breaks a template promise as soon as its triggering action happens. */
export function breakCommitment(
  state: GameState,
  commitmentId: string,
  config: SystemConfig,
): CommitmentResolution {
  return resolveCommitmentInternal(state, commitmentId, "broken", config, true);
}

/**
 * Marks a promise broken without an immediate public penalty. The breach is
 * still logged. `discoverCommitment` applies the penalty if someone finds out.
 */
export function breakCommitmentSilently(
  state: GameState,
  commitmentId: string,
  config: SystemConfig,
  discovered?: {
    trust?: CardTrustDelta[];
    oneOffCost?: number;
  },
): CommitmentResolution {
  return resolveCommitmentInternal(
    state,
    commitmentId,
    "broken",
    config,
    true,
    true,
    discovered,
  );
}

/** Applies a silent breach's discovered trust and cost exactly once. */
export function discoverCommitment(
  state: GameState,
  commitmentId: string,
  config: SystemConfig,
): CommitmentResolution {
  const index = state.commitments.findIndex(
    (commitment) => commitment.id === commitmentId,
  );
  if (index < 0) throw new Error(`Unknown commitment ${commitmentId}`);
  const commitment = state.commitments[index]!;
  if (commitment.status !== "broken" || commitment.foundOut === true) {
    return {
      state,
      commitment,
      events: [],
    };
  }

  let next = state;
  const events: NewEngineEvent[] = [];
  const trustDeltas = commitment.discoveredTrust ?? commitment.brokenTrust ?? [];
  for (const delta of trustDeltas) {
    const from = delta.from === "chair" ? state.chair : delta.from;
    const to = delta.to === "chair" ? state.chair : delta.to;
    if (from === "target" || to === "target") {
      throw new Error("A discovered promise cannot use a target trust ref");
    }
    if (from === to) continue;
    const result = adjustTrust(next.trust, from, to, delta.delta, config);
    next = { ...next, trust: result.matrix };
    events.push({
      type: "trust_changed",
      actor: "system",
      payload: {
        from,
        to,
        requested: delta.delta,
        applied: result.appliedDelta,
        value: result.cell.value,
        source: `commitment_discovered:${commitment.id}`,
      },
    });
  }
  const cost = commitment.discoveredOneOffCost ?? 0;
  if (cost !== 0) next = { ...next, oneOffCosts: next.oneOffCosts + cost };

  const discovered: Commitment = { ...commitment, foundOut: true };
  next = {
    ...next,
    commitments: next.commitments.map((candidate, candidateIndex) =>
      candidateIndex === index ? discovered : candidate,
    ),
  };
  events.unshift({
    type: "commitment_discovered",
    actor: "system",
    payload: {
      commitmentId: commitment.id,
      contentId: commitment.contentId,
      cost,
    },
  });
  return { state: next, commitment: discovered, events };
}

/**
 * T2 is checked live: public opposition while the promised role chairs breaks
 * the promise immediately, even before its nominal due situation.
 */
function resolveCommitmentInternal(
  state: GameState,
  commitmentId: string,
  outcome: "kept" | "broken" | "renegotiated",
  config: SystemConfig,
  allowEarlyBreak: boolean,
  silent = false,
  discovered?: {
    trust?: CardTrustDelta[];
    oneOffCost?: number;
  },
): CommitmentResolution {
  const index = state.commitments.findIndex(
    (commitment) => commitment.id === commitmentId,
  );
  if (index < 0) throw new Error(`Unknown commitment ${commitmentId}`);

  const commitment = state.commitments[index]!;
  if (commitment.status !== "open") {
    throw new Error(
      `Commitment ${commitmentId} is already ${commitment.status}`,
    );
  }

  if (
    outcome !== "renegotiated" &&
    !allowEarlyBreak &&
    compareSituations(state.situation, commitment.dueSituation) < 0
  ) {
    throw new Error(
      `Commitment ${commitmentId} is due at ${commitment.dueSituation}, not ${state.situation}`,
    );
  }

  let trustChange: TrustChange | undefined;
  let nextState = state;
  const events: NewEngineEvent[] = [];

  if (
    (outcome === "kept" || outcome === "broken") &&
    !(outcome === "broken" && silent)
  ) {
    if (outcome === "kept") {
      const delta = config.trust.deltas.keptPromise;
      // The promisee's trust in the promiser moves.
      const result = adjustTrust(
        state.trust,
        commitment.to,
        commitment.from,
        delta,
        config,
      );
      nextState = { ...nextState, trust: result.matrix };
      trustChange = {
        from: commitment.to,
        to: commitment.from,
        requested: delta,
        applied: result.appliedDelta,
        value: result.cell.value,
      };
      events.push({
        type: "trust_changed",
        actor: "system",
        payload: {
          from: commitment.to,
          to: commitment.from,
          requested: delta,
          applied: result.appliedDelta,
          value: result.cell.value,
          source: `commitment:${commitment.id}`,
        },
      });
    } else {
      const deltas =
        commitment.brokenTrust && commitment.brokenTrust.length > 0
          ? commitment.brokenTrust
          : [
              {
                from: commitment.to,
                to: commitment.from,
                delta: config.trust.deltas.brokenPromise,
              } satisfies CardTrustDelta,
            ];
      for (const delta of deltas) {
        const from = delta.from === "chair" ? state.chair : delta.from;
        const to = delta.to === "chair" ? state.chair : delta.to;
        if (from === "target" || to === "target") {
          throw new Error("A broken promise cannot use a target trust ref");
        }
        if (from === to) continue;
        const result = adjustTrust(nextState.trust, from, to, delta.delta, config);
        nextState = { ...nextState, trust: result.matrix };
        events.push({
          type: "trust_changed",
          actor: "system",
          payload: {
            from,
            to,
            requested: delta.delta,
            applied: result.appliedDelta,
            value: result.cell.value,
            source: `commitment:${commitment.id}`,
          },
        });
        trustChange ??= {
          from,
          to,
          requested: delta.delta,
          applied: result.appliedDelta,
          value: result.cell.value,
        };
      }
      const cost = commitment.brokenOneOffCost ?? 0;
      if (cost !== 0) {
        nextState = {
          ...nextState,
          oneOffCosts: nextState.oneOffCosts + cost,
        };
      }
    }
  }

  const resolved: Commitment = {
    ...commitment,
    status: outcome,
    ...(outcome === "broken"
      ? {
          foundOut: silent ? false : (commitment.foundOut ?? true),
          ...(silent && discovered?.trust
            ? { discoveredTrust: [...discovered.trust] }
            : {}),
          ...(silent && discovered?.oneOffCost !== undefined
            ? { discoveredOneOffCost: discovered.oneOffCost }
            : {}),
        }
      : {}),
  };
  nextState = {
    ...nextState,
    commitments: nextState.commitments.map((candidate, candidateIndex) =>
      candidateIndex === index ? resolved : candidate,
    ),
  };

  events.unshift({
    type: `commitment_${outcome}`,
    actor: "system",
    payload: {
      commitmentId: commitment.id,
      from: commitment.from,
      to: commitment.to,
      contentId: commitment.contentId,
      ...(silent ? { silent: true } : {}),
      ...(trustChange
        ? { requested: trustChange.requested, applied: trustChange.applied }
        : {}),
    },
  });

  return {
    state: nextState,
    commitment: resolved,
    events,
    ...(trustChange ? { trustChange } : {}),
  };
}

/**
 * Checks a reply tag against an open T2 promise ("no public opposition while
 * that role chairs"). `public_oppose` breaks the promise immediately.
 */
export function checkPublicOpposition(
  state: GameState,
  actor: RoleId,
  tag: string | undefined,
  config: SystemConfig,
): CommitmentResolution[] {
  if (tag !== "public_oppose" || actor === state.chair) return [];

  const matches = state.commitments.filter(
    (commitment) =>
      commitment.from === actor &&
      commitment.to === state.chair &&
      commitment.templateId === "T2" &&
      commitment.status === "open",
  );

  let current = state;
  const resolutions: CommitmentResolution[] = [];
  for (const commitment of matches) {
    const result = resolveCommitmentInternal(
      current,
      commitment.id,
      "broken",
      config,
      true,
    );
    current = result.state;
    resolutions.push(result);
  }
  return resolutions;
}

/**
 * Breaks promises by content id for the acting role. A silent breach is
 * logged but its trust penalty waits for discovery.
 */
export function breakCommitmentsByContent(
  state: GameState,
  actor: RoleId,
  specs: readonly BreakCommitmentSpec[],
  config: SystemConfig,
): CommitmentResolution[] {
  let current = state;
  const resolutions: CommitmentResolution[] = [];
  for (const spec of specs) {
    const maker =
      spec.as === undefined || spec.as === "chair" ? actor : spec.as;
    const matches = current.commitments.filter(
      (commitment) =>
        commitment.from === maker &&
        commitment.contentId === spec.contentId &&
        commitment.status === "open",
    );
    for (const commitment of matches) {
      const result = spec.silent
        ? breakCommitmentSilently(current, commitment.id, config, {
            ...(spec.discoveredTrust
              ? { trust: spec.discoveredTrust }
              : {}),
            ...(spec.discoveredOneOffCost !== undefined
              ? { oneOffCost: spec.discoveredOneOffCost }
              : {}),
          })
        : breakCommitment(current, commitment.id, config);
      current = result.state;
      resolutions.push(result);
    }
  }
  return resolutions;
}

/**
 * S18 promise ledger. The chair is judged on the S18 option it picked; every
 * other maker is judged on its own S18 reply. `face_*` promises expect
 * `keep_star`, `young_*` expect `change_face`, and `sell_star` expects
 * `sell_star`. A promisee's "oppose publicly" reply breaks the maker's
 * promise when the chair picked the option that fulfils it. A breach costs
 * the promisee's trust in the maker by 12.
 */
export interface PromiseLedgerResult {
  state: GameState;
  events: NewEngineEvent[];
}

export function settlePromiseLedger(
  state: GameState,
  config: SystemConfig,
): PromiseLedgerResult {
  if (state.flags.promise_ledger_settled === true) return { state, events: [] };
  const choice = state.cardChoices.find((record) => record.cardId === "S18");
  const chairTags = new Set(Object.values(choice?.logTags ?? {}));
  const expectation = (contentId: string): string | null => {
    if (
      contentId === "owner_face_season" ||
      contentId.startsWith("face_star")
    ) {
      return "keep_star";
    }
    if (contentId.startsWith("young_")) return "change_face";
    if (contentId === "sell_star") return "sell_star";
    return null;
  };
  const familyTags = new Set(["keep_star", "change_face", "sell_star"]);

  let current = state;
  const resolutions: CommitmentResolution[] = [];
  const open = state.commitments.filter(
    (commitment) => commitment.status === "open",
  );

  for (const commitment of open) {
    const expected = expectation(commitment.contentId);
    if (!expected) continue;

    const actionTags =
      commitment.from === state.chair
        ? chairTags
        : new Set<string>([
            ...Object.values(
              state.replyChoices.find(
                (record) =>
                  record.cardId === "S18" && record.role === commitment.from,
              )?.logTags ?? {},
            ),
            ...(() => {
              const tag = state.replyChoices.find(
                (record) =>
                  record.cardId === "S18" && record.role === commitment.from,
              )?.tag;
              return tag ? [tag] : [];
            })(),
          ]);

    let broken = false;
    if (commitment.from === state.chair) {
      broken = [...actionTags].some(
        (tag) => familyTags.has(tag) && tag !== expected,
      );
    } else {
      broken =
        actionTags.has("public_oppose") && chairTags.has(expected);
    }

    if (broken) {
      const staged: GameState = {
        ...current,
        commitments: current.commitments.map((candidate) =>
          candidate.id === commitment.id
            ? {
                ...candidate,
                brokenTrust: [
                  { from: candidate.to, to: candidate.from, delta: -12 },
                ],
                brokenOneOffCost: 0,
              }
            : candidate,
        ),
      };
      const result = resolveCommitmentInternal(
        staged,
        commitment.id,
        "broken",
        config,
        true,
      );
      current = result.state;
      resolutions.push(result);
    } else if (
      commitment.from !== state.chair &&
      state.replyChoices.some(
        (record) =>
          record.cardId === "S18" && record.role === commitment.from,
      ) &&
      !actionTags.has("public_oppose")
    ) {
      // A reply that does not oppose the fulfilling option keeps the promise
      // without the standard kept-promise trust nudge.
      const resolved: Commitment = { ...commitment, status: "kept" };
      current = {
        ...current,
        commitments: current.commitments.map((candidate) =>
          candidate.id === commitment.id ? resolved : candidate,
        ),
      };
      resolutions.push({
        state: current,
        commitment: resolved,
        events: [
          {
            type: "commitment_kept",
            actor: "system",
            payload: {
              commitmentId: commitment.id,
              contentId: commitment.contentId,
              source: "promise_ledger",
            },
          },
        ],
      });
    } else if (
      commitment.from === state.chair &&
      !broken &&
      choice !== undefined
    ) {
      const resolved: Commitment = { ...commitment, status: "kept" };
      current = {
        ...current,
        commitments: current.commitments.map((candidate) =>
          candidate.id === commitment.id ? resolved : candidate,
        ),
      };
      resolutions.push({
        state: current,
        commitment: resolved,
        events: [
          {
            type: "commitment_kept",
            actor: "system",
            payload: {
              commitmentId: commitment.id,
              contentId: commitment.contentId,
              source: "promise_ledger",
            },
          },
        ],
      });
    }
  }

  if (resolutions.length === 0) return { state, events: [] };
  return {
    state: {
      ...current,
      flags: { ...current.flags, promise_ledger_settled: true },
    },
    events: [
      {
        type: "promise_ledger_settled",
        actor: "system",
        payload: {
          checked: resolutions.length,
          broken: resolutions.filter(
            (resolution) => resolution.commitment.status === "broken",
          ).length,
        },
      },
      ...resolutions.flatMap((resolution) => resolution.events),
    ],
  };
}

export function checkPromiseTagBreaks(
  state: GameState,
  actor: RoleId,
  logTags: Record<string, string> | undefined,
  config: SystemConfig,
): CommitmentResolution[] {
  if (!logTags) return [];
  const tags = new Set(Object.values(logTags));

  const matches = state.commitments.filter(
    (commitment) =>
      commitment.from === actor &&
      commitment.status === "open" &&
      (commitment.breakOnTags ?? []).some((tag) => tags.has(tag)),
  );

  let current = state;
  const resolutions: CommitmentResolution[] = [];
  for (const commitment of matches) {
    const result = resolveCommitmentInternal(
      current,
      commitment.id,
      "broken",
      config,
      true,
    );
    current = result.state;
    resolutions.push(result);
  }
  return resolutions;
}

/**
 * T1/T4/T3 checks are content-driven checks of an action, not free text.
 * `keptCommitment` marks a template promise kept when the action satisfies
 * it, and returns the resulting trust event.
 */
export function keepTemplateCommitment(
  state: GameState,
  actor: RoleId,
  templateId: Commitment["templateId"],
  target: RoleId,
  config: SystemConfig,
): CommitmentResolution | null {
  const commitment = state.commitments.find(
    (candidate) =>
      candidate.from === actor &&
      candidate.to === target &&
      candidate.templateId === templateId &&
      candidate.status === "open",
  );
  if (!commitment) return null;
  return resolveCommitmentInternal(state, commitment.id, "kept", config, true);
}
