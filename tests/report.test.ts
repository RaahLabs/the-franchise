import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadFindingsOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  buildIndividualReport,
  buildReport,
  turningPoints,
} from "../src/engine/report";
import { createInitialState } from "../src/engine/state";
import type { BehaviourSample, EngineEvent, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const findingsLibrary = await loadFindingsOrThrow();

function completeState(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState(batch, system),
    status: "complete",
    ...overrides,
  };
}

function sample(
  player: BehaviourSample["player"],
  spectrum: BehaviourSample["spectrum"],
  pole: string,
  situation = "S1",
): BehaviourSample {
  return {
    player,
    cardId: situation,
    situation,
    spectrum,
    pole,
    source: "primary",
  };
}

test("reports refuse to build before the game is complete", () => {
  const state = createInitialState(batch, system);
  assert.throws(
    () => buildReport({ state, events: [], roles, batch, config: system }),
    /only after the game is complete/,
  );
});

test("a report carries the twelve spectra, team view and scoreboard", () => {
  const state = completeState({
    samples: [
      sample("coach", "probing", "investigates"),
      sample("coach", "probing", "investigates", "S4"),
      sample("coach", "probing", "waits", "S5"),
      sample("star", "ego", "credit_shared"),
    ],
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
  });

  assert.equal(report.spectra.coach.length, 12);
  assert.equal(report.teamSpectra.length, 12);
  assert.equal(
    report.spectra.coach.find((row) => row.spectrum === "probing")?.enoughData,
    true,
  );
  assert.equal(
    report.spectra.coach.find((row) => row.spectrum === "probing")?.samples,
    3,
  );
  assert.equal(
    report.teamSpectra.find((row) => row.spectrum === "ego")?.samples,
    1,
  );
  assert.equal(report.scoreboard.kpis.length, 6);
  assert.equal(
    report.scoreboard.kpis.find((kpi) => kpi.role === "owner")?.role,
    "owner",
  );
  assert.equal(typeof report.scoreboard.corners.people, "number");
});

test("turning points group effects by source and keep the largest eight", () => {
  const events: EngineEvent[] = [];
  for (let index = 1; index <= 10; index++) {
    events.push({
      seq: events.length + 1,
      type: "meter_changed",
      actor: "coach",
      payload: {
        meter: "cohesion",
        before: 50,
        delta: index,
        after: 50 + index,
        source: `S${index}/A`,
      },
    });
  }
  events.push({
    seq: events.length + 1,
    type: "trust_changed",
    actor: "coach",
    payload: {
      from: "star",
      to: "coach",
      requested: -8,
      applied: -8,
      value: 42,
      source: "S10/B",
    },
  });

  const points = turningPoints(events);
  assert.equal(points.length, 8);
  assert.equal(points[0]?.source, "S10/A");
  assert.equal(points[0]?.meterEffect, 10);
  const trustPoint = points.find((point) => point.source === "S10/B");
  assert.equal(trustPoint?.trustEffect, 8);
  assert.equal(trustPoint?.situation, "S10");
});

test("polls carry truth and match, while the baseline stays pending", () => {
  const state = completeState({
    pollAnswers: [
      {
        id: "P1",
        role: "coach",
        subject: "owner",
        phase: 2,
        optionId: batch.agendas.owner,
        confidence: "sure",
      },
      {
        id: "P2",
        role: "star",
        subject: "gm",
        phase: 2,
        optionId: "C",
        confidence: "guess",
      },
    ],
    restate: {
      cardId: "S5",
      stances: {},
      revealed: true,
      understood: { coach: "yes" },
      chairAccuracy: 0.6,
    },
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
  });

  assert.equal(report.polls.answers[0]?.matched, true);
  assert.equal(report.polls.answers[0]?.truth, batch.agendas.owner);
  assert.equal(report.polls.accuracy.total, 2);
  assert.equal(report.polls.baseline, null);
  assert.equal(report.polls.restateAccuracy, 0.6);
  assert.equal(report.polls.understood.coach, "yes");
});

