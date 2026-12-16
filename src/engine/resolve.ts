import { bandOf } from "./bands";
import { chairSituationCap, spendBandwidth } from "./bandwidth";
import type { TrustChange } from "./delayed";
import type { NewEngineEvent } from "./events";
import { applyMeterBundle, applySetupDelta, applyTrustBundle } from "./effects";
import { recordTriggerSatisfactions } from "./lifelines";
import { buildLeverLocks } from "./levers";
import { meetsRequirement, topUpProfitCost, walkAwayStrength } from "./auction";
import { recordSamples } from "./sampling";
import { scenarioValue } from "./scenario";
import { dueSituation } from "./situations";
import { adjustTrust, getTrust, setTrust } from "./trust";
import {
  breakCommitmentsByContent,
  checkPromiseTagBreaks,
  checkPublicOpposition,
  createCommitment,
} from "./commitments";
import {
  ROLE_IDS,
  type BatchConfig,
  type Card,
  type CardAddon,
  type CardDelayedEffect,
  type CardDelegateChoice,
  type CardOption,
  type CardReply,
  type CardReplyChoice,
  type CardTrustDelta,
  type CardTrustSet,
  type Face,
  type GameState,
  type MeterChange,
  type MeterId,
  type PendingEffect,
  type PendingTrustDelta,
  type Role,
  type RoleId,
  type StarLoad,
  type SystemConfig,
} from "./types";

export const MAX_ADDONS = 2;

export interface ResolveContext {
  batch: BatchConfig;
  roles: readonly Role[];
  config: SystemConfig;
  /**
   * Optional override for the small closed requirement language. Without it,
   * purse gates and the top-up state are evaluated from the live state.
   */
  requirementMet?: (requires: string) => boolean;
}

export interface OutcomeResult {
  optionId: string;
  meter?: MeterId;
  band: string;
  /** Hidden batch parameter used to pick the outcome, if any. */
  scenario?: string;
  /** State flag used to pick the outcome, if any. */
  flag?: string;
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
  trust: GameState["trust"];
  changes: MeterChange[];
  trustChanges: TrustChange[];
  events: NewEngineEvent[];
}

function loadForFitness(fitness: number): StarLoad {
  if (fitness >= 60) return "full";
  if (fitness >= 45) return "managed";
  return "rested";
}

/**
 * The role that actually resolves the current card. S14 is the only recusal:
 * when the Sponsor chairs phase 5, the GM decides that card.
 */
export function cardActor(state: GameState): RoleId {
  if (state.situation === "S14" && state.flags.s14_decider) {
    const decider = state.flags.s14_decider;
    if (decider === "gm") return "gm";
  }
  return state.chair;
}

function trustCell(
  state: GameState,
  from: CardTrustDelta["from"],
  to: CardTrustDelta["to"],
  chair: RoleId,
  target?: RoleId,
): number {
  const resolve = (ref: CardTrustDelta["from"]): RoleId => {
    if (ref === "chair") return chair;
    if (ref === "target") {
      if (!target) throw new Error('Trust gate uses "target" but no target was picked');
      return target;
    }
    return ref;
  };
  return getTrust(state.trust, resolve(from), resolve(to));
}

/** Options hidden by a trust gate or a state flag never reach the menu. */
export function optionAvailable(
  option: CardOption,
  state: GameState,
  chair: RoleId,
  target?: RoleId,
): boolean {
  if (option.requiresTrust) {
    const value = trustCell(
      state,
      option.requiresTrust.from,
      option.requiresTrust.to,
      chair,
      target,
    );
    if (
      option.requiresTrust.atLeast !== undefined &&
      value < option.requiresTrust.atLeast
    ) {
      return false;
    }
    if (
      option.requiresTrust.below !== undefined &&
      value >= option.requiresTrust.below
    ) {
      return false;
    }
  }
  if (option.requiresFlag) {
    const value = state.flags[option.requiresFlag.flag];
    const expected = option.requiresFlag.equals ?? true;
    if (value !== expected) return false;
  }
  return true;
}

function trustRequirementMet(
  requirement: NonNullable<CardDelegateChoice["requiresTrust"]>,
  state: GameState,
  chair: RoleId,
  target?: RoleId,
): boolean {
  const value = trustCell(state, requirement.from, requirement.to, chair, target);
  if (requirement.atLeast !== undefined && value < requirement.atLeast) {
    return false;
  }
  if (requirement.below !== undefined && value >= requirement.below) {
    return false;
  }
  return true;
}

export function delegateChoiceAvailable(
  choice: CardDelegateChoice,
  state: GameState,
  chair: RoleId,
  target?: RoleId,
): boolean {
  if (
    choice.requiresTrust &&
    !trustRequirementMet(choice.requiresTrust, state, chair, target)
  ) {
    return false;
  }
  return true;
}

export function replyChoiceAvailable(
  choice: CardReplyChoice,
  state: GameState,
  chair: RoleId,
  target?: RoleId,
): boolean {
  if (
    choice.requiresTrust &&
    !trustRequirementMet(choice.requiresTrust, state, chair, target)
  ) {
    return false;
  }
  if (
    choice.requiresOneOffCostsAbove !== undefined &&
    state.oneOffCosts <= choice.requiresOneOffCostsAbove
  ) {
    return false;
  }
  if (choice.requiresFlag) {
    const value = state.flags[choice.requiresFlag.flag];
    const expected = choice.requiresFlag.equals ?? true;
    if (value !== expected) return false;
  }
  return true;
}

