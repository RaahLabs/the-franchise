import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildDeck, missingSituations, requireCompleteDeck, type Deck } from "../content/deck";
import { loadCards } from "../content/load";
import type { Card } from "../engine/types";

/**
 * Builds the 18-slot smoke deck from the test fixture. This is engine tooling
 * only: every slot reuses the same fixture card so a complete deck can be
 * exercised before real content exists.
 */
export async function fixtureCards(): Promise<Card[]> {
  const text = await readFile(
    path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
    "utf8",
  );
  const base = JSON.parse(text) as Card;

  return Array.from({ length: 18 }, (_, index) => {
    const number = index + 1;
    const card = structuredClone(base);
    card.id = `S${number}`;
    card.phase = Math.ceil(number / 3);
    card.title = `Smoke fixture ${card.id}`;
    return card;
  });
}

/**
 * Loads and validates a complete deck from content/cards, or the smoke
 * fixture when requested. Refuses an incomplete deck with the missing ids.
 */
export async function loadSimDeck(fixture: boolean): Promise<Deck> {
  let cards: Card[];
  if (fixture) {
    cards = await fixtureCards();
  } else {
    const loaded = await loadCards();
    if (loaded.issues.length > 0) {
      throw new Error(
        loaded.issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n"),
      );
    }
    cards = loaded.value;
  }

  const deck = buildDeck(cards);
  const missing = missingSituations(deck);
  if (missing.length > 0) {
    throw new Error(
      `Deck is incomplete; missing ${missing.join(", ")}. Add the cards under content/cards or run with --fixture for a smoke test.`,
    );
  }
  requireCompleteDeck(deck);
  return deck;
}
