import {
  SITUATIONS_PER_PHASE,
  TOTAL_SITUATIONS,
  situationId,
  situationNumber,
} from "../engine/situations";
import { getTrust } from "../engine/trust";
import type {
  Card,
  CardAddon,
  CardDelayedEffect,
  CardOption,
  CardReply,
  CardTrustDelta,
  CardVariant,
  GameState,
  RoleId,
} from "../engine/types";

export interface Deck {
  cards: readonly Card[];
  bySituation: ReadonlyMap<string, Card>;
}

/**
 * Indexes cards by situation id. A complete deck has exactly one card per
 * situation, S1 to S18, and each card's phase matches its slot.
 */
export function buildDeck(cards: readonly Card[]): Deck {
  const bySituation = new Map<string, Card>();

  for (const card of cards) {
    const number = situationNumber(card.id);
    const expectedPhase = Math.ceil(number / SITUATIONS_PER_PHASE);
    if (card.phase !== expectedPhase) {
      throw new Error(
        `Card ${card.id} is phase ${card.phase}, expected phase ${expectedPhase}`,
      );
    }
    if (bySituation.has(card.id)) {
      throw new Error(`Duplicate card ${card.id}`);
    }
    bySituation.set(card.id, card);
  }

  return { cards, bySituation };
}

export function missingSituations(deck: Deck): string[] {
  const missing: string[] = [];
  for (let number = 1; number <= TOTAL_SITUATIONS; number++) {
    const id = situationId(number);
    if (!deck.bySituation.has(id)) missing.push(id);
  }
  return missing;
}

export function requireCompleteDeck(deck: Deck): void {
  const missing = missingSituations(deck);
  if (missing.length > 0) {
    throw new Error(`Deck is missing ${missing.join(", ")}`);
  }
}

export function cardForSituation(deck: Deck, situation: string): Card {
  const card = deck.bySituation.get(situation);
  if (!card) throw new Error(`Deck has no card for ${situation}`);
  return card;
}

/** The current phase's first-half record, e.g. "0-2". Null before it lands. */
export function firstHalfRecord(state: GameState): string | null {
  const record = state.leagueHalfRecords.find(
    (candidate) => candidate.phase === state.phase && candidate.half === 1,
  );
  return record ? `${record.wins}-${record.losses}` : null;
}

function mergeTrust(
  base: readonly CardTrustDelta[] | undefined,
  override: readonly CardTrustDelta[],
): CardTrustDelta[] {
  const merged = [...(base ?? [])];
  for (const delta of override) {
    const index = merged.findIndex(
      (candidate) =>
        candidate.from === delta.from && candidate.to === delta.to,
    );
    if (index >= 0) merged[index] = delta;
    else merged.push(delta);
  }
  return merged;
}

function mergeOption(option: CardOption, variant: CardVariant): CardOption {
  const override = variant.optionOverrides?.[option.id];
  if (!override) return option;
  return {
    ...option,
    ...(override.label ? { label: override.label } : {}),
    effects: { ...option.effects, ...(override.effects ?? {}) },
    ...(override.trust
      ? { trust: mergeTrust(option.trust, override.trust) }
      : {}),
    ...(override.delayed ? { delayed: override.delayed } : {}),
    ...(override.conditional ? { conditional: override.conditional } : {}),
    ...(override.delegate ? { delegate: override.delegate } : {}),
    ...(override.outcomeScenario
      ? { outcomeScenario: override.outcomeScenario }
      : {}),
    ...(override.load ? { load: override.load } : {}),
    ...(override.face ? { face: override.face } : {}),
    ...(override.route !== undefined ? { route: override.route } : {}),
    ...(override.serves ? { serves: override.serves } : {}),
    ...(override.logTags ? { logTags: override.logTags } : {}),
    ...(override.oneOffCost !== undefined
      ? { oneOffCost: override.oneOffCost }
      : {}),
    ...(override.target ? { target: override.target } : {}),
  };
}

