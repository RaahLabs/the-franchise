import { applyMeterEffects, bandOf } from "./bands";
import { spendBandwidth } from "./bandwidth";
import type { TrustChange } from "./delayed";
import type { NewEngineEvent } from "./events";
import { recordTriggerSatisfactions } from "./lifelines";
import { dueSituation } from "./situations";
import { adjustTrust } from "./trust";
import type {
  Band,
  BatchConfig,
  Card,
  CardAddon,
  CardOption,
  CardReply,
  CardTrustDelta,
  GameState,
  MeterChange,
  MeterId,
  PendingEffect,
  PendingTrustDelta,
  Role,
  RoleId,
  SystemConfig,
  TrustMatrix,
} from "./types";

export const MAX_ADDONS = 2;

export interface ResolveContext {
  batch: BatchConfig;
  roles: readonly Role[];
  config: SystemConfig;
  /**
   * Option gating (`requires`) is not defined yet (open question L3). Supply
   * a resolver when the gating language is agreed; without one, any non-null
   * requirement fails loudly instead of being silently ignored.
   */
  requirementMet?: (requires: string) => boolean;
}

export interface OutcomeResult {
  optionId: string;
  meter: MeterId;
  band: Band;
  text?: string;
}

export interface ResolveOptionResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  trustChanges: TrustChange[];
  outcome?: OutcomeResult;
  replies: CardReply[];
  logTags: Record<string, string>;
}

interface Working {
  meters: GameState["meters"];
  trust: TrustMatrix;
  changes: MeterChange[];
  trustChanges: TrustChange[];
  events: NewEngineEvent[];
}

function roleRef(ref: RoleId | "chair", chair: RoleId): RoleId {
  return ref === "chair" ? chair : ref;
}

function applyMeterBlock(
  working: Working,
  effects: CardOption["effects"],
  config: SystemConfig,
  source: string,
): void {
  const applied = applyMeterEffects(working.meters, effects, config);
  working.meters = applied.meters;
  working.changes.push(...applied.changes);
  for (const change of applied.changes) {
    working.events.push({
      type: "meter_changed",
      actor: "system",
      payload: {
        meter: change.meter,
        before: change.before,
        delta: change.delta,
        after: change.after,
        source,
      },
    });
  }
}

function applyTrustBlock(
  working: Working,
  deltas: readonly CardTrustDelta[] | undefined,
  chair: RoleId,
  config: SystemConfig,
  source: string,
): void {
  for (const delta of deltas ?? []) {
    const from = roleRef(delta.from, chair);
    const to = roleRef(delta.to, chair);
    if (from === to) continue;

    const result = adjustTrust(working.trust, from, to, delta.delta, config);
    working.trust = result.matrix;
    working.trustChanges.push({
      from,
      to,
      requested: delta.delta,
      applied: result.appliedDelta,
      value: result.cell.value,
    });
    working.events.push({
      type: "trust_changed",
      actor: chair,
      payload: {
        from,
        to,
        requested: delta.delta,
        applied: result.appliedDelta,
        value: result.cell.value,
        source,
      },
    });
  }
}

function checkRequirement(
  requires: string | null | undefined,
  context: ResolveContext,
  label: string,
): void {
  if (requires === undefined || requires === null || requires === "") return;
  if (!context.requirementMet) {
    throw new Error(
      `${label} requires "${requires}", but requirement gating is not resolved (open question L3)`,
    );
  }
  if (!context.requirementMet(requires)) {
    throw new Error(`${label} is not available: requirement "${requires}" is not met`);
  }
}

function scheduleDelayed(
  option: CardOption,
  card: Card,
  chair: RoleId,
  pending: PendingEffect[],
  events: NewEngineEvent[],
): void {
  for (const [index, delayed] of (option.delayed ?? []).entries()) {
    const due = dueSituation(card.id, delayed.after);
    const id = `D${card.id}-${option.id}-${index + 1}`;
    const trust: PendingTrustDelta[] = (delayed.trust ?? [])
      .map((delta) => ({
        from: roleRef(delta.from, chair),
        to: roleRef(delta.to, chair),
        delta: delta.delta,
      }))
      .filter((delta) => delta.from !== delta.to);

    pending.push({
      id,
      dueSituation: due,
      sourceCard: card.id,
      effects: { ...delayed.effects },
      ...(trust.length > 0 ? { trust } : {}),
      ...(delayed.note ? { note: delayed.note } : {}),
    });

    events.push({
      type: "effect_scheduled",
      actor: chair,
      payload: {
        pendingId: id,
        dueSituation: due,
        sourceCard: card.id,
        optionId: option.id,
      },
    });
  }
}

