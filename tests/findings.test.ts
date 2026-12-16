import test from "node:test";
import assert from "node:assert/strict";
import {
  loadFindingsOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  selectFindings,
  type FindingsFacts,
} from "../src/engine/findings";
import { createTrustMatrix } from "../src/engine/trust";
import { type SpectrumPosition } from "../src/engine/spectra";
import {
  ROLE_IDS,
  type RoleId,
} from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const library = await loadFindingsOrThrow();
const roleNames = Object.fromEntries(
  roles.map((role) => [role.id, role.name]),
) as Record<RoleId, string>;

function baseFacts(): FindingsFacts {
  return {
    spectra: {},
    polls: [],
    trust: {
      start: createTrustMatrix(system),
      end: createTrustMatrix(system),
    },
    commitments: [],
    claims: [],
    cardChoices: [],
    silentWindows: [],
    roleNames,
  };
}

function positions(
  values: [RoleId, number][],
): SpectrumPosition[] {
  return values.map(([role, position]) => ({ role, position, samples: 4 }));
}

test("the findings library carries F1 to F10 in priority order", () => {
  assert.equal(library.findings.length, 10);
  assert.deepEqual(library.priority, [
    "F3",
    "F5",
    "F7",
    "F9",
    "F4",
    "F6",
    "F2",
    "F1",
    "F8",
    "F10",
  ]);
  assert.equal(library.maxFindings, 6);
  assert.equal(library.maxLeanSplit, 2);
  assert.equal(
    library.findings.find((finding) => finding.id === "F1")?.line,
    "Most of you leaned the same way on [spectrum].",
  );
});

test("F1 finds a five-person lean and F2 finds a wide split", () => {
  const facts = baseFacts();
  facts.spectra.ego = positions([
    ["owner", 0.6],
    ["gm", 0.6],
    ["coach", 0.7],
    ["star", 0.8],
    ["young", 0.9],
    ["sponsor", -1],
  ]);

  const findings = selectFindings(facts, library);
  assert.deepEqual(
    findings.map((finding) => finding.id).slice(0, 2),
    ["F2", "F1"],
  );
  assert.equal(
    findings.find((finding) => finding.id === "F1")?.line,
    "Most of you leaned the same way on Ego.",
  );
  assert.equal(
    findings.find((finding) => finding.id === "F2")?.line,
    "You spread widely on Ego.",
  );
});

test("F1 and F2 skip a spectrum with fewer than four measured people", () => {
  const facts = baseFacts();
  facts.spectra.risk = positions([
    ["owner", 0.9],
    ["gm", 0.9],
    ["coach", 0.9],
  ]);
  const findings = selectFindings(facts, library);
  assert.equal(findings.filter((finding) => finding.id === "F1").length, 0);
  assert.equal(findings.filter((finding) => finding.id === "F2").length, 0);
});

test("F3 names a role that the poll could not read", () => {
  const facts = baseFacts();
  facts.polls = ROLE_IDS.filter((role) => role !== "star").map((role) => ({
    role,
    subject: "star",
    phase: 5,
    matched: role === "owner" || role === "gm",
    confidence: "think",
  }));
  const finding = selectFindings(facts, library).find(
    (candidate) => candidate.id === "F3",
  );
  assert.equal(
    finding?.line,
    "Few of you read the Veteran Star correctly.",
  );
});

test("F4 fires on three sure and wrong answers", () => {
  const facts = baseFacts();
  facts.polls = [
    { role: "owner", subject: "star", phase: 1, matched: false, confidence: "sure" },
    { role: "gm", subject: "star", phase: 1, matched: false, confidence: "sure" },
    { role: "coach", subject: "star", phase: 1, matched: false, confidence: "sure" },
  ];
  assert.equal(
    selectFindings(facts, library).find((finding) => finding.id === "F4")
      ?.line,
    "Some of you were certain and mistaken.",
  );
});

test("F5 names the largest trust drop", () => {
  const facts = baseFacts();
  facts.trust.end = facts.trust.end.map((cell) =>
    cell.from === "young" && cell.to === "star" ? { ...cell, value: 30 } : cell,
  );
  const finding = selectFindings(facts, library).find(
    (candidate) => candidate.id === "F5",
  );
  assert.equal(
    finding?.line,
    "The largest drop in trust was from Young Player (captain-designate) to Veteran Star.",
  );
});

