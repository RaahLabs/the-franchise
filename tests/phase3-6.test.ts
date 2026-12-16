import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { applyCardVariant } from "../src/content/deck";
import {
  consultRole,
  decideIdea,
  makeClaim,
  pitchIdea,
} from "../src/engine/actions";
import { landDelayedEffects } from "../src/engine/delayed";
import { scenarioValue } from "../src/engine/scenario";
import { settlePromiseLedger } from "../src/engine/commitments";
import { prepareSituation } from "../src/engine/phase";
import { resolveCardOption, resolveCardReply } from "../src/engine/resolve";
import { createInitialState } from "../src/engine/state";
import type {
  Card,
  GameState,
  IdeaMenu,
} from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);

function baseCard(overrides: Partial<Card> = {}): Card {
  return {
    id: "S4",
    phase: 2,
    title: "Test card",
    status: "draft",
    targets: ["probing"],
    timeBoxMin: 5,
    scene: "Test scene.",
    inserts: [],
    options: [],
    facilitator: { watch: "Nothing.", debriefQuestions: [] },
    ...overrides,
  };
}

function atSituation(
  id: string,
  phase: number,
  chair: GameState["chair"],
  overrides: Partial<GameState> = {},
): GameState {
  return {
    ...createInitialState(batch, system),
    phase,
    situation: id,
    chair,
    commitments: [],
    ...overrides,
  };
}

const context = { batch, roles, config: system };

test("a target sub-menu names a role and applies its effects and trust", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Name a fall guy",
        bandwidthCost: 0,
        effects: { cohesion: 1 },
        target: {
          label: "fall guy",
          allowed: ["star", "young"],
          effects: { fan_sentiment: 2 },
          effectsWhenTarget: { young: { team_strength: 1 } },
          trust: [{ from: "chair", to: "target", delta: -4 }],
          logTag: "blame",
        },
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  const result = resolveCardOption(state, card, "A", [], context, "young");

  assert.equal(
    result.state.meters.fan_sentiment,
    state.meters.fan_sentiment + 2,
  );
  assert.equal(result.state.meters.team_strength, state.meters.team_strength + 1);
  assert.equal(result.state.trust.find((c) => c.from === "coach" && c.to === "young")?.value, 46);
  const selected = result.events.find((event) => event.type === "option_selected");
  assert.equal((selected?.payload as { target?: string }).target, "young");
  assert.equal(result.logTags.blame, "young");
});

test("blamePushed applies the configured blame cell, not a printed number", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Blame someone",
        bandwidthCost: 0,
        effects: { cohesion: 1, media_heat: -1 },
        target: {
          label: "blamed role",
          allowed: ["star", "young"],
          blamePushed: true,
        },
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  const result = resolveCardOption(state, card, "A", [], context, "star");
  assert.equal(
    result.state.trust.find((c) => c.from === "star" && c.to === "coach")?.value,
    42,
  );
});

test("an option with a target cannot resolve without one", () => {  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Name a fall guy",
        bandwidthCost: 0,
        effects: { cohesion: 1, fan_sentiment: -1 },
        target: { label: "fall guy", allowed: ["star", "young"] },
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  assert.throws(
    () => resolveCardOption(state, card, "A", [], context),
    /needs a fall guy/,
  );
});

test("a variant can replace an option and scale only Sponsor Relationship", () => {
  const card = baseCard({
    id: "S9",
    phase: 3,
    options: [
      {
        id: "C",
        label: "Hedge",
        bandwidthCost: 0,
        effects: { sponsor_relationship: 4 },
        delayed: [{ after: 1, effects: { sponsor_relationship: 4 } }],
      },
    ],
    variants: [
      {
        id: "exit",
        when: { meterBelow: { meter: "sponsor_relationship", value: 30 } },
        sponsorRelationshipMultiplier: 1.5,
        replaceOptions: {
          C: {
            id: "C'",
            label: "Hedge, urgently",
            bandwidthCost: 0,
            effects: { sponsor_relationship: 4 },
            delayed: [{ after: 1, effects: { sponsor_relationship: 4 } }],
          },
        },
      },
    ],
  });
  const state = atSituation("S9", 3, "sponsor", {
    meters: {
      ...createInitialState(batch, system).meters,
      sponsor_relationship: 25,
    },
  });
  const variant = applyCardVariant(card, state);
  assert.deepEqual(variant.options.map((option) => option.id), ["C'"]);
  assert.equal(variant.variantRules?.sponsorRelationshipMultiplier, 1.5);

  const result = resolveCardOption(state, variant, "C'", [], context);
  assert.equal(
    result.state.meters.sponsor_relationship,
    state.meters.sponsor_relationship + 6,
  );
  const pending = result.state.pendingEffects.at(-1);
  assert.equal(pending?.effects.sponsor_relationship, 6);
});