test("the reveal names each actual agenda and the discovered breaches", () => {
  const state = completeState({
    commitments: [
      {
        id: "C1",
        from: "owner",
        to: "sponsor",
        contentId: "owner_face_season",
        madeAtSituation: "S1",
        dueSituation: "S18",
        status: "broken",
        foundOut: true,
      },
    ],
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
  });

  assert.equal(report.reveal.roles.length, 6);
  assert.equal(
    report.reveal.roles.find((role) => role.role === "owner")?.agendaId,
    batch.agendas.owner,
  );
  assert.deepEqual(report.reveal.discovered, ["C1"]);
  assert.equal(report.commitments[0]?.status, "broken");
});

test("routes, credit and blame are read from logged action tags", () => {
  const events: EngineEvent[] = [
    {
      seq: 1,
      type: "option_selected",
      actor: "coach",
      payload: {
        cardId: "S8",
        optionId: "A",
        route: "direct_private",
        logTags: { credit: "coach", blame: "star" },
        target: "star",
      },
    },
    {
      seq: 2,
      type: "goal_tagged",
      actor: "coach",
      payload: {
        cardId: "S8",
        optionId: "A",
        tag: "team_first",
        serves: ["star", "young"],
      },
    },
  ];
  const report = buildReport({
    state: completeState(),
    events,
    roles,
    batch,
    config: system,
  });

  assert.deepEqual(report.routes, [
    {
      cardId: "S8",
      actor: "coach",
      optionId: "A",
      route: "direct_private",
    },
  ]);
  assert.equal(report.creditBlame.credit.length, 2);
  assert.equal(report.creditBlame.blame[0]?.target, "star");
  assert.equal(report.creditBlame.blame[0]?.tags.blame, "star");
});

test("an individual report selects moments in different spectra", () => {
  const state = completeState({
    samples: [
      sample("coach", "probing", "investigates", "S1"),
      sample("coach", "probing", "waits", "S2"),
      sample("coach", "probing", "investigates", "S4"),
      sample("coach", "ego", "credit_shared", "S5"),
      sample("coach", "ego", "ego_hold", "S6"),
      sample("coach", "ego", "ego_hold", "S7"),
      sample("coach", "dialogue", "opens", "S8"),
      sample("coach", "dialogue", "waits", "S9"),
      sample("coach", "dialogue", "opens", "S10"),
    ],
    kpiHistory: [{ phase: 1, role: "coach", value: 55 }],
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
  });
  const individual = buildIndividualReport(
    state,
    "coach",
    report.spectra.coach,
  );

  assert.equal(individual.moments.length, 3);
  assert.equal(
    new Set(individual.moments.map((moment) => moment.spectrum)).size,
    3,
  );
  assert.deepEqual(individual.reflectionRows, ["dialogue", "ego"]);
  assert.equal(individual.kpiHistory.length, 1);
  assert.equal(individual.spectra.length, 12);
});

test("a person with fewer than three samples is still reported as not enough", () => {
  const state = completeState({
    samples: [sample("star", "sharing", "shares_openly")],
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
  });
  const individual = buildIndividualReport(
    state,
    "star",
    report.spectra.star,
  );
  const sharing = individual.spectra.find(
    (row) => row.spectrum === "sharing",
  );
  assert.equal(sharing?.enoughData, false);
  assert.equal(sharing?.samples, 1);
  assert.deepEqual(individual.reflectionRows, []);
});

test("the report includes findings when the library is supplied", () => {
  const state = completeState({
    claims: [
      {
        cardId: "S14",
        role: "gm",
        claimId: "gm_no_penalty",
        label: "There is no penalty",
        kind: "claim",
        truth: false,
        matched: false,
      },
    ],
  });
  const report = buildReport({
    state,
    events: [],
    roles,
    batch,
    config: system,
    findingsLibrary,
  });
  assert.ok(
    report.findings.some(
      (finding) =>
        finding.id === "F9" &&
        finding.line === "Some information was held back or reshaped.",
    ),
  );
});

test("the report leaves findings empty without a library", () => {
  const report = buildReport({
    state: completeState(),
    events: [],
    roles,
    batch,
    config: system,
  });
  assert.deepEqual(report.findings, []);
});
