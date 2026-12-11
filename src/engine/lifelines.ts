import {
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type LifelineOpening,
  type Role,
  type RoleId,
  type TriggerProgress,
} from "./types";
import type { NewEngineEvent } from "./events";
import { getTrust } from "./trust";

export const LIFELINE_REVEALS = [
  "agenda",
  "private_fact",
  "back_other_side",
  "trust_order",
] as const;
export type LifelineRevealType = (typeof LIFELINE_REVEALS)[number];

export interface LifelineReveal {
  type: LifelineRevealType;
  label: string;
  text: string;
  agendaId?: string;
  trustOrder?: RoleId[];
}

export interface TriggerSatisfactionResult {
  state: GameState;
  events: NewEngineEvent[];
  opened: LifelineOpening[];
}

function triggerOwner(roles: readonly Role[], triggerId: string): Role {
  const owner = roles.find((role) =>
    role.trustTriggers.some((trigger) => trigger.id === triggerId),
  );
  if (!owner) throw new Error(`Unknown trust trigger ${triggerId}`);
  return owner;
}

/**
 * Records the trust triggers satisfied by one player's action and opens a
 * lifeline when that player has satisfied both active triggers for a role.
 *
 * Rules enforced here:
 * - only active triggers count (the holder is not told which are active);
 * - a role cannot satisfy its own triggers;
 * - each trigger counts once per (actor, target), not once per action;
 * - a lifeline fires for at most two earners per target role;
 * - the same earner cannot open the same role's lifeline twice.
 */
export function recordTriggerSatisfactions(
  state: GameState,
  actor: RoleId,
  satisfies: readonly string[],
  batch: BatchConfig,
  roles: readonly Role[],
): TriggerSatisfactionResult {
  const unique = [...new Set(satisfies)];
  if (unique.length === 0) return { state, events: [], opened: [] };

  const progress: TriggerProgress[] = state.triggerProgress.map((entry) => ({
    ...entry,
    triggerIds: [...entry.triggerIds],
  }));
  const events: NewEngineEvent[] = [];

  for (const triggerId of unique) {
    const owner = triggerOwner(roles, triggerId);
    if (owner.id === actor) continue;

    const active = batch.activeTrustTriggers[owner.id] ?? [];
    if (!active.includes(triggerId)) continue;

    let entry = progress.find(
      (candidate) => candidate.actor === actor && candidate.target === owner.id,
    );
    if (!entry) {
      entry = { actor, target: owner.id, triggerIds: [] };
      progress.push(entry);
    }
    if (entry.triggerIds.includes(triggerId)) continue;

    entry.triggerIds.push(triggerId);
    events.push({
      type: "trust_trigger_satisfied",
      actor,
      payload: { target: owner.id, triggerId },
    });
  }

  const lifelines = [...state.lifelines];
  const opened: LifelineOpening[] = [];

  for (const entry of progress) {
    const active = batch.activeTrustTriggers[entry.target] ?? [];
    const satisfied = new Set(entry.triggerIds);
    if (!active.every((triggerId) => satisfied.has(triggerId))) continue;

    const alreadyOpened = lifelines.some(
      (lifeline) => lifeline.earner === entry.actor && lifeline.target === entry.target,
    );
    const targetOpenings = lifelines.filter(
      (lifeline) => lifeline.target === entry.target,
    ).length;
    if (alreadyOpened || targetOpenings >= 2) continue;

    const opening: LifelineOpening = {
      id: `L${lifelines.length + 1}`,
      earner: entry.actor,
      target: entry.target,
      situation: state.situation,
      rewardApplied: false,
    };
    lifelines.push(opening);
    opened.push(opening);
    events.push({
      type: "lifeline_opened",
      actor: entry.actor,
      payload: { target: entry.target },
    });
  }

  if (events.length === 0) return { state, events, opened };

  return {
    state: { ...state, triggerProgress: progress, lifelines },
    events,
    opened,
  };
}

export interface LifelineRevealResult {
  state: GameState;
  reveal: LifelineReveal;
  event: NewEngineEvent;
}

function roleById(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((candidate) => candidate.id === id);
  if (!role) throw new Error(`Unknown role ${id}`);
  return role;
}

/**
 * Marks the earner's chosen reveal on a lifeline and returns the truthful
 * text. Three reveals are implemented:
 *
 * - agenda: what the role really wants this season (its assigned agenda);
 * - private_fact: something it has not told anyone;
 * - trust_order: the role's outgoing trust order, names only, no numbers.
 *
 * The "what would make it back the other side" reveal names an active trust
 * trigger. The brief does not say whether it shows one trigger or all, or
 * which one, so the engine refuses it until Q8 is answered.
 */
export function chooseLifelineReveal(
  state: GameState,
  lifelineId: string,
  actor: RoleId,
  revealType: LifelineRevealType,
  roles: readonly Role[],
  batch: BatchConfig,
): LifelineRevealResult {
  const index = state.lifelines.findIndex(
    (lifeline) => lifeline.id === lifelineId,
  );
  if (index < 0) throw new Error(`Unknown lifeline ${lifelineId}`);

  const lifeline = state.lifelines[index]!;
  if (lifeline.earner !== actor) {
    throw new Error(`${actor} did not earn lifeline ${lifelineId}`);
  }
  if (lifeline.revealChoice) {
    throw new Error(
      `Lifeline ${lifelineId} already revealed ${lifeline.revealChoice}`,
    );
  }
  if (revealType === "back_other_side") {
    throw new Error(
      "The back-the-other-side reveal is pending Q8: one trigger or all is not defined",
    );
  }

  const target = roleById(roles, lifeline.target);
  let reveal: LifelineReveal;

  if (revealType === "agenda") {
    const agendaId = batch.agendas[target.id];
    const agenda = target.private.agendas.find(
      (candidate) => candidate.id === agendaId,
    );
    if (!agenda) {
      throw new Error(`Role ${target.id} has no assigned agenda ${agendaId}`);
    }
    reveal = {
      type: revealType,
      label: `What the ${target.name} really wants this season`,
      text: agenda.text,
      agendaId: agenda.id,
    };
  } else if (revealType === "private_fact") {
    reveal = {
      type: revealType,
      label: `Something the ${target.name} has not told anyone`,
      text: target.private.fact,
    };
  } else {
    const trustOrder = ROLE_IDS.filter(
      (roleId) => roleId !== target.id,
    ).sort((a, b) => {
      const difference =
        getTrust(state.trust, target.id, b) -
        getTrust(state.trust, target.id, a);
      if (difference !== 0) return difference;
      return ROLE_IDS.indexOf(a) - ROLE_IDS.indexOf(b);
    });

    reveal = {
      type: revealType,
      label: `Who the ${target.name} trusts most`,
      text: trustOrder
        .map((roleId) => roleById(roles, roleId).name)
        .join(", "),
      trustOrder,
    };
  }

  const updated: LifelineOpening = {
    ...lifeline,
    revealChoice: revealType,
  };
  const lifelines = state.lifelines.map((candidate, candidateIndex) =>
    candidateIndex === index ? updated : candidate,
  );

  return {
    state: { ...state, lifelines },
    reveal,
    event: {
      type: "lifeline_reveal_chosen",
      actor,
      payload: {
        lifelineId,
        target: lifeline.target,
        reveal: revealType,
        ...(reveal.agendaId ? { agendaId: reveal.agendaId } : {}),
        ...(reveal.trustOrder ? { trustOrder: reveal.trustOrder } : {}),
      },
    },
  };
}
