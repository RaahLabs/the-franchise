import test from "node:test";
import assert from "node:assert/strict";
import { createRng, shuffle } from "../src/engine/rng";

test("the same seed produces the same sequence", () => {
  const a = createRng(12345);
  const b = createRng(12345);
  const sequenceA = Array.from({ length: 8 }, () => a.next());
  const sequenceB = Array.from({ length: 8 }, () => b.next());
  assert.deepEqual(sequenceA, sequenceB);
});

test("different seeds produce different sequences", () => {
  const a = createRng(1);
  const b = createRng(2);
  assert.notDeepEqual(
    Array.from({ length: 8 }, () => a.next()),
    Array.from({ length: 8 }, () => b.next()),
  );
});

test("int stays inside the requested range", () => {
  const rng = createRng(99);
  for (let i = 0; i < 500; i++) {
    const value = rng.int(10);
    assert.ok(value >= 0 && value < 10);
    assert.equal(Number.isInteger(value), true);
  }
});

test("int rejects invalid bounds", () => {
  const rng = createRng(1);
  assert.throws(() => rng.int(0));
  assert.throws(() => rng.int(-1));
  assert.throws(() => rng.int(1.5));
});

test("shuffle is deterministic and preserves the items", () => {
  const items = [1, 2, 3, 4, 5, 6];
  const first = shuffle(items, createRng(7));
  const second = shuffle(items, createRng(7));
  assert.deepEqual(first, second);
  assert.deepEqual([...first].sort((a, b) => a - b), items);
  assert.deepEqual(items, [1, 2, 3, 4, 5, 6]);
});
