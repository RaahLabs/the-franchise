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
import { appendEvents } from "../src/engine/events";
import { buyScenarioIntel } from "../src/engine/intel";
import { submitPollAnswer } from "../src/engine/polls";
import { eventLogHash, stateHash } from "../src/engine/replay";
import { resolveCardOption } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card, EngineEvent, GameState } from "../src/engine/types";
import { sendWhisper } from "../src/engine/whispers";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const context = { batch, roles, config: system };

const text = await readFile(
  path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
  "utf8",
);
const s1 = JSON.parse(text) as Card;

function phaseTwoCard(): Card {
  return {
    ...structuredClone(s1),
    id: "S4",
    phase: 2,
    title: "Fixture: first XI",
  };
}

function phaseOneCard(
  id: "S2" | "S3",
  mutate: (card: Card) => void = () => {},
): Card {
  const card = {
    ...structuredClone(s1),
    id,
    phase: 1,
    title: `Fixture: ${id}`,
  };
  mutate(card);
  return card;
}

function play(optionId: "A" | "B" = "A"): {
  state: GameState;
  log: EngineEvent[];
} {
  let state = createInitialState(batch, system);
  let log: EngineEvent[] = [];

  const intel = buyScenarioIntel(
    state,
    "gm",
    "youngPotential",
    batch,
    system,
  );
  state = intel.state;
  log = appendEvents(log, intel.events);

  const whisper = sendWhisper(
    state,
    { from: "star", to: "coach", text: "The number is high." },
    system,
  );
  state = whisper.state;
  log = appendEvents(log, whisper.events);

  const poll = submitPollAnswer(
    state,
    { role: "star", subject: "owner", optionId: "A", confidence: "sure" },
    roles,
  );
  state = poll.state;
  log = appendEvents(log, [poll.event]);

  const s1Result = resolveCardOption(state, s1, optionId, [], context);
  state = s1Result.state;
  log = appendEvents(log, s1Result.events);

  const toS2 = advanceSituation(state, batch, system);
  state = toS2.state;
  log = appendEvents(log, toS2.events);

  const s2 = phaseOneCard("S2", (card) => {
    card.options[0]!.delayed = [{ after: 1, effects: { fan_sentiment: 5 } }];
  });
  const s2Result = resolveCardOption(state, s2, "A", [], context);
  state = s2Result.state;
  log = appendEvents(log, s2Result.events);

  const toS3 = advanceSituation(state, batch, system);
  state = toS3.state;
  log = appendEvents(log, toS3.events);

  const s3Result = resolveCardOption(state, phaseOneCard("S3"), "A", [], context);
  state = s3Result.state;
  log = appendEvents(log, s3Result.events);

  const closedOne = closePhase(state, batch, system, roles);
  state = closedOne.state;
  log = appendEvents(log, closedOne.events);

  const advancedOne = advancePhase(state, batch, system);
  state = advancedOne.state;
  log = appendEvents(log, advancedOne.events);

  const s4Result = resolveCardOption(state, phaseTwoCard(), "B", [], context);
  state = s4Result.state;
  log = appendEvents(log, s4Result.events);

  const closedTwo = closePhase(state, batch, system, roles);
  state = closedTwo.state;
  log = appendEvents(log, closedTwo.events);

  const advancedTwo = advancePhase(state, batch, system);
  state = advancedTwo.state;
  log = appendEvents(log, advancedTwo.events);

  return { state, log };
}

test("a scripted slice of the game replays to the same state and event log", () => {
  const first = play();
  const second = play();

  assert.equal(stateHash(first.state), stateHash(second.state));
  assert.equal(eventLogHash(first.log), eventLogHash(second.log));
  assert.equal(first.log.length > 0, true);
  assert.deepEqual(
    first.log.map((event) => event.seq),
    first.log.map((_, index) => index + 1),
  );
});

test("the scripted slice reaches phase 3 with the expected public state", () => {
  const { state } = play();

  assert.equal(state.phase, 3);
  assert.equal(state.situation, "S7");
  assert.equal(state.chair, "sponsor");
  assert.equal(state.leagueWins, 2);
  assert.equal(state.closedPhases.length, 2);
  assert.equal(state.kpiHistory.length, 12);
  assert.equal(state.whispers.length, 1);
  assert.equal(state.pollAnswers.length, 1);
  assert.equal(state.meters.fan_sentiment, 75);
  assert.deepEqual(state.resolvedCards, ["S1", "S2", "S3", "S4"]);
  assert.equal(
    state.trust.find((cell) => cell.from === "star" && cell.to === "coach")
      ?.value,
    59,
  );
});

test("a different choice produces a different state hash", () => {
  const a = play("A");
  const b = play("B");
  assert.notEqual(stateHash(a.state), stateHash(b.state));
  assert.notEqual(eventLogHash(a.log), eventLogHash(b.log));
});
