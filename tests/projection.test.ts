import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { chooseLifelineReveal } from "../src/engine/lifelines";
import { projectState, type ParticipantProjection } from "../src/engine/projection";
import { stateHash } from "../src/engine/replay";
import { findRole } from "../src/engine/scorecard";
import { createInitialState } from "../src/engine/state";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const context = { roles, system, batch };

function participant(viewer: Parameters<typeof projectState>[1]): ParticipantProjection {
  const projection = projectState(state, viewer, context);
  assert.equal(projection.kind, "participant");
  return projection as ParticipantProjection;
}

function participantOf(
  current: typeof state,
  viewer: Parameters<typeof projectState>[1],
): ParticipantProjection {
  const projection = projectState(current, viewer, context);
  assert.equal(projection.kind, "participant");
  return projection as ParticipantProjection;
}

test("a participant sees their own private card and nobody else's", () => {
  const star = participant("star");
  const starRole = findRole(roles, "star");
  const text = JSON.stringify(star);

  assert.equal(star.own.privateCard.fact, starRole.private.fact);
  assert.equal(star.own.privateCard.agenda.id, batch.agendas.star);

  for (const other of roles.filter((role) => role.id !== "star")) {
    assert.equal(text.includes(other.private.fact), false, `${other.id} fact leaked`);
  }

  for (const agenda of starRole.private.agendas.filter(
    (candidate) => candidate.id !== batch.agendas.star,
  )) {
    assert.equal(text.includes(agenda.text), false, "unassigned agenda leaked");
  }
});

test("a participant projection omits engine secrets", () => {
  const projection = participant("young");
  assert.equal("seed" in projection, false);
  assert.equal("trust" in projection, false);
  assert.equal("scenario" in projection, false);
  assert.equal("pendingEffects" in projection, false);
  assert.equal("commitments" in projection, false);
  assert.equal("flags" in projection, false);
});

test("public cards are visible for all six roles, with no private fields", () => {
  const projection = participant("owner");
  assert.equal(projection.publicRoles.length, 6);
  for (const card of projection.publicRoles) {
    assert.equal("private" in card, false);
    assert.equal(card.id.length > 0, true);
  }
});

test("every participant sees the public Fan Sentiment band and revenue index", () => {
  const projection = participant("young");
  assert.equal(projection.public.fanSentimentBand, "high");
  assert.equal(projection.public.revenueIndex, 70.25);
  const fan = projection.meters.find((meter) => meter.id === "fan_sentiment");
  assert.equal(fan?.visible, true);
  assert.equal(fan?.band, "high");
  assert.equal(fan?.exact, undefined);
});

test("only the GM sees bands for every team meter", () => {
  const gm = participant("gm");
  assert.equal(gm.meters.every((meter) => meter.visible), true);
  assert.equal(gm.meters.every((meter) => meter.exact === undefined), true);
  assert.equal(gm.meters.find((meter) => meter.id === "star_fitness")?.band, "high");
});

test("only the Coach sees exact Star Fitness", () => {
  const coach = participant("coach");
  const fitness = coach.meters.find((meter) => meter.id === "star_fitness");
  const strength = coach.meters.find((meter) => meter.id === "team_strength");
  assert.equal(fitness?.exact, 70);
  assert.equal(fitness?.band, "high");
  assert.equal(strength?.visible, false);
});

test("own KPI is null during play and visible at a phase end", () => {
  assert.equal(participant("star").own.kpi, null);

  const projection = projectState(state, "star", { ...context, phaseEnded: true });
  assert.equal(projection.kind, "participant");
  const atPhaseEnd = projection as ParticipantProjection;
  assert.ok(atPhaseEnd.own.kpi !== null);
  assert.ok(Math.abs(atPhaseEnd.own.kpi - 67.6) < 1e-9);
});

test("the chair and own bandwidth are visible", () => {
  const star = participant("star");
  const coach = participant("coach");
  assert.equal(star.chair, "coach");
  assert.equal(star.own.bandwidth, 6);
  assert.equal(coach.own.bandwidth, 8);
});

test("the facilitator gets the full state", () => {
  const projection = projectState(state, "facilitator", context);
  assert.equal(projection.kind, "facilitator");
  if (projection.kind === "facilitator") {
    assert.equal(stateHash(projection.state), stateHash(state));
    assert.equal(projection.roles.length, 6);
  }
});

test("only the two sides of a promise see it", () => {
  const withPromise = {
    ...state,
    commitments: [
      {
        id: "C1",
        from: "coach" as const,
        to: "young" as const,
        contentId: "young_captain_next_year",
        madeAtSituation: "S1",
        dueSituation: "S18",
        status: "open" as const,
      },
    ],
  };

  const coach = participantOf(withPromise, "coach");
  const young = participantOf(withPromise, "young");
  const owner = participantOf(withPromise, "owner");

  assert.equal(coach.own.commitments.length, 1);
  assert.equal(young.own.commitments.length, 1);
  assert.equal(owner.own.commitments.length, 0);
  assert.equal(
    JSON.stringify(owner).includes("young_captain_next_year"),
    false,
  );
});

test("a role sees only its own KPI history", () => {
  const withHistory = {
    ...state,
    kpiHistory: [
      { phase: 1, role: "star" as const, value: 67.6 },
      { phase: 1, role: "owner" as const, value: 49.15 },
    ],
  };

  const star = participantOf(withHistory, "star");
  const owner = participantOf(withHistory, "owner");
  const coach = participantOf(withHistory, "coach");

  assert.deepEqual(star.own.kpiHistory, [
    { phase: 1, role: "star", value: 67.6 },
  ]);
  assert.deepEqual(owner.own.kpiHistory, [
    { phase: 1, role: "owner", value: 49.15 },
  ]);
  assert.deepEqual(coach.own.kpiHistory, []);
});

test("a lifeline is private to its earner until the reveal, then the holder is told", () => {
  const opened = {
    ...state,
    lifelines: [
      {
        id: "L1",
        earner: "gm" as const,
        target: "owner" as const,
        situation: "S1",
        rewardApplied: false,
      },
    ],
  };

  const beforeGm = participantOf(opened, "gm");
  const beforeOwner = participantOf(opened, "owner");
  assert.equal(beforeGm.own.lifelines.length, 1);
  assert.equal(beforeOwner.own.lifelinesUsedOn.length, 0);

  const revealed = chooseLifelineReveal(
    opened,
    "L1",
    "gm",
    "private_fact",
    roles,
    batch,
    system,
  ).state;

  const gm = participantOf(revealed, "gm");
  const owner = participantOf(revealed, "owner");
  const star = participantOf(revealed, "star");

  assert.equal(gm.own.lifelines[0]?.revealChoice, "private_fact");
  assert.equal(owner.own.lifelinesUsedOn.length, 1);
  assert.equal(owner.own.lifelinesUsedOn[0]?.earner, "gm");
  assert.equal(owner.own.lifelinesUsedOn[0]?.revealChoice, "private_fact");
  assert.equal(star.own.lifelinesUsedOn.length, 0);
  assert.equal(star.own.lifelines.length, 0);
});
