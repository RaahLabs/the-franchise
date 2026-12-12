import { spendBandwidth } from "./bandwidth";
import type { NewEngineEvent } from "./events";
import type { GameState, RoleId, SystemConfig, Whisper } from "./types";

export interface WhisperInput {
  from: RoleId;
  to: RoleId;
  text: string;
}

export interface WhisperResult {
  state: GameState;
  whisper: Whisper;
  events: NewEngineEvent[];
}

/**
 * Sends a private whisper. Whispers are the only free-text input in the
 * game. They cost one bandwidth, are capped per sender per phase, and are
 * always logged with their content for the facilitator and replay.
 */
export function sendWhisper(
  state: GameState,
  input: WhisperInput,
  config: SystemConfig,
): WhisperResult {
  if (input.from === input.to) {
    throw new Error("A player cannot whisper to themselves");
  }

  const text = input.text.trim();
  if (text.length === 0) {
    throw new Error("A whisper must contain text");
  }

  const sentThisPhase = state.whispers.filter(
    (whisper) => whisper.from === input.from && whisper.phase === state.phase,
  ).length;
  if (sentThisPhase >= config.bandwidth.whisperMaxPerPhase) {
    throw new Error(
      `${input.from} has used all ${config.bandwidth.whisperMaxPerPhase} whispers this phase`,
    );
  }

  const paid = spendBandwidth(
    state,
    input.from,
    config.bandwidth.whisperCost,
    "whisper",
  );

  const whisper: Whisper = {
    id: `W${state.whispers.length + 1}`,
    from: input.from,
    to: input.to,
    text,
    phase: state.phase,
    situation: state.situation,
  };

  return {
    state: { ...paid.state, whispers: [...state.whispers, whisper] },
    whisper,
    events: [
      paid.event,
      // L1: the event log keeps metadata only. Whisper text lives in the
      // session's separate content store and is deleted after 30 days.
      {
        type: "whisper_sent",
        actor: input.from,
        payload: {
          whisperId: whisper.id,
          to: input.to,
          length: text.length,
        },
      },
    ],
  };
}

export function whispersFor(state: GameState, role: RoleId): Whisper[] {
  return state.whispers.filter(
    (whisper) => whisper.from === role || whisper.to === role,
  );
}
