import test from "node:test";
import assert from "node:assert/strict";
import {
  loadBatchOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../src/content/load";
import { resetBandwidth, spendBandwidth } from "../src/engine/bandwidth";
import { createInitialState } from "../src/engine/state";
import { sendWhisper, whispersFor } from "../src/engine/whispers";
import { buyIntel, buyScenarioIntel } from "../src/engine/intel";
import {
  buildPoll,
  pollAccuracy,
  submitPollAnswer,
} from "../src/engine/polls";
import { projectState, type ParticipantProjection } from "../src/engine/projection";
import type { PollAnswer } from "../src/engine/types";

const roles = await loadRolesOrThrow();
const system = await loadSystemOrThrow();
const batch = await loadBatchOrThrow("sample-001", roles);
const state = createInitialState(batch, system);
const context = { roles, system, batch };

function participant(
  current: typeof state,
  viewer: Parameters<typeof projectState>[1],
): ParticipantProjection {
  const projection = projectState(current, viewer, context);
  assert.equal(projection.kind, "participant");
  return projection as ParticipantProjection;
}

test("spending bandwidth deducts the amount and logs the reason", () => {
  const paid = spendBandwidth(state, "star", 2, "consult");
  assert.equal(paid.state.bandwidth.star, 4);
  assert.equal(paid.event.type, "bandwidth_spent");
  assert.deepEqual(paid.event.payload, {
    amount: 2,
    reason: "consult",
    remaining: 4,
  });
  assert.equal(state.bandwidth.star, 6);
});

test("spending more bandwidth than a player has fails", () => {
  assert.throws(() => spendBandwidth(state, "star", 7, "consult"), /cannot spend 7/);
});

test("bandwidth spend must be a positive integer", () => {
  assert.throws(() => spendBandwidth(state, "star", 0, "consult"));
  assert.throws(() => spendBandwidth(state, "star", -1, "consult"));
  assert.throws(() => spendBandwidth(state, "star", 1.5, "consult"));
});

test("a phase reset gives the chair 8 and everyone else 6", () => {
  const spent = spendBandwidth(state, "coach", 3, "consult").state;
  const reset = resetBandwidth(spent, system);
  assert.equal(reset.bandwidth.coach, 8);
  assert.equal(reset.bandwidth.star, 6);
  assert.equal(spent.bandwidth.coach, 5);
});

test("a whisper costs one bandwidth and logs metadata without its content", () => {
  const result = sendWhisper(
    state,
    { from: "star", to: "coach", text: "  Ask the Owner first.  " },
    system,
  );

  assert.equal(result.state.bandwidth.star, 5);
  assert.equal(result.whisper.text, "Ask the Owner first.");
  assert.equal(result.whisper.phase, 1);
  assert.equal(result.whisper.situation, "S1");

  const whisperEvent = result.events.find((event) => event.type === "whisper_sent");
  assert.equal(whisperEvent?.payload.text, undefined);
  assert.equal(whisperEvent?.payload.length, "Ask the Owner first.".length);
  assert.equal(whisperEvent?.payload.to, "coach");
  assert.equal(
    JSON.stringify(result.events).includes("Ask the Owner first."),
    false,
  );
});

test("a whisper cannot be sent to yourself or be empty", () => {
  assert.throws(
    () => sendWhisper(state, { from: "star", to: "star", text: "hi" }, system),
    /cannot whisper to themselves/,
  );
  assert.throws(
    () => sendWhisper(state, { from: "star", to: "coach", text: "   " }, system),
    /must contain text/,
  );
});

test("the per-phase whisper cap is enforced", () => {
  let current = state;
  for (let i = 0; i < system.bandwidth.whisperMaxPerPhase; i++) {
    current = sendWhisper(
      current,
      { from: "star", to: "coach", text: `message ${i + 1}` },
      system,
    ).state;
  }

  assert.throws(
    () => sendWhisper(current, { from: "star", to: "coach", text: "one too many" }, system),
    /used all 4 whispers/,
  );
  assert.equal(whispersFor(current, "star").length, 4);
  assert.equal(whispersFor(current, "owner").length, 0);
});

test("whispers are visible only to their two participants", () => {
  const sent = sendWhisper(
    state,
    { from: "star", to: "coach", text: "private line" },
    system,
  ).state;

  const star = participant(sent, "star");
  const coach = participant(sent, "coach");
  const owner = participant(sent, "owner");

  assert.deepEqual(star.own.whispers.map((whisper) => whisper.text), ["private line"]);
  assert.deepEqual(coach.own.whispers.map((whisper) => whisper.text), ["private line"]);
  assert.deepEqual(owner.own.whispers, []);
  assert.equal(JSON.stringify(owner).includes("private line"), false);
});

test("meter intel costs two bandwidth and returns the true band", () => {
  const result = buyIntel(
    state,
    "gm",
    { kind: "meter", meter: "fan_sentiment" },
    system,
  );

  assert.equal(result.state.bandwidth.gm, 4);
  assert.equal(result.answer.band, "high");
  assert.equal(result.answer.label, "Fan Sentiment");
  assert.equal(result.events[0]?.type, "bandwidth_spent");
  assert.equal(result.events[1]?.type, "intel_purchased");
});

test("trust intel returns the true trust band", () => {
  const result = buyIntel(
    state,
    "gm",
    { kind: "trust", from: "owner", to: "sponsor" },
    system,
  );
  assert.equal(result.answer.band, "mid");
  assert.match(result.answer.label, /owner → sponsor/);
});

test("the same intel query never changes its answer", () => {
  const first = buyIntel(
    state,
    "gm",
    { kind: "meter", meter: "star_fitness" },
    system,
  );
  const second = buyIntel(
    first.state,
    "gm",
    { kind: "meter", meter: "star_fitness" },
    system,
  );
  assert.equal(first.answer.band, second.answer.band);
});

test("intel cannot be bought without the bandwidth", () => {
  let current = state;
  for (let i = 0; i < 3; i++) {
    current = buyIntel(
      current,
      "star",
      { kind: "meter", meter: "team_strength" },
      system,
    ).state;
  }
  assert.equal(current.bandwidth.star, 0);
  assert.throws(
    () => buyIntel(current, "star", { kind: "meter", meter: "team_strength" }, system),
    /cannot spend 2 bandwidth/,
  );
});

test("young-potential intel maps Medium to the mid band", () => {
  const highBatch = {
    ...batch,
    scenario: { ...batch.scenario, youngPotential: "high" as const },
  };
  const mediumBatch = {
    ...batch,
    scenario: { ...batch.scenario, youngPotential: "medium" as const },
  };
  const high = buyScenarioIntel(state, "gm", "youngPotential", highBatch, system);
  const medium = buyScenarioIntel(state, "gm", "youngPotential", mediumBatch, system);
  assert.equal(high.answer.band, "high");
  assert.equal(medium.answer.band, "mid");
  assert.equal(medium.answer.detail, "Medium");
});

test("a poll is built for every other role at a poll phase", () => {
  const questions = buildPoll(state, "star", roles);
  assert.equal(questions.length, 5);
  assert.equal(questions.some((question) => question.subject === "star"), false);
  for (const question of questions) {
    assert.equal(question.options.length, 4);
    assert.equal(question.options.at(-1)?.id, "no_idea");
  }
});

test("there is no poll outside phases 1, 3 and 5", () => {
  const phaseTwo = { ...state, phase: 2 };
  assert.deepEqual(buildPoll(phaseTwo, "star", roles), []);
  assert.throws(
    () =>
      submitPollAnswer(
        phaseTwo,
        { role: "star", subject: "owner", optionId: "A", confidence: "sure" },
        roles,
      ),
    /No poll is open/,
  );
});

test("a role a player had a lifeline from is skipped in the poll", () => {
  const withLifeline = {
    ...state,
    lifelines: [
      {
        id: "L1",
        earner: "star" as const,
        target: "owner" as const,
        situation: "S1",
        rewardApplied: true,
      },
    ],
  };

  const questions = buildPoll(withLifeline, "star", roles);
  assert.equal(questions.length, 4);
  assert.equal(questions.some((question) => question.subject === "owner"), false);
});

test("a poll answer is recorded privately and cannot be submitted twice", () => {
  const first = submitPollAnswer(
    state,
    { role: "star", subject: "owner", optionId: "A", confidence: "sure" },
    roles,
  );

  assert.equal(first.state.pollAnswers.length, 1);
  assert.equal(first.answer.subject, "owner");
  assert.equal(first.event.type, "poll_answered");
  assert.equal(state.pollAnswers.length, 0);

  assert.throws(
    () =>
      submitPollAnswer(
        first.state,
        { role: "star", subject: "owner", optionId: "B", confidence: "guess" },
        roles,
      ),
    /already answered/,
  );
});

test("poll answers are validated", () => {
  assert.throws(
    () =>
      submitPollAnswer(
        state,
        { role: "star", subject: "star", optionId: "A", confidence: "sure" },
        roles,
      ),
    /about themselves/,
  );
  assert.throws(
    () =>
      submitPollAnswer(
        state,
        { role: "star", subject: "owner", optionId: "Z", confidence: "sure" },
        roles,
      ),
    /Unknown poll option/,
  );
});

test("raw poll accuracy compares answers with the true agenda", () => {
  const answers: PollAnswer[] = [
    {
      id: "P1",
      role: "star",
      subject: "owner",
      phase: 1,
      optionId: batch.agendas.owner,
      confidence: "sure",
    },
    {
      id: "P2",
      role: "star",
      subject: "gm",
      phase: 1,
      optionId: "no_idea",
      confidence: "guess",
    },
  ];

  const score = pollAccuracy(answers, batch, 1);
  assert.equal(score.correct, 1);
  assert.equal(score.total, 2);
  assert.equal(score.accuracy, 0.5);
});

test("poll answers and questions do not leak to another participant", () => {
  const answered = submitPollAnswer(
    state,
    { role: "star", subject: "owner", optionId: "A", confidence: "sure" },
    roles,
  ).state;

  const star = participant(answered, "star");
  const owner = participant(answered, "owner");

  assert.equal(star.own.pollAnswers.length, 1);
  assert.equal(star.own.poll.length, 5);
  assert.equal(owner.own.pollAnswers.length, 0);
  assert.equal(
    JSON.stringify(owner).includes('"subject":"owner"'),
    false,
  );
});
