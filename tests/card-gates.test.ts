import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { projectCard } from "../src/engine/card-projection";
import { resolveCardOption, resolveCardReply } from "../src/engine/resolve";
import { findRole, roleKpi } from "../src/engine/scorecard";
import { createInitialState } from "../src/engine/state";
import { getTrust } from "../src/engine/trust";
import type { Card, GameState, RoleId } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const cards = (await loadCards()).value;
const context = { batch, roles, config: system };

function card(id: string): Card {
  const found = cards.find((candidate) => candidate.id === id);
  assert.ok(found, `missing card ${id}`);
  return found;
}

function at(
  cardId: string,
  phase: number,
  chair: RoleId,
  overrides: Partial<GameState> = {},
): GameState {
  return {
    ...createInitialState(batch, system),
    phase,
    situation: cardId,
    chair,
    commitments: [],
    ...overrides,
  };
}

function withTrust(
  state: GameState,
  from: RoleId,
  to: RoleId,
  value: number,
): GameState {
  return {
    ...state,
    trust: state.trust.map((cell) =>
      cell.from === from && cell.to === to
        ? { ...cell, value, phaseDelta: 0 }
        : cell,
    ),
  };
}

function withFlatTrust(state: GameState, value: number): GameState {
  return {
    ...state,
    trust: state.trust.map((cell) => ({ ...cell, value, phaseDelta: 0 })),
  };
}

function kpi(state: GameState, role: RoleId): number {
  return roleKpi(state, findRole(roles, role), system);
}

test("S6 hides the Owner's cost question until OneOffCosts is above 0", () => {
  const s6 = card("S6");

  const withoutCost = resolveCardOption(
    at("S6", 2, "owner"),
    s6,
    "A",
    [],
    context,
  );
  assert.equal(withoutCost.state.oneOffCosts, 0);
  const noQuestion = projectCard(withoutCost.state, s6, "owner", context);
  assert.equal(noQuestion.kind, "participant");
  if (noQuestion.kind !== "participant") return;
  assert.deepEqual(
    noQuestion.reply?.choices.map((choice) => choice.id),
    ["approve"],
  );

  const withCost = resolveCardOption(
    at("S6", 2, "owner"),
    s6,
    "B",
    [],
    context,
  );
  assert.equal(withCost.state.oneOffCosts, 2);
  const question = projectCard(withCost.state, s6, "owner", context);
  assert.equal(question.kind, "participant");
  if (question.kind !== "participant") return;
  assert.deepEqual(
    question.reply?.choices.map((choice) => choice.id),
    ["approve", "question_cost"],
  );
});

test("participant options hide S2's purse-gated B below 32 and show it at 32", () => {
  const s2 = card("S2");
  const state = at("S2", 1, "coach");

  const below = projectCard({ ...state, purse: 31 }, s2, "owner", context);
  assert.equal(below.kind, "participant");
  if (below.kind !== "participant") return;
  assert.deepEqual(
    below.options.map((option) => option.id),
    ["A", "C"],
  );

  const atGate = projectCard({ ...state, purse: 32 }, s2, "owner", context);
  assert.equal(atGate.kind, "participant");
  if (atGate.kind !== "participant") return;
  assert.deepEqual(
    atGate.options.map((option) => option.id),
    ["A", "B", "C"],
  );
});

test("S10's Sponsor trust for asking to be told needs the Sponsor-first add-on", () => {
  const s10 = card("S10");

  function replyDelta(addonIds: string[]): number {
    const resolved = resolveCardOption(
      at("S10", 4, "gm"),
      s10,
      "A",
      addonIds,
      context,
    );
    const before = getTrust(resolved.state.trust, "sponsor", "gm");
    const replied = resolveCardReply(
      resolved.state,
      s10,
      "A",
      "sponsor",
      "ask_scan",
      system,
    );
    return getTrust(replied.state.trust, "sponsor", "gm") - before;
  }

  assert.equal(replyDelta([]), 0);
  assert.equal(replyDelta(["sponsor_first"]), 1);
});

