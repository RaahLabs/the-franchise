import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
  loadTwistsOrThrow,
} from "../src/content/load";
import { createInitialState } from "../src/engine/state";
import { finishSituation } from "../src/engine/phase";
import { applyTwist, twistLuckFor } from "../src/engine/twists";
import type { GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const twists = await loadTwistsOrThrow();

function atSituation(
  id: string,
  phase: number,
  overrides: Partial<GameState> = {},
): GameState {
  return {
    ...createInitialState(batch, system),
    phase,
    situation: id,
    ...overrides,
  };
}

const context = { step: "open_window" as const, hasOpenWindow: true };

test("the twist library carries the eight authored twists", () => {
  assert.equal(twists.perPhaseLimit, 2);
  assert.deepEqual(
    twists.twists.map((twist) => twist.id),
    ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"],
  );
  assert.equal(
    twists.twists.find((twist) => twist.id === "T1")?.caption,
    "The clock is tighter than planned.",
  );
  assert.equal(
    twists.twists.find((twist) => twist.id === "T7")?.caption,
    null,
  );
});

test("a meter twist runs through the pipeline and logs its changes", () => {
  const state = atSituation("S1", 1);
  const result = applyTwist(state, twists, "T3", system, context);

  assert.equal(result.state.meters.media_heat, state.meters.media_heat + 2);
  assert.equal(result.caption, "Reporters are at the gate.");
  assert.equal(result.state.twists.length, 1);
  assert.equal(result.events[0]?.type, "twist_used");
  assert.deepEqual(result.events[0]?.payload, {
    id: "T3",
    phase: 1,
    situation: "S1",
    step: "open_window",
  });
  assert.equal(result.events[1]?.type, "meter_changed");
  assert.equal(
    (result.events[1]?.payload as { source?: string }).source,
    "twist:T3",
  );
});

test("a negative twist applies the spiral to the meter", () => {
  const state = atSituation("S4", 2, {
    meters: { ...atSituation("S4", 2).meters, sponsor_relationship: 80 },
  });
  const result = applyTwist(state, twists, "T8", system, context);
  // High band: the 0.75 spiral turns -2 into -1.5, rounded once.
  assert.equal(result.state.meters.sponsor_relationship, 78);
});

test("twists stop at two per phase, in S3 and during the chair decision", () => {
  const state = atSituation("S1", 1);
  const first = applyTwist(state, twists, "T4", system, context);
  const second = applyTwist(first.state, twists, "T4", system, context);
  assert.throws(
    () => applyTwist(second.state, twists, "T4", system, context),
    /already used its 2 twists/,
  );

  assert.throws(
    () => applyTwist(atSituation("S3", 1), twists, "T4", system, context),
    /cannot be used in S3/,
  );
  assert.throws(
    () =>
      applyTwist(atSituation("S4", 2), twists, "T4", system, {
        step: "chair_decision",
      }),
    /during the chair's decision/,
  );
});

test("timer twists return seconds and require a live target", () => {
  const squeeze = applyTwist(
    atSituation("S4", 2),
    twists,
    "T1",
    system,
    context,
  );
  assert.equal(squeeze.timerSeconds, -60);
  assert.equal(squeeze.state.twists[0]?.id, "T1");

  assert.throws(
    () =>
      applyTwist(atSituation("S4", 2), twists, "T1", system, {
        step: "open_window",
        hasOpenWindow: false,
      }),
    /no valid target/,
  );
  assert.throws(
    () =>
      applyTwist(atSituation("S4", 2), twists, "T2", system, {
        step: "any_running",
        hasRunningTimer: false,
      }),
    /no valid target/,
  );
});

test("the Owner nudge returns the private note and no meter effect", () => {
  const state = atSituation("S4", 2);
  const result = applyTwist(state, twists, "T7", system, context);
  assert.deepEqual(result.note, {
    to: "owner",
    text: "Ask the chair for an update.",
  });
  assert.equal(result.caption, null);
  assert.deepEqual(result.state.meters, state.meters);
});

test("luck twists stack and clamp when the next result resolves", () => {
  const state = atSituation("S4", 2);
  const stumble = applyTwist(state, twists, "T5", system, context);
  const gain = applyTwist(stumble.state, twists, "T6", system, context);
  assert.equal(gain.state.twistLuck, 0);

  const stacked = applyTwist(
    { ...state, twistLuck: 1 },
    twists,
    "T5",
    system,
    context,
  );
  assert.equal(stacked.state.twistLuck, 2);
  assert.equal(twistLuckFor("league_half", 5), 2);
  assert.equal(twistLuckFor("league_half", -5), -2);
  assert.equal(twistLuckFor("knockout", 5), 5);
  assert.equal(twistLuckFor("knockout", -9), -7);
});

test("pending luck is spent by the next league half and then cleared", () => {
  const state = atSituation("S4", 2, { twistLuck: 5 });
  const finished = finishSituation(state, batch, system);
  const half = finished.events.find(
    (event) => event.type === "league_half_resolved",
  );
  assert.ok(half);
  const payload = half.payload as {
    luck?: number;
    twistLuck?: number;
    half?: number;
  };
  assert.equal(payload.half, 1);
  assert.equal(payload.twistLuck, 2);
  assert.equal(payload.luck, (batch.luck.league[0] ?? 0) + 2);
  assert.equal(finished.state.twistLuck, 0);
});
