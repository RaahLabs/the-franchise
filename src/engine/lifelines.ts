import {
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type LifelineOpening,
  type MeterChange,
  type RewardGrant,
  type Role,
  type RoleId,
  type SystemConfig,
  type TriggerProgress,
} from "./types";
import type { NewEngineEvent } from "./events";
import { applyMeterEffects } from "./bands";
import { dueSituation } from "./situations";
import { adjustTrust, getTrust } from "./trust";
import type { TrustChange } from "./delayed";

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
  triggerId?: string;
  /** The three highest-trust roles, in order, for the trust-order reveal. */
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

function roleById(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((candidate) => candidate.id === id);
  if (!role) throw new Error(`Unknown role ${id}`);
  return role;
}

interface RewardResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  trustChanges: TrustChange[];
}

/**
 * Applies the target role's non-information lifeline reward to the earner.
 * Deferred rewards are stored as grants and consumed by the matching action.
 */
function applyLifelineReward(
  state: GameState,
  target: RoleId,
  earner: RoleId,
  config: SystemConfig,
): RewardResult {
  let next = state;
  const events: NewEngineEvent[] = [];
  const changes: MeterChange[] = [];
  const trustChanges: TrustChange[] = [];

  const applyMeters = (effects: Partial<GameState["meters"]>, source: string) => {
    const applied = applyMeterEffects(next.meters, effects, config);
    next = { ...next, meters: applied.meters };
    changes.push(...applied.changes);
    for (const change of applied.changes) {
      events.push({
        type: "meter_changed",
        actor: earner,
        payload: {
          meter: change.meter,
          before: change.before,
          delta: change.delta,
          after: change.after,
          source,
        },
      });
    }
  };

  const applyTrust = (from: RoleId, to: RoleId, delta: number) => {
    if (from === to) return;
    const result = adjustTrust(next.trust, from, to, delta, config);
    next = { ...next, trust: result.matrix };
    trustChanges.push({
      from,
      to,
      requested: delta,
      applied: result.appliedDelta,
      value: result.cell.value,
    });
    events.push({
      type: "trust_changed",
      actor: earner,
      payload: {
        from,
        to,
        requested: delta,
        applied: result.appliedDelta,
        value: result.cell.value,
        source: `lifeline:${target}`,
      },
    });
  };

  const addGrant = (grant: Omit<RewardGrant, "id" | "earner" | "used">) => {
    const full: RewardGrant = {
      id: `R${next.rewardGrants.length + 1}`,
      earner,
      used: false,
      ...grant,
    };
    next = { ...next, rewardGrants: [...next.rewardGrants, full] };
    events.push({
      type: "reward_granted",
      actor: earner,
      payload: {
        rewardId: full.id,
        kind: full.kind,
        amount: full.amount,
        ...(full.phase !== undefined ? { phase: full.phase } : {}),
        ...(full.expiresSituation
          ? { expiresSituation: full.expiresSituation }
          : {}),
      },
    });
  };

  switch (target) {
    case "owner":
      addGrant({ kind: "auto_topup", amount: 1, expiresSituation: "S18" });
      applyTrust("owner", earner, 5);
      break;
    case "gm":
      addGrant({ kind: "bandwidth_bonus", amount: 2, phase: next.phase + 1 });
      break;
    case "coach":
      addGrant({
        kind: "free_intel",
        amount: 2,
        expiresSituation: dueSituation(next.situation, 3),
      });
      break;
    case "star":
      if (earner === "young") {
        applyMeters({ young_selection_odds: 4 }, "lifeline:star");
        applyTrust("star", "young", 4);
      } else {
        applyMeters({ cohesion: 3 }, "lifeline:star");
        applyTrust("star", earner, 5);
      }
      break;
    case "young":
      applyMeters({ cohesion: 2 }, "lifeline:young");
      applyTrust("young", earner, 4);
      break;
    case "sponsor":
      applyMeters({ sponsor_relationship: 4 }, "lifeline:sponsor");
      applyTrust("sponsor", earner, 4);
      break;
  }

  return { state: next, events, changes, trustChanges };
}

export interface LifelineRevealResult {
  state: GameState;
  reveal: LifelineReveal;
  event: NewEngineEvent;
  events: NewEngineEvent[];
  changes: MeterChange[];
  trustChanges: TrustChange[];
}

/**
 * Marks the earner's chosen reveal on a lifeline, applies the target role's
 * reward, and returns the truthful text.
 *
 * Reveal 3 names the first active trigger in the role's own pool order.
 * Reveal 4 shows the role's three highest-trust cells, names only; ties break
 * in role order Owner, GM, Coach, Star, Young, Sponsor.
 */
export function chooseLifelineReveal(
  state: GameState,
  lifelineId: string,
  actor: RoleId,
  revealType: LifelineRevealType,
  roles: readonly Role[],
  batch: BatchConfig,
  config: SystemConfig,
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

  const target = roleById(roles, lifeline.target);
  let reveal: LifelineReveal;
  // D43.2: the reveal is always the target speaking to the earner.
  const voice = (content: string) => `The ${target.name} tells you: ${content}`;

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
      text: voice(agenda.text),
      agendaId: agenda.id,
    };
  } else if (revealType === "private_fact") {
    reveal = {
      type: revealType,
      label: `Something the ${target.name} has not told anyone`,
      text: voice(target.private.fact),
    };
  } else if (revealType === "back_other_side") {
    const active = batch.activeTrustTriggers[target.id] ?? [];
    const first = target.trustTriggers.find((trigger) =>
      active.includes(trigger.id),
    );
    if (!first) {
      throw new Error(`Role ${target.id} has no active trust trigger`);
    }
    reveal = {
      type: revealType,
      label: `What would make the ${target.name} back the other side`,
      text: voice(first.tell),
      triggerId: first.id,
    };
  } else {
    const trustOrder = ROLE_IDS.filter(
      (roleId) => roleId !== target.id,
    )
      .sort((a, b) => {
        const difference =
          getTrust(state.trust, target.id, b) -
          getTrust(state.trust, target.id, a);
        if (difference !== 0) return difference;
        return ROLE_IDS.indexOf(a) - ROLE_IDS.indexOf(b);
      })
      .slice(0, 3);

    const names = trustOrder.map((roleId) => roleById(roles, roleId).name);
    reveal = {
      type: revealType,
      label: `Who the ${target.name} trusts most`,
      text: voice(
        target.private.trustOrderTemplate
          .replace("[A]", names[0] ?? "")
          .replace("[B]", names[1] ?? "")
          .replace("[C]", names[2] ?? ""),
      ),
      trustOrder,
    };
  }

  const reward = applyLifelineReward(
    state,
    lifeline.target,
    actor,
    config,
  );

  const updated: LifelineOpening = {
    ...lifeline,
    revealChoice: revealType,
    rewardApplied: true,
  };
  const lifelines = reward.state.lifelines.map((candidate, candidateIndex) =>
    candidateIndex === index ? updated : candidate,
  );

  const revealEvent: NewEngineEvent = {
    type: "lifeline_reveal_chosen",
    actor,
    payload: {
      lifelineId,
      target: lifeline.target,
      reveal: revealType,
      ...(reveal.agendaId ? { agendaId: reveal.agendaId } : {}),
      ...(reveal.triggerId ? { triggerId: reveal.triggerId } : {}),
      ...(reveal.trustOrder ? { trustOrder: reveal.trustOrder } : {}),
    },
  };

  return {
    state: { ...reward.state, lifelines },
    reveal,
    event: revealEvent,
    events: [revealEvent, ...reward.events],
    changes: reward.changes,
    trustChanges: reward.trustChanges,
  };
}
