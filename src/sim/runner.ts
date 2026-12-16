import {
  cardForSituation,
  cardForState,
  type Deck,
} from "../content/deck";
import {
  consultRole,
  decideIdea,
  makeClaim,
  makeTemplateCommitment,
  pitchIdea,
  replaceCommitment,
  setDial,
} from "../engine/actions";
import { requestTopUp } from "../engine/auction";
import { appendEvents, type NewEngineEvent } from "../engine/events";
import { buyScenarioIntel } from "../engine/intel";
import { advancePhase, advanceSituation, closePhase } from "../engine/phase";
import { resolveCardOption, resolveCardReply, replyChoiceAvailable } from "../engine/resolve";
import { createRng } from "../engine/rng";
import {
  firstSituationOfPhase,
  SITUATIONS_PER_PHASE,
} from "../engine/situations";
import type {
  BatchConfig,
  Commitment,
  EngineEvent,
  GameState,
  IdeaMenu,
  Role,
  RoleId,
  ScenarioKey,
  SystemConfig,
} from "../engine/types";
import { sendWhisper } from "../engine/whispers";
import { createBot, type BotStrategyId } from "./bots";

export interface RunContext {
  batch: BatchConfig;
  roles: readonly Role[];
  config: SystemConfig;
  deck: Deck;
  ideas: IdeaMenu[];
}

export type SimAction =
  | {
      type: "select_option";
      cardId: string;
      optionId: string;
      addonIds: string[];
      targetRoleId?: RoleId;
      delegateChoiceId?: string;
    }
  | {
      type: "reply";
      cardId: string;
      optionId: string;
      role: RoleId;
      choiceId: string;
    }
  | { type: "top_up"; grantedByOwner: boolean }
  | {
      type: "set_dial";
      dial: GameState["dial"];
      focusSituation: string | null;
    }
  | {
      type: "consult";
      role: RoleId;
      stance: string;
    }
  | { type: "pitch_idea"; from: RoleId; ideaId: string }
  | {
      type: "decide_idea";
      recordId: string;
      decision: "backed" | "declined" | "deferred";
    }
  | { type: "claim"; from: RoleId; claimId: string }
  | {
      type: "make_commitment";
      from: RoleId;
      templateId: NonNullable<Commitment["templateId"]>;
      to: RoleId;
      dueSituation: string;
    }
  | {
      type: "replace_commitment";
      from: RoleId;
      commitmentId: string;
      replacement?: {
        to: RoleId;
        dueSituation: string;
        templateId?: NonNullable<Commitment["templateId"]>;
      };
    }
  | {
      type: "buy_intel";
      role: RoleId;
      target: ScenarioKey;
    }
  | {
      type: "whisper";
      from: RoleId;
      to: RoleId;
      text: string;
      intelRef?: string;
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
    const card =
      action.cardId === state.situation
        ? cardForState(context.deck, state)
        : cardForSituation(context.deck, action.cardId);
    const result = resolveCardOption(
      state,
      card,
      action.optionId,
      action.addonIds,
      context,
      action.targetRoleId,
      action.delegateChoiceId,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "reply") {
    const card =
      action.cardId === state.situation
        ? cardForState(context.deck, state)
        : cardForSituation(context.deck, action.cardId);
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

  if (action.type === "set_dial") {
    const result = setDial(state, state.chair, action.dial, action.focusSituation);
    return { state: result.state, events: result.events };
  }

  if (action.type === "consult") {
    const card = cardForState(context.deck, state);
    const result = consultRole(
      state,
      state.chair,
      action.role,
      action.stance,
      card,
      context.batch,
      context.roles,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "pitch_idea") {
    const menu = context.ideas.find((candidate) => candidate.phase === state.phase);
    if (!menu) throw new Error(`No idea menu for phase ${state.phase}`);
    const result = pitchIdea(
      state,
      action.from,
      action.ideaId,
      menu,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "decide_idea") {
    const result = decideIdea(
      state,
      state.chair,
      action.recordId,
      action.decision,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "claim") {
    const card = cardForState(context.deck, state);
    const result = makeClaim(
      state,
      action.from,
      card,
      action.claimId,
      context.batch,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "make_commitment") {
    const result = makeTemplateCommitment(
      state,
      action.from,
      action.templateId,
      action.to,
      action.dueSituation,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "replace_commitment") {
    const result = replaceCommitment(
      state,
      action.from,
      action.commitmentId,
      context.config,
      action.replacement,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "buy_intel") {
    const result = buyScenarioIntel(
      state,
      action.role,
      action.target,
      context.batch,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "whisper") {
    const result = sendWhisper(
      state,
      {
        from: action.from,
        to: action.to,
        text: action.text,
        ...(action.intelRef ? { intelRef: action.intelRef } : {}),
      },
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "top_up") {
    const result = requestTopUp(
      state,
      state.chair,
      action.grantedByOwner,
      context.config,
    );
    return { state: result.state, events: result.events };
  }

  if (action.type === "advance_situation") {
    const result = advanceSituation(state, context.batch, context.config);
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
      const chosen = card.options.find((option) => option.id === optionId);
      const targetRoleId = chosen
        ? bot.chooseTarget(state, chosen, rng)
        : undefined;
      const delegateChoiceId = chosen
        ? bot.chooseDelegate(state, chosen, rng)
        : undefined;
      perform({
        type: "select_option",
        cardId: card.id,
        optionId,
        addonIds: [],
        ...(targetRoleId ? { targetRoleId } : {}),
        ...(delegateChoiceId ? { delegateChoiceId } : {}),
      });

      const replyCard = cardForState(context.deck, state);
      for (const reply of (replyCard.replies ?? []).filter(
        (candidate) => candidate.toOption === optionId,
      )) {
        if (reply.requiresFlag) {
          const value = state.flags[reply.requiresFlag.flag];
          const expected = reply.requiresFlag.equals ?? true;
          if (value !== expected) continue;
        }
        const available = reply.choices.filter((choice) =>
          replyChoiceAvailable(choice, state, state.chair),
        );
        if (available.length === 0) continue;
        const choiceId = bot.chooseReply(
          state,
          replyCard,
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