function mergeAddon(addon: CardAddon, variant: CardVariant): CardAddon {
  const override = variant.addonOverrides?.[addon.id];
  if (!override) return addon;
  return {
    ...addon,
    ...(override.label ? { label: override.label } : {}),
    effects: { ...addon.effects, ...(override.effects ?? {}) },
    ...(override.trust
      ? { trust: mergeTrust(addon.trust, override.trust) }
      : {}),
    ...(override.satisfies ? { satisfies: override.satisfies } : {}),
  };
}

function matchesVariant(variant: CardVariant, state: GameState): boolean {
  const when = variant.when;
  if (
    when.firstHalfRecord !== undefined &&
    firstHalfRecord(state) !== when.firstHalfRecord
  ) {
    return false;
  }
  if (when.path !== undefined && state.path !== when.path) return false;
  if (when.finalist !== undefined) {
    if ((state.knockout?.finalist === true) !== when.finalist) return false;
  }
  if (
    when.knockoutExit !== undefined &&
    state.knockout?.exit !== when.knockoutExit
  ) {
    return false;
  }
  if (
    when.injured !== undefined &&
    state.flags.injured !== when.injured
  ) {
    return false;
  }
  if (
    when.captain !== undefined &&
    state.flags.captain !== when.captain
  ) {
    return false;
  }
  if (
    when.ownerAgenda !== undefined &&
    state.flags.owner_agenda !== when.ownerAgenda
  ) {
    return false;
  }
  if (
    when.meterBelow !== undefined &&
    state.meters[when.meterBelow.meter] >= when.meterBelow.value
  ) {
    return false;
  }
  if (when.trustBelow) {
    const resolve = (ref: string): RoleId => {
      if (ref === "chair") return state.chair;
      if (ref === "target") {
        throw new Error("A variant trust gate cannot use a target ref");
      }
      return ref as RoleId;
    };
    const value = getTrust(
      state.trust,
      resolve(when.trustBelow.from),
      resolve(when.trustBelow.to),
    );
    if (value >= when.trustBelow.value) return false;
  }
  if (when.whenFlag) {
    const value = state.flags[when.whenFlag.flag];
    const expected = when.whenFlag.equals ?? true;
    if (value !== expected) return false;
  }
  return true;
}

/**
 * Applies the first state-selected variant. Cards with no matching variant
 * are unchanged. The order in the content file decides ties.
 */
export function applyCardVariant(card: Card, state: GameState): Card {
  const varied = selectVariant(card, state);
  if (
    varied.swapStarYoungOnCaptain !== undefined &&
    state.flags.captain === varied.swapStarYoungOnCaptain
  ) {
    return swapStarYoung(varied);
  }
  return varied;
}

function selectVariant(card: Card, state: GameState): Card {
  if (!card.variants || card.variants.length === 0) return card;
  const variant = card.variants.find((candidate) =>
    matchesVariant(candidate, state),
  );
  if (!variant) return card;

  const options = card.options
    .filter((option) => !(variant.removeOptions ?? []).includes(option.id))
    .map((option) =>
      variant.replaceOptions?.[option.id] ?? mergeOption(option, variant),
    );
  const addonSource = variant.addons ?? card.addons;
  const addons = addonSource?.map((addon) => mergeAddon(addon, variant));

  return {
    ...card,
    ...(variant.title ? { title: variant.title } : {}),
    ...(variant.scene ? { scene: variant.scene } : {}),
    ...(variant.inserts ? { inserts: variant.inserts } : {}),
    ...(variant.replies ? { replies: variant.replies } : {}),
    ...(variant.claims ? { claims: variant.claims } : {}),
    options,
    ...(addons ? { addons } : {}),
    ...(variant.outcomes
      ? { outcomes: { ...card.outcomes, ...variant.outcomes } }
      : {}),
    variantRules: {
      ...(card.variantRules ?? {}),
      ...(variant.ignoreStrength !== undefined
        ? { ignoreStrength: variant.ignoreStrength }
        : {}),
      ...(variant.cohesionNegativeMultiplier !== undefined
        ? { cohesionNegativeMultiplier: variant.cohesionNegativeMultiplier }
        : {}),
      ...(variant.sponsorRelationshipMultiplier !== undefined
        ? { sponsorRelationshipMultiplier: variant.sponsorRelationshipMultiplier }
        : {}),
    },
  };
}

export function cardForState(deck: Deck, state: GameState): Card {
  return applyCardVariant(cardForSituation(deck, state.situation), state);
}

