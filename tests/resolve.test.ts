import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { landDelayedEffects } from "../src/engine/delayed";
import {
  resolveCardOption,
  resolveCardReply,
  type ResolveContext,
} from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type { Card, GameState } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const context: ResolveContext = { batch, roles, config: system };

const text = await readFile(
  path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
  "utf8",
);
const valid = JSON.parse(text) as Card;

function cardWith(mutate: (card: Card) => void): Card {
  const card = structuredClone(valid);
  mutate(card);
  return card;
}

function resolve(
  current: GameState,
  card: Card,
  optionId = "A",
  addonIds: string[] = [],
  ctx: ResolveContext = context,
) {
  return resolveCardOption(current, card, optionId, addonIds, ctx);
}

test("resolving an option applies meters, trust, bandwidth and a log", () => {
  const original = structuredClone(state);
  const result = resolve(state, valid);

  assert.deepEqual(state, original);
  assert.equal(result.state.bandwidth.coach, 7);
  assert.equal(result.state.meters.team_strength, 64);
  // New-Era starts Low, so a -2 drop is amplified to -3.
  assert.equal(result.state.meters.new_era_brand, 27);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "star" && cell.to === "coach")?.value,
    53,
  );
  assert.deepEqual(result.state.resolvedCards, ["S1"]);
  assert.deepEqual(result.state.cardChoices, [
    {
      cardId: "S1",
      optionId: "A",
      addonIds: [],
      trustApplied: [{ from: "star", to: "coach", applied: 3 }],
    },
  ]);
  assert.deepEqual(
    result.events.map((event) => event.type),
    [
      "option_selected",
      "goal_tagged",
      "bandwidth_spent",
      "meter_changed",
      "meter_changed",
      "trust_changed",
    ],
  );
  assert.equal(result.changes.length, 2);
  assert.equal(result.trustChanges[0]?.applied, 3);
  assert.deepEqual(result.logTags, {});
  assert.deepEqual(result.replies, []);
});

test("an option outside the current situation or phase is rejected", () => {
  assert.throws(() => resolve({ ...state, situation: "S2" }, valid), /not the current situation/);
  assert.throws(() => resolve({ ...state, phase: 2 }, valid), /is phase 1/);
});

test("a card cannot be resolved twice", () => {
  const first = resolve(state, valid).state;
  assert.throws(() => resolve(first, valid), /already been resolved/);
});

test("unknown options, add-ons and duplicate add-ons are rejected", () => {
  assert.throws(() => resolve(state, valid, "Z"), /no option Z/);

  const withAddon = cardWith((card) => {
    card.addons = [
      { id: "A1", label: "Consult", cost: 1, effects: {} },
    ];
  });
  assert.throws(() => resolve(state, withAddon, "A", ["Z"]), /no add-on Z/);
  assert.throws(() => resolve(state, withAddon, "A", ["A1", "A1"]), /cannot be selected twice/);
});

test("add-on effects and costs are part of the same decision", () => {
  const card = cardWith((candidate) => {
    candidate.addons = [
      {
        id: "A1",
        label: "Consult the Owner",
        cost: 1,
        effects: { cohesion: 2 },
        trust: [{ from: "owner", to: "chair", delta: -1 }],
      },
    ];
  });

  const result = resolve(state, card, "A", ["A1"]);
  assert.equal(result.state.bandwidth.coach, 6);
  assert.equal(result.state.meters.cohesion, 62);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "owner" && cell.to === "coach")?.value,
    49,
  );
});

test("at most two add-ons may be taken", () => {
  const card = cardWith((candidate) => {
    candidate.addons = ["A1", "A2", "A3"].map((id) => ({
      id,
      label: id,
      cost: 0,
      effects: {},
    }));
  });

  assert.throws(() => resolve(state, card, "A", ["A1", "A2", "A3"]), /at most 2 add-ons/);
  assert.equal(resolve(state, card, "A", ["A1", "A2"]).state.bandwidth.coach, 7);
});

test("purse requirements lock an option until the purse is high enough", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.requires = "purse>=32";
  });

  assert.throws(() => resolve(state, card), /requirement "purse>=32" is not met/);

  const unavailable: ResolveContext = {
    ...context,
    requirementMet: () => false,
  };
  assert.throws(() => resolve(state, card, "A", [], unavailable), /is not available/);

  const available: ResolveContext = {
    ...context,
    requirementMet: (requires) => requires === "purse>=32",
  };
  assert.equal(resolve(state, card, "A", [], available).state.resolvedCards[0], "S1");
});

test("delayed effects are scheduled with concrete roles and an exact due situation", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.delayed = [
      {
        after: 2,
        effects: { cohesion: -2 },
        trust: [{ from: "young", to: "chair", delta: 4 }],
        note: "The room remembers.",
      },
    ];
  });

  const result = resolve(state, card);
  assert.equal(result.state.pendingEffects.length, 1);
  const pending = result.state.pendingEffects[0]!;
  assert.equal(pending.id, "DS1-A-1");
  assert.equal(pending.dueSituation, "S3");
  assert.equal(pending.sourceCard, "S1");
  assert.deepEqual(pending.trust, [{ from: "young", to: "coach", delta: 4 }]);
  assert.equal(pending.note, "The room remembers.");
  assert.ok(result.events.some((event) => event.type === "effect_scheduled"));
});

