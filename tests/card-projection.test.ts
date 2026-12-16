import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { projectCard } from "../src/engine/card-projection";
import { resolveCardOption, resolveCardReply } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const context = { batch, roles, config: system };

const text = await readFile(
  path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
  "utf8",
);
const base = JSON.parse(text) as Card;

function cardWithHiddenDetails(): Card {
  const card = structuredClone(base);
  card.inserts = [
    { role: "coach", text: "Coach-only insert" },
    { role: "star", text: "Star-only insert" },
  ];
  card.addons = [
    {
      id: "A1",
      label: "Extra session",
      cost: 2,
      effects: { team_strength: 3 },
    },
  ];
  card.replies = [
    {
      toOption: "A",
      role: "star",
      choices: [
        {
          id: "R1",
          label: "Back it",
          effects: { cohesion: 2 },
          trust: [{ from: "star", to: "chair", delta: 2 }],
        },
      ],
    },
  ];
  card.facilitator = {
    watch: "Hidden facilitator note",
    debriefQuestions: ["Hidden question"],
  };
  return card;
}

test("a participant card view hides effects, outcomes, notes and other inserts", () => {
  const card = cardWithHiddenDetails();
  const view = projectCard(state, card, "star", context);
  const json = JSON.stringify(view);

  assert.equal(view.kind, "participant");
  if (view.kind !== "participant") return;

  assert.deepEqual(view.inserts, [{ role: "star", text: "Star-only insert" }]);
  assert.equal(json.includes("Coach-only insert"), false);
  assert.equal(json.includes("Hidden facilitator note"), false);
  assert.equal(json.includes("Hidden question"), false);
  assert.equal(json.includes("team_strength"), false);
  assert.equal(json.includes("effects"), false);
  assert.equal(json.includes("trust"), false);
  assert.equal(json.includes("outcomeMeter"), false);
  assert.equal(json.includes("\"delta\""), false);

  assert.deepEqual(view.options[0], {
    id: "A",
    label: "Back the known quantity",
    bandwidthCost: 1,
  });
  assert.deepEqual(view.addons[0], {
    id: "A1",
    label: "Extra session",
    cost: 2,
  });
  assert.equal(view.chosenOptionId, undefined);
  assert.equal(view.reply, null);
});

test("after the call, the viewer sees their reply choices and then the answer is consumed", () => {
  const card = cardWithHiddenDetails();
  const resolved = resolveCardOption(state, card, "A", ["A1"], context);

  const view = projectCard(resolved.state, card, "star", context);
  assert.equal(view.kind, "participant");
  if (view.kind !== "participant") return;

  assert.equal(view.chosenOptionId, "A");
  assert.deepEqual(view.chosenAddonIds, ["A1"]);
  assert.deepEqual(view.reply, { choices: [{ id: "R1", label: "Back it" }] });
  assert.equal(view.alreadyReplied, false);

  const replied = resolveCardReply(
    resolved.state,
    card,
    "A",
    "star",
    "R1",
    system,
  );
  const after = projectCard(replied.state, card, "star", context);
  assert.equal(after.kind, "participant");
  if (after.kind !== "participant") return;
  assert.equal(after.alreadyReplied, true);
  assert.equal(after.reply, null);
});

test("a participant never sees a reply or choice whose flag gate is closed", () => {
  const card = cardWithHiddenDetails();
  card.replies![0]!.requiresFlag = { flag: "captain", equals: "young" };
  card.replies![0]!.choices.push({
    id: "R2",
    label: "Only when injured",
    effects: {},
    requiresFlag: { flag: "injured", equals: "star" },
  });
  const resolved = resolveCardOption(state, card, "A", [], context);

  const closed = projectCard(resolved.state, card, "star", context);
  assert.equal(closed.kind, "participant");
  if (closed.kind !== "participant") return;
  assert.equal(closed.reply, null);

  const openState = {
    ...resolved.state,
    flags: { ...resolved.state.flags, captain: "young" },
  };
  const open = projectCard(openState, card, "star", context);
  assert.equal(open.kind, "participant");
  if (open.kind !== "participant") return;
  assert.deepEqual(open.reply, { choices: [{ id: "R1", label: "Back it" }] });
});

test("the coach does not see the star's insert or reply choices", () => {
  const card = cardWithHiddenDetails();
  const resolved = resolveCardOption(state, card, "A", [], context);
  const view = projectCard(resolved.state, card, "coach", context);
  assert.equal(view.kind, "participant");
  if (view.kind !== "participant") return;

  assert.deepEqual(view.inserts, [{ role: "coach", text: "Coach-only insert" }]);
  assert.equal(view.reply, null);
});

test("the facilitator view keeps the full card, the call and replies", () => {
  const card = cardWithHiddenDetails();
  const resolved = resolveCardOption(state, card, "A", ["A1"], context);
  const replied = resolveCardReply(
    resolved.state,
    card,
    "A",
    "star",
    "R1",
    system,
  );
  const view = projectCard(replied.state, card, "facilitator", context);

  assert.equal(view.kind, "facilitator");
  if (view.kind !== "facilitator") return;
  assert.equal(view.card, card);
  assert.deepEqual(view.choice, { optionId: "A", addonIds: ["A1"] });
  assert.deepEqual(view.replies, [{ role: "star", choiceId: "R1" }]);
  assert.ok(view.card.facilitator.watch);
});
