import test from "node:test";
import assert from "node:assert/strict";
import {
  AGENDA_TILTS,
  agendaCombinations,
  conflictTagFor,
  tiltScore,
} from "../src/engine/conflict";

test("agenda tilts match Content Pack 1", () => {
  assert.deepEqual(AGENDA_TILTS.owner, { A: 0, B: 1, C: 1 });
  assert.deepEqual(AGENDA_TILTS.gm, { A: 0, B: 0, C: 0 });
  assert.deepEqual(AGENDA_TILTS.coach, { A: -1, B: 1, C: 0 });
  assert.deepEqual(AGENDA_TILTS.star, { A: -1, B: 1, C: 1 });
  assert.deepEqual(AGENDA_TILTS.young, { A: 0, B: 1, C: 0 });
  assert.deepEqual(AGENDA_TILTS.sponsor, { A: -1, B: 1, C: 0 });
});

test("a pair's conflict is the absolute tilt difference", () => {
  assert.equal(
    tiltScore({
      owner: "A",
      gm: "A",
      coach: "A",
      star: "A",
      young: "A",
      sponsor: "A",
    }),
    9,
  );
  assert.equal(
    tiltScore({
      owner: "B",
      gm: "A",
      coach: "B",
      star: "A",
      young: "B",
      sponsor: "A",
    }),
    17,
  );
});

test("all 729 combinations are tagged, with the Hot set about one third", () => {
  const combinations = agendaCombinations();
  assert.equal(combinations.length, 729);
  const hot = combinations.filter((combination) => combination.tag === "hot");
  assert.equal(hot.length, 243);
  assert.equal(
    hot.every((combination) => combination.score >= 13),
    true,
  );
});

test("a batch's tag is derived from its agenda set", () => {
  assert.equal(
    conflictTagFor({
      owner: "B",
      gm: "A",
      coach: "B",
      star: "A",
      young: "B",
      sponsor: "A",
    }),
    "hot",
  );
});