test("delayed effects land once, at their due situation", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.delayed = [
      {
        after: 2,
        effects: { cohesion: -2 },
        trust: [{ from: "young", to: "chair", delta: 4 }],
      },
    ];
  });
  const scheduled = resolve(state, card).state;

  const early = landDelayedEffects(scheduled, "S2", system);
  assert.equal(early.landed.length, 0);
  assert.deepEqual(early.state, scheduled);

  const landed = landDelayedEffects(scheduled, "S3", system);
  assert.deepEqual(landed.landed, ["DS1-A-1"]);
  assert.equal(landed.state.meters.cohesion, 58);
  assert.equal(
    landed.state.trust.find((cell) => cell.from === "young" && cell.to === "coach")?.value,
    54,
  );
  assert.equal(landed.state.pendingEffects.length, 0);
  assert.ok(landed.events.some((event) => event.type === "delayed_effect_landed"));

  const again = landDelayedEffects(landed.state, "S3", system);
  assert.equal(again.landed.length, 0);
});

test("overdue delayed effects still land, in scheduling order", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.delayed = [
      { after: 2, effects: { cohesion: -2 } },
      { after: 2, effects: { fan_sentiment: 2 } },
    ];
  });
  const scheduled = resolve(state, card).state;
  const landed = landDelayedEffects(scheduled, "S4", system);

  assert.deepEqual(landed.landed, ["DS1-A-1", "DS1-A-2"]);
  assert.equal(landed.state.meters.cohesion, 58);
  assert.equal(landed.state.meters.fan_sentiment, 72);
});

test("outcome text is read from the band after the effects", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.outcomeMeter = "cohesion";
    candidate.outcomes = { A: { mid: "The room settles." } };
  });

  const result = resolve(state, card);
  assert.deepEqual(result.outcome, {
    optionId: "A",
    meter: "cohesion",
    band: "mid",
    text: "The room settles.",
  });
  const event = result.events.find((candidate) => candidate.type === "outcome_resolved");
  assert.equal(event?.payload.text, "The room settles.");
});

test("satisfying both active triggers opens a lifeline during resolution", () => {
  const card = cardWith((candidate) => {
    candidate.options[0]!.satisfies = [
      "revenue_linked_proposals",
      "early_heads_up",
    ];
  });

  const result = resolve(state, card);
  assert.equal(result.state.lifelines.length, 1);
  assert.equal(result.state.lifelines[0]?.earner, "coach");
  assert.equal(result.state.lifelines[0]?.target, "owner");
  assert.ok(result.events.some((event) => event.type === "lifeline_opened"));
});

test("a role replies once after the option is resolved", () => {
  const card = cardWith((candidate) => {
    candidate.replies = [
      {
        toOption: "A",
        role: "star",
        choices: [
          {
            id: "R1",
            label: "Back it publicly",
            effects: { fan_sentiment: 2 },
            trust: [{ from: "star", to: "chair", delta: 2 }],
            tag: "public_support",
          },
        ],
      },
    ];
  });

  assert.throws(
    () => resolveCardReply(state, card, "A", "star", "R1", system),
    /has not been resolved yet/,
  );

  const resolved = resolve(state, card).state;
  const reply = resolveCardReply(resolved, card, "A", "star", "R1", system);

  assert.equal(reply.state.meters.fan_sentiment, 72);
  assert.equal(
    reply.state.trust.find((cell) => cell.from === "star" && cell.to === "coach")?.value,
    55,
  );
  assert.deepEqual(reply.state.replyChoices, [
    { cardId: "S1", role: "star", choiceId: "R1", tag: "public_support" },
  ]);
  assert.equal(reply.tag, "public_support");
  assert.equal(reply.events[0]?.type, "reply_chosen");

  assert.throws(
    () => resolveCardReply(reply.state, card, "A", "star", "R1", system),
    /already replied/,
  );
});

test("a reply must target a real reply choice and role", () => {
  const card = cardWith((candidate) => {
    candidate.replies = [
      {
        toOption: "A",
        role: "star",
        choices: [{ id: "R1", label: "Back it", effects: {} }],
      },
    ];
  });
  const resolved = resolve(state, card).state;

  assert.throws(
    () => resolveCardReply(resolved, card, "A", "coach", "R1", system),
    /no coach reply/,
  );
  assert.throws(
    () => resolveCardReply(resolved, card, "B", "star", "R1", system),
    /chose option A, not B/,
  );
  assert.throws(
    () => resolveCardReply(resolved, card, "A", "star", "Z", system),
    /no choice Z/,
  );
});

test("the same card, option and add-ons replay to the same state and log", () => {
  const a = resolve(state, valid);
  const b = resolve(state, valid);
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.events, b.events);
});