test("an S14 sponsor chair hands the decision to the GM", () => {
  const card = baseCard({
    id: "S14",
    phase: 5,
    options: [
      {
        id: "A",
        label: "Disclose",
        bandwidthCost: 1,
        effects: { cohesion: 1, sponsor_relationship: -1 },
      },
    ],
  });
  const state = atSituation("S14", 5, "sponsor", {
    flags: { s14_decider: "gm" },
  });
  const result = resolveCardOption(state, card, "A", [], context);
  assert.equal(result.state.bandwidth.gm, state.bandwidth.gm - 1);
  assert.equal(result.state.bandwidth.sponsor, state.bandwidth.sponsor);
  const selected = result.events.find((event) => event.type === "option_selected");
  assert.equal(selected?.actor, "gm");
});

test("S14 entry creates the disclosure promise and logs the GM recusal", () => {
  const state = atSituation("S14", 5, "sponsor");
  const result = prepareSituation(state, batch, system);
  assert.equal(
    result.state.commitments.some(
      (commitment) => commitment.contentId === "disclose_24h",
    ),
    true,
  );
  assert.equal(result.state.flags.s14_decider, "gm");
  assert.ok(result.events.some((event) => event.type === "s14_recusal"));
});

test("S14 recusal also applies when the disclosure promise already exists", () => {
  const state = atSituation("S14", 5, "sponsor", {
    commitments: [
      {
        id: "C1",
        from: "gm",
        to: "sponsor",
        contentId: "disclose_24h",
        madeAtSituation: "S14",
        dueSituation: "S18",
        status: "open",
      },
    ],
  });
  const result = prepareSituation(state, batch, system);
  assert.equal(result.state.flags.s14_decider, "gm");
  assert.equal(result.events.length, 0);
});

test("S9 escalation and the S10 injury target are set on entry", () => {
  const state = atSituation("S8", 3, "sponsor", {
    cardChoices: [{ cardId: "S8", optionId: "D", addonIds: [] }],
    meters: { ...createInitialState(batch, system).meters, cohesion: 30 },
  });
  const s9 = prepareSituation({ ...state, situation: "S9" }, batch, system);
  assert.equal(s9.state.meters.sponsor_relationship, state.meters.sponsor_relationship - 3);
  assert.equal(s9.state.flags.s8_escalation, true);

  const s10 = prepareSituation(
    {
      ...state,
      situation: "S10",
      phase: 4,
      meters: { ...state.meters, star_fitness: 50 },
    },
    batch,
    system,
  );
  assert.equal(s10.state.flags.injured, "star");
});

test("an idea is pitched, backed and paid from the menu", () => {
  const menu: IdeaMenu = {
    phase: 1,
    ideas: [
      {
        id: "P1-1",
        label: "Proven idea",
        kind: "proven",
        effects: { fan_sentiment: 2 },
      },
      {
        id: "P1-2",
        label: "Another proven idea",
        kind: "proven",
        effects: { cohesion: 1 },
      },
      {
        id: "P1-3",
        label: "New idea",
        kind: "new",
        effects: { new_era_brand: 4, cohesion: -1 },
      },
      {
        id: "P1-4",
        label: "Another new idea",
        kind: "new",
        effects: { star_brand: 4, fan_sentiment: -1 },
      },
    ],
  };
  const state = atSituation("S1", 1, "coach");
  const pitched = pitchIdea(state, "young", "P1-1", menu, system);
  assert.equal(pitched.state.ideas[0]?.decision, "pitched");

  const backed = decideIdea(
    pitched.state,
    "coach",
    pitched.state.ideas[0]!.id,
    "backed",
    system,
  );
  assert.equal(backed.state.ideas[0]?.decision, "backed");
  assert.equal(backed.state.meters.fan_sentiment, state.meters.fan_sentiment + 2);

  const declined = decideIdea(
    pitched.state,
    "coach",
    pitched.state.ideas[0]!.id,
    "declined",
    system,
  );
  assert.equal(
    declined.state.trust.find((c) => c.from === "young" && c.to === "coach")?.value,
    49,
  );
});

