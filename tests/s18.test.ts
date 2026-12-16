import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  replyChoiceAvailable,
  resolveCardOption,
  resolveCardReply,
} from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card, CardReplyChoice, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const cards = await loadCards();
const s18 = cards.value.find((card) => card.id === "S18") as Card;
const context = { batch, roles, config: system };

function atS18(starExit: boolean): GameState {
  return {
    ...createInitialState(batch, system),
    phase: 6,
    situation: "S18",
    chair: "owner",
    commitments: [],
    flags: starExit ? { star_exit: true } : {},
  };
}

const starA = s18.replies?.find(
  (reply) => reply.toOption === "A" && reply.role === "star",
);
const leave = starA?.choices.find(
  (choice) => choice.id === "leave",
) as CardReplyChoice;
const stay = starA?.choices.find(
  (choice) => choice.id === "stay",
) as CardReplyChoice;

test("the leave reply is offered only after the Star announced an exit", () => {
  assert.equal(replyChoiceAvailable(leave, atS18(true), "owner"), true);
  assert.equal(replyChoiceAvailable(leave, atS18(false), "owner"), false);
});

test("leave keeps the Star, halves A's gains and zeroes the Star's trust gain", () => {
  const state = atS18(true);
  const resolved = resolveCardOption(state, s18, "A", [], context);
  const replied = resolveCardReply(
    resolved.state,
    s18,
    "A",
    "star",
    leave.id,
    system,
  );
  const keepStar = s18.options.find((option) => option.id === "A");
  assert.equal(keepStar?.logTags?.goal, "keep_star");

  assert.equal(replied.state.meters.star_brand, state.meters.star_brand + 2);
  assert.equal(
    replied.state.meters.fan_sentiment,
    state.meters.fan_sentiment + 1,
  );
  const starTrust = replied.state.trust.find(
    (cell) => cell.from === "star" && cell.to === "owner",
  );
  const before = state.trust.find(
    (cell) => cell.from === "star" && cell.to === "owner",
  );
  assert.equal(starTrust?.value, before?.value);
  assert.equal(replied.state.flags.star_exit, true);
  assert.equal(
    replied.state.replyChoices.some(
      (record) =>
        record.cardId === "S18" &&
        record.role === "star" &&
        record.choiceId === "leave",
    ),
    true,
  );
});

test("stay resolves option A as written", () => {
  const state = atS18(true);
  const resolved = resolveCardOption(state, s18, "A", [], context);
  const replied = resolveCardReply(
    resolved.state,
    s18,
    "A",
    "star",
    stay.id,
    system,
  );
  assert.equal(replied.state.meters.star_brand, state.meters.star_brand + 3);
  assert.equal(replied.state.meters.fan_sentiment, state.meters.fan_sentiment + 2);
  assert.equal(
    replied.state.trust.find(
      (cell) => cell.from === "star" && cell.to === "owner",
    )?.value,
    54,
  );
});

test("leave still nets to zero when the phase cap clipped A's trust gain", () => {
  const base = atS18(true);
  const state: GameState = {
    ...base,
    trust: base.trust.map((cell) =>
      cell.from === "star" && cell.to === "owner"
        ? { ...cell, value: 68, phaseDelta: 18 }
        : cell,
    ),
  };
  const resolved = resolveCardOption(state, s18, "A", [], context);
  assert.equal(
    resolved.state.cardChoices.find((choice) => choice.cardId === "S18")
      ?.trustApplied?.[0]?.applied,
    2,
  );

  const replied = resolveCardReply(
    resolved.state,
    s18,
    "A",
    "star",
    leave.id,
    system,
  );
  assert.equal(
    replied.state.trust.find(
      (cell) => cell.from === "star" && cell.to === "owner",
    )?.value,
    68,
  );
});
