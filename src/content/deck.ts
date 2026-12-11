import {
  SITUATIONS_PER_PHASE,
  TOTAL_SITUATIONS,
  situationId,
  situationNumber,
} from "../engine/situations";
import type { Card } from "../engine/types";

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

/**
 * A deck is complete enough for a simulator run when every situation is
 * present. Kept separate from `requireCompleteDeck` so callers can report the
 * missing slots instead of catching a thrown error.
 */
export function isCompleteDeck(deck: Deck): boolean {
  return missingSituations(deck).length === 0;
}
