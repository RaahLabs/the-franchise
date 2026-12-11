import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import {
  applyMeterDelta,
  applyMeterEffects,
  bandOf,
  clamp,
  roundHalfAwayFromZero,
  spiralMultiplier,
} from "../src/engine/bands";
import { startingMeters } from "../src/engine/state";

const system = await loadSystemOrThrow();

test("bandOf covers the configured band edges", () => {
  assert.equal(bandOf(0, system.bands), "low");
  assert.equal(bandOf(33, system.bands), "low");
  assert.equal(bandOf(34, system.bands), "mid");
  assert.equal(bandOf(66, system.bands), "mid");
  assert.equal(bandOf(67, system.bands), "high");
  assert.equal(bandOf(100, system.bands), "high");
});

test("clamp keeps meters inside 0-100", () => {
  assert.equal(clamp(-5), 0);
  assert.equal(clamp(105), 100);
  assert.equal(clamp(50), 50);
});

test("roundHalfAwayFromZero is symmetric for negative halves", () => {
  assert.equal(roundHalfAwayFromZero(2.5), 3);
  assert.equal(roundHalfAwayFromZero(-2.5), -3);
  assert.equal(roundHalfAwayFromZero(2.4), 2);
  assert.equal(roundHalfAwayFromZero(-2.4), -2);
});

test("spiral multiplier applies to drops only", () => {
  assert.equal(spiralMultiplier(-4, "low", system.spiral), 1.5);
  assert.equal(spiralMultiplier(-4, "high", system.spiral), 0.75);
  assert.equal(spiralMultiplier(-4, "mid", system.spiral), 1);
  assert.equal(spiralMultiplier(4, "low", system.spiral), 1);
  assert.equal(spiralMultiplier(4, "high", system.spiral), 1);
});

test("a drop on a low meter is amplified", () => {
  const change = applyMeterDelta("team_strength", 30, -4, system);
  assert.equal(change.bandBefore, "low");
  assert.equal(change.multiplier, 1.5);
  assert.equal(change.delta, -6);
  assert.equal(change.after, 24);
});

test("a drop on a high meter is dampened", () => {
  const change = applyMeterDelta("team_strength", 70, -4, system);
  assert.equal(change.bandBefore, "high");
  assert.equal(change.multiplier, 0.75);
  assert.equal(change.delta, -3);
  assert.equal(change.after, 67);
});

test("meter drops clamp at zero", () => {
  const change = applyMeterDelta("fan_sentiment", 2, -10, system);
  assert.equal(change.delta, -15);
  assert.equal(change.after, 0);
  assert.equal(change.bandAfter, "low");
});

test("applyMeterEffects uses METER_IDS order, not object key order", () => {
  const meters = { ...startingMeters(system), team_strength: 30, cohesion: 50 };
  const result = applyMeterEffects(
    meters,
    { cohesion: 2, team_strength: -4 },
    system,
  );

  assert.equal(result.meters.team_strength, 24);
  assert.equal(result.meters.cohesion, 52);
  assert.deepEqual(
    result.changes.map((change) => change.meter),
    ["team_strength", "cohesion"],
  );
});
