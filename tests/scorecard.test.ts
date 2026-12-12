import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import {
  findRole,
  peopleScore,
  roleKpi,
  runwayScore,
  teamScorecard,
} from "../src/engine/scorecard";
import { createInitialState } from "../src/engine/state";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);
}

test("runway is the average of New-Era Brand, Selection Odds and Cohesion", () => {
  close(runwayScore(state), (30 + 40 + 60) / 3);
});

test("people is the average of all 30 trust cells", () => {
  // 30 cells at 50, plus the five role biases: +10 +10 -5 -10 +10 = +15
  close(peopleScore(state), 50.5);
});

test("team scorecard reports revenue, runway and people; the bracket trophy waits", () => {
  const corners = teamScorecard(state, system);
  assert.equal(corners.trophy, null);
  close(corners.revenue, 45.25);
  close(corners.runway, 43.333333333333336);
  close(corners.people, 50.5);
});

test("a team that missed the playoff scores the Q7 miss formula", () => {
  const out = teamScorecard(
    { ...state, path: "out", leagueWins: 5 },
    system,
  );
  assert.equal(out.trophy, 28);

  const floor = teamScorecard(
    { ...state, path: "out", leagueWins: 1 },
    system,
  );
  assert.equal(floor.trophy, 20);
});

test("role KPIs follow the formulas in section 2", () => {
  close(roleKpi(state, findRole(roles, "owner"), system), 49.15);
  close(roleKpi(state, findRole(roles, "gm"), system), 25.575);
  close(roleKpi(state, findRole(roles, "coach"), system), 15);
  close(roleKpi(state, findRole(roles, "star"), system), 67.6);
  close(roleKpi(state, findRole(roles, "young"), system), 39.4);
  close(roleKpi(state, findRole(roles, "sponsor"), system), 76);
});

test("the Sponsor KPI follows whoever is the face", () => {
  const sponsor = findRole(roles, "sponsor");
  const youngFace = { ...state, face: "young" as const };
  close(roleKpi(youngFace, sponsor, system), 0.6 * 30 + 0.4 * (100 - 30));
});
