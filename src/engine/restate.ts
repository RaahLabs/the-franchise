import type { NewEngineEvent } from "./events";
import { recordSample, ACTION_SAMPLE_TAGS } from "./sampling";
import type {
  Card,
  GameState,
  RestateStance,
  RestateState,
  RoleId,
  Understood,
} from "./types";

export const RESTATE_STANCES: { id: RestateStance; label: string }[] = [
  { id: "back_x", label: "TODO: back the current proposal" },
  { id: "pick_y", label: "TODO: prefer the alternative" },
  { id: "concern", label: "TODO: raise a concern" },
  { id: "more_info", label: "TODO: ask for more information" },
];

const STANCE_IDS = new Set<RestateStance>([
  ...RESTATE_STANCES.map((stance) => stance.id),
  "no_stance",
]);

function nonChairPlayers(chair: RoleId): RoleId[] {
  return (["owner", "gm", "coach", "star", "young", "sponsor"] as RoleId[]).filter(
    (role) => role !== chair,
  );
}

export interface RestateResult {
  state: GameState;
  events: NewEngineEvent[];
}

function start(state: GameState, card: Card): RestateResult {
  if (!card.restateStep) {
    throw new Error(`Card ${card.id} does not have a restate step`);
  }
  if (state.restate && !state.restate.revealed) {
    throw new Error(`A restate step is already open for ${state.restate.cardId}`);
  }
  const restate: RestateState = {
    cardId: card.id,
    stances: {},
    revealed: false,
    understood: {},
  };
  return {
    state: { ...state, restate },
    events: [
      {
        type: "restate_opened",
        actor: "system",
        payload: {
          cardId: card.id,
          stanceMenu: card.stanceMenu ?? RESTATE_STANCES.map((stance) => stance.id),
        },
      },
    ],
  };
}

export function openRestate(state: GameState, card: Card): RestateResult {
  if (state.situation !== card.id) {
    throw new Error(`Card ${card.id} is not the current situation`);
  }
  return start(state, card);
}

/**
 * A non-chair player privately picks one stance line. A missing pick at the
 * end of the 60-second window becomes `no_stance` via completeStances.
 */
export function pickStance(
  state: GameState,
  actor: RoleId,
  stance: RestateStance,
  allowed?: readonly RestateStance[],
): RestateResult {
  if (!state.restate) throw new Error("No restate step is open");
  if (state.restate.revealed) throw new Error("The restate step is already revealed");
  if (actor === state.chair) {
    throw new Error("The chair reads the room but does not pick a stance");
  }
  if (!STANCE_IDS.has(stance)) throw new Error(`Unknown stance ${stance}`);
  if (stance !== "no_stance" && allowed && !allowed.includes(stance)) {
    throw new Error(`Stance ${stance} is not on this card's menu`);
  }
  if (state.restate.stances[actor] !== undefined) {
    throw new Error(`${actor} already picked a stance`);
  }

  return {
    state: {
      ...state,
      restate: {
        ...state.restate,
        stances: { ...state.restate.stances, [actor]: stance },
      },
    },
    events: [
      {
        type: "restate_stance_picked",
        actor,
        payload: { cardId: state.restate.cardId, stance },
      },
    ],
  };
}

export function completeStances(state: GameState): RestateResult {
  if (!state.restate) throw new Error("No restate step is open");
  if (state.restate.revealed) throw new Error("The restate step is already revealed");
  const stances = { ...state.restate.stances };
  const filled: RoleId[] = [];
  for (const role of nonChairPlayers(state.chair)) {
    if (stances[role] === undefined) {
      stances[role] = "no_stance";
      filled.push(role);
    }
  }
  return {
    state: { ...state, restate: { ...state.restate, stances } },
    events: filled.length
      ? [
          {
            type: "restate_stances_completed",
            actor: "system",
            payload: { cardId: state.restate.cardId, noStance: filled },
          },
        ]
      : [],
  };
}

export type ChairRead = Partial<Record<RoleId, RestateStance>>;

/**
 * The chair submits a read guess for every other player before deciding.
 * The guesses stay hidden until the reveal.
 */
export function submitChairRead(
  state: GameState,
  guesses: ChairRead,
): RestateResult {
  if (!state.restate) throw new Error("No restate step is open");
  if (state.restate.revealed) throw new Error("The restate step is already revealed");

  const players = nonChairPlayers(state.chair);
  const chairRead: ChairRead = {};
  for (const player of players) {
    const guess = guesses[player];
    if (guess === undefined) {
      throw new Error(`The chair must guess a stance for ${player}`);
    }
    if (!STANCE_IDS.has(guess)) {
      throw new Error(`Unknown stance ${guess} for ${player}`);
    }
    chairRead[player] = guess;
  }

  const sampled = recordSample(state.samples, {
    player: state.chair,
    cardId: state.restate.cardId,
    situation: state.situation,
    tag: ACTION_SAMPLE_TAGS.restate_read,
    source: "secondary",
  });

  const events: NewEngineEvent[] = [
    {
      type: "restate_chair_read",
      actor: state.chair,
      payload: { cardId: state.restate.cardId, guesses: chairRead },
    },
  ];
  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor: state.chair,
      payload: {
        cardId: state.restate.cardId,
        count: 1,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  return {
    state: {
      ...state,
      samples: sampled.samples,
      restate: { ...state.restate, chairRead },
    },
    events,
  };
}

/**
 * Reveals every stance after the chair has guessed. Chair accuracy is the
 * number of correct guesses out of the five non-chair players.
 */
export function revealStances(state: GameState): RestateResult {
  if (!state.restate) throw new Error("No restate step is open");
  if (state.restate.revealed) throw new Error("The restate step is already revealed");
  const players = nonChairPlayers(state.chair);
  if (players.some((role) => state.restate!.stances[role] === undefined)) {
    throw new Error("Every non-chair player must have a stance before the reveal");
  }
  if (!state.restate.chairRead) {
    throw new Error("The chair must submit a read before the reveal");
  }

  const chairAccuracy = players.filter(
    (role) =>
      state.restate!.chairRead![role] === state.restate!.stances[role],
  ).length;

  return {
    state: {
      ...state,
      restate: { ...state.restate, revealed: true, chairAccuracy },
    },
    events: [
      {
        type: "restate_revealed",
        actor: "system",
        payload: {
          cardId: state.restate.cardId,
          chairAccuracy,
          stances: { ...state.restate.stances },
        },
      },
    ],
  };
}

/**
 * Each non-chair player taps whether they felt understood. The score keeps
 * the tap distribution; `feltUnderstood` counts the Yes taps.
 */
export function tapUnderstood(
  state: GameState,
  actor: RoleId,
  understood: Understood,
): RestateResult {
  if (!state.restate) throw new Error("No restate step is open");
  if (!state.restate.revealed) {
    throw new Error("Understood taps open only after the reveal");
  }
  if (actor === state.chair) {
    throw new Error("The chair does not tap understood");
  }
  if (state.restate.understood[actor] !== undefined) {
    throw new Error(`${actor} already tapped understood`);
  }

  const taps = { ...state.restate.understood, [actor]: understood };
  const feltUnderstood = Object.values(taps).filter(
    (tap) => tap === "yes",
  ).length;

  return {
    state: {
      ...state,
      restate: {
        ...state.restate,
        understood: taps,
        feltUnderstood,
      },
    },
    events: [
      {
        type: "restate_understood",
        actor,
        payload: { cardId: state.restate.cardId, understood },
      },
    ],
  };
}
