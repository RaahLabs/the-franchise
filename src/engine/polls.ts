import type { NewEngineEvent } from "./events";
import {
  ROLE_IDS,
  type BatchConfig,
  type GameState,
  type PollAnswer,
  type PollConfidence,
  type Role,
  type RoleId,
} from "./types";

export const POLL_PHASES = [1, 3, 5] as const;

export interface PollOption {
  id: string;
  label: string;
}

export interface PollQuestion {
  id: string;
  phase: number;
  role: RoleId;
  subject: RoleId;
  prompt: string;
  options: PollOption[];
}

export interface PollAnswerInput {
  role: RoleId;
  subject: RoleId;
  optionId: string;
  confidence: PollConfidence;
}

export interface PollResult {
  state: GameState;
  answer: PollAnswer;
  event: NewEngineEvent;
}

export function pollDue(phase: number): boolean {
  return (POLL_PHASES as readonly number[]).includes(phase);
}

function lifelineUsedOn(state: GameState, role: RoleId, subject: RoleId): boolean {
  return state.lifelines.some(
    (lifeline) => lifeline.earner === role && lifeline.target === subject,
  );
}

function findRole(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((candidate) => candidate.id === id);
  if (!role) throw new Error(`Unknown role ${id}`);
  return role;
}

/**
 * Builds the private poll a role answers at the end of phases 1, 3 and 5.
 * One question is asked about every other role, unless the viewer has already
 * had a lifeline from that role. The four options are the role's three
 * agendas plus "No idea"; answers never leave the system before debrief.
 */
export function buildPoll(
  state: GameState,
  role: RoleId,
  roles: readonly Role[],
): PollQuestion[] {
  if (!pollDue(state.phase)) return [];

  return ROLE_IDS.filter(
    (subject) => subject !== role && !lifelineUsedOn(state, role, subject),
  ).map((subject) => {
    const target = findRole(roles, subject);
    return {
      id: `P${state.phase}-${role}-${subject}`,
      phase: state.phase,
      role,
      subject,
      prompt: `What does the ${target.name} most want right now?`,
      options: [
        ...target.private.agendas.map((agenda) => ({
          id: agenda.id,
          label: agenda.text,
        })),
        { id: "no_idea", label: "No idea" },
      ],
    };
  });
}

/**
 * Records one private poll answer. Only the system sees it until the debrief.
 * Each role answers each subject at most once per poll phase.
 */
export function submitPollAnswer(
  state: GameState,
  input: PollAnswerInput,
  roles: readonly Role[],
): PollResult {
  if (!pollDue(state.phase)) {
    throw new Error(`No poll is open in phase ${state.phase}`);
  }
  if (input.role === input.subject) {
    throw new Error("A player cannot answer a poll about themselves");
  }
  if (lifelineUsedOn(state, input.role, input.subject)) {
    throw new Error(
      `${input.role} had a lifeline from ${input.subject}; that question is skipped`,
    );
  }

  const subject = findRole(roles, input.subject);
  const validOptions = new Set([
    ...subject.private.agendas.map((agenda) => agenda.id),
    "no_idea",
  ]);
  if (!validOptions.has(input.optionId)) {
    throw new Error(
      `Unknown poll option ${input.optionId} for ${input.subject}`,
    );
  }

  const duplicate = state.pollAnswers.some(
    (answer) =>
      answer.role === input.role &&
      answer.subject === input.subject &&
      answer.phase === state.phase,
  );
  if (duplicate) {
    throw new Error(
      `${input.role} already answered the ${input.subject} question in phase ${state.phase}`,
    );
  }

  const answer: PollAnswer = {
    id: `P${state.pollAnswers.length + 1}`,
    role: input.role,
    subject: input.subject,
    phase: state.phase,
    optionId: input.optionId,
    confidence: input.confidence,
  };

  return {
    state: { ...state, pollAnswers: [...state.pollAnswers, answer] },
    answer,
    event: {
      type: "poll_answered",
      actor: input.role,
      payload: {
        subject: input.subject,
        optionId: input.optionId,
        confidence: input.confidence,
      },
    },
  };
}

export interface PollAccuracy {
  correct: number;
  total: number;
  accuracy: number;
}

/**
 * Raw accuracy against the true agendas. The brief scores this against a
 * "lazy guess from the public card" baseline; that baseline is not defined
 * yet, so callers should not treat this as the final poll score.
 */
export function pollAccuracy(
  answers: readonly PollAnswer[],
  batch: BatchConfig,
  phase?: number,
): PollAccuracy {
  const relevant = answers.filter(
    (answer) => phase === undefined || answer.phase === phase,
  );
  if (relevant.length === 0) return { correct: 0, total: 0, accuracy: 0 };

  const correct = relevant.filter(
    (answer) => answer.optionId === batch.agendas[answer.subject],
  ).length;

  return { correct, total: relevant.length, accuracy: correct / relevant.length };
}