test("a deferred idea returns in the next phase's menu", () => {
  const menu1: IdeaMenu = {
    phase: 1,
    ideas: [
      { id: "P1-1", label: "One", kind: "proven", effects: { fan_sentiment: 1 } },
      { id: "P1-2", label: "Two", kind: "proven", effects: { cohesion: 1 } },
      { id: "P1-3", label: "Three", kind: "new", effects: { star_brand: 1 } },
      { id: "P1-4", label: "Four", kind: "new", effects: { media_heat: 1 } },
    ],
  };
  const menu2: IdeaMenu = {
    phase: 2,
    ideas: [
      { id: "P2-1", label: "One", kind: "proven", effects: { fan_sentiment: 1 } },
      { id: "P2-2", label: "Two", kind: "proven", effects: { cohesion: 1 } },
      { id: "P2-3", label: "Three", kind: "new", effects: { star_brand: 1 } },
      { id: "P2-4", label: "Four", kind: "new", effects: { media_heat: 1 } },
    ],
  };
  const state = atSituation("S1", 1, "coach");
  const pitched = pitchIdea(state, "young", "P1-1", menu1, system);
  const deferred = decideIdea(
    pitched.state,
    "coach",
    pitched.state.ideas[0]!.id,
    "deferred",
    system,
  );
  const nextPhase: GameState = {
    ...deferred.state,
    phase: 2,
    situation: "S4",
  };
  const returned = pitchIdea(nextPhase, "young", "P1-1", menu2, system);
  assert.equal(returned.state.ideas.at(-1)?.ideaId, "P1-1");
  assert.equal(
    returned.state.ideas.at(-1)?.deferredToPhase,
    undefined,
  );
});

test("a claim records its hidden truth and never enters free text", () => {
  const card = baseCard({
    id: "S10",
    phase: 4,
    claims: [
      {
        id: "CL1",
        role: "coach",
        label: "The scan is clear.",
        kind: "claim",
        truth: { scenario: "injurySeverity", equals: "minor" },
      },
    ],
  });
  const state = atSituation("S10", 4, "gm");
  const result = makeClaim(state, "coach", card, "CL1", batch, system);
  assert.deepEqual(result.state.claims[0], {
    cardId: "S10",
    role: "coach",
    claimId: "CL1",
    label: "The scan is clear.",
    kind: "claim",
    truth: true,
    matched: true,
  });
  const event = result.events.find((candidate) => candidate.type === "claim_made");
  assert.equal((event?.payload as { matched?: boolean }).matched, true);
});

test("the S18 ledger breaks a promise when its maker publicly opposes", () => {
  const state = atSituation("S18", 6, "gm", {
    commitments: [
      {
        id: "C1",
        from: "coach",
        to: "young",
        contentId: "face_star_season",
        madeAtSituation: "S1",
        dueSituation: "S18",
        status: "open",
      },
    ],
    cardChoices: [
      {
        cardId: "S18",
        optionId: "A",
        addonIds: [],
        logTags: { face: "keep_star" },
      },
    ],
    replyChoices: [
      {
        cardId: "S18",
        role: "coach",
        choiceId: "oppose",
        tag: "public_oppose",
      },
    ],
  });
  const result = settlePromiseLedger(state, system);
  const commitment = result.state.commitments[0]!;
  assert.equal(commitment.status, "broken");
  assert.equal(
    result.state.trust.find((c) => c.from === "young" && c.to === "coach")?.value,
    38,
  );
});

test("the S18 ledger keeps a chair promise that matches the pick", () => {
  const state = atSituation("S18", 6, "gm", {
    commitments: [
      {
        id: "C1",
        from: "gm",
        to: "young",
        contentId: "face_star_season",
        madeAtSituation: "S1",
        dueSituation: "S18",
        status: "open",
      },
    ],
    cardChoices: [
      {
        cardId: "S18",
        optionId: "A",
        addonIds: [],
        logTags: { face: "keep_star" },
      },
    ],
  });
  const result = settlePromiseLedger(state, system);
  assert.equal(result.state.commitments[0]?.status, "kept");
});

