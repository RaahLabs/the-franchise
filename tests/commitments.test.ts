import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  createCommitment,
  resolveCommitment,
} from "../src/engine/commitments";
import { createInitialState } from "../src/engine/state";
import type { GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
/** Tests start from a clean ledger so promise ids stay C1, C2, ... */
const emptyLedger: GameState = { ...state, commitments: [] };

function atS18(current: GameState): GameState {
  return { ...current, phase: 6, situation: "S18", chair: "star" };
}

function promiseToYoung(): ReturnType<typeof createCommitment> {
  return createCommitment(emptyLedger, {
    from: "coach",
    to: "young",
    contentId: "young_captain_next_year",
    dueSituation: "S18",
    optionId: "C",
  });
}

test("a promise is logged as a content id with a due situation", () => {
  const result = promiseToYoung();

  assert.equal(result.state.commitments.length, 1);
  assert.deepEqual(result.commitment, {
    id: "C1",
    from: "coach",
    to: "young",
    contentId: "young_captain_next_year",
    madeAtSituation: "S1",
    dueSituation: "S18",
    optionId: "C",
    status: "open",
  });
  assert.equal(result.event.type, "commitment_created");
  assert.equal(emptyLedger.commitments.length, 0);
});

test("a promise cannot point at the past or the current situation", () => {
  assert.throws(
    () =>
      createCommitment(state, {
        from: "coach",
        to: "young",
        contentId: "x",
        dueSituation: "S1",
      }),
    /must be later/,
  );
  assert.throws(
    () =>
      createCommitment(state, {
        from: "coach",
        to: "young",
        contentId: "x",
        dueSituation: "S0",
      }),
    /Situation number must be an integer from 1 to 18/,
  );
  assert.throws(
    () =>
      createCommitment(state, {
        from: "coach",
        to: "coach",
        contentId: "x",
        dueSituation: "S18",
      }),
    /different role/,
  );
  assert.throws(
    () =>
      createCommitment(state, {
        from: "coach",
        to: "young",
        contentId: "   ",
        dueSituation: "S18",
      }),
    /content id/,
  );
});

test("a kept promise raises the promisee's trust in the promiser", () => {
  const made = promiseToYoung();
  const result = resolveCommitment(atS18(made.state), "C1", "kept", system);

  assert.equal(result.commitment.status, "kept");
  assert.equal(result.trustChange?.from, "young");
  assert.equal(result.trustChange?.to, "coach");
  assert.equal(result.trustChange?.requested, 5);
  assert.equal(result.trustChange?.applied, 5);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "young" && cell.to === "coach")
      ?.value,
    55,
  );
  assert.deepEqual(
    result.events.map((event) => event.type),
    ["commitment_kept", "trust_changed"],
  );
});

test("a broken promise costs more than a kept promise gains", () => {
  const made = promiseToYoung();
  const result = resolveCommitment(atS18(made.state), "C1", "broken", system);

  assert.equal(result.commitment.status, "broken");
  assert.equal(result.trustChange?.requested, -12);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "young" && cell.to === "coach")
      ?.value,
    38,
  );
});

test("kept or broken cannot be recorded before the due situation", () => {
  const made = promiseToYoung();
  assert.throws(
    () => resolveCommitment(made.state, "C1", "kept", system),
    /is due at S18/,
  );
});

test("an open renegotiation carries no trust penalty and can happen early", () => {
  const made = promiseToYoung();
  const result = resolveCommitment(made.state, "C1", "renegotiated", system);

  assert.equal(result.commitment.status, "renegotiated");
  assert.equal(result.trustChange, undefined);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "young" && cell.to === "coach")
      ?.value,
    50,
  );
  assert.deepEqual(result.events.map((event) => event.type), [
    "commitment_renegotiated",
  ]);
});

test("a promise can be resolved only once", () => {
  const made = promiseToYoung();
  const kept = resolveCommitment(atS18(made.state), "C1", "kept", system);
  assert.throws(
    () => resolveCommitment(kept.state, "C1", "broken", system),
    /already kept/,
  );
});

test("unknown promises fail fast", () => {
  assert.throws(
    () => resolveCommitment(state, "C99", "kept", system),
    /Unknown commitment/,
  );
});

test("the trust cap still applies to a kept promise", () => {
  const made = promiseToYoung();
  const capped = {
    ...made.state,
    trust: made.state.trust.map((cell) =>
      cell.from === "young" && cell.to === "coach"
        ? { ...cell, phaseDelta: 20 }
        : cell,
    ),
  };
  const result = resolveCommitment(atS18(capped), "C1", "kept", system);
  assert.equal(result.trustChange?.applied, 0);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "young" && cell.to === "coach")
      ?.value,
    50,
  );
});
