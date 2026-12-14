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

test("the production card folder holds S1-S3 and excludes the test-only S8 fixture", () => {
  assert.deepEqual(cardsResult.issues, []);
  assert.deepEqual(
    cardsResult.value.map((card) => card.id),
    ["S1", "S2", "S3"],
  );
  assert.ok(cardsResult.value.every((card) => card.testOnly !== true));
});

test("the S8 fixture loads only when test-only cards are requested", async () => {
  const withTestOnly = await loadCards({ includeTestOnly: true });
  assert.deepEqual(withTestOnly.issues, []);
  const s8 = withTestOnly.value.find((card) => card.id === "S8");
  assert.ok(s8);
  assert.equal(s8.testOnly, true);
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
