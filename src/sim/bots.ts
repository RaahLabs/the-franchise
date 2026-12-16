import type {
  Card,
  CardOption,
  CardReplyChoice,
  GameState,
  RoleId,
} from "../engine/types";
import {
  cardActor,
  delegateChoiceAvailable,
  replyChoiceAvailable,
} from "../engine/resolve";
import type { Rng } from "../engine/rng";

export const BOT_STRATEGIES = [
  "star-first",
  "young-first",
  "appease",
  "random",
] as const;

export type BotStrategyId = (typeof BOT_STRATEGIES)[number];

type Scoreable =
  | Pick<CardOption, "effects" | "trust">
  | Pick<CardReplyChoice, "effects" | "trust">;

function effect(scoreable: Scoreable, meter: keyof Scoreable["effects"]): number {
  return scoreable.effects[meter] ?? 0;
}

function trustSum(scoreable: Scoreable): number {
  return (scoreable.trust ?? []).reduce((sum, delta) => sum + delta.delta, 0);
}

function trustTouching(scoreable: Scoreable, role: string): number {
  return (scoreable.trust ?? [])
    .filter((delta) => delta.from === role || delta.to === role)
    .reduce((sum, delta) => sum + delta.delta, 0);
}

/**
 * Bot scoring is a balance-testing heuristic, not game content. It only reads
 * the option effects that the engine already knows.
 */
export function scoreForStrategy(
  scoreable: Scoreable,
  strategy: Exclude<BotStrategyId, "random">,
): number {
  if (strategy === "star-first") {
    return (
      effect(scoreable, "star_brand") * 2 +
      effect(scoreable, "star_fitness") +
      effect(scoreable, "team_strength") * 0.5 +
      trustTouching(scoreable, "star")
    );
  }
  if (strategy === "young-first") {
    return (
      effect(scoreable, "new_era_brand") * 2 +
      effect(scoreable, "young_selection_odds") +
      effect(scoreable, "team_strength") * 0.25 +
      trustTouching(scoreable, "young")
    );
  }
  return (
    trustSum(scoreable) +
    effect(scoreable, "cohesion") +
    effect(scoreable, "fan_sentiment") * 0.5
  );
}

export interface Bot {
  id: BotStrategyId;
  chooseOption(state: GameState, card: Card, rng: Rng): string;
  /** Picks a role for an option's target sub-menu, if it has one. */
  chooseTarget(
    state: GameState,
    option: CardOption,
    rng: Rng,
  ): RoleId | undefined;
  /** Picks an item from an option's delegated sub-menu, if it has one. */
  chooseDelegate(
    state: GameState,
    option: CardOption,
    rng: Rng,
  ): string | undefined;
  chooseReply(
    state: GameState,
    card: Card,
    optionId: string,
    role: RoleId,
    rng: Rng,
  ): string;
}

function chooseId<T extends { id: string }>(
  candidates: readonly T[],
  strategy: BotStrategyId,
  score: (candidate: T) => number,
  rng: Rng,
): string {
  if (candidates.length === 0) throw new Error("Bot has nothing to choose from");
  if (strategy === "random") return candidates[rng.int(candidates.length)]!.id;

  return [...candidates].sort((a, b) => {
    const difference = score(b) - score(a);
    if (difference !== 0) return difference;
    return a.id.localeCompare(b.id);
  })[0]!.id;
}

export function createBot(strategy: BotStrategyId): Bot {
  return {
    id: strategy,
    chooseOption(_state, card, rng) {
      const options = card.options.filter(
        (option) => option.requires === undefined || option.requires === null,
      );
      if (options.length === 0) {
        throw new Error(`Card ${card.id} has no option a bot can take`);
      }
      return chooseId(
        options,
        strategy,
        (option) => scoreForStrategy(option, strategy as never),
        rng,
      );
    },
    chooseTarget(state, option, rng) {
      if (!option.target) return undefined;
      const candidates = option.target.allowed.filter(
        (role) => option.target?.excludeChair === false || role !== state.chair,
      );
      if (candidates.length === 0) {
        throw new Error(`Option ${option.id} has no legal target`);
      }
      return candidates[rng.int(candidates.length)]!;
    },
    chooseDelegate(_state, option, rng) {
      if (!option.delegate) return undefined;
      const choices = option.delegate.choices.filter((choice) =>
        delegateChoiceAvailable(choice, _state, cardActor(_state)),
      );
      if (choices.length === 0) {
        throw new Error(`Option ${option.id} has no available delegate choice`);
      }
      return chooseId(
        choices,
        strategy,
        (choice) => scoreForStrategy(choice, strategy as never),
        rng,
      );
    },
    chooseReply(_state, card, optionId, role, rng) {
      const reply = (card.replies ?? []).find(
        (candidate) => candidate.toOption === optionId && candidate.role === role,
      );
      if (!reply) {
        throw new Error(`Card ${card.id} has no ${role} reply to ${optionId}`);
      }
      const choices = reply.choices.filter((choice) =>
        replyChoiceAvailable(choice, _state, _state.chair),
      );
      return chooseId(
        choices,
        strategy,
        (choice) => scoreForStrategy(choice, strategy as never),
        rng,
      );
    },
  };
}
