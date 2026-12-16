import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { applyCardVariant } from "../src/content/deck";
import {
  assertLeverAvailable,
  leverAvailable,
  leverLockFor,
} from "../src/engine/levers";
import { projectState, type ParticipantProjection } from "../src/engine/projection";
import { resolveCardOption } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card, GameState, RoleId } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const cards = (await loadCards()).value;
const context = { batch, roles, config: system };
const projectionContext = { roles, system, batch };

function card(id: string): Card {
  const found = cards.find((candidate) => candidate.id === id);
  assert.ok(found, `missing card ${id}`);
  return found;
}

function atS13Out(): GameState {
  return {
    ...createInitialState(batch, system),
    phase: 5,
    situation: "S13",
    chair: "gm",
    path: "out",
    commitments: [],
  };
}

function atS13Base(path: GameState["path"]): GameState {
  return {
    ...createInitialState(batch, system),
    phase: 5,
    situation: "S13",
    chair: "gm",
    path,
    commitments: [],
  };
}

function participant(
  state: GameState,
  viewer: RoleId,
): ParticipantProjection {
  const projection = projectState(state, viewer, projectionContext);
  assert.equal(projection.kind, "participant");
  return projection as ParticipantProjection;
}

test("S13 Out option C locks the Coach's XI override for phase 6 only", () => {
  const state = atS13Out();
  const s13 = applyCardVariant(card("S13"), state);
  assert.deepEqual(s13.options.find((option) => option.id === "C")?.leverLocks, [
    { role: "coach", lever: "override_xi", label: "Override the XI" },
  ]);

  const resolved = resolveCardOption(state, s13, "C", [], context);
  assert.deepEqual(resolved.state.leverLocks, [
    {
      id: "L-S13-C-1",
      role: "coach",
      lever: "override_xi",
      label: "Override the XI",
      lockedPhase: 6,
      sourceCard: "S13",
      sourceOption: "C",
    },
  ]);

  const lockEvent = resolved.events.find(
    (event) => event.type === "lever_locked",
  );
  assert.deepEqual(lockEvent?.payload, {
    lockId: "L-S13-C-1",
    role: "coach",
    lever: "override_xi",
    label: "Override the XI",
    lockedPhase: 6,
    cardId: "S13",
    optionId: "C",
  });

  // Still available during the rest of phase 5; unavailable in phase 6;
  // available again once phase 6 has passed.
  assert.equal(leverAvailable(resolved.state, "coach", "override_xi"), true);
  assert.equal(leverLockFor(resolved.state, "coach", "override_xi"), undefined);

  const phase6 = { ...resolved.state, phase: 6, situation: "S16" };
  assert.equal(leverAvailable(phase6, "coach", "override_xi"), false);
  assert.equal(
    leverLockFor(phase6, "coach", "override_xi")?.id,
    "L-S13-C-1",
  );
  assert.throws(
    () => assertLeverAvailable(phase6, "coach", "override_xi"),
    /locked for phase 6/,
  );

  const after = { ...resolved.state, phase: 7 };
  assert.equal(leverAvailable(after, "coach", "override_xi"), true);
});

test("S13 Out option D locks the lever only when the Owner picks coach_notice", () => {
  const state = atS13Out();
  const s13 = applyCardVariant(card("S13"), state);

  const noticed = resolveCardOption(
    state,
    s13,
    "D",
    [],
    context,
    undefined,
    "coach_notice",
  );
  assert.deepEqual(noticed.state.leverLocks, [
    {
      id: "L-S13-D-coach_notice-1",
      role: "coach",
      lever: "override_xi",
      label: "Override the XI",
      lockedPhase: 6,
      sourceCard: "S13",
      sourceOption: "D",
      sourceChoiceId: "coach_notice",
    },
  ]);
  assert.deepEqual(
    noticed.events
      .filter((event) => event.type === "lever_locked")
      .map((event) => event.payload),
    [
      {
        lockId: "L-S13-D-coach_notice-1",
        role: "coach",
        lever: "override_xi",
        label: "Override the XI",
        lockedPhase: 6,
        cardId: "S13",
        optionId: "D",
        delegateChoiceId: "coach_notice",
      },
    ],
  );

  for (const choiceId of ["keep_everyone", "restructure"]) {
    const other = resolveCardOption(
      state,
      s13,
      "D",
      [],
      context,
      undefined,
      choiceId,
    );
    assert.deepEqual(other.state.leverLocks, []);
    assert.equal(
      other.events.some((event) => event.type === "lever_locked"),
      false,
    );
  }
});

test("the base S13 card does not lock the Coach's lever", () => {
  for (const path of ["bubble", "contender", null] as const) {
    const state = atS13Base(path);
    const s13 = applyCardVariant(card("S13"), state);
    const resolved = resolveCardOption(state, s13, "C", [], context);
    assert.deepEqual(resolved.state.leverLocks, []);
    assert.equal(
      resolved.events.some((event) => event.type === "lever_locked"),
      false,
    );
  }
});

test("a lock is public and appears on the holder's private card until it expires", () => {
  const state = atS13Out();
  const s13 = applyCardVariant(card("S13"), state);
  const resolved = resolveCardOption(state, s13, "C", [], context);

  const coach = participant(resolved.state, "coach");
  const star = participant(resolved.state, "star");
  const lock = {
    role: "coach",
    lever: "override_xi",
    label: "Override the XI",
    lockedPhase: 6,
  } as const;
  assert.deepEqual(coach.own.privateCard.leverLocks, [lock]);
  assert.deepEqual(star.own.privateCard.leverLocks, []);
  assert.deepEqual(star.public.leverLocks, [lock]);
  assert.deepEqual(coach.public.leverLocks, [lock]);
  assert.equal(
    JSON.stringify(star).includes("sourceOption"),
    false,
  );

  const before = participant(state, "coach");
  assert.deepEqual(before.own.privateCard.leverLocks, []);

  const phase7 = participant({ ...resolved.state, phase: 7 }, "coach");
  assert.deepEqual(phase7.public.leverLocks, []);
  assert.deepEqual(phase7.own.privateCard.leverLocks, []);
});
