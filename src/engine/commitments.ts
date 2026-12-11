import type { TrustChange } from "./delayed";
import type { NewEngineEvent } from "./events";
import { compareSituations, situationId, situationNumber } from "./situations";
import { adjustTrust } from "./trust";
import type {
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
}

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
    compareSituations(state.situation, commitment.dueSituation) < 0
  ) {
    throw new Error(
      `Commitment ${commitmentId} is due at ${commitment.dueSituation}, not ${state.situation}`,
    );
  }

  let trustChange: TrustChange | undefined;
  let nextState = state;
  const events: NewEngineEvent[] = [];

  if (outcome === "kept" || outcome === "broken") {
    const delta =
      outcome === "kept"
        ? config.trust.deltas.keptPromise
        : config.trust.deltas.brokenPromise;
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
  }

  const resolved: Commitment = { ...commitment, status: outcome };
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
