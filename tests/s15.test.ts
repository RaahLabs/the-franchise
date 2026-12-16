import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { projectCard } from "../src/engine/card-projection";
import { optionAvailable } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const cards = await loadCards();
const s15 = cards.value.find((card) => card.id === "S15") as Card;
const context = { roles, config: system };

function atS15(ownerGmTrust: number): GameState {
  const state = createInitialState(batch, system);
  return {
    ...state,
    phase: 5,
    situation: "S15",
    chair: "coach",
    commitments: [],
    trust: state.trust.map((cell) =>
      cell.from === "owner" && cell.to === "gm"
        ? { ...cell, value: ownerGmTrust, phaseDelta: 0 }
        : cell,
    ),
  };
}

function option(id: string) {
  return s15.options.find((candidate) => candidate.id === id)!;
}

test("below 35, the S15 demand becomes an order and drops pushback and delegation", () => {
  const state = atS15(34);
  assert.equal(optionAvailable(option("A"), state, state.chair), true);
  assert.equal(optionAvailable(option("B"), state, state.chair), false);
  assert.equal(optionAvailable(option("C"), state, state.chair), true);
  assert.equal(optionAvailable(option("D"), state, state.chair), false);
});

test("at 35 the S15 pushback and delegation choices are available again", () => {
  const state = atS15(35);
  assert.equal(optionAvailable(option("B"), state, state.chair), true);
  assert.equal(optionAvailable(option("D"), state, state.chair), true);
});

test("below 35 the participant menu hides B and D", () => {
  const low = projectCard(atS15(34), s15, "coach", context);
  assert.equal(low.kind, "participant");
  if (low.kind !== "participant") return;
  assert.deepEqual(
    low.options.map((candidate) => candidate.id),
    ["A", "C"],
  );

  const high = projectCard(atS15(35), s15, "coach", context);
  assert.equal(high.kind, "participant");
  if (high.kind !== "participant") return;
  assert.deepEqual(
    high.options.map((candidate) => candidate.id),
    ["A", "B", "C", "D"],
  );
});

test("every S15 path variant keeps the 35-trust gate on B and D", () => {
  for (const variant of s15.variants ?? []) {
    for (const id of ["B", "D"]) {
      const replaced = variant.replaceOptions?.[id];
      assert.equal(
        replaced?.requiresTrust?.atLeast,
        35,
        `${variant.id}/${id}`,
      );
    }
  }
});
