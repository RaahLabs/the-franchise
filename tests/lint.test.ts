import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadRolesOrThrow } from "../src/content/load";
import { cornerProfile, formatLintIssues, lintCard } from "../src/content/lint";
import type { Card } from "../src/engine/types";

const roles = await loadRolesOrThrow();

async function fixture(name: string): Promise<Card> {
  const text = await readFile(
    path.resolve(process.cwd(), "tests/fixtures/cards", name),
    "utf8",
  );
  return JSON.parse(text) as Card;
}

const valid = await fixture("valid.json");
const noCost = await fixture("no-cost.json");
const dominance = await fixture("dominance.json");

test("cornerProfile maps effects onto the four corners", () => {
  assert.deepEqual(cornerProfile(valid.options[0]!), {
    trophy: 4,
    revenue: -2,
    runway: -2,
    people: 3,
  });
});

test("a card with a gain and a cost on two corners passes", () => {
  const errors = lintCard(valid, roles).filter((issue) => issue.severity === "error");
  assert.deepEqual(errors, []);
});

test("a free-lunch option is flagged for having no cost", () => {
  const issues = lintCard(noCost, roles);
  assert.ok(
    issues.some(
      (issue) => issue.code === "no-cost" && issue.optionId === "A" && issue.severity === "error",
    ),
  );
});

test("static dominance is reported as a warning", () => {
  const issues = lintCard(dominance, roles);
  assert.ok(
    issues.some(
      (issue) => issue.code === "possible-dominance" && issue.severity === "warning",
    ),
  );
});

test("phase mismatches are caught", () => {
  const bad = structuredClone(valid);
  bad.phase = 3;
  const issues = lintCard(bad, roles);
  assert.ok(issues.some((issue) => issue.code === "phase-mismatch"));
});

test("a single option cannot move a meter by more than 15", () => {
  const bad = structuredClone(valid);
  bad.options[0]!.effects.team_strength = 16;
  const issues = lintCard(bad, roles);
  assert.ok(
    issues.some(
      (issue) =>
        issue.code === "circuit-breaker" &&
        issue.message.includes("team_strength") &&
        issue.message.includes("±15"),
    ),
  );
});

test("an option plus an add-on is checked against the circuit breaker", () => {
  const bad = structuredClone(valid);
  bad.options[0]!.effects.team_strength = 10;
  bad.addons = [
    {
      id: "A1",
      label: "Extra push",
      cost: 1,
      effects: { team_strength: 6 },
    },
  ];
  const issues = lintCard(bad, roles);
  assert.ok(
    issues.some(
      (issue) =>
        issue.code === "circuit-breaker" &&
        issue.message.includes("add-on A1"),
    ),
  );
});

test("unknown trust triggers are caught", () => {
  const bad = structuredClone(valid);
  bad.options[0]!.satisfies = ["not_a_trigger"];
  const issues = lintCard(bad, roles);
  assert.ok(issues.some((issue) => issue.code === "unknown-trigger"));
});

test("S3 must have a restate step", () => {
  const bad = structuredClone(valid);
  bad.id = "S3";
  bad.phase = 1;
  const issues = lintCard(bad, roles);
  assert.ok(issues.some((issue) => issue.code === "missing-restate"));
});

test("orphan replies and outcomes are caught", () => {
  const bad = structuredClone(valid);
  bad.replies = [{ toOption: "Z", role: "star", choices: [] }];
  bad.outcomes = { Z: { low: "x" } };
  const issues = lintCard(bad, roles);
  assert.ok(issues.some((issue) => issue.code === "orphan-reply"));
  assert.ok(issues.some((issue) => issue.code === "orphan-outcome"));
});

test("conditional delayed branches are averaged with equal weights", () => {
  const option = {
    id: "B",
    label: "Branch",
    bandwidthCost: 0,
    effects: { team_strength: 2, fan_sentiment: -1 },
    delayed: [
      {
        after: 1,
        when: { scenario: "benchQuality", equals: "high" },
        effects: { team_strength: 8 },
      },
      {
        after: 1,
        when: { scenario: "benchQuality", equals: "medium" },
        effects: { team_strength: -4 },
      },
    ],
  };
  const profile = cornerProfile(option);
  assert.equal(profile.trophy, 2 + 2);
  assert.equal(profile.revenue, -1);
  assert.equal(profile.runway, 0);
});

test("OneOffCosts enter the Revenue corner, so cash in is a gain", () => {
  const option = {
    id: "C",
    label: "Cash in",
    bandwidthCost: 0,
    effects: { fan_sentiment: 1, cohesion: -1 },
    oneOffCost: -5,
  };
  assert.equal(cornerProfile(option).revenue, 1 + 5);
});

test("a capped auction averages its win and loss branches", () => {
  const option = {
    id: "D",
    label: "Auction",
    bandwidthCost: 1,
    effects: { team_strength: 10 },
    auction: {
      kind: "cap" as const,
      cap: 31,
      loseEffects: { team_strength: 0, fan_sentiment: -2 },
    },
  };
  const profile = cornerProfile(option);
  assert.equal(profile.trophy, 5);
  assert.equal(profile.revenue, -1);
});

test("formatLintIssues is readable", () => {
  const text = formatLintIssues(lintCard(noCost, roles));
  assert.match(text, /\[error\] S2\/A no-cost/);
});