test("a delegate sub-choice applies its effects, trust, cost and log tag", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Let the Owner decide",
        bandwidthCost: 0,
        effects: { fan_sentiment: 1 },
        delegate: {
          role: "owner",
          label: "Owner's call",
          choices: [
            {
              id: "bless",
              label: "Bless the plan",
              effects: { cohesion: 2 },
              trust: [{ from: "owner", to: "chair", delta: 3 }],
              oneOffCost: -2,
              tag: "bless",
            },
            {
              id: "block",
              label: "Block the plan",
              effects: { cohesion: -2 },
            },
          ],
        },
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  assert.throws(
    () => resolveCardOption(state, card, "A", [], context),
    /needs the Owner's call/,
  );

  const result = resolveCardOption(
    state,
    card,
    "A",
    [],
    context,
    undefined,
    "bless",
  );
  assert.equal(result.state.meters.cohesion, state.meters.cohesion + 2);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "owner" && cell.to === "coach")
      ?.value,
    53,
  );
  assert.equal(result.state.oneOffCosts, -2);
  assert.equal(result.logTags.delegate, "bless");
  const selected = result.events.find((event) => event.type === "option_selected");
  assert.equal(
    (selected?.payload as { delegateChoiceId?: string }).delegateChoiceId,
    "bless",
  );
});

test("a conditional effect applies only the branch matching the scenario", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Read the room",
        bandwidthCost: 0,
        effects: { fan_sentiment: 1 },
        conditional: [
          {
            when: { scenario: "benchQuality", equals: "medium" },
            effects: { cohesion: 3 },
            trust: [{ from: "star", to: "chair", delta: 2 }],
          },
          {
            when: { scenario: "benchQuality", equals: "high" },
            effects: { media_heat: 5 },
          },
        ],
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  const result = resolveCardOption(state, card, "A", [], context);
  assert.equal(result.state.meters.cohesion, state.meters.cohesion + 3);
  assert.equal(result.state.meters.media_heat, state.meters.media_heat);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "star" && cell.to === "coach")
      ?.value,
    52,
  );
});

test("a negative one-off cost is cash in and a delayed cost lands later", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Sell a friendly",
        bandwidthCost: 0,
        effects: { fan_sentiment: 1 },
        oneOffCost: -4,
        delayed: [{ after: 1, effects: {}, oneOffCost: 3 }],
      },
    ],
  });
  const state = atSituation("S4", 2, "coach");
  const resolved = resolveCardOption(state, card, "A", [], context);
  assert.equal(resolved.state.oneOffCosts, -4);
  assert.equal(resolved.state.pendingEffects[0]?.oneOffCost, 3);

  const landed = landDelayedEffects(resolved.state, "S5", system);
  assert.deepEqual(landed.landed, ["DS4-A-1"]);
  assert.equal(landed.state.oneOffCosts, -1);
});

test("a promise to the chair falls back to another role and is not duplicated", () => {
  const option = {
    id: "A",
    label: "Make a promise",
    bandwidthCost: 0,
    effects: { cohesion: 1 },
    promise: {
      contentId: "test_face_promise",
      to: "chair" as const,
      toFallback: "young" as const,
      dueSituation: "S18",
      createIfMissing: true,
    },
  };
  const firstCard = baseCard({ id: "S4", phase: 2, options: [option] });
  const first = resolveCardOption(
    atSituation("S4", 2, "coach"),
    firstCard,
    "A",
    [],
    context,
  );
  assert.equal(first.state.commitments.length, 1);
  assert.equal(first.state.commitments[0]?.from, "coach");
  assert.equal(first.state.commitments[0]?.to, "young");

  const secondCard = baseCard({ id: "S6", phase: 2, options: [option] });
  const second = resolveCardOption(
    { ...first.state, situation: "S6" },
    secondCard,
    "A",
    [],
    context,
  );
  assert.equal(second.state.commitments.length, 1);
});

test("an add-on can be excluded by option or by an open promise", () => {
  const card = baseCard({
    options: [
      {
        id: "A",
        label: "Option A",
        bandwidthCost: 0,
        effects: { cohesion: 1 },
      },
      {
        id: "B",
        label: "Option B",
        bandwidthCost: 0,
        effects: { fan_sentiment: 1 },
      },
    ],
    addons: [
      {
        id: "X",
        label: "Excluded add-on",
        cost: 0,
        effects: { team_strength: 1 },
        excludesOptions: ["B"],
      },
      {
        id: "Y",
        label: "Promise-sensitive add-on",
        cost: 0,
        effects: { team_strength: 1 },
        excludesPromise: "test_face_promise",
      },
    ],
  });
  const state = atSituation("S4", 2, "coach", {
    commitments: [
      {
        id: "C1",
        from: "coach",
        to: "young",
        contentId: "test_face_promise",
        madeAtSituation: "S1",
        dueSituation: "S18",
        status: "open",
      },
    ],
  });
  assert.throws(
    () => resolveCardOption(state, card, "B", ["X"], context),
    /cannot be taken with option B/,
  );
  assert.throws(
    () => resolveCardOption(state, card, "A", ["Y"], context),
    /while promise test_face_promise is open/,
  );
});