/**
 * Card variants can suppress all Strength effects (Out paths) or scale one
 * meter's losses (S13 Bubble, S9 exit notice). The transform happens per
 * source block before the bundle is summed so rounding still happens once.
 */
export function variantBlock(
  block: Partial<GameState["meters"]>,
  card: Card,
): Partial<GameState["meters"]> {
  const rules = card.variantRules;
  if (!rules) return block;
  const next: Partial<GameState["meters"]> = { ...block };
  if (rules.ignoreStrength) delete next.team_strength;
  if (
    rules.cohesionNegativeMultiplier !== undefined &&
    (next.cohesion ?? 0) < 0
  ) {
    next.cohesion = (next.cohesion ?? 0) * rules.cohesionNegativeMultiplier;
  }
  if (
    rules.sponsorRelationshipMultiplier !== undefined &&
    next.sponsor_relationship !== undefined
  ) {
    next.sponsor_relationship =
      next.sponsor_relationship * rules.sponsorRelationshipMultiplier;
  }
  return next;
}

function resolveOptionTrust(
  option: CardOption,
  chair: RoleId,
  target: RoleId | undefined,
  config: SystemConfig,
): CardTrustDelta[] {
  const deltas: CardTrustDelta[] = [
    ...(option.trust ?? []),
    ...(option.target?.trust ?? []),
  ];
  if (option.target?.blamePushed && target && target !== chair) {
    deltas.push({
      from: target,
      to: chair,
      delta: config.trust.deltas.blamePushed,
    });
  }
  if (option.target?.othersTrust && target) {
    for (const role of ROLE_IDS) {
      if (role === chair || role === target) continue;
      for (const delta of option.target.othersTrust) {
        deltas.push({
          from: delta.from === "target" ? role : delta.from,
          to: delta.to === "target" ? role : delta.to,
          delta: delta.delta,
        });
      }
    }
  }
  return deltas;
}

function trustApplies(
  delta: CardTrustDelta,
  load: StarLoad,
  face: Face,
): boolean {
  if (delta.whenLoad !== undefined && delta.whenLoad !== load) return false;
  if (delta.whenLoadNot !== undefined && delta.whenLoadNot === load) return false;
  if (delta.whenFace !== undefined && delta.whenFace !== face) return false;
  return true;
}

/**
 * The A6 team net score: gains minus costs summed over the same four corners
 * the scorecard uses. Trust changes count towards People. This is only used
 * for the `role_first` / `team_first` log tag, never to change a meter.
 */
function teamNetScore(option: CardOption): number {
  const effects = option.effects;
  const trophy = effects.team_strength ?? 0;
  const revenue =
    (effects.star_brand ?? 0) +
    (effects.new_era_brand ?? 0) +
    (effects.fan_sentiment ?? 0) +
    (effects.sponsor_relationship ?? 0) -
    (effects.media_heat ?? 0);
  const runway =
    (effects.new_era_brand ?? 0) +
    (effects.young_selection_odds ?? 0) +
    (effects.cohesion ?? 0);
  const people = (option.trust ?? []).reduce(
    (sum, delta) => sum + delta.delta,
    0,
  );
  return trophy + revenue + runway + people;
}

function goalTagFor(
  option: CardOption,
  card: Card,
  chair: RoleId,
): "role_first" | "team_first" {
  if (!(option.serves ?? []).includes(chair)) return "team_first";
  const score = teamNetScore(option);
  const higher = card.options.some(
    (candidate) =>
      candidate.id !== option.id && teamNetScore(candidate) > score,
  );
  return higher ? "role_first" : "team_first";
}

function checkRequirement(
  requires: string | null | undefined,
  state: GameState,
  context: ResolveContext,
  label: string,
): void {
  if (requires === undefined || requires === null || requires === "") return;
  const met = context.requirementMet
    ? context.requirementMet(requires)
    : meetsRequirement(state, requires, context.config);
  if (!met) {
    throw new Error(`${label} is not available: requirement "${requires}" is not met`);
  }
}

function matchesWhen(
  delayed: NonNullable<CardOption["delayed"]>[number],
  batch: BatchConfig,
): boolean {
  if (!delayed.when) return true;
  return scenarioValue(batch, delayed.when.scenario) === delayed.when.equals;
}

function matchesConditional(
  branch: NonNullable<CardOption["conditional"]>[number],
  batch: BatchConfig,
  state: GameState,
): boolean {
  if (branch.when) {
    if (scenarioValue(batch, branch.when.scenario) !== branch.when.equals) {
      return false;
    }
  }
  if (branch.whenFlag) {
    const value = state.flags[branch.whenFlag.flag];
    const expected = branch.whenFlag.equals ?? true;
    if (value !== expected) return false;
  }
  return true;
}