/**
 * Resolves the chair's option for the current card. Pipeline order is the
 * provisional order in docs/decisions.md (pending Q6):
 *
 * 1. validate and pay bandwidth
 * 2. option immediate effects
 * 3. add-on immediate effects, in listed order
 * 4. trust deltas, capped per cell per phase
 * 5. schedule delayed effects
 * 6. record satisfied trust triggers and open lifelines
 * 7. read the outcome band and prose
 *
 * The state is never mutated. Advancing the situation is a separate step.
 */
export function resolveCardOption(
  state: GameState,
  card: Card,
  optionId: string,
  addonIds: readonly string[],
  context: ResolveContext,
): ResolveOptionResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot resolve a card while the game is ${state.status}`);
  }
  if (state.situation !== card.id) {
    throw new Error(
      `Card ${card.id} is not the current situation (${state.situation})`,
    );
  }
  if (state.phase !== card.phase) {
    throw new Error(
      `Card ${card.id} is phase ${card.phase}, but the game is phase ${state.phase}`,
    );
  }
  if (state.resolvedCards.includes(card.id)) {
    throw new Error(`Card ${card.id} has already been resolved`);
  }

  const option = card.options.find((candidate) => candidate.id === optionId);
  if (!option) throw new Error(`Card ${card.id} has no option ${optionId}`);

  if (addonIds.length > MAX_ADDONS) {
    throw new Error(`An option can take at most ${MAX_ADDONS} add-ons`);
  }
  if (new Set(addonIds).size !== addonIds.length) {
    throw new Error("Add-ons cannot be selected twice");
  }

  const addons: CardAddon[] = addonIds.map((id) => {
    const addon = (card.addons ?? []).find((candidate) => candidate.id === id);
    if (!addon) throw new Error(`Card ${card.id} has no add-on ${id}`);
    return addon;
  });

  checkRequirement(option.requires, context, `Option ${option.id}`);
  for (const addon of addons) {
    checkRequirement(addon.requires, context, `Add-on ${addon.id}`);
  }

  const cost =
    option.bandwidthCost + addons.reduce((sum, addon) => sum + addon.cost, 0);
  let nextState = state;
  const events: NewEngineEvent[] = [];

  if (cost > 0) {
    const paid = spendBandwidth(state, state.chair, cost, `option:${card.id}/${option.id}`);
    nextState = paid.state;
    events.push(paid.event);
  }

  const working: Working = {
    meters: nextState.meters,
    trust: nextState.trust,
    changes: [],
    trustChanges: [],
    events,
  };

  applyMeterBlock(working, option.effects, context.config, `${card.id}/${option.id}`);
  for (const addon of addons) {
    applyMeterBlock(working, addon.effects, context.config, `${card.id}/${addon.id}`);
  }

  applyTrustBlock(working, option.trust, state.chair, context.config, `${card.id}/${option.id}`);
  for (const addon of addons) {
    applyTrustBlock(
      working,
      addon.trust,
      state.chair,
      context.config,
      `${card.id}/${addon.id}`,
    );
  }

  const pendingEffects = [...nextState.pendingEffects];
  scheduleDelayed(option, card, state.chair, pendingEffects, working.events);

  const logTags = card.logTags?.[option.id] ?? {};
  working.events.unshift({
    type: "option_selected",
    actor: state.chair,
    payload: {
      cardId: card.id,
      optionId: option.id,
      addonIds: [...addonIds],
      bandwidthCost: cost,
      route: option.route ?? null,
      logTags,
    },
  });

  const afterEffects: GameState = {
    ...nextState,
    meters: working.meters,
    trust: working.trust,
    pendingEffects,
    resolvedCards: [...nextState.resolvedCards, card.id],
    cardChoices: [
      ...nextState.cardChoices,
      { cardId: card.id, optionId: option.id, addonIds: [...addonIds] },
    ],
  };

  const satisfies = [
    ...(option.satisfies ?? []),
    ...addons.flatMap((addon) => addon.satisfies ?? []),
  ];
  const triggerResult = recordTriggerSatisfactions(
    afterEffects,
    state.chair,
    satisfies,
    context.batch,
    context.roles,
  );

  let outcome: OutcomeResult | undefined;
  if (option.outcomeMeter) {
    const band = bandOf(
      triggerResult.state.meters[option.outcomeMeter],
      context.config.bands,
    );
    const text = card.outcomes?.[option.id]?.[band];
    outcome = {
      optionId: option.id,
      meter: option.outcomeMeter,
      band,
      ...(text ? { text } : {}),
    };
    // The event is appended after trigger events so the order stays stable.
    triggerResult.events.push({
      type: "outcome_resolved",
      actor: "system",
      payload: {
        cardId: card.id,
        optionId: option.id,
        meter: outcome.meter,
        band: outcome.band,
        ...(text ? { text } : {}),
      },
    });
  }

  return {
    state: triggerResult.state,
    events: [...working.events, ...triggerResult.events],
    changes: working.changes,
    trustChanges: working.trustChanges,
    ...(outcome ? { outcome } : {}),
    replies: (card.replies ?? []).filter((reply) => reply.toOption === option.id),
    logTags,
  };
}

export interface ResolveReplyResult {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  trustChanges: TrustChange[];
  tag?: string;
}

/**
 * Applies one role's reply to an option that has already been resolved.
 * Reply effects use the same meter and trust pipeline as option effects.
 */
export function resolveCardReply(
  state: GameState,
  card: Card,
  optionId: string,
  role: RoleId,
  choiceId: string,
  config: SystemConfig,
): ResolveReplyResult {
  if (!state.resolvedCards.includes(card.id)) {
    throw new Error(`Card ${card.id} has not been resolved yet`);
  }
  if (state.situation !== card.id) {
    throw new Error(
      `Card ${card.id} is not the current situation (${state.situation})`,
    );
  }
  const choiceRecord = state.cardChoices.find(
    (candidate) => candidate.cardId === card.id,
  );
  if (!choiceRecord) {
    throw new Error(`Card ${card.id} has no recorded option choice`);
  }
  if (choiceRecord.optionId !== optionId) {
    throw new Error(
      `Card ${card.id} chose option ${choiceRecord.optionId}, not ${optionId}`,
    );
  }
  if (state.replyChoices.some((record) => record.cardId === card.id && record.role === role)) {
    throw new Error(`${role} has already replied to ${card.id}`);
  }

  const reply = (card.replies ?? []).find(
    (candidate) => candidate.toOption === optionId && candidate.role === role,
  );
  if (!reply) {
    throw new Error(`Card ${card.id} has no ${role} reply to option ${optionId}`);
  }

  const choice = reply.choices.find((candidate) => candidate.id === choiceId);
  if (!choice) {
    throw new Error(`Reply ${reply.role} has no choice ${choiceId}`);
  }

  const working: Working = {
    meters: state.meters,
    trust: state.trust,
    changes: [],
    trustChanges: [],
    events: [],
  };

  applyMeterBlock(working, choice.effects, config, `${card.id}/${optionId}/reply:${role}/${choiceId}`);
  applyTrustBlock(
    working,
    choice.trust,
    state.chair,
    config,
    `${card.id}/${optionId}/reply:${role}/${choiceId}`,
  );

  working.events.unshift({
    type: "reply_chosen",
    actor: role,
    payload: {
      cardId: card.id,
      optionId,
      role,
      choiceId,
      tag: choice.tag ?? null,
    },
  });

  return {
    state: {
      ...state,
      meters: working.meters,
      trust: working.trust,
      replyChoices: [
        ...state.replyChoices,
        { cardId: card.id, role, choiceId },
      ],
    },
    events: working.events,
    changes: working.changes,
    trustChanges: working.trustChanges,
    ...(choice.tag ? { tag: choice.tag } : {}),
  };
}
