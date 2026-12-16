import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { chooseLifelineReveal, recordTriggerSatisfactions } from "../src/engine/lifelines";
import { createInitialState } from "../src/engine/state";
import type { GameState, RoleId } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);

function record(
  current: GameState,
  actor: RoleId,
  satisfies: string[],
): ReturnType<typeof recordTriggerSatisfactions> {
  return recordTriggerSatisfactions(current, actor, satisfies, batch, roles);
}

test("one active trigger records progress but does not open a lifeline", () => {
  const result = record(state, "gm", ["revenue_linked_proposals"]);
  assert.equal(result.state.triggerProgress.length, 1);
  assert.equal(result.state.triggerProgress[0]?.actor, "gm");
  assert.equal(result.state.triggerProgress[0]?.target, "owner");
  assert.deepEqual(result.state.triggerProgress[0]?.triggerIds, [
    "revenue_linked_proposals",
  ]);
  assert.equal(result.state.lifelines.length, 0);
  assert.equal(result.events[0]?.type, "trust_trigger_satisfied");
});

test("both active triggers open a lifeline for that player", () => {
  const first = record(state, "gm", ["revenue_linked_proposals"]);
  const second = record(first.state, "gm", ["early_heads_up"]);

  assert.equal(second.state.lifelines.length, 1);
  const lifeline = second.state.lifelines[0]!;
  assert.equal(lifeline.earner, "gm");
  assert.equal(lifeline.target, "owner");
  assert.equal(lifeline.situation, "S1");
  assert.equal(lifeline.rewardApplied, false);
  assert.ok(second.events.some((event) => event.type === "lifeline_opened"));
  assert.equal(second.opened.length, 1);
});

test("the same trigger does not count twice", () => {
  const first = record(state, "gm", ["revenue_linked_proposals"]);
  const second = record(first.state, "gm", ["revenue_linked_proposals"]);
  assert.equal(second.state.triggerProgress[0]?.triggerIds.length, 1);
  assert.equal(second.events.length, 0);
});

test("inactive triggers are silently ignored", () => {
  // no_public_surprises is one of the Owner's four triggers but not active
  // in the sample batch.
  const result = record(state, "gm", ["no_public_surprises"]);
  assert.equal(result.state.triggerProgress.length, 0);
  assert.equal(result.events.length, 0);
});

test("a role cannot satisfy its own triggers", () => {
  const result = record(state, "owner", ["revenue_linked_proposals"]);
  assert.equal(result.state.triggerProgress.length, 0);
  assert.equal(result.events.length, 0);
});

test("a role's lifeline fires for at most two players", () => {
  let current = state;
  for (const actor of ["gm", "coach", "star"] as const) {
    current = record(current, actor, ["revenue_linked_proposals"]).state;
    current = record(current, actor, ["early_heads_up"]).state;
  }

  const ownerLifelines = current.lifelines.filter((lifeline) => lifeline.target === "owner");
  assert.equal(ownerLifelines.length, 2);
  assert.deepEqual(
    ownerLifelines.map((lifeline) => lifeline.earner),
    ["gm", "coach"],
  );
});

test("progress is tracked separately per target role", () => {
  let current = record(state, "gm", ["asked_before_selection"]).state;
  assert.equal(current.triggerProgress[0]?.target, "coach");
  assert.equal(current.lifelines.length, 0);

  current = record(current, "gm", ["selection_protected"]).state;
  assert.equal(current.lifelines.length, 1);
  assert.equal(current.lifelines[0]?.target, "coach");
  assert.equal(current.lifelines[0]?.earner, "gm");
});

test("unknown trigger ids fail fast", () => {
  assert.throws(() => record(state, "gm", ["not_a_trigger"]), /Unknown trust trigger/);
});

test("the original state is not mutated", () => {
  const original = structuredClone(state);
  record(state, "gm", ["revenue_linked_proposals"]);
  assert.deepEqual(state, original);
});

function withGmOwnerLifeline(): GameState {
  return {
    ...state,
    lifelines: [
      {
        id: "L1",
        earner: "gm",
        target: "owner",
        situation: "S1",
        rewardApplied: false,
      },
    ],
  };
}

test("an agenda reveal returns the owner's true agenda", () => {
  const opened = withGmOwnerLifeline();
  const result = chooseLifelineReveal(
    opened,
    "L1",
    "gm",
    "agenda",
    roles,
    batch,
    system,
  );

  const owner = roles.find((role) => role.id === "owner")!;
  const agenda = owner.private.agendas.find(
    (candidate) => candidate.id === batch.agendas.owner,
  )!;

  assert.equal(result.reveal.text, `The Owner tells you: ${agenda.text}`);
  assert.equal(result.reveal.agendaId, batch.agendas.owner);
  assert.equal(result.state.lifelines[0]?.revealChoice, "agenda");
  assert.equal(result.event.type, "lifeline_reveal_chosen");
  assert.equal(opened.lifelines[0]?.revealChoice, undefined);
});

test("a private-fact reveal returns the owner's private fact", () => {
  const owner = roles.find((role) => role.id === "owner")!;
  const result = chooseLifelineReveal(
    withGmOwnerLifeline(),
    "L1",
    "gm",
    "private_fact",
    roles,
    batch,
    system,
  );

  assert.equal(result.reveal.text, `The Owner tells you: ${owner.private.fact}`);
  assert.equal(result.reveal.trustOrder, undefined);
});

test("a trust-order reveal ranks the owner's outgoing trust without numbers", () => {
  const result = chooseLifelineReveal(
    withGmOwnerLifeline(),
    "L1",
    "gm",
    "trust_order",
    roles,
    batch,
    system,
  );

  // Owner trusts Sponsor at 60; every other cell starts at 50 and ties break
  // in ROLE_IDS order. Only the first three are shown.
  assert.deepEqual(result.reveal.trustOrder, ["sponsor", "gm", "coach"]);
  assert.equal(
    result.reveal.text,
    "The Owner tells you: Right now I trust Lead Sponsor (brand head) most, then GM (Franchise Director), then Head Coach. Numbers earn my trust; promises do not.",
  );
  assert.equal(result.reveal.text.includes("60"), false);
  assert.ok(result.event.payload.trustOrder);
});

test("only the earner can choose a lifeline reveal, and only once", () => {
  assert.throws(
    () =>
      chooseLifelineReveal(
        withGmOwnerLifeline(),
        "L1",
        "coach",
        "agenda",
        roles,
        batch,
        system,
      ),
    /did not earn/,
  );

  const first = chooseLifelineReveal(
    withGmOwnerLifeline(),
    "L1",
    "gm",
    "agenda",
    roles,
    batch,
    system,
  );
  assert.throws(
    () =>
      chooseLifelineReveal(
        first.state,
        "L1",
        "gm",
        "private_fact",
        roles,
        batch,
        system,
      ),
    /already revealed/,
  );
});

test("the back-the-other-side reveal names the first active trigger", () => {
  const result = chooseLifelineReveal(
    withGmOwnerLifeline(),
    "L1",
    "gm",
    "back_other_side",
    roles,
    batch,
    system,
  );
  assert.equal(result.reveal.triggerId, "revenue_linked_proposals");
  assert.equal(
    result.reveal.text,
    "The Owner tells you: Bring me a proposal with a revenue line attached and I will listen to almost anything.",
  );
});

test("an unknown lifeline fails fast", () => {
  assert.throws(
    () =>
      chooseLifelineReveal(
        withGmOwnerLifeline(),
        "L99",
        "gm",
        "agenda",
        roles,
        batch,
        system,
      ),
    /Unknown lifeline/,
  );
});
