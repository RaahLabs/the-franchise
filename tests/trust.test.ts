import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import {
  adjustTrust,
  allTrustValues,
  averageIncomingTrust,
  coachAuthority,
  createTrustMatrix,
  getTrust,
  getTrustCell,
  ownerPatience,
  resetPhaseTrustDeltas,
  trustBand,
} from "../src/engine/trust";

const system = await loadSystemOrThrow();

function fresh() {
  return createTrustMatrix(system);
}

test("trust matrix has 30 directed cells and starts with role biases", () => {
  const matrix = fresh();
  assert.equal(matrix.length, 30);
  assert.equal(matrix.some((cell) => cell.from === cell.to), false);

  assert.equal(getTrust(matrix, "owner", "sponsor"), 60);
  assert.equal(getTrust(matrix, "sponsor", "owner"), 60);
  assert.equal(getTrust(matrix, "coach", "owner"), 45);
  assert.equal(getTrust(matrix, "star", "young"), 40);
  assert.equal(getTrust(matrix, "young", "star"), 60);
  assert.equal(getTrust(matrix, "gm", "owner"), 50);
});

test("positive trust is capped at +20 per cell per phase", () => {
  let matrix = fresh();
  let result = adjustTrust(matrix, "owner", "sponsor", 15, system);
  assert.equal(result.appliedDelta, 15);
  assert.equal(result.cell.value, 75);
  assert.equal(result.cell.phaseDelta, 15);

  result = adjustTrust(result.matrix, "owner", "sponsor", 10, system);
  assert.equal(result.appliedDelta, 5);
  assert.equal(result.cell.value, 80);
  assert.equal(result.cell.phaseDelta, 20);

  result = adjustTrust(result.matrix, "owner", "sponsor", 5, system);
  assert.equal(result.appliedDelta, 0);
  assert.equal(result.cell.value, 80);
  assert.equal(result.cell.phaseDelta, 20);
});

test("negative trust is capped at -20 per cell per phase", () => {
  let matrix = fresh();
  let result = adjustTrust(matrix, "star", "young", -15, system);
  assert.equal(result.appliedDelta, -15);
  assert.equal(result.cell.value, 25);
  assert.equal(result.cell.phaseDelta, -15);

  result = adjustTrust(result.matrix, "star", "young", -10, system);
  assert.equal(result.appliedDelta, -5);
  assert.equal(result.cell.value, 20);
  assert.equal(result.cell.phaseDelta, -20);
});

test("phase reset clears the cap but keeps values", () => {
  const result = adjustTrust(fresh(), "star", "young", -15, system);
  const reset = resetPhaseTrustDeltas(result.matrix);
  const cell = getTrustCell(reset, "star", "young");
  assert.equal(cell.phaseDelta, 0);
  assert.equal(cell.value, 25);
});

test("derived trust values follow the brief", () => {
  const matrix = fresh();
  assert.equal(averageIncomingTrust(matrix, "coach"), 50);
  assert.equal(coachAuthority(matrix), 50);
  assert.equal(ownerPatience(matrix), 50);
  assert.equal(allTrustValues(matrix).length, 30);
});

test("trust bands use the 35/65 thresholds", () => {
  assert.equal(trustBand(34, system), "low");
  assert.equal(trustBand(35, system), "mid");
  assert.equal(trustBand(65, system), "mid");
  assert.equal(trustBand(66, system), "high");
});
