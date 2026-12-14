import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { advancePhase, closePhase } from "../src/engine/phase";
import { profitIndex, revenueIndex } from "../src/engine/revenue";
import { findRole, roleKpi } from "../src/engine/scorecard";
import { firstSituationOfPhase } from "../src/engine/situations";
import { createInitialState } from "../src/engine/state";
import { adjustTrust } from "../src/engine/trust";
import type { BatchConfig, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);

function atPhase(phase: number, patch: Partial<GameState> = {}): GameState {
  const chair = batch.chairOrder[phase - 1]!;
  return {
    ...state,
    phase,
    situation: firstSituationOfPhase(phase),
    chair,
    closedPhases: Array.from({ length: phase - 1 }, (_, index) => index + 1),
    ...patch,
  };
}

function batchWithLeagueLuck(luck: number[]): BatchConfig {
  return { ...batch, luck: { ...batch.luck, league: luck } };
}

test("closing a phase decays Media Heat and records the closure", () => {
  const original = structuredClone(state);
  const result = closePhase(state, batch, system);

  assert.deepEqual(state, original);
  assert.equal(result.state.meters.media_heat, 24);
  assert.deepEqual(result.state.closedPhases, [1]);
  assert.equal(result.state.leagueWins, 0);
  assert.equal(result.state.path, null);
  assert.equal(result.block, undefined);
  assert.deepEqual(result.changes.map((change) => change.meter), ["media_heat"]);
  assert.equal(result.events[0]?.type, "phase_closed");
  assert.equal(result.events[1]?.type, "meter_changed");
});

test("a phase cannot be closed twice", () => {
  const once = closePhase(state, batch, system).state;
  assert.throws(() => closePhase(once, batch, system), /already closed/);
});

test("closing with roles captures one KPI snapshot per role", () => {
  const result = closePhase(state, batch, system, roles);

  assert.equal(result.state.kpiHistory.length, 6);
  for (const snapshot of result.state.kpiHistory) {
    assert.equal(snapshot.phase, 1);
    assert.equal(
      snapshot.value,
      roleKpi(result.state, findRole(roles, snapshot.role), system),
    );
  }

  const noRoles = closePhase(state, batch, system).state;
  assert.equal(noRoles.kpiHistory.length, 0);
});

test("each phase close records Revenue and Profit for the averaging question", () => {
  const first = closePhase(state, batch, system).state;
  assert.equal(first.revenueHistory.length, 1);
  assert.deepEqual(first.revenueHistory[0], {
    phase: 1,
    revenueIndex: revenueIndex(first.meters, 1, system),
    profitIndex: profitIndex(first.meters, 1, first.spend, system),
  });

  const second = closePhase(
    {
      ...first,
      phase: 2,
      situation: firstSituationOfPhase(2),
      chair: batch.chairOrder[1]!,
    },
    batch,
    system,
  ).state;
  assert.deepEqual(
    second.revenueHistory.map((snapshot) => snapshot.phase),
    [1, 2],
  );
  assert.deepEqual(second.revenueHistory[0], first.revenueHistory[0]);
  assert.deepEqual(second.revenueHistory[1], {
    phase: 2,
    revenueIndex: revenueIndex(second.meters, 2, system),
    profitIndex: profitIndex(second.meters, 2, second.spend, system),
  });
});

test("advancing requires a closed phase and rotates the chair", () => {
  assert.throws(() => advancePhase(state, batch, system), /must be closed/);

  const charged = adjustTrust(state.trust, "owner", "sponsor", 5, system);
  const closed = closePhase({ ...state, trust: charged.matrix }, batch, system).state;
  const advanced = advancePhase(closed, batch, system);

  assert.equal(advanced.state.phase, 2);
  assert.equal(advanced.state.situation, "S4");
  assert.equal(advanced.state.chair, "owner");
  assert.equal(advanced.state.bandwidth.owner, 8);
  assert.equal(advanced.state.bandwidth.star, 6);
  assert.equal(
    advanced.state.trust.find((cell) => cell.from === "owner" && cell.to === "sponsor")
      ?.phaseDelta,
    0,
  );
  assert.equal(advanced.events[0]?.type, "phase_advanced");
  assert.deepEqual(advanced.events[0]?.payload, {
    from: 1,
    to: 2,
    situation: "S4",
    chair: "owner",
  });
});

