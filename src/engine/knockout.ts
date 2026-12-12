import type { QualificationPath, SystemConfig } from "./types";

export interface KnockoutResult {
  strength: number;
  opponent: number;
  luck: number;
  total: number;
  won: boolean;
}

/**
 * Section 5.4: a knockout is won when Strength plus the scripted luck is at
 * least the opponent's fixed strength. This is only the result arithmetic.
 */
export function knockoutResult(
  strength: number,
  opponent: number,
  luck: number,
): KnockoutResult {
  if (!Number.isFinite(strength)) throw new Error("Strength must be a number");
  if (!Number.isFinite(opponent)) throw new Error("Opponent must be a number");
  if (!Number.isFinite(luck)) throw new Error("Luck must be a number");

  const total = strength + luck;
  return { strength, opponent, luck, total, won: total >= opponent };
}

export type KnockoutPath = Exclude<QualificationPath, "out">;

export type KnockoutStage =
  | "eliminator"
  | "qualifier_1"
  | "qualifier_2"
  | "final";

/**
 * A playoff finish. The exit-to-trophy score mapping is still open (Q7):
 * 65 for a Contender exit, 60 for a Bubble exit after the Eliminator, and 55
 * for a Bubble exit in the Eliminator are the working proposal only.
 */
export type KnockoutExit =
  | "champion"
  | "runner_up"
  | "qualifier_exit"
  | "qualifier_two_exit"
  | "eliminator_exit";

export interface KnockoutMatch {
  stage: KnockoutStage;
  opponent: number;
  luck: number;
  result: KnockoutResult;
}

export interface KnockoutRun {
  path: KnockoutPath;
  matches: KnockoutMatch[];
  exit: KnockoutExit;
}

/**
 * Q7 bracket, implemented but not yet wired into phase close:
 *
 * - Contender: Qualifier 1 (68). Win to the Final (72); lose to Qualifier 2
 *   (68), then the Final.
 * - Bubble: Eliminator (62), then Qualifier 2 (68), then the Final (72).
 *
 * Scripted knockout luck is consumed in match order, not by stage. The batch
 * supplies three entries, so the longest path always has a luck value.
 */
export function playKnockouts(
  path: QualificationPath,
  strength: number,
  luck: readonly number[],
  config: SystemConfig,
): KnockoutRun {
  if (path === "out") {
    throw new Error("A team that missed the playoff does not play the bracket");
  }
  if (!Number.isFinite(strength)) throw new Error("Strength must be a number");
  if (luck.length < 3) {
    throw new Error("The knockout bracket needs three scripted luck entries");
  }

  const [eliminator, qualifier, final] = config.knockouts.opponents;
  if (eliminator === undefined || qualifier === undefined || final === undefined) {
    throw new Error("The knockout bracket needs three opponent strengths");
  }

  const matches: KnockoutMatch[] = [];
  const play = (
    stage: KnockoutStage,
    opponent: number,
    luckIndex: number,
  ): KnockoutMatch => {
    const scriptedLuck = luck[luckIndex];
    if (scriptedLuck === undefined) {
      throw new Error(`No scripted knockout luck at index ${luckIndex}`);
    }
    const result = knockoutResult(strength, opponent, scriptedLuck);
    const match: KnockoutMatch = {
      stage,
      opponent,
      luck: scriptedLuck,
      result,
    };
    matches.push(match);
    return match;
  };

  if (path === "contender") {
    const qualifierOne = play("qualifier_1", qualifier, 0);
    if (qualifierOne.result.won) {
      const finalMatch = play("final", final, 1);
      return {
        path,
        matches,
        exit: finalMatch.result.won ? "champion" : "runner_up",
      };
    }

    const qualifierTwo = play("qualifier_2", qualifier, 1);
    if (!qualifierTwo.result.won) {
      return { path, matches, exit: "qualifier_exit" };
    }

    const finalMatch = play("final", final, 2);
    return {
      path,
      matches,
      exit: finalMatch.result.won ? "champion" : "runner_up",
    };
  }

  const eliminatorMatch = play("eliminator", eliminator, 0);
  if (!eliminatorMatch.result.won) {
    return { path, matches, exit: "eliminator_exit" };
  }

  const qualifierTwo = play("qualifier_2", qualifier, 1);
  if (!qualifierTwo.result.won) {
    return { path, matches, exit: "qualifier_two_exit" };
  }

  const finalMatch = play("final", final, 2);
  return {
    path,
    matches,
    exit: finalMatch.result.won ? "champion" : "runner_up",
  };
}
