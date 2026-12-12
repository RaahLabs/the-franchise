import test from "node:test";
import assert from "node:assert/strict";
import { loadSystemOrThrow } from "../src/content/load";
import { knockoutResult, playKnockouts } from "../src/engine/knockout";

const system = await loadSystemOrThrow();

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

test("a Contender can win Qualifier 1 and the Final", () => {
  const run = playKnockouts("contender", 70, [0, 5, 0], system);

  assert.equal(run.path, "contender");
  assert.equal(run.exit, "champion");
  assert.deepEqual(
    run.matches.map((match) => [match.stage, match.opponent, match.luck]),
    [
      ["qualifier_1", 68, 0],
      ["final", 72, 5],
    ],
  );
});

test("a Contender that loses Qualifier 1 can reach the Final through Qualifier 2", () => {
  const run = playKnockouts("contender", 70, [-5, 5, -5], system);

  assert.equal(run.exit, "runner_up");
  assert.deepEqual(
    run.matches.map((match) => match.stage),
    ["qualifier_1", "qualifier_2", "final"],
  );
  assert.deepEqual(
    run.matches.map((match) => match.result.won),
    [false, true, false],
  );
});

test("a Contender that loses both qualifiers exits", () => {
  const run = playKnockouts("contender", 70, [-5, -5, 0], system);

  assert.equal(run.exit, "qualifier_exit");
  assert.deepEqual(
    run.matches.map((match) => match.stage),
    ["qualifier_1", "qualifier_2"],
  );
});

test("a Bubble team exits in the Eliminator when it loses", () => {
  const run = playKnockouts("bubble", 60, [-5, 5, 5], system);

  assert.equal(run.exit, "eliminator_exit");
  assert.deepEqual(
    run.matches.map((match) => [match.stage, match.opponent]),
    [["eliminator", 62]],
  );
});

test("a Bubble team that wins the Eliminator but loses Qualifier 2 exits", () => {
  const run = playKnockouts("bubble", 70, [0, -5, 5], system);

  assert.equal(run.exit, "qualifier_two_exit");
  assert.deepEqual(
    run.matches.map((match) => match.stage),
    ["eliminator", "qualifier_2"],
  );
});

test("a Bubble team can win the Eliminator, Qualifier 2 and the Final", () => {
  const run = playKnockouts("bubble", 70, [0, 5, 5], system);

  assert.equal(run.exit, "champion");
  assert.deepEqual(
    run.matches.map((match) => [match.stage, match.opponent, match.luck]),
    [
      ["eliminator", 62, 0],
      ["qualifier_2", 68, 5],
      ["final", 72, 5],
    ],
  );
});

test("an Out team does not play the bracket, and three luck entries are required", () => {
  assert.throws(() => playKnockouts("out", 70, [0, 0, 0], system), /missed the playoff/);
  assert.throws(() => playKnockouts("contender", 70, [0, 0], system), /three scripted luck/);
  assert.throws(
    () => playKnockouts("contender", Number.NaN, [0, 0, 0], system),
    /Strength/,
  );
});