function scheduleDelayed(
  option: CardOption,
  card: Card,
  chair: RoleId,
  load: StarLoad,
  face: Face,
  batch: BatchConfig,
  pending: PendingEffect[],
  events: NewEngineEvent[],
  active: boolean,
  target?: RoleId,
  extraDelayed: readonly CardDelayedEffect[] = [],
  idTag = "",
): void {
  if (!active) return;

  const delayedEffects = [...(option.delayed ?? []), ...extraDelayed];
  for (const [index, delayed] of delayedEffects.entries()) {
    if (!matchesWhen(delayed, batch)) continue;
    const due = dueSituation(card.id, delayed.after);
    const id = `D${card.id}-${option.id}${idTag}-${index + 1}`;
    const resolveRef = (ref: CardTrustDelta["from"]): RoleId => {
      if (ref === "chair") return chair;
      if (ref === "target") {
        if (!target) {
          throw new Error(`Delayed trust uses "target" without a target on ${card.id}/${option.id}`);
        }
        return target;
      }
      return ref;
    };
    const trust: PendingTrustDelta[] = (delayed.trust ?? [])
      .filter((delta) => trustApplies(delta, load, face))
      .map((delta) => ({
        from: resolveRef(delta.from),
        to: resolveRef(delta.to),
        delta: delta.delta,
      }))
      .filter((delta) => delta.from !== delta.to);

    pending.push({
      id,
      dueSituation: due,
      sourceCard: card.id,
      effects: variantBlock({ ...delayed.effects }, card),
      ...(trust.length > 0 ? { trust } : {}),
      ...(delayed.oneOffCost !== undefined
        ? { oneOffCost: delayed.oneOffCost }
        : {}),
      ...(delayed.note ? { note: delayed.note } : {}),
      ...(delayed.whenState ? { whenState: delayed.whenState } : {}),
      ...(delayed.discovery ? { discovery: delayed.discovery } : {}),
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
 * Resolves the chair's option for the current card under the pitstop-3
 * pipeline. The state is never mutated. Advancing the situation is separate.
 */
export function resolveCardOption(
  state: GameState,
  card: Card,
  optionId: string,
  addonIds: readonly string[],
  context: ResolveContext,
  targetRoleId?: RoleId,
  delegateChoiceId?: string,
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
  if (!optionAvailable(option, state, cardActor(state), targetRoleId)) {
    throw new Error(`Option ${optionId} is not available to this chair`);
  }

  const target = option.target;
  let pickedTarget: RoleId | undefined;
  if (target) {
    if (!targetRoleId) {
      throw new Error(`Option ${option.id} needs a ${target.label}`);
    }
    if (!target.allowed.includes(targetRoleId)) {
      throw new Error(
        `Option ${option.id} cannot name ${targetRoleId} as ${target.label}`,
      );
    }
    if (target.excludeChair !== false && targetRoleId === cardActor(state)) {
      throw new Error(`The chair cannot be the ${target.label}`);
    }
    pickedTarget = targetRoleId;
  } else if (targetRoleId !== undefined) {
    throw new Error(`Option ${option.id} has no target sub-menu`);
  }

  const delegate = option.delegate;
  let pickedDelegate: NonNullable<typeof delegate>["choices"][number] | undefined;
  if (delegate) {
    if (!delegateChoiceId) {
      throw new Error(`Option ${option.id} needs the ${delegate.label}`);
    }
    pickedDelegate = delegate.choices.find(
      (choice) => choice.id === delegateChoiceId,
    );
    if (!pickedDelegate) {
      throw new Error(
        `Option ${option.id} has no delegate choice ${delegateChoiceId}`,
      );
    }
    if (
      !delegateChoiceAvailable(
        pickedDelegate,
        state,
        cardActor(state),
        pickedTarget,
      )
    ) {
      throw new Error(
        `Delegate choice ${delegateChoiceId} is not available to ${delegate.role}`,
      );
    }
  } else if (delegateChoiceId !== undefined) {
    throw new Error(`Option ${option.id} has no delegate sub-menu`);
  }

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

  checkRequirement(option.requires, state, context, `Option ${option.id}`);
  for (const addon of addons) {
    checkRequirement(addon.requires, state, context, `Add-on ${addon.id}`);
    if (addon.excludesOptions?.includes(option.id)) {
      throw new Error(
        `Add-on ${addon.id} cannot be taken with option ${option.id}`,
      );
    }
    if (
      addon.excludesPromise &&
      state.commitments.some(
        (commitment) =>
          commitment.contentId === addon.excludesPromise &&
          commitment.status === "open",
      )
    ) {
      throw new Error(
        `Add-on ${addon.id} cannot be taken while promise ${addon.excludesPromise} is open`,
      );
    }
  }

  let freeAddons = option.freeAddons ?? 0;
  let addonCost = 0;
  for (const addon of addons) {
    if (freeAddons > 0) freeAddons -= 1;
    else addonCost += addon.cost;
  }
  const cost = option.bandwidthCost + addonCost;
  const cap = chairSituationCap(state, context.config);
  if (cost > cap) {
    throw new Error(
      `Option ${option.id} plus add-ons costs ${cost} bandwidth in ${state.situation}, above the ${cap}-bandwidth cap`,
    );
  }

  let nextState = state;
  const events: NewEngineEvent[] = [];
  const logTags = {
    ...(card.logTags?.[option.id] ?? {}),
    ...(option.logTags ?? {}),
    ...(target?.logTag ? { target: target.logTag } : {}),
    ...Object.assign({}, ...addons.map((addon) => addon.logTags ?? {})),
    ...(pickedDelegate?.logTags ?? {}),
  };
  if (pickedTarget && target?.logTag) {
    logTags[target.logTag] = pickedTarget;
  }
  if (pickedDelegate?.tag) {
    logTags.delegate = pickedDelegate.tag;
  }

  events.push({
    type: "option_selected",
    actor: cardActor(state),
    payload: {
      cardId: card.id,
      optionId: option.id,
      addonIds: [...addonIds],
      bandwidthCost: cost,
      freeAddons: (option.freeAddons ?? 0) > 0,
      route: option.route ?? null,
      ...(pickedTarget ? { target: pickedTarget } : {}),
      ...(pickedDelegate && delegate
        ? {
            delegateRole: delegate.role,
            delegateChoiceId: pickedDelegate.id,
            delegateLabel: pickedDelegate.label,
          }
        : {}),
      logTags,
    },
  });

  events.push({
    type: "goal_tagged",
    actor: cardActor(state),
    payload: {
      cardId: card.id,
      optionId: option.id,
      tag: goalTagFor(option, card, cardActor(state)),
      serves: option.serves ?? [],
    },
  });

  if (cost > 0) {
    const paid = spendBandwidth(
      state,
      cardActor(state),
      cost,
      `option:${card.id}/${option.id}`,
    );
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

  // One-off spend setup at S1. It is applied as printed, before the option
  // bundle and outside the dial and spiral.
  let spend = nextState.spend;
  let spendApplied = nextState.spendApplied;
  if (option.spend) {
    spend = option.spend;
    if (!spendApplied) {
      const setup = applySetupDelta(
        working.meters,
        "team_strength",
        context.config.spend[spend].startingStrength,
        context.config,
      );
      working.meters = setup.meters;
      if (setup.change) {
        working.changes.push(setup.change);
        working.events.push({
          type: "meter_changed",
          actor: "system",
          payload: {
            meter: setup.change.meter,
            before: setup.change.before,
            delta: setup.change.delta,
            after: setup.change.after,
            source: "setup:spend_tier",
          },
        });
        working.events.push({
          type: "spend_tier_applied",
          actor: "system",
          payload: { spend, strength: setup.change.delta },
        });
      } else {
        working.events.push({
          type: "spend_tier_applied",
          actor: "system",
          payload: { spend, strength: 0 },
        });
      }
      spendApplied = true;
    }
  }

  const conditional = (option.conditional ?? []).filter((branch) =>
    matchesConditional(branch, context.batch, state),
  );
  const delegateConditional = (pickedDelegate?.conditional ?? []).filter(
    (branch) => matchesConditional(branch, context.batch, state),
  );
  let blocks: Partial<GameState["meters"]>[] = [
    option.effects,
    ...conditional.flatMap((branch) =>
      branch.effects ? [branch.effects] : [],
    ),
    ...(target?.effects ? [target.effects] : []),
    ...(pickedTarget && target?.effectsWhenTarget?.[pickedTarget]
      ? [target.effectsWhenTarget[pickedTarget]!]
      : []),
    ...(pickedDelegate ? [pickedDelegate.effects] : []),
    ...delegateConditional.flatMap((branch) =>
      branch.effects ? [branch.effects] : [],
    ),
    ...addons.map((addon) => addon.effects),
  ].map((block) => variantBlock(block, card));
  let starLoad = nextState.starLoad;
  if (option.load) {
    starLoad =
      option.load === "auto"
        ? loadForFitness(working.meters.star_fitness)
        : option.load;
  }
  if (option.loadFlip) {
    starLoad = nextState.starLoad === "full" ? "managed" : "full";
  }
  const face = option.face ?? nextState.face;
  let trustDeltas: CardTrustDelta[] = [
    ...resolveOptionTrust(option, cardActor(state), pickedTarget, context.config),
    ...conditional.flatMap((branch) => branch.trust ?? []),
    ...(pickedDelegate?.trust ?? []),
    ...delegateConditional.flatMap((branch) => branch.trust ?? []),
    ...addons.flatMap((addon) => addon.trust ?? []),
  ].filter((delta) => trustApplies(delta, starLoad, face));

  let purse = nextState.purse;
  let oneOffCosts =
    nextState.oneOffCosts +
    (option.oneOffCost ?? 0) +
    (pickedDelegate?.oneOffCost ?? 0);
  let flags = {
    ...nextState.flags,
    ...(option.setFlags ?? {}),
    ...(pickedDelegate?.setFlags ?? {}),
  };
  for (const flag of option.clearFlags ?? []) delete flags[flag];
  const newLeverLocks = [
    ...buildLeverLocks(option.leverLocks, {
      cardId: card.id,
      optionId: option.id,
      cardPhase: card.phase,
    }),
    ...(pickedDelegate
      ? buildLeverLocks(pickedDelegate.leverLocks, {
          cardId: card.id,
          optionId: option.id,
          cardPhase: card.phase,
          delegateChoiceId: pickedDelegate.id,
        })
      : []),
  ];
  let scheduled = true;

  if (option.auction?.kind === "cap") {
    const rivalCap = Number(
      (context.batch.scenario as Record<string, unknown>).rivalAuctionCap,
    );
    if (!Number.isFinite(rivalCap)) {
      throw new Error("Batch scenario has no numeric rivalAuctionCap");
    }
    const won = option.auction.cap > rivalCap;
    const price = won ? rivalCap + 1 : 0;
    scheduled = won;

    if (!won) {
      blocks = [...addons.map((addon) => addon.effects), option.auction.loseEffects]
        .map((block) => variantBlock(block, card));
      trustDeltas = [
        ...addons.flatMap((addon) => addon.trust ?? []),
        ...(option.auction.loseTrust ?? []),
      ].filter((delta) => trustApplies(delta, starLoad, face));
    }

    if (won) {
      if (price > purse) {
        throw new Error(
          `Option ${option.id} needs ${price} from a purse of ${purse}`,
        );
      }
      purse -= price;

      const base = nextState.topUpBasePurse;
      const unitsUsed =
        nextState.topUpGranted && base !== null
          ? Math.max(
              0,
              Math.min(price - base, context.config.auction.topUpAmount),
            )
          : 0;
      if (unitsUsed > 0) {
        oneOffCosts += topUpProfitCost(
          unitsUsed,
          context.config,
          nextState.topUpProfitRate,
        );
      }
      flags = {
        ...flags,
        auction_won: true,
        auction_overpaid: price > context.config.auction.overpayAbove,
        auction_price: price,
        top_up_units_used: unitsUsed,
      };

      if (
        price > context.config.auction.overpayAbove &&
        flags.overpay_trust_applied !== true
      ) {
        trustDeltas = [
          ...trustDeltas,
          ...(option.auction.overpayTrust ?? []).filter((delta) =>
            trustApplies(delta, starLoad, face),
          ),
        ];
        flags.overpay_trust_applied = true;
      }
    } else {
      flags = {
        ...flags,
        auction_won: false,
        auction_overpaid: false,
        auction_price: 0,
      };
    }

    working.events.push({
      type: "auction_resolved",
      actor: cardActor(state),
      payload: {
        cardId: card.id,
        optionId: option.id,
        rivalCap,
        won,
        price,
        purse,
      },
    });
  } else if (option.auction?.kind === "walk_away") {
    const depth = walkAwayStrength(purse, context.config);
    const setup = applySetupDelta(
      working.meters,
      "team_strength",
      depth,
      context.config,
    );
    working.meters = setup.meters;
    if (setup.change) {
      working.changes.push(setup.change);
      working.events.push({
        type: "meter_changed",
        actor: "system",
        payload: {
          meter: setup.change.meter,
          before: setup.change.before,
          delta: setup.change.delta,
          after: setup.change.after,
          source: "auction:depth",
        },
      });
    }
    working.events.push({
      type: "auction_walked_away",
      actor: cardActor(state),
      payload: { cardId: card.id, purse, depth },
    });
    flags = {
      ...flags,
      auction_won: false,
      auction_overpaid: false,
      auction_price: 0,
    };
  }

  const bundle = applyMeterBundle(working.meters, blocks, context.config, {
    dial: nextState.dial,
    situation: card.id,
    focusSituation: nextState.focusSituation,
  });
  working.meters = bundle.meters;
  working.changes.push(...bundle.changes);
  for (const change of bundle.changes) {
    working.events.push({
      type: "meter_changed",
      actor: "system",
      payload: {
        meter: change.meter,
        before: change.before,
        delta: change.delta,
        after: change.after,
        source: `${card.id}/${option.id}`,
      },
    });
  }

  const trustBefore = working.trust;
  const trustBundle = applyTrustBundle(
    working.trust,
    trustDeltas,
    cardActor(state),
    context.config,
    `${card.id}/${option.id}`,
    pickedTarget,
  );
  working.trust = trustBundle.trust;
  working.trustChanges.push(...trustBundle.changes);
  for (const change of trustBundle.changes) {
    working.events.push({
      type: "trust_changed",
      actor: cardActor(state),
      payload: {
        from: change.from,
        to: change.to,
        requested: change.requested,
        applied: change.applied,
        value: change.value,
        source: `${card.id}/${option.id}`,
      },
    });
  }

  const pendingEffects = [...nextState.pendingEffects];
  scheduleDelayed(
    option,
    card,
    cardActor(state),
    starLoad,
    face,
    context.batch,
    pendingEffects,
    working.events,
    scheduled,
    pickedTarget,
  );
  if (pickedDelegate?.delayed?.length) {
    scheduleDelayed(
      option,
      card,
      cardActor(state),
      starLoad,
      face,
      context.batch,
      pendingEffects,
      working.events,
      scheduled,
      pickedTarget,
      pickedDelegate.delayed,
      `-delegate-${pickedDelegate.id}`,
    );
  }

  if (option.purse !== undefined) purse = option.purse;

  const afterEffects: GameState = {
    ...nextState,
    spend,
    spendApplied,
    starLoad,
    face,
    purse,
    oneOffCosts,
    flags,
    leverLocks: [...nextState.leverLocks, ...newLeverLocks],
    meters: working.meters,
    trust: working.trust,
    pendingEffects,
    resolvedCards: [...nextState.resolvedCards, card.id],
    cardChoices: [
      ...nextState.cardChoices,
      {
        cardId: card.id,
        optionId: option.id,
        addonIds: [...addonIds],
        ...(pickedDelegate ? { delegateChoiceId: pickedDelegate.id } : {}),
        ...(Object.keys(logTags).length > 0 ? { logTags } : {}),
        ...(trustBundle.changes.length > 0
          ? {
              trustApplied: trustBundle.changes.map((change) => ({
                from: change.from,
                to: change.to,
                applied:
                  getTrust(trustBundle.trust, change.from, change.to) -
                  getTrust(trustBefore, change.from, change.to),
              })),
            }
          : {}),
      },
    ],
  };

  let effectsState = afterEffects;
  const effectEvents: NewEngineEvent[] = newLeverLocks.map((lock) => ({
    type: "lever_locked",
    actor: cardActor(state),
    payload: {
      lockId: lock.id,
      role: lock.role,
      lever: lock.lever,
      label: lock.label,
      lockedPhase: lock.lockedPhase,
      cardId: card.id,
      optionId: option.id,
      ...(lock.sourceChoiceId
        ? { delegateChoiceId: lock.sourceChoiceId }
        : {}),
    },
  }));

  for (const resolution of breakCommitmentsByContent(
    effectsState,
    cardActor(state),
    [
      ...(option.breakCommitments ?? []),
      ...(pickedDelegate?.breakCommitments ?? []).map((spec) => ({
        ...spec,
        as: spec.as ?? delegate!.role,
      })),
    ],
    context.config,
  )) {
    effectsState = resolution.state;
    effectEvents.push(...resolution.events);
  }

  const promises = [
    ...(option.promise
      ? [{ promise: option.promise, defaultFrom: cardActor(state) }]
      : []),
    ...addons.flatMap((addon) =>
      addon.promise
        ? [{ promise: addon.promise, defaultFrom: cardActor(state) }]
        : [],
    ),
    ...(pickedDelegate?.promise && delegate
      ? [{ promise: pickedDelegate.promise, defaultFrom: delegate.role }]
      : []),
  ];
  for (const { promise: promiseTag, defaultFrom } of promises) {
    const from =
      promiseTag.from === undefined || promiseTag.from === "chair"
        ? defaultFrom
        : promiseTag.from;
    let to =
      promiseTag.to === "chair" ? cardActor(state) : promiseTag.to;
    if (to === from && promiseTag.toFallback) {
      to =
        promiseTag.toFallback === "chair"
          ? cardActor(state)
          : promiseTag.toFallback;
    }
    if (to === from) {
      throw new Error(
        `Promise ${promiseTag.contentId} needs a different role to make it to`,
      );
    }
    if (
      promiseTag.createIfMissing &&
      effectsState.commitments.some(
        (commitment) =>
          commitment.from === from &&
          commitment.contentId === promiseTag.contentId &&
          commitment.status === "open",
      )
    ) {
      continue;
    }
    const promise = createCommitment(effectsState, {
      from,
      to,
      contentId: promiseTag.contentId,
      dueSituation: promiseTag.dueSituation,
      optionId: option.id,
      code: promiseTag.contentId,
      ...(promiseTag.breakOnTags ? { breakOnTags: promiseTag.breakOnTags } : {}),
      ...(promiseTag.brokenTrust ? { brokenTrust: promiseTag.brokenTrust } : {}),
    });
    effectsState = promise.state;
    effectEvents.push(promise.event);
  }

  const brokenPromiseTags = checkPromiseTagBreaks(
    effectsState,
    cardActor(state),
    logTags,
    context.config,
  );
  for (const resolution of brokenPromiseTags) {
    effectsState = resolution.state;
    effectEvents.push(...resolution.events);
  }
  if (pickedDelegate && delegate) {
    const delegateBroken = checkPromiseTagBreaks(
      effectsState,
      delegate.role,
      logTags,
      context.config,
    );
    for (const resolution of delegateBroken) {
      effectsState = resolution.state;
      effectEvents.push(...resolution.events);
    }
  }

  const samples = [
    ...(option.sampling ?? []).map((tag) => ({
      player: cardActor(state),
      cardId: card.id,
      situation: card.id,
      tag,
      source: "primary" as const,
    })),
    ...addons.flatMap((addon) =>
      (addon.sampling ?? []).map((tag) => ({
        player: cardActor(state),
        cardId: card.id,
        situation: card.id,
        tag,
        source: "secondary" as const,
      })),
    ),
    ...((pickedDelegate && delegate ? pickedDelegate.sampling ?? [] : []).map(
      (tag) => ({
        player: delegate!.role,
        cardId: card.id,
        situation: card.id,
        tag,
        source: "primary" as const,
      }),
    )),
  ];
  const sampled = recordSamples(effectsState.samples, samples);
  effectsState = { ...effectsState, samples: sampled.samples };

  const satisfies = [
    ...(option.satisfies ?? []),
    ...addons.flatMap((addon) => addon.satisfies ?? []),
  ];
  const triggerResult = recordTriggerSatisfactions(
    effectsState,
    cardActor(state),
    satisfies,
    context.batch,
    context.roles,
  );

  let outcome: OutcomeResult | undefined;
  if (option.outcomeMeter || option.outcomeScenario || option.outcomeFlag) {
    const band = option.outcomeFlag
      ? String(triggerResult.state.flags[option.outcomeFlag] ?? false)
      : option.outcomeScenario
        ? String(scenarioValue(context.batch, option.outcomeScenario))
        : bandOf(
            triggerResult.state.meters[option.outcomeMeter!],
            context.config.bands,
          );
    const text = card.outcomes?.[option.id]?.[band];
    outcome = {
      optionId: option.id,
      ...(option.outcomeMeter ? { meter: option.outcomeMeter } : {}),
      ...(option.outcomeScenario ? { scenario: option.outcomeScenario } : {}),
      ...(option.outcomeFlag ? { flag: option.outcomeFlag } : {}),
      band,
      ...(text ? { text } : {}),
    };
    triggerResult.events.push({
      type: "outcome_resolved",
      actor: "system",
      payload: {
        cardId: card.id,
        optionId: option.id,
        ...(outcome.meter ? { meter: outcome.meter } : {}),
        ...(outcome.scenario ? { scenario: outcome.scenario } : {}),
        ...(outcome.flag ? { flag: outcome.flag } : {}),
        band: outcome.band,
        ...(text ? { text } : {}),
      },
    });
  }

  const finalEvents = [...working.events, ...effectEvents, ...triggerResult.events];
  if (sampled.added.length > 0) {
    finalEvents.push({
      type: "samples_recorded",
      actor: cardActor(state),
      payload: {
        cardId: card.id,
        count: sampled.added.length,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  return {
    state: triggerResult.state,
    events: finalEvents,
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
 * Replies use their own bundle: no chair dial, but the same spiral and
 * one-rounding rule. They are recorded in the fixed role order by the
 * session, not by the engine.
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
  if (
    reply.requiresTag &&
    !state.replyChoices.some(
      (record) => record.cardId === card.id && record.tag === reply.requiresTag,
    )
  ) {
    throw new Error(
      `The ${role} reply opens only after a reply tagged ${reply.requiresTag}`,
    );
  }
  if (reply.requiresOptionTag) {
    const option = card.options.find((candidate) => candidate.id === optionId);
    const choiceRecord = state.cardChoices.find(
      (record) => record.cardId === card.id,
    );
    const tags = new Set<string>([
      ...Object.values(option?.logTags ?? {}),
      ...Object.values(card.logTags?.[optionId] ?? {}),
      ...Object.values(choiceRecord?.logTags ?? {}),
    ]);
    for (const addonId of choiceRecord?.addonIds ?? []) {
      const addon = card.addons?.find((candidate) => candidate.id === addonId);
      for (const tag of Object.values(addon?.logTags ?? {})) tags.add(tag);
    }
    if (!tags.has(reply.requiresOptionTag)) {
      throw new Error(
        `The ${role} reply opens only after the option tag ${reply.requiresOptionTag}`,
      );
    }
  }
  if (reply.requiresFlag) {
    const value = state.flags[reply.requiresFlag.flag];
    const expected = reply.requiresFlag.equals ?? true;
    if (value !== expected) {
      throw new Error(
        `The ${role} reply opens only when ${reply.requiresFlag.flag} is ${String(expected)}`,
      );
    }
  }

  const choice = reply.choices.find((candidate) => candidate.id === choiceId);
  if (!choice) {
    throw new Error(
      `Reply ${reply.role} has no choice ${choiceId} on ${card.id}/${optionId} (has ${reply.choices.map((candidate) => candidate.id).join(", ")})`,
    );
  }
  if (!replyChoiceAvailable(choice, state, cardActor(state))) {
    throw new Error(`Reply choice ${choiceId} is not available to ${role}`);
  }

  const bundle = applyMeterBundle(
    state.meters,
    [variantBlock(choice.effects, card)],
    config,
  );
  const replyTrustDeltas: CardTrustDelta[] = [
    ...(choice.trust ?? []),
    ...(choice.conditionalTrust ?? [])
      .filter((entry) => choiceRecord.addonIds.includes(entry.addonId))
      .flatMap((entry) => entry.trust),
  ];
  const trustBundle = applyTrustBundle(
    state.trust,
    replyTrustDeltas,
    cardActor(state),
    config,
    `${card.id}/${optionId}/reply:${role}/${choiceId}`,
  );

  const events: NewEngineEvent[] = [
    {
      type: "reply_chosen",
      actor: role,
      payload: {
        cardId: card.id,
        optionId,
        role,
        choiceId,
        tag: choice.tag ?? null,
        logTags: choice.logTags ?? {},
      },
    },
  ];

  for (const change of bundle.changes) {
    events.push({
      type: "meter_changed",
      actor: role,
      payload: {
        meter: change.meter,
        before: change.before,
        delta: change.delta,
        after: change.after,
        source: `${card.id}/reply:${role}/${choiceId}`,
      },
    });
  }
  for (const change of trustBundle.changes) {
    events.push({
      type: "trust_changed",
      actor: role,
      payload: {
        from: change.from,
        to: change.to,
        requested: change.requested,
        applied: change.applied,
        value: change.value,
        source: `${card.id}/reply:${role}/${choiceId}`,
      },
    });
  }

  const sampled = recordSamples(
    state.samples,
    (choice.sampling ?? []).map((tag) => ({
      player: role,
      cardId: card.id,
      situation: card.id,
      tag,
      source: "secondary" as const,
    })),
  );

  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor: role,
      payload: {
        cardId: card.id,
        count: sampled.added.length,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  let replyTrust = trustBundle.trust;
  const zeroTrustEvents: NewEngineEvent[] = [];
  const chosenForZero = [...state.cardChoices]
    .reverse()
    .find((choice) => choice.cardId === card.id);
  for (const zero of choice.zeroChosenOptionTrust ?? []) {
    const resolveRef = (ref: CardTrustDelta["from"]): RoleId => {
      if (ref === "chair") return cardActor(state);
      if (ref === "target") {
        throw new Error("A reply zero-trust ref cannot use target");
      }
      return ref;
    };
    const from = resolveRef(zero.from);
    const to = resolveRef(zero.to);
    const applied = (chosenForZero?.trustApplied ?? [])
      .filter((entry) => entry.from === from && entry.to === to)
      .reduce((sum, entry) => sum + entry.applied, 0);
    if (applied === 0) continue;
    const zeroed = adjustTrust(replyTrust, from, to, -applied, config);
    replyTrust = zeroed.matrix;
    zeroTrustEvents.push({
      type: "trust_changed",
      actor: role,
      payload: {
        from,
        to,
        requested: -applied,
        applied: zeroed.appliedDelta,
        value: zeroed.cell.value,
        source: `${card.id}/reply:${role}/${choiceId}/zero`,
      },
    });
  }
  const trustSetEvents: NewEngineEvent[] = [];
  for (const set of choice.trustSet ?? []) {
    const resolveRef = (ref: CardTrustSet["from"]): RoleId => {
      if (ref === "chair") return cardActor(state);
      if (ref === "target") {
        throw new Error("A reply trustSet cannot use a target ref");
      }
      return ref;
    };
    const from = resolveRef(set.from);
    const to = resolveRef(set.to);
    const applied = setTrust(replyTrust, from, to, set.value, config);
    replyTrust = applied.matrix;
    trustSetEvents.push({
      type: "trust_changed",
      actor: role,
      payload: {
        from,
        to,
        requested: applied.appliedDelta,
        applied: applied.appliedDelta,
        value: applied.cell.value,
        source: `${card.id}/reply:${role}/${choiceId}`,
        set: set.value,
      },
    });
  }

  let flags = { ...state.flags, ...(choice.setFlags ?? {}) };
  for (const flag of choice.clearFlags ?? []) delete flags[flag];
  if (choice.tag === "star_exit") flags = { ...flags, star_exit: true };

  // S18 Star exit: leaving halves the gains the chosen option paid out.
  let replyMeters = bundle.meters;
  const halveChanges: MeterChange[] = [];
  if (choice.halveChosenOptionGains && choice.halveChosenOptionGains.length > 0) {
    const chosenOption = card.options.find(
      (candidate) => candidate.id === optionId,
    );
    for (const meter of choice.halveChosenOptionGains) {
      const gain = chosenOption?.effects[meter] ?? 0;
      if (gain <= 0) continue;
      // A half-gain rounds up: 3 becomes 2 and 2 becomes 1, matching S18.
      const reduction = Math.floor(gain / 2);
      if (reduction <= 0) continue;
      const halved = applySetupDelta(replyMeters, meter, -reduction, config);
      replyMeters = halved.meters;
      if (!halved.change) continue;
      halveChanges.push(halved.change);
      events.push({
        type: "meter_changed",
        actor: role,
        payload: {
          meter: halved.change.meter,
          before: halved.change.before,
          delta: halved.change.delta,
          after: halved.change.after,
          source: `${card.id}/reply:${role}/${choiceId}/halve`,
        },
      });
    }
  }

  let repliedState: GameState = {
    ...state,
    meters: replyMeters,
    trust: replyTrust,
    flags,
    oneOffCosts: state.oneOffCosts + (choice.oneOffCost ?? 0),
    samples: sampled.samples,
    replyChoices: [
      ...state.replyChoices,
      {
        cardId: card.id,
        role,
        choiceId,
        ...(choice.tag ? { tag: choice.tag } : {}),
        ...(choice.logTags ? { logTags: choice.logTags } : {}),
      },
    ],
  };
  events.push(...zeroTrustEvents);
  events.push(...trustSetEvents);

  for (const resolution of breakCommitmentsByContent(
    repliedState,
    role,
    choice.breakCommitments ?? [],
    config,
  )) {
    repliedState = resolution.state;
    events.push(...resolution.events);
  }

  const broken = checkPublicOpposition(repliedState, role, choice.tag, config);
  for (const resolution of broken) {
    repliedState = resolution.state;
    events.push(...resolution.events);
  }

  if (choice.promise) {
    const promise = createCommitment(repliedState, {
      from:
        choice.promise.from === undefined || choice.promise.from === "chair"
          ? role
          : choice.promise.from,
      to:
        choice.promise.to === "chair" ? cardActor(state) : choice.promise.to,
      contentId: choice.promise.contentId,
      dueSituation: choice.promise.dueSituation,
      optionId,
      code: choice.promise.contentId,
      ...(choice.promise.breakOnTags
        ? { breakOnTags: choice.promise.breakOnTags }
        : {}),
      ...(choice.promise.brokenTrust
        ? { brokenTrust: choice.promise.brokenTrust }
        : {}),
    });
    repliedState = promise.state;
    events.push(promise.event);
  }

  const brokenTags = checkPromiseTagBreaks(
    repliedState,
    role,
    choice.logTags,
    config,
  );
  for (const resolution of brokenTags) {
    repliedState = resolution.state;
    events.push(...resolution.events);
  }

  const comboChanges: MeterChange[] = [];
  const comboTrustChanges: TrustChange[] = [];

  for (const [index, combo] of (card.replyCombos ?? []).entries()) {
    const flagKey = `reply_combo:${card.id}:${index}`;
    if (repliedState.flags[flagKey] === true) continue;
    const satisfied = combo.when.every((condition) =>
      repliedState.replyChoices.some(
        (record) =>
          record.cardId === card.id &&
          record.role === condition.role &&
          record.tag === condition.tag,
      ),
    );
    if (!satisfied) continue;

    const comboBundle = applyMeterBundle(
      repliedState.meters,
      [combo.effects],
      config,
    );
    const comboTrust = applyTrustBundle(
      repliedState.trust,
      combo.trust ?? [],
      cardActor(state),
      config,
      `${card.id}/combo:${index + 1}`,
    );
    repliedState = {
      ...repliedState,
      meters: comboBundle.meters,
      trust: comboTrust.trust,
      flags: { ...repliedState.flags, [flagKey]: true },
    };
    comboChanges.push(...comboBundle.changes);
    comboTrustChanges.push(...comboTrust.changes);

    events.push({
      type: "reply_combo_resolved",
      actor: "system",
      payload: {
        cardId: card.id,
        combo: index + 1,
        when: combo.when,
      },
    });
    for (const change of comboBundle.changes) {
      events.push({
        type: "meter_changed",
        actor: "system",
        payload: {
          meter: change.meter,
          before: change.before,
          delta: change.delta,
          after: change.after,
          source: `${card.id}/combo:${index + 1}`,
        },
      });
    }
    for (const change of comboTrust.changes) {
      events.push({
        type: "trust_changed",
        actor: "system",
        payload: {
          from: change.from,
          to: change.to,
          requested: change.requested,
          applied: change.applied,
          value: change.value,
          source: `${card.id}/combo:${index + 1}`,
        },
      });
    }
  }

  return {
    state: repliedState,
    events,
    changes: [...bundle.changes, ...halveChanges, ...comboChanges],
    trustChanges: [
      ...trustBundle.changes,
      ...comboTrustChanges,
    ],
    ...(choice.tag ? { tag: choice.tag } : {}),
  };
}
