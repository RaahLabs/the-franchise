import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import { blockWins, leagueWinsFromBlocks, qualificationPath } from "../src/engine/league";

const system = await loadSystemOrThrow();

test("league blocks round per block, not overall", () => {
  assert.equal(blockWins(4, 60, 0, system), 2);
  assert.equal(blockWins(6, 60, 0, system), 3);
  assert.equal(leagueWinsFromBlocks(60, [0, 0, 0], system), 7);
});

test("a stronger team reaches the contender band", () => {
  assert.equal(blockWins(4, 80, 0, system), 3);
  assert.equal(blockWins(6, 80, 0, system), 4);
  assert.equal(leagueWinsFromBlocks(80, [0, 0, 0], system), 10);
});

test("scripted luck moves a block without breaking the clamp", () => {
  assert.equal(blockWins(4, 60, 1, system), 3);
  assert.equal(blockWins(6, 60, 1, system), 4);
  assert.equal(blockWins(4, 0, -10, system), 0);
  assert.equal(blockWins(4, 100, 10, system), 4);
});

test("qualification paths follow the 8/10 cut", () => {
  assert.equal(qualificationPath(7, system), "out");
  assert.equal(qualificationPath(8, system), "bubble");
  assert.equal(qualificationPath(9, system), "bubble");
  assert.equal(qualificationPath(10, system), "contender");
});
