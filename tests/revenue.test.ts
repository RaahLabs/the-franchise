import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import { startingMeters } from "../src/engine/state";
import { profitIndex, revenueIndex, revenueWeights } from "../src/engine/revenue";

const system = await loadSystemOrThrow();
const meters = startingMeters(system);

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);
}

test("revenue weights start at the phase 1-2 set", () => {
  const weights = revenueWeights(1, system);
  close(weights.star_brand, 0.5);
  close(weights.new_era_brand, 0.1);
  close(weights.fan_sentiment, 0.25);
  close(weights.sponsor_relationship, 0.15);
});

test("revenue weights slide linearly and reach the end set by phase 5", () => {
  const phase3 = revenueWeights(3, system);
  close(phase3.star_brand, 0.43333333333333335);
  close(phase3.new_era_brand, 0.16666666666666669);

  const phase4 = revenueWeights(4, system);
  close(phase4.star_brand, 0.3666666666666667);
  close(phase4.new_era_brand, 0.23333333333333334);

  const phase5 = revenueWeights(5, system);
  close(phase5.star_brand, 0.3);
  close(phase5.new_era_brand, 0.3);

  const phase6 = revenueWeights(6, system);
  close(phase6.star_brand, 0.3);
  close(phase6.new_era_brand, 0.3);
});

test("revenue weights always sum to 1", () => {
  for (let phase = 1; phase <= 6; phase++) {
    const weights = revenueWeights(phase, system);
    const sum = Object.values(weights).reduce((total, weight) => total + weight, 0);
    close(sum, 1);
  }
});

test("initial revenue and profit follow section 5.5", () => {
  // 80*0.5 + 30*0.1 + 70*0.25 + 65*0.15 = 70.25
  close(revenueIndex(meters, 2, system), 70.25);
  close(profitIndex(meters, 2, "low", system), 55.25);
  close(profitIndex(meters, 2, "mid", system), 45.25);
  close(profitIndex(meters, 2, "high", system), 35.25);
});
