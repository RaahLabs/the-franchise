import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { advancePhase, advanceSituation, closePhase } from "../src/engine/phase";
import { resolveCardOption } from "../src/engine/resolve";
import { firstSituationOfPhase } from "../src/engine/situations";
import { createInitialState } from "../src/engine/state";
import type { Card, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const context = { batch, roles, config: system };

const text = await readFile(
  path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
  "utf8",
);
const valid = JSON.parse(text) as Card;

function cardAt(
  id: string,
  phase: number,
  mutate: (card: Card) => void = () => {},
): Card {
  const card = structuredClone(valid);
  card.id = id;
  card.phase = phase;
  mutate(card);
  return card;
}

function atSituation(situation: string): GameState {
  const phase = Math.ceil(Number(situation.slice(1)) / 3);
  return {
    ...state,
    phase,
    situation,
    chair: batch.chairOrder[phase - 1]!,
  };
}

function resolve(current: GameState, card: Card): GameState {
  return resolveCardOption(current, card, "A", [], context).state;
}

test("delayed effects land at the end of their due situation", () => {
  const card = cardAt("S1", 1, (candidate) => {
    candidate.options[0]!.delayed = [
      { after: 1, effects: { fan_sentiment: 5 } },
    ];
  });

  let current = resolve(state, card);
  assert.equal(current.situation, "S1");
  current = advanceSituation(current, batch, system).state;
  assert.equal(current.situation, "S2");
  assert.equal(current.meters.fan_sentiment, 70);

  current = resolve(current, cardAt("S2", 1));
  const result = advanceSituation(current, batch, system);

  assert.equal(result.state.situation, "S3");
  assert.equal(result.state.phase, 1);
  assert.equal(result.state.meters.fan_sentiment, 75);
  assert.deepEqual(result.landed, ["DS1-A-1"]);
  assert.deepEqual(result.changes.map((change) => change.meter), [
    "fan_sentiment",
  ]);
  assert.deepEqual(
    result.events.map((event) => event.type),
    ["delayed_effect_landed", "meter_changed", "situation_advanced"],
  );
});

test("a delay of three situations from S1 lands at the end of S4", () => {
  const s1 = cardAt("S1", 1, (candidate) => {
    candidate.options[0]!.delayed = [
      { after: 3, effects: { fan_sentiment: 5 } },
    ];
  });
  const s2 = cardAt("S2", 1);
  const s3 = cardAt("S3", 1);

  let current = resolve(state, s1);
  current = advanceSituation(current, batch, system).state;
  current = resolve(current, s2);
  current = advanceSituation(current, batch, system).state;
  current = resolve(current, s3);

  assert.equal(current.meters.fan_sentiment, 70);
  assert.deepEqual(current.pendingEffects.map((effect) => effect.dueSituation), [
    "S4",
  ]);

  const closed = closePhase(current, batch, system).state;
  assert.equal(closed.meters.fan_sentiment, 70);

  const advanced = advancePhase(closed, batch, system);
  assert.equal(advanced.state.situation, "S4");
  assert.equal(advanced.state.meters.fan_sentiment, 70);
  assert.deepEqual(advanced.landed, []);

  const s4 = resolve(advanced.state, cardAt("S4", 2));
  const finished = advanceSituation(s4, batch, system);
  assert.equal(finished.state.situation, "S5");
  assert.equal(finished.state.meters.fan_sentiment, 75);
  assert.deepEqual(finished.landed, ["DS1-A-1"]);
});

test("a situation cannot advance before its card is resolved", () => {
  assert.throws(
    () => advanceSituation(state, batch, system),
    /S1 must be resolved/,
  );
});

test("a situation cannot advance past the end of its phase", () => {
  const card = cardAt("S3", 1);
  const resolved = resolve(atSituation("S3"), card);

  assert.throws(
    () => advanceSituation(resolved, batch, system),
    /close the phase before advancing/,
  );
});

test("a phase-boundary delay waits for the end of its due situation", () => {
  const card = cardAt("S3", 1, (candidate) => {
    candidate.options[0]!.delayed = [
      { after: 1, effects: { fan_sentiment: 5 } },
    ];
  });
  const resolved = resolve(atSituation("S3"), card);
  const closed = closePhase(resolved, batch, system).state;
  const advanced = advancePhase(closed, batch, system);

  assert.equal(advanced.state.phase, 2);
  assert.equal(advanced.state.situation, firstSituationOfPhase(2));
  assert.equal(advanced.state.meters.fan_sentiment, 70);
  assert.deepEqual(advanced.landed, []);

  const s4 = resolve(advanced.state, cardAt("S4", 2));
  const finished = advanceSituation(s4, batch, system);
  assert.equal(finished.state.meters.fan_sentiment, 75);
  assert.deepEqual(finished.landed, ["DS3-A-1"]);
  assert.deepEqual(
    finished.events.map((event) => event.type),
    [
      "delayed_effect_landed",
      "meter_changed",
      "league_half_resolved",
      "situation_advanced",
    ],
  );
});

test("the phase trust cap resets before delayed trust lands", () => {
  const card = cardAt("S3", 1, (candidate) => {
    candidate.options[0]!.delayed = [
      {
        after: 1,
        effects: {},
        trust: [{ from: "star", to: "chair", delta: 5 }],
      },
    ];
  });
  const s4Card = cardAt("S4", 2, (candidate) => {
    candidate.options[0]!.effects = {};
    candidate.options[0]!.trust = [];
  });

  const capped: GameState = {
    ...atSituation("S3"),
    trust: state.trust.map((cell) =>
      cell.from === "star" && cell.to === "coach"
        ? { ...cell, phaseDelta: 20 }
        : cell,
    ),
  };
  const resolved = resolve(capped, card);
  const closed = closePhase(resolved, batch, system).state;
  const advanced = advancePhase(closed, batch, system);
  const s4 = resolve(advanced.state, s4Card);
  const finished = advanceSituation(s4, batch, system);

  const cell = finished.state.trust.find(
    (candidate) => candidate.from === "star" && candidate.to === "coach",
  );
  assert.equal(cell?.phaseDelta, 5);
  assert.equal(cell?.value, 55);
});
