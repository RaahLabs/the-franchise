import test from "node:test";
import assert from "node:assert/strict";
import {
  parseRunRecord,
  serializeRunRecord,
  type RunRecord,
} from "../src/sim/run-record";

const record: RunRecord = {
  schemaVersion: 1,
  batchId: "sample-001",
  strategy: "star-first",
  seed: 20261211,
  fixture: true,
  actions: [
    { type: "select_option", cardId: "S1", optionId: "A", addonIds: [] },
    {
      type: "reply",
      cardId: "S1",
      optionId: "A",
      role: "star",
      choiceId: "A1",
    },
    { type: "advance_situation" },
    { type: "close_phase" },
    { type: "advance_phase" },
  ],
  stateHash: "abc",
  eventLogHash: "def",
};

test("a run record round-trips through JSON", () => {
  assert.deepEqual(parseRunRecord(serializeRunRecord(record)), record);
});

test("a run record rejects unknown versions and strategies", () => {
  const badVersion = { ...record, schemaVersion: 2 };
  assert.throws(
    () => parseRunRecord(JSON.stringify(badVersion)),
    /schemaVersion/,
  );

  const badStrategy = { ...record, strategy: "always-win" };
  assert.throws(
    () => parseRunRecord(JSON.stringify(badStrategy)),
    /unknown strategy/,
  );
});

test("a run record rejects malformed actions", () => {
  const badAction = {
    ...record,
    actions: [{ type: "select_option", cardId: "S1", optionId: 3, addonIds: [] }],
  };
  assert.throws(
    () => parseRunRecord(JSON.stringify(badAction)),
    /invalid option choice/,
  );

  const badReply = {
    ...record,
    actions: [
      { type: "reply", cardId: "S1", optionId: "A", role: "captain", choiceId: "A1" },
    ],
  };
  assert.throws(
    () => parseRunRecord(JSON.stringify(badReply)),
    /invalid reply/,
  );
});

test("invalid JSON is reported as such", () => {
  assert.throws(() => parseRunRecord("{"), /not valid JSON/);
});