test("F6 distinguishes one repeat speaker from two silent windows", () => {
  const repeat = baseFacts();
  repeat.silentWindows = ["S5", "S8", "S11", "S15"].map((situation) => ({
    situation,
    spoke: ["star"] as RoleId[],
  }));
  assert.match(
    selectFindings(repeat, library).find((finding) => finding.id === "F6")
      ?.line ?? "",
    /^TODO: the same role broke all four silent windows\.$/,
  );

  const silent = baseFacts();
  silent.silentWindows = ["S5", "S8", "S11", "S15"].map((situation, index) => ({
    situation,
    spoke: index < 2 ? [] : (["coach"] as RoleId[]),
  }));
  assert.equal(
    selectFindings(silent, library).find((finding) => finding.id === "F6")
      ?.line,
    "TODO: nobody broke the silence in 2 of the four windows.",
  );
});

test("F7 to F10 fire on their authored conditions", () => {
  const facts = baseFacts();
  facts.commitments = [
    {
      id: "C1",
      from: "coach",
      to: "star",
      contentId: "face_star_season",
      madeAtSituation: "S6",
      dueSituation: "S18",
      status: "broken",
      foundOut: false,
    },
  ];
  facts.cardChoices = [
    {
      cardId: "S17",
      optionId: "B",
      addonIds: [],
      logTags: { ego: "ego_hold" },
    },
    { cardId: "S4", optionId: "D", addonIds: [], delegateChoiceId: "bless" },
    { cardId: "S9", optionId: "D", addonIds: [], delegateChoiceId: "block" },
  ];
  facts.claims = [
    {
      cardId: "S14",
      role: "gm",
      claimId: "gm_no_penalty",
      label: "There is no penalty",
      kind: "claim",
      truth: false,
      matched: false,
    },
  ];

  const findings = selectFindings(facts, library);
  const ids = findings.map((finding) => finding.id);
  assert.ok(ids.includes("F7"));
  assert.ok(ids.includes("F8"));
  assert.ok(ids.includes("F9"));
  assert.ok(ids.includes("F10"));

  const credit = findings.find((finding) => finding.id === "F8");
  assert.equal(credit?.line, "The statement credited [pattern].");
  assert.equal(credit?.context.pattern, "ego_hold");
});

test("the selector caps at six findings and drops the lowest priority", () => {
  const facts = baseFacts();
  facts.spectra.ego = positions([
    ["owner", 0.6],
    ["gm", 0.6],
    ["coach", 0.7],
    ["star", 0.8],
    ["young", 0.9],
    ["sponsor", -1],
  ]);
  facts.polls = [
    ...ROLE_IDS.filter((role) => role !== "star").map((role) => ({
      role,
      subject: "star" as RoleId,
      phase: 5,
      matched: role === "owner" || role === "gm",
      confidence: "think" as const,
    })),
    { role: "owner", subject: "coach" as RoleId, phase: 1, matched: false, confidence: "sure" as const },
    { role: "gm", subject: "coach" as RoleId, phase: 1, matched: false, confidence: "sure" as const },
    { role: "coach", subject: "star" as RoleId, phase: 1, matched: false, confidence: "sure" as const },
  ];
  facts.trust.end = facts.trust.end.map((cell) =>
    cell.from === "young" && cell.to === "star" ? { ...cell, value: 30 } : cell,
  );
  facts.commitments = [
    {
      id: "C1",
      from: "coach",
      to: "star",
      contentId: "face_star_season",
      madeAtSituation: "S6",
      dueSituation: "S18",
      status: "broken",
      foundOut: false,
    },
  ];
  facts.claims = [
    {
      cardId: "S14",
      role: "gm",
      claimId: "gm_no_penalty",
      label: "There is no penalty",
      kind: "claim",
      truth: false,
      matched: false,
    },
  ];
  facts.cardChoices = [
    {
      cardId: "S17",
      optionId: "B",
      addonIds: [],
      logTags: { ego: "ego_hold" },
    },
    { cardId: "S4", optionId: "D", addonIds: [], delegateChoiceId: "bless" },
    { cardId: "S9", optionId: "D", addonIds: [], delegateChoiceId: "block" },
  ];

  const findings = selectFindings(facts, library);
  assert.equal(findings.length, 6);
  assert.ok(!findings.some((finding) => finding.id === "F10"));
});