test("a neutral phase-2 block resolves to the expected wins and no fan swing", () => {
  const result = closePhase(atPhase(2), batch, system);

  assert.ok(result.block);
  assert.equal(result.block.matches, 4);
  assert.equal(result.block.strength, 60);
  assert.equal(result.block.expectedWins, 2);
  assert.equal(result.block.wins, 2);
  assert.equal(result.block.fanSentimentDelta, 0);
  assert.equal(result.state.leagueWins, 2);
  assert.equal(result.state.meters.fan_sentiment, 70);
  assert.ok(result.events.some((event) => event.type === "league_block_resolved"));
});

test("scripted luck can move the block and Fan Sentiment", () => {
  const result = closePhase(
    atPhase(2),
    batchWithLeagueLuck([2, 2, 0, 0, 0, 0]),
    system,
  );

  assert.equal(result.block?.wins, 4);
  assert.equal(result.block?.fanSentimentDelta, 3);
  assert.equal(result.state.meters.fan_sentiment, 73);
  assert.equal(result.state.leagueWins, 4);
});

test("results below expectation drop Fan Sentiment", () => {
  const weak = atPhase(2, {
    meters: { ...state.meters, team_strength: 0 },
  });
  const result = closePhase(
    weak,
    batchWithLeagueLuck([-1, -1, 0, 0, 0, 0]),
    system,
  );

  assert.equal(result.block?.expectedWins, 2);
  assert.equal(result.block?.wins, 0);
  assert.equal(result.block?.fanSentimentDelta, -3);
  // 70 is High, so the -3 drop is dampened to -2.
  assert.equal(result.state.meters.fan_sentiment, 68);
});

test("cohesion and a below-threshold Star Fitness move Strength", () => {
  const highCohesion = atPhase(2, {
    meters: { ...state.meters, cohesion: 70, star_fitness: 30 },
  });
  const result = closePhase(highCohesion, batch, system);

  // 60 + 4 (High Cohesion) - 6 (Fitness below 40) = 58.
  assert.equal(result.state.meters.team_strength, 58);
  assert.ok(
    result.events.some(
      (event) =>
        event.type === "meter_changed" && event.payload.source === "coupling:cohesion",
    ),
  );
  assert.ok(
    result.events.some(
      (event) =>
        event.type === "meter_changed" && event.payload.source === "coupling:star_fitness",
    ),
  );
});

test("Low Cohesion costs Strength", () => {
  const lowCohesion = atPhase(2, {
    meters: { ...state.meters, cohesion: 20 },
  });
  const result = closePhase(lowCohesion, batch, system);
  assert.equal(result.state.meters.team_strength, 56);
});

test("Media Heat decay follows the spiral rule when already Low", () => {
  const cold = atPhase(1, {
    meters: { ...state.meters, media_heat: 20 },
  });
  const result = closePhase(cold, batch, system);
  // -4 on a Low meter lands at -6.
  assert.equal(result.state.meters.media_heat, 14);
});

test("the qualification path is set after phase 4", () => {
  const out = closePhase(
    atPhase(4, {
      meters: { ...state.meters, team_strength: 0, cohesion: 60 },
    }),
    batch,
    system,
  );
  assert.equal(out.state.leagueWins, 2);
  assert.equal(out.path, "out");
  assert.equal(out.state.path, "out");
  assert.equal(out.state.trophyToDate, 20);
  assert.ok(out.events.some((event) => event.type === "path_set"));

  const bubble = closePhase(
    atPhase(4, { leagueWins: 6 }),
    batch,
    system,
  );
  assert.equal(bubble.state.leagueWins, 9);
  assert.equal(bubble.path, "bubble");
  assert.equal(bubble.state.trophyToDate, 64);

  const contender = closePhase(
    atPhase(4, { leagueWins: 10 }),
    batch,
    system,
  );
  assert.equal(contender.state.leagueWins, 13);
  assert.equal(contender.path, "contender");
  assert.equal(contender.state.trophyToDate, 93);
});

test("closing phase 6 and advancing completes the game", () => {
  const final = atPhase(6);
  const closed = closePhase(final, batch, system);
  assert.equal(closed.state.status, "in_progress");

  const advanced = advancePhase(closed.state, batch, system);
  assert.equal(advanced.state.status, "complete");
  assert.equal(advanced.events[0]?.type, "game_complete");
});

test("advancing after phase 6 is rejected once the game is complete", () => {
  const closed = closePhase(atPhase(6), batch, system).state;
  const complete = advancePhase(closed, batch, system).state;
  assert.throws(() => advancePhase(complete, batch, system), /game is complete/);
});
