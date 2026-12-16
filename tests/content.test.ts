import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatch,
  loadCards,
  loadRoles,
  loadSystem,
  validateBatchSemantics,
  validateRoleSemantics,
  validateSystemSemantics,
} from "../src/content/load";
import { ROLE_IDS } from "../src/engine/types";

const rolesResult = await loadRoles();
const systemResult = await loadSystem();
const batchResult = await loadBatch("sample-001", rolesResult.value);
const cardsResult = await loadCards();

test("the six role files validate and load", () => {
  assert.deepEqual(rolesResult.issues, []);
  assert.equal(rolesResult.value.length, 6);
  assert.deepEqual(rolesResult.value.map((role) => role.id).sort(), [...ROLE_IDS].sort());
});

test("every role has three agendas, four triggers and KPI weights of 1", () => {
  for (const role of rolesResult.value) {
    assert.equal(role.private.agendas.length, 3, role.id);
    assert.equal(new Set(role.private.agendas.map((agenda) => agenda.id)).size, 3, role.id);
    assert.equal(role.trustTriggers.length, 4, role.id);
    assert.ok(role.private.fact.length > 0, role.id);
    for (const trigger of role.trustTriggers) {
      assert.ok(trigger.tell.length > 0, `${role.id}/${trigger.id}`);
    }
    for (const placeholder of ["[A]", "[B]", "[C]"]) {
      assert.ok(role.private.trustOrderTemplate.includes(placeholder), `${role.id}/${placeholder}`);
    }
    const weightSum = role.public.kpi.terms.reduce((sum, term) => sum + term.weight, 0);
    assert.ok(Math.abs(weightSum - 1) < 1e-9, role.id);
  }
});

test("the system config validates", () => {
  assert.deepEqual(systemResult.issues, []);
  assert.equal(Object.keys(systemResult.value.meters).length, 9);
  assert.equal(systemResult.value.league.matchesPerPhase.reduce((sum, n) => sum + n, 0), 14);
});

test("the sample batch validates and covers all six roles", () => {
  assert.deepEqual(batchResult.issues, []);
  assert.equal(batchResult.value.chairOrder.length, 6);
  assert.equal(new Set(batchResult.value.chairOrder).size, 6);
  for (const role of ROLE_IDS) {
    assert.equal(batchResult.value.activeTrustTriggers[role].length, 2, role);
  }
});

test("the production card folder holds all eighteen situations and no test-only fixtures", () => {
  assert.deepEqual(cardsResult.issues, []);
  const ids = cardsResult.value.map((card) => card.id);
  assert.deepEqual(
    [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
    Array.from({ length: 18 }, (_, index) => `S${index + 1}`),
  );
  assert.equal(new Set(ids).size, 18);
  assert.ok(cardsResult.value.every((card) => card.testOnly !== true));
});

test("S1 to S3 carry the handover v0.11 outcome text", () => {
  for (const id of ["S1", "S2", "S3"]) {
    const card = cardsResult.value.find((candidate) => candidate.id === id);
    assert.ok(card, id);
    assert.ok(card.outcomes, `${id} outcomes`);
    for (const option of card.options) {
      assert.ok(
        option.outcomeMeter || option.outcomeScenario || option.outcomeFlag,
        `${id}/${option.id} outcome selector`,
      );
      assert.ok(
        Object.keys(card.outcomes?.[option.id] ?? {}).length > 0,
        `${id}/${option.id} outcome text`,
      );
    }
  }
  const s2 = cardsResult.value.find((candidate) => candidate.id === "S2")!;
  assert.equal(
    s2.options.find((option) => option.id === "B")?.outcomeFlag,
    "auction_overpaid",
  );
});

test("S1 to S3 carry the authored stance menus", () => {
  const expected: Record<string, string[]> = {
    S1: [
      "I back concentrating on the Star.",
      "I would back the youngster.",
      "My concern is the cost.",
      "I need more information first.",
    ],
    S2: [
      "I back bidding to his value.",
      "I would bid high to win him.",
      "My concern is overpaying.",
      "I need more information first.",
    ],
    S3: [
      "I back naming the Young player now.",
      "I would keep the Star as captain this year.",
      "My concern is how the Star will take it.",
      "I need more information first.",
    ],
  };
  for (const [id, menu] of Object.entries(expected)) {
    const card = cardsResult.value.find((candidate) => candidate.id === id);
    assert.deepEqual(card?.stanceMenu, menu, id);
  }
});

test("the authored S8 card is a production phase 3 card", () => {
  const s8 = cardsResult.value.find((card) => card.id === "S8");
  assert.ok(s8);
  assert.equal(s8.testOnly, undefined);
  assert.equal(s8.phase, 3);
});

test("semantic checks catch duplicate chairs and bad triggers", () => {
  const bad = structuredClone(batchResult.value);
  bad.chairOrder[1] = bad.chairOrder[0]!;
  const issues = validateBatchSemantics(bad, rolesResult.value, "test");
  assert.ok(issues.some((issue) => issue.message.includes("every role exactly once")));

  const badTrigger = structuredClone(batchResult.value);
  badTrigger.activeTrustTriggers.owner = ["revenue_linked_proposals", "not_a_trigger"];
  const triggerIssues = validateBatchSemantics(badTrigger, rolesResult.value, "test");
  assert.ok(triggerIssues.some((issue) => issue.message.includes("unknown trust trigger")));
});

test("semantic checks keep scripted luck inside its bands", () => {
  const bad = structuredClone(batchResult.value);
  bad.luck.league[0] = 2;
  bad.luck.knockouts[0] = -6;
  const issues = validateBatchSemantics(bad, rolesResult.value, "test");
  assert.ok(issues.some((issue) => issue.message.includes("luck.league[0]")));
  assert.ok(issues.some((issue) => issue.message.includes("luck.knockouts[0]")));
});

test("semantic checks catch a KPI that does not sum to 1", () => {
  const bad = structuredClone(rolesResult.value[0]!);
  bad.public.kpi.terms[0]!.weight = 0.5;
  const issues = validateRoleSemantics(bad, "test");
  assert.ok(issues.some((issue) => issue.message.includes("KPI weights must sum to 1")));
});

test("semantic checks catch a broken band config", () => {
  const bad = structuredClone(systemResult.value);
  bad.bands.low = [0, 32];
  const issues = validateSystemSemantics(bad, "test");
  assert.ok(issues.some((issue) => issue.message.includes("meter bands")));
});
