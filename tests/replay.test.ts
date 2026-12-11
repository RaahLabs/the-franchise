import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { canonicalJson } from "../src/engine/canonical";
import { appendEvent, appendEvents } from "../src/engine/events";
import { eventLogHash, stateHash } from "../src/engine/replay";
import { createInitialState } from "../src/engine/state";
import type { EngineEvent } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);

test("the same batch and state hash identically", () => {
  const a = createInitialState(batch, system);
  const b = createInitialState(batch, system);
  assert.equal(stateHash(a), stateHash(b));
});

test("changing the seed changes the state hash", () => {
  const base = createInitialState(batch, system);
  const changed = createInitialState({ ...batch, seed: batch.seed + 1 }, system);
  assert.notEqual(stateHash(base), stateHash(changed));
});

test("canonical JSON sorts keys recursively", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
});

test("appendEvent never mutates the existing log", () => {
  const log: EngineEvent[] = [];
  const next = appendEvent(log, { type: "test", payload: { value: 1 } });
  assert.equal(log.length, 0);
  assert.equal(next.length, 1);
  assert.equal(next[0]?.seq, 1);
  assert.equal(next[0]?.type, "test");

  const third = appendEvent(next, { type: "test", payload: { value: 2 } });
  assert.equal(next.length, 1);
  assert.equal(third.length, 2);
  assert.equal(third[1]?.seq, 2);
});

test("appendEvents keeps a stable order and hash", () => {
  const log = appendEvents([], [
    { type: "a", payload: {} },
    { type: "b", payload: {} },
  ]);
  assert.deepEqual(log.map((event) => event.seq), [1, 2]);
  assert.equal(eventLogHash(log), eventLogHash([...log]));
});
