import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import { missedPlayoffScore } from "../src/engine/trophy";

const system = await loadSystemOrThrow();

test("a missed playoff loses four points per win short of the cut", () => {
  assert.equal(missedPlayoffScore(7, system), 36);
  assert.equal(missedPlayoffScore(6, system), 32);
  assert.equal(missedPlayoffScore(5, system), 28);
  assert.equal(missedPlayoffScore(4, system), 24);
  assert.equal(missedPlayoffScore(3, system), 20);
});

test("the missed-playoff score never falls below 20", () => {
  assert.equal(missedPlayoffScore(2, system), 20);
  assert.equal(missedPlayoffScore(0, system), 20);
});

test("reaching the playoff cut is not a miss", () => {
  assert.throws(() => missedPlayoffScore(8, system), /not a missed playoff/);
  assert.throws(() => missedPlayoffScore(10, system), /not a missed playoff/);
});

test("league wins must be a non-negative integer", () => {
  assert.throws(() => missedPlayoffScore(-1, system), /non-negative integer/);
  assert.throws(() => missedPlayoffScore(6.5, system), /non-negative integer/);
});
