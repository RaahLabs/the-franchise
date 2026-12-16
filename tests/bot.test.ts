import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  loadBatchOrThrow,
  loadIdeaMenusOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  buildDeck,
  missingSituations,
  requireCompleteDeck,
} from "../src/content/deck";
import { eventLogHash, stateHash } from "../src/engine/replay";
import { createRng } from "../src/engine/rng";
import { createInitialState } from "../src/engine/state";
import type { Card } from "../src/engine/types";
import {
  BOT_STRATEGIES,
  createBot,
  scoreForStrategy,
} from "../src/sim/bots";
import { runScript, simulateGame, type RunContext } from "../src/sim/runner";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const ideas = await loadIdeaMenusOrThrow();

const text = await readFile(
  path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
  "utf8",
);
const valid = JSON.parse(text) as Card;

function fixtureDeck(): Card[] {
  return Array.from({ length: 18 }, (_, index) => {
    const number = index + 1;
    const card = structuredClone(valid);
    card.id = `S${number}`;
    card.phase = Math.ceil(number / 3);
    card.title = `Fixture ${card.id}`;
    return card;
  });
}

function contextWith(cards: readonly Card[]): RunContext {
  return { batch, roles, config: system, deck: buildDeck(cards), ideas };
}

test("the fixture deck covers all 18 situations", () => {
  const deck = buildDeck(fixtureDeck());
  assert.deepEqual(missingSituations(deck), []);
  requireCompleteDeck(deck);
});

test("an incomplete deck names the missing situations", () => {
  const deck = buildDeck(fixtureDeck().slice(0, 3));
  assert.deepEqual(
    missingSituations(deck).slice(0, 3),
    ["S4", "S5", "S6"],
  );
  assert.throws(() => requireCompleteDeck(deck), /missing S4, S5, S6/);
});

test("duplicate cards and phase mismatches are rejected", () => {
  const cards = fixtureDeck();
  assert.throws(
    () => buildDeck([...cards, structuredClone(cards[0]!)]),
    /Duplicate card S1/,
  );

  const wrongPhase = structuredClone(cards[3]!);
  wrongPhase.phase = 5;
  assert.throws(
    () => buildDeck([...cards.slice(0, 3), wrongPhase]),
    /S4 is phase 5, expected phase 2/,
  );
});

test("star-first backs the known quantity and young-first backs the future", () => {
  const card = fixtureDeck()[0]!;
  assert.equal(createBot("star-first").chooseOption(state, card, createRng(1)), "A");
  assert.equal(createBot("young-first").chooseOption(state, card, createRng(1)), "B");
  assert.ok(scoreForStrategy(card.options[0]!, "star-first") > scoreForStrategy(card.options[1]!, "star-first"));
  assert.ok(scoreForStrategy(card.options[1]!, "young-first") > scoreForStrategy(card.options[0]!, "young-first"));
});

test("random choices are deterministic for a given seed", () => {
  const card = fixtureDeck()[0]!;
  const first = createBot("random").chooseOption(state, card, createRng(7));
  const second = createBot("random").chooseOption(state, card, createRng(7));
  assert.equal(first, second);
});

for (const strategy of BOT_STRATEGIES) {
  test(`a ${strategy} bot plays all 18 situations and replays exactly`, () => {
    const context = contextWith(fixtureDeck());
    const first = simulateGame({ state, context, strategy });
    const second = simulateGame({ state, context, strategy });
    const replay = runScript(state, first.actions, context);

    assert.equal(first.state.status, "complete");
    assert.equal(first.state.phase, 6);
    assert.deepEqual(first.state.resolvedCards, fixtureDeck().map((c) => c.id));
    assert.equal(first.state.closedPhases.length, 6);
    assert.equal(first.state.kpiHistory.length, 36);

    assert.deepEqual(first.actions, second.actions);
    assert.equal(stateHash(first.state), stateHash(second.state));
    assert.equal(eventLogHash(first.log), eventLogHash(second.log));
    assert.equal(stateHash(first.state), stateHash(replay.state));
    assert.equal(eventLogHash(first.log), eventLogHash(replay.log));
  });
}

test("a bot skips a delegate choice whose trust gate is closed", () => {
  const card = fixtureDeck()[0]!;
  card.options[0]!.delegate = {
    role: "star",
    label: "The Star picks",
    choices: [
      {
        id: "public",
        label: "Public",
        effects: {},
        requiresTrust: { from: "star", to: "chair", atLeast: 35 },
      },
      { id: "private", label: "Private", effects: {} },
    ],
  };
  const lowState = {
    ...state,
    trust: state.trust.map((cell) =>
      cell.from === "star" && cell.to === state.chair
        ? { ...cell, value: 20, phaseDelta: 0 }
        : cell,
    ),
  };
  for (const strategy of BOT_STRATEGIES) {
    assert.equal(
      createBot(strategy).chooseDelegate(
        lowState,
        card.options[0]!,
        createRng(3),
      ),
      "private",
    );
  }
});

test("different strategies produce different final states", () => {
  const context = contextWith(fixtureDeck());
  const star = simulateGame({ state, context, strategy: "star-first" });
  const young = simulateGame({ state, context, strategy: "young-first" });
  assert.notEqual(stateHash(star.state), stateHash(young.state));
});

test("a reply is chosen and replayed when the card has one", () => {
  const cards = fixtureDeck();
  cards[0]!.replies = [
    {
      toOption: "A",
      role: "star",
      choices: [
        {
          id: "A1",
          label: "Public support",
          effects: { cohesion: 2 },
          trust: [{ from: "star", to: "chair", delta: 2 }],
        },
        {
          id: "A2",
          label: "Wait",
          effects: {},
        },
      ],
    },
  ];

  const context = contextWith(cards);
  const result = simulateGame({ state, context, strategy: "star-first" });
  const replay = runScript(state, result.actions, context);

  assert.ok(result.actions.some((action) => action.type === "reply"));
  assert.equal(result.state.replyChoices.length, 1);
  assert.equal(result.state.replyChoices[0]?.choiceId, "A1");
  assert.equal(eventLogHash(result.log), eventLogHash(replay.log));
});
