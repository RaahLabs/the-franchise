import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { landDelayedEffects } from "../src/engine/delayed";
import { prepareSituation } from "../src/engine/phase";
import { resolveCardOption } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import { getTrust } from "../src/engine/trust";
import type { BatchConfig, Card, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const cards = await loadCards();
const s14 = cards.value.find((card) => card.id === "S14") as Card;
const context = { batch, roles, config: system };

function atS14(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState(batch, system),
    phase: 5,
    situation: "S14",
    chair: "gm",
    commitments: [],
    ...overrides,
  };
}

function highExposure(): BatchConfig {
  return {
    ...batch,
    scenario: { ...batch.scenario, concealmentExposure: "high" },
  };
}

test("S14 entry creates the chair's disclosure duty", () => {
  const entered = prepareSituation(atS14(), batch, system);
  const duty = entered.state.commitments.find(
    (commitment) => commitment.contentId === "disclose_24h",
  );
  assert.equal(duty?.from, "gm");
  assert.equal(duty?.to, "sponsor");
  assert.equal(duty?.status, "open");
});

test("an S14 partial disclosure logs a silent breach with no immediate penalty", () => {
  const entered = prepareSituation(atS14(), batch, system);
  const resolved = resolveCardOption(entered.state, s14, "B", [], context);
  const duty = resolved.state.commitments.find(
    (commitment) => commitment.contentId === "disclose_24h",
  );

  assert.equal(duty?.status, "broken");
  assert.equal(duty?.foundOut, false);
  assert.equal(duty?.discoveredOneOffCost, 5);
  assert.equal(resolved.state.oneOffCosts, 0);
  assert.equal(getTrust(resolved.state.trust, "sponsor", "gm"), 51);

  const broken = resolved.events.find((event) => event.type === "commitment_broken");
  assert.equal((broken?.payload as { silent?: boolean }).silent, true);

  const landed = landDelayedEffects(resolved.state, "S16", system);
  assert.equal(
    landed.state.commitments.find(
      (commitment) => commitment.contentId === "disclose_24h",
    )?.foundOut,
    false,
  );
  assert.equal(landed.state.oneOffCosts, 0);
});

test("a discovered S14 concealment applies the trust penalty and the 5-unit cost", () => {
  const high = highExposure();
  const entered = prepareSituation(atS14(), high, system);
  const resolved = resolveCardOption(
    entered.state,
    s14,
    "B",
    [],
    { ...context, batch: high },
  );
  const pending = resolved.state.pendingEffects.find(
    (effect) => effect.discovery === "disclose_24h",
  );
  assert.ok(pending);

  const landed = landDelayedEffects(resolved.state, "S16", system);
  const duty = landed.state.commitments.find(
    (commitment) => commitment.contentId === "disclose_24h",
  );
  assert.equal(duty?.foundOut, true);
  assert.equal(landed.state.oneOffCosts, 5);
  assert.equal(getTrust(landed.state.trust, "sponsor", "gm"), 43);
  assert.ok(landed.events.some((event) => event.type === "commitment_discovered"));
});

test("delegating an S14 concealment breaks the chair's own duty", () => {
  const entered = prepareSituation(atS14({ chair: "owner" }), batch, system);
  const resolved = resolveCardOption(
    entered.state,
    s14,
    "D",
    [],
    context,
    undefined,
    "conceal",
  );
  const duty = resolved.state.commitments.find(
    (commitment) => commitment.contentId === "disclose_24h",
  );

  assert.equal(duty?.from, "owner");
  assert.equal(duty?.status, "broken");
  assert.equal(duty?.foundOut, false);
  assert.equal(resolved.state.oneOffCosts, 0);
  assert.equal(getTrust(resolved.state.trust, "sponsor", "owner"), 60);
});
