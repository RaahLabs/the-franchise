import test from "node:test";
import assert from "node:assert/strict";
import {
  createWhisperStore,
  DEFAULT_WHISPER_RETENTION_MS,
} from "../src/session/whisper-store";

const DAY = 24 * 60 * 60 * 1000;

test("whisper content is stored and read back by id", () => {
  const store = createWhisperStore();
  const at = Date.UTC(2026, 11, 12);

  const stored = store.put("W1", "Ask the Owner first.", at);
  assert.deepEqual(stored, {
    id: "W1",
    text: "Ask the Owner first.",
    storedAt: at,
  });
  assert.equal(store.get("W1", at + 1000)?.text, "Ask the Owner first.");
  assert.equal(store.size(at + 1000), 1);
});

test("whisper content expires after 30 days by default", () => {
  const store = createWhisperStore();
  const at = Date.UTC(2026, 11, 12);
  store.put("W1", "Private line", at);

  assert.equal(
    store.get("W1", at + DEFAULT_WHISPER_RETENTION_MS - 1)?.text,
    "Private line",
  );
  assert.equal(store.get("W1", at + DEFAULT_WHISPER_RETENTION_MS), undefined);
  assert.equal(store.size(at + DEFAULT_WHISPER_RETENTION_MS), 0);
});

test("purge removes only expired content and reports the ids", () => {
  const store = createWhisperStore();
  const at = Date.UTC(2026, 11, 12);
  store.put("W1", "Old", at);
  store.put("W2", "Newer", at + 10 * DAY);

  assert.deepEqual(store.purge(at + 30 * DAY - 1), []);
  assert.deepEqual(store.purge(at + 30 * DAY), ["W1"]);
  assert.equal(store.get("W2", at + 30 * DAY)?.text, "Newer");
  assert.equal(store.size(at + 30 * DAY), 1);
});

test("a live id cannot be overwritten, but an expired id can", () => {
  const store = createWhisperStore();
  const at = Date.UTC(2026, 11, 12);
  store.put("W1", "First", at);

  assert.throws(() => store.put("W1", "Second", at + DAY), /already has stored content/);
  store.put("W1", "Second", at + 30 * DAY);
  assert.equal(store.get("W1", at + 30 * DAY)?.text, "Second");
});

test("empty ids, empty text and invalid times fail fast", () => {
  const store = createWhisperStore();
  const at = Date.UTC(2026, 11, 12);

  assert.throws(() => store.put("", "Text", at), /id cannot be empty/);
  assert.throws(() => store.put("W1", "   ", at), /text cannot be empty/);
  assert.throws(() => store.put("W1", "Text", -1), /non-negative/);
  assert.throws(() => store.get("W1", Number.NaN), /non-negative/);
  assert.throws(
    () => createWhisperStore({ retentionMs: 0 }),
    /positive number of milliseconds/,
  );
});