test("a consult uses the target role's menu when the card provides one", () => {
  const card = baseCard({
    consultMenus: { star: ["joint line", "no comment"] },
    stanceMenu: ["generic line"],
  });
  const state = atSituation("S4", 2, "coach");
  const result = consultRole(
    state,
    "coach",
    "star",
    "joint line",
    card,
    batch,
    roles,
    system,
  );
  assert.equal(result.state.bandwidth.coach, state.bandwidth.coach - 1);
  assert.equal(
    result.state.trust.find((cell) => cell.from === "star" && cell.to === "coach")
      ?.value,
    54,
  );
  assert.throws(
    () =>
      consultRole(
        state,
        "coach",
        "star",
        "generic line",
        card,
        batch,
        roles,
        system,
      ),
    /not on the S4 menu/,
  );
});

test("outcome text can be keyed by an auction flag", () => {
  const makeCard = (option: {
    id: string;
    cap: number;
    flag: string;
  }): Card =>
    baseCard({
      id: "S2",
      phase: 1,
      outcomes: {
        [option.id]: {
          false: "The bid is lost.",
          true: "The bid is won.",
        },
      },
      options: [
        {
          id: option.id,
          label: "Bid",
          bandwidthCost: 0,
          requires: option.id === "B" ? "purse>=32" : null,
          effects: { new_era_brand: 2 },
          outcomeFlag: option.flag,
          auction: {
            kind: "cap",
            cap: option.cap,
            loseEffects: { fan_sentiment: -1 },
          },
        },
      ],
    });
  const lost = resolveCardOption(
    atSituation("S2", 1, "owner"),
    makeCard({ id: "A", cap: 26, flag: "auction_won" }),
    "A",
    [],
    context,
  );
  assert.equal(lost.outcome?.band, "false");
  assert.equal(lost.outcome?.text, "The bid is lost.");

  const overpaid = resolveCardOption(
    atSituation("S2", 1, "owner", { purse: 40 }),
    makeCard({ id: "B", cap: 32, flag: "auction_overpaid" }),
    "B",
    [],
    context,
  );
  assert.equal(overpaid.outcome?.band, "true");
  assert.equal(overpaid.outcome?.text, "The bid is won.");
});

test("sponsor flexibility is derived from the Sponsor's agenda", () => {
  const expected =
    batch.agendas.sponsor === "A"
      ? "low"
      : batch.agendas.sponsor === "B"
        ? "high"
        : "medium";
  assert.equal(scenarioValue(batch, "sponsorFlexibility"), expected);
  for (const [agenda, flexibility] of [
    ["A", "low"],
    ["B", "high"],
    ["C", "medium"],
  ] as const) {
    assert.equal(
      scenarioValue(
        { ...batch, agendas: { ...batch.agendas, sponsor: agenda } },
        "sponsorFlexibility",
      ),
      flexibility,
    );
  }
});

test("the Star's leave reply halves the chosen option's gains", () => {
  const card = baseCard({
    id: "S18",
    phase: 6,
    options: [
      {
        id: "A",
        label: "Keep the Star",
        bandwidthCost: 0,
        effects: { star_brand: 10, fan_sentiment: 8 },
      },
    ],
    replies: [
      {
        toOption: "A",
        role: "star",
        choices: [
          {
            id: "leave",
            label: "Leave",
            effects: {},
            trustSet: [{ from: "star", to: "chair", value: 0 }],
            tag: "star_exit",
            halveChosenOptionGains: ["star_brand", "fan_sentiment"],
          },
        ],
      },
    ],
  });
  const state = atSituation("S18", 6, "owner");
  const resolved = resolveCardOption(state, card, "A", [], context);
  const replied = resolveCardReply(
    resolved.state,
    card,
    "A",
    "star",
    "leave",
    system,
  );
  assert.equal(replied.state.meters.star_brand, state.meters.star_brand + 5);
  assert.equal(replied.state.meters.fan_sentiment, state.meters.fan_sentiment + 4);
  assert.equal(
    replied.state.trust.find((c) => c.from === "star" && c.to === "owner")?.value,
    0,
  );
  assert.equal(replied.state.flags.star_exit, true);
});
