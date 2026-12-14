import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadIdeaMenusOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  METER_IDS,
  ROLE_IDS,
  type MeterId,
  type RoleId,
} from "../src/engine/types";
import {
  runBalance,
  summarizeRuns,
  type BalanceRun,
} from "../src/sim/balance";
import { loadSimDeck } from "../src/sim/content-source";
import type { RunContext } from "../src/sim/runner";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const deck = await loadSimDeck(true);
const ideas = await loadIdeaMenusOrThrow();
const context: RunContext = { batch, roles, config: system, deck, ideas };

function makeRun(overrides: Partial<BalanceRun> = {}): BalanceRun {
  const meters = {} as Record<MeterId, number>;
  for (const meter of METER_IDS) meters[meter] = 50;
  const roleKpi = {} as Record<RoleId, number>;
  for (const role of ROLE_IDS) roleKpi[role] = 30;

  return {
    strategy: "star-first",
    seed: 1,
    path: "contender",
    leagueWins: 10,
    corners: { revenue: 40, runway: 50, people: 60 },
    meters,
    roleKpi,
    stateHash: "a",
    eventLogHash: "b",
    ...overrides,
  };
}

test("summarizeRuns reports path counts, ranges and means", () => {
  const summary = summarizeRuns("star-first", [
    makeRun({ seed: 1, path: "out", leagueWins: 7, corners: { revenue: 20, runway: 30, people: 40 } }),
    makeRun({ seed: 2, path: "bubble", leagueWins: 9, corners: { revenue: 40, runway: 50, people: 60 } }),
  ]);

  assert.equal(summary.runs, 2);
  assert.deepEqual(summary.paths, { out: 1, bubble: 1, contender: 0 });
  assert.deepEqual(summary.leagueWins, { min: 7, max: 9, mean: 8 });
  assert.deepEqual(summary.corners.revenue, { min: 20, max: 40, mean: 30 });
  assert.deepEqual(summary.corners.runway, { min: 30, max: 50, mean: 40 });
  assert.deepEqual(summary.corners.people, { min: 40, max: 60, mean: 50 });
  assert.deepEqual(summary.meters.team_strength, { min: 50, max: 50, mean: 50 });
  assert.deepEqual(summary.roleKpi.star, { min: 30, max: 30, mean: 30 });
});

test("summarizeRuns refuses empty or mixed run sets", () => {
  assert.throws(() => summarizeRuns("star-first", []), /No runs/);
  assert.throws(
    () => summarizeRuns("random", [makeRun()]),
    /cannot be summarised/,
  );
});

test("a verified sweep plays every seed and replays each run", () => {
  const result = runBalance({
    context,
    strategies: ["star-first", "random"],
    runsPerStrategy: 2,
    verify: true,
  });

  assert.equal(result.baseSeed, batch.seed);
  assert.equal(result.runs.length, 4);
  assert.equal(result.verifiedRuns, 4);
  assert.equal(result.summaries.length, 2);

  for (const summary of result.summaries) {
    assert.equal(summary.runs, 2);
    assert.equal(
      summary.paths.contender + summary.paths.bubble + summary.paths.out,
      2,
    );
  }

  const starRuns = result.runs.filter((run) => run.strategy === "star-first");
  assert.equal(starRuns.length, 2);
  assert.equal(starRuns[0]!.stateHash, starRuns[1]!.stateHash);

  const randomRuns = result.runs.filter((run) => run.strategy === "random");
  assert.equal(randomRuns.length, 2);
  assert.notEqual(randomRuns[0]!.seed, randomRuns[1]!.seed);
});

test("a sweep rejects bad run counts, empty strategy lists and duplicates", () => {
  assert.throws(
    () =>
      runBalance({ context, strategies: ["star-first"], runsPerStrategy: 0 }),
    /positive integer/,
  );
  assert.throws(
    () => runBalance({ context, strategies: [], runsPerStrategy: 1 }),
    /At least one strategy/,
  );
  assert.throws(
    () =>
      runBalance({
        context,
        strategies: ["star-first", "star-first"],
        runsPerStrategy: 1,
      }),
    /unique/,
  );
});
