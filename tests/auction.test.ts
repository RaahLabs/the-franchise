import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import {
  canRequestTopUp,
  topUpProfitCost,
  walkAwayStrength,
} from "../src/engine/auction";

const system = await loadSystemOrThrow();

test("a top-up can be requested only while the purse is under 32", () => {
  assert.equal(canRequestTopUp(31, system), true);
  assert.equal(canRequestTopUp(31.5, system), true);
  assert.equal(canRequestTopUp(32, system), false);
  assert.equal(canRequestTopUp(40, system), false);
});

test("walking away buys depth at 15% of the unspent purse", () => {
  assert.equal(walkAwayStrength(0, system), 0);
  assert.equal(walkAwayStrength(15, system), 2);
  assert.equal(walkAwayStrength(20, system), 3);
  assert.equal(walkAwayStrength(23, system), 3);
  assert.equal(walkAwayStrength(24, system), 4);
  assert.equal(walkAwayStrength(31, system), 5);
});

test("the top-up Profit cost is half a point per unit actually used", () => {
  assert.equal(topUpProfitCost(0, system), 0);
  assert.equal(topUpProfitCost(1, system), 0.5);
  assert.equal(topUpProfitCost(6, system), 3);
});

test("negative purses and used units fail fast", () => {
  assert.throws(() => canRequestTopUp(-1, system), /non-negative/);
  assert.throws(() => walkAwayStrength(-1, system), /non-negative/);
  assert.throws(() => topUpProfitCost(-1, system), /non-negative/);
});
