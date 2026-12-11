import {
  cardForSituation,
  type Deck,
} from "../content/deck";
import { appendEvents, type NewEngineEvent } from "../engine/events";
import { advancePhase, advanceSituation, closePhase } from "../engine/phase";
import { resolveCardOption, resolveCardReply } from "../engine/resolve";
import { createRng } from "../engine/rng";
import {
  firstSituationOfPhase,
  SITUATIONS_PER_PHASE,
} from "../engine/situations";
import type {
  BatchConfig,
  EngineEvent,
  GameState,
  Role,
  RoleId,
  SystemConfig,
} from "../engine/types";
import { createBot, type BotStrategyId } from "./bots";

export interface RunContext {
  batch: BatchConfig;
  roles: readonly Role[];
  config: SystemConfig;
  deck: Deck;
}

export type SimAction =
  | {
      type: "select_option";
      cardId: string;
      optionId: string;
      addonIds: string[];
    }
  | {
      type: "reply";
      cardId: string;
      optionId: string;
      role: RoleId;
      choiceId: string;
    }
  | { type: "advance_situation" }
  | { type: "close_phase" }
  | { type: "advance_phase" };

export interface ActionOutcome {
  state: GameState;
  events: NewEngineEvent[];
}

export function applyAction(
  state: GameState,
  action: SimAction,
  context: RunContext,
): ActionOutcome {
  if (action.type === "select_option") {
    const card = cardForSituation(context.deck, action.cardId);
    const result = resolveCardOption(
      state,
      card,
      action.optionId,
      action.addonIds,
      context,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "reply") {
    const card = cardForSituation(context.deck, action.cardId);
    const result = resolveCardReply(
      state,
      card,
      action.optionId,
      action.role,
      action.choiceId,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "advance_situation") {
    const result = advanceSituation(state, context.config);
    return { state: result.state, events: result.events };
  }

  if (action.type === "close_phase") {
    const result = closePhase(state, context.batch, context.config, context.roles);
    return { state: result.state, events: result.events };
  }

  const result = advancePhase(state, context.batch, context.config);
  return { state: result.state, events: result.events };
}

export interface ScriptResult {
  state: GameState;
  log: EngineEvent[];
}

/**
 * Replays a recorded action script step by step. Replaying the same initial
 * state and actions must produce the same state and event log.
 */
export function runScript(
  initial: GameState,
  actions: readonly SimAction[],
  context: RunContext,
): ScriptResult {
  let state = initial;
  let log: EngineEvent[] = [];

  for (const action of actions) {
    const outcome = applyAction(state, action, context);
    state = outcome.state;
    log = appendEvents(log, outcome.events);
  }

  return { state, log };
}

export interface SimulateOptions {
  state: GameState;
  context: RunContext;
  strategy: BotStrategyId;
  /** Defaults to the batch seed stored in the initial state. */
  seed?: number;
}

export interface SimulateResult extends ScriptResult {
  actions: SimAction[];
}

/**
 * Plays a complete 18-situation game with one bot strategy. The actions are
 * recorded so `runScript` can replay the run without the bot.
 */
export function simulateGame(options: SimulateOptions): SimulateResult {
  const { context, strategy } = options;
  const bot = createBot(strategy);
  const rng = createRng(options.seed ?? options.state.seed);

  let state = options.state;
  let log: EngineEvent[] = [];
  const actions: SimAction[] = [];

  const perform = (action: SimAction): void => {
    const outcome = applyAction(state, action, context);
    state = outcome.state;
    log = appendEvents(log, outcome.events);
    actions.push(action);
  };

  for (let phase = 1; phase <= 6; phase++) {
    if (state.phase !== phase) {
      throw new Error(`Simulation expected phase ${phase}, got ${state.phase}`);
    }
    if (state.situation !== firstSituationOfPhase(phase)) {
      throw new Error(
        `Simulation expected ${firstSituationOfPhase(phase)}, got ${state.situation}`,
      );
    }
    if (state.status !== "in_progress") break;

    for (let slot = 0; slot < SITUATIONS_PER_PHASE; slot++) {
      const card = cardForSituation(context.deck, state.situation);
      const optionId = bot.chooseOption(state, card, rng);
      perform({ type: "select_option", cardId: card.id, optionId, addonIds: [] });

      for (const reply of (card.replies ?? []).filter(
        (candidate) => candidate.toOption === optionId,
      )) {
        const choiceId = bot.chooseReply(
          state,
          card,
          optionId,
          reply.role,
          rng,
        );
        perform({
          type: "reply",
          cardId: card.id,
          optionId,
          role: reply.role,
          choiceId,
        });
      }

      if (slot === SITUATIONS_PER_PHASE - 1) break;
      perform({ type: "advance_situation" });
    }

    perform({ type: "close_phase" });
    perform({ type: "advance_phase" });
  }

  return { state, log, actions };
}
