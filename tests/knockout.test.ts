import test from "node:test";
import assert from "node:assert/strict";
import { knockoutResult } from "../src/engine/knockout";

test("a knockout is won when Strength plus luck reaches the opponent", () => {
  assert.equal(knockoutResult(60, 62, 5).won, true);
  assert.equal(knockoutResult(60, 62, 1).won, false);
  assert.equal(knockoutResult(62, 62, 0).won, true);
  assert.equal(knockoutResult(61, 62, -1).won, false);
});

test("the knockout result reports its arithmetic", () => {
  assert.deepEqual(knockoutResult(58, 62, -2), {
    strength: 58,
    opponent: 62,
    luck: -2,
    total: 56,
    won: false,
  });
});

test("non-numeric inputs fail fast", () => {
  assert.throws(() => knockoutResult(Number.NaN, 62, 0), /Strength/);
  assert.throws(() => knockoutResult(60, Number.POSITIVE_INFINITY, 0), /Opponent/);
  assert.throws(() => knockoutResult(60, 62, Number.NaN), /Luck/);
});