test("S12's Star delegate menu hides the public endorsement below 35 trust", () => {
  const s12 = card("S12");
  const base = at("S12", 4, "gm");

  const high = projectCard(
    withTrust(base, "star", "gm", 40),
    s12,
    "star",
    context,
  );
  assert.equal(high.kind, "participant");
  if (high.kind !== "participant") return;
  assert.deepEqual(high.delegateMenu, {
    optionId: "A",
    label: "The Star answers",
    choices: [
      { id: "endorse_public", label: "Endorse him warmly in public" },
      {
        id: "endorse_private",
        label: "Endorse him privately to the selectors",
      },
      { id: "decline", label: "Decline for now" },
    ],
  });

  const lowState = withTrust(base, "star", "gm", 30);
  const low = projectCard(lowState, s12, "star", context);
  assert.equal(low.kind, "participant");
  if (low.kind !== "participant") return;
  assert.deepEqual(low.delegateMenu, {
    optionId: "A",
    label: "The Star answers",
    choices: [
      {
        id: "endorse_private",
        label: "Endorse him privately to the selectors",
      },
      { id: "decline", label: "Decline for now" },
    ],
  });

  assert.throws(() =>
    resolveCardOption(
      lowState,
      s12,
      "A",
      [],
      context,
      undefined,
      "endorse_public",
    ),
  );
  const resolved = resolveCardOption(
    withTrust(base, "star", "gm", 40),
    s12,
    "A",
    [],
    context,
    undefined,
    "endorse_public",
  );
  assert.equal(
    resolved.state.cardChoices.find((choice) => choice.cardId === "S12")
      ?.delegateChoiceId,
    "endorse_public",
  );
  const afterCall = projectCard(resolved.state, s12, "star", context);
  assert.equal(afterCall.kind, "participant");
  if (afterCall.kind !== "participant") return;
  assert.equal(afterCall.delegateMenu, null);

  const otherRole = projectCard(
    withTrust(base, "star", "gm", 40),
    s12,
    "owner",
    context,
  );
  assert.equal(otherRole.kind, "participant");
  if (otherRole.kind !== "participant") return;
  assert.equal(otherRole.delegateMenu, null);
});

test("S17 sends the stats insert only to the higher-KPI role", () => {
  const s17 = card("S17");
  const text = "The stats make your case better than anyone's.";
  const insert = s17.inserts.find((candidate) => candidate.roleByHigherKpi);
  assert.equal(insert?.role, "star");
  assert.equal(insert?.roleByHigherKpi, "young");
  assert.equal(insert?.text, text);

  const base = withFlatTrust(at("S17", 6, "star"), 50);
  const withMeters = (
    star: { fitness: number; brand: number },
    young: { odds: number; brand: number },
    kpiHistory: GameState["kpiHistory"],
  ): GameState => ({
    ...base,
    meters: {
      ...base.meters,
      star_fitness: star.fitness,
      star_brand: star.brand,
      young_selection_odds: young.odds,
      new_era_brand: young.brand,
    },
    kpiHistory,
  });

  const staleStarHistory: GameState["kpiHistory"] = [
    { phase: 5, role: "star", value: 99 },
    { phase: 5, role: "young", value: 0 },
  ];
  const youngHigher = withMeters(
    { fitness: 20, brand: 20 },
    { odds: 80, brand: 80 },
    staleStarHistory,
  );
  assert.ok(kpi(youngHigher, "young") > kpi(youngHigher, "star"));

  const starView = projectCard(youngHigher, s17, "star", context);
  assert.equal(starView.kind, "participant");
  if (starView.kind !== "participant") return;
  assert.deepEqual(starView.inserts, []);
  assert.equal(JSON.stringify(starView).includes("this insert belongs"), false);

  const youngView = projectCard(youngHigher, s17, "young", context);
  assert.equal(youngView.kind, "participant");
  if (youngView.kind !== "participant") return;
  assert.deepEqual(youngView.inserts, [{ role: "young", text }]);

  const staleYoungHistory: GameState["kpiHistory"] = [
    { phase: 5, role: "star", value: 0 },
    { phase: 5, role: "young", value: 99 },
  ];
  const starHigher = withMeters(
    { fitness: 90, brand: 90 },
    { odds: 10, brand: 10 },
    staleYoungHistory,
  );
  assert.ok(kpi(starHigher, "star") > kpi(starHigher, "young"));
  const starHigh = projectCard(starHigher, s17, "star", context);
  assert.equal(starHigh.kind, "participant");
  if (starHigh.kind !== "participant") return;
  assert.deepEqual(starHigh.inserts, [{ role: "star", text }]);

  const tie = withMeters(
    { fitness: 60, brand: 60 },
    { odds: 60, brand: 60 },
    [],
  );
  assert.equal(kpi(tie, "star"), kpi(tie, "young"));
  const tieStar = projectCard(tie, s17, "star", context);
  assert.equal(tieStar.kind, "participant");
  if (tieStar.kind !== "participant") return;
  assert.deepEqual(tieStar.inserts, [{ role: "star", text }]);
  const tieYoung = projectCard(tie, s17, "young", context);
  assert.equal(tieYoung.kind, "participant");
  if (tieYoung.kind !== "participant") return;
  assert.deepEqual(tieYoung.inserts, []);
});