function swapRole(role: RoleId): RoleId {
  if (role === "star") return "young";
  if (role === "young") return "star";
  return role;
}

function swapMeters<T extends { star_brand?: number; new_era_brand?: number }>(
  effects: T,
): T {
  if (
    effects.star_brand === undefined &&
    effects.new_era_brand === undefined
  ) {
    return effects;
  }
  const star = effects.star_brand;
  const era = effects.new_era_brand;
  return {
    ...effects,
    ...(era !== undefined ? { star_brand: era } : {}),
    ...(star !== undefined ? { new_era_brand: star } : {}),
  };
}

function swapTrust(deltas: CardTrustDelta[]): CardTrustDelta[] {
  return deltas.map((delta) => ({
    ...delta,
    from:
      delta.from === "star" || delta.from === "young"
        ? swapRole(delta.from)
        : delta.from,
    to:
      delta.to === "star" || delta.to === "young" ? swapRole(delta.to) : delta.to,
  }));
}

function swapDelayed(delayed: CardDelayedEffect[]): CardDelayedEffect[] {
  return delayed.map((item) => ({
    ...item,
    effects: swapMeters(item.effects),
    ...(item.trust ? { trust: swapTrust(item.trust) } : {}),
  }));
}

function swapOption(option: CardOption): CardOption {
  const conditional = option.conditional?.map((branch) => ({
    ...branch,
    ...(branch.effects ? { effects: swapMeters(branch.effects) } : {}),
    ...(branch.trust ? { trust: swapTrust(branch.trust) } : {}),
  }));
  const target = option.target
    ? {
        ...option.target,
        allowed: option.target.allowed.map(swapRole),
        ...(option.target.effects
          ? { effects: swapMeters(option.target.effects) }
          : {}),
        ...(option.target.effectsWhenTarget
          ? {
              effectsWhenTarget: Object.fromEntries(
                Object.entries(option.target.effectsWhenTarget).map(
                  ([role, effects]) => [
                    swapRole(role as RoleId),
                    effects ? swapMeters(effects) : effects,
                  ],
                ),
              ),
            }
          : {}),
        ...(option.target.trust
          ? { trust: swapTrust(option.target.trust) }
          : {}),
        ...(option.target.othersTrust
          ? { othersTrust: swapTrust(option.target.othersTrust) }
          : {}),
      }
    : undefined;
  return {
    ...option,
    effects: swapMeters(option.effects),
    ...(option.trust ? { trust: swapTrust(option.trust) } : {}),
    ...(option.delayed ? { delayed: swapDelayed(option.delayed) } : {}),
    ...(conditional ? { conditional } : {}),
    ...(target ? { target } : {}),
  };
}

function swapAddon(addon: CardAddon): CardAddon {
  return {
    ...addon,
    effects: swapMeters(addon.effects),
    ...(addon.trust ? { trust: swapTrust(addon.trust) } : {}),
  };
}

function swapReplyChoice(choice: CardReply["choices"][number]) {
  return {
    ...choice,
    effects: swapMeters(choice.effects),
    ...(choice.trust ? { trust: swapTrust(choice.trust) } : {}),
    ...(choice.delayed ? { delayed: swapDelayed(choice.delayed) } : {}),
  };
}

/** S8's captain swap: the Star becomes the critic and the Young player captain. */
function swapStarYoung(card: Card): Card {
  return {
    ...card,
    inserts: card.inserts.map((insert) => ({
      ...insert,
      role: swapRole(insert.role),
    })),
    options: card.options.map(swapOption),
    ...(card.addons ? { addons: card.addons.map(swapAddon) } : {}),
    ...(card.replies
      ? {
          replies: card.replies.map((reply) => ({
            ...reply,
            role: swapRole(reply.role),
            choices: reply.choices.map(swapReplyChoice),
          })),
        }
      : {}),
  };
}

/**
 * A deck is complete enough for a simulator run when every situation is
 * present. Kept separate from `requireCompleteDeck` so callers can report the
 * missing slots instead of catching a thrown error.
 */
export function isCompleteDeck(deck: Deck): boolean {
  return missingSituations(deck).length === 0;
}
