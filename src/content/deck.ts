import {
  SITUATIONS_PER_PHASE,
  TOTAL_SITUATIONS,
  situationId,
  situationNumber,
} from "../engine/situations";
import type {
  Card,
  CardAddon,
  CardOption,
  CardTrustDelta,
  CardVariant,
  GameState,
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
    ...(override.load ? { load: override.load } : {}),
    ...(override.face ? { face: override.face } : {}),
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
  };
}

/**
 * Applies the state-selected variant. Phase 2/3/4 cards currently select by
 * the first-half record; a card with no matching variant is unchanged.
 */
export function applyCardVariant(card: Card, state: GameState): Card {
  if (!card.variants || card.variants.length === 0) return card;
  const record = firstHalfRecord(state);
  if (record === null) return card;
  const variant = card.variants.find(
    (candidate) => candidate.when.firstHalfRecord === record,
  );
  if (!variant) return card;

  return {
    ...card,
    ...(variant.title ? { title: variant.title } : {}),
    ...(variant.scene ? { scene: variant.scene } : {}),
    options: card.options.map((option) => mergeOption(option, variant)),
    ...(card.addons
      ? { addons: card.addons.map((addon) => mergeAddon(addon, variant)) }
      : {}),
  };
}

export function cardForState(deck: Deck, state: GameState): Card {
  return applyCardVariant(cardForSituation(deck, state.situation), state);
}

/**
 * A deck is complete enough for a simulator run when every situation is
 * present. Kept separate from `requireCompleteDeck` so callers can report the
 * missing slots instead of catching a thrown error.
 */
export function isCompleteDeck(deck: Deck): boolean {
  return missingSituations(deck).length === 0;
}
