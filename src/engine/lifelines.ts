import type {
  BatchConfig,
  GameState,
  LifelineOpening,
  Role,
  RoleId,
  TriggerProgress,
} from "./types";
import type { NewEngineEvent } from "./events";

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
