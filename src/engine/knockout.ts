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

export interface PreFinalRun {
  path: KnockoutPath;
  matches: KnockoutMatch[];
  finalist: boolean;
  exit: KnockoutExit | null;
}

export interface FinalRun {
  match: KnockoutMatch;
  exit: "champion" | "runner_up";
}

function playMatch(
  stage: KnockoutStage,
  opponent: number,
  strength: number,
  luck: readonly number[],
  luckIndex: number,
  matches: KnockoutMatch[],
): KnockoutMatch {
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
}

/**
 * Plays the matches before the Final. The Final itself waits until after S16
 * so it uses the Strength at that moment:
 *
 * - Contender: Qualifier 1, then Qualifier 2 only after a loss.
 * - Bubble: Eliminator, then Qualifier 2.
 *
 * A win in the last pre-final match means the team reaches the Final.
 */
export function playPreFinal(
  path: KnockoutPath,
  strength: number,
  luck: readonly number[],
  config: SystemConfig,
): PreFinalRun {
  if (!Number.isFinite(strength)) throw new Error("Strength must be a number");
  if (luck.length < 2) {
    throw new Error("The pre-final bracket needs two scripted luck entries");
  }

  const [eliminator, qualifier] = config.knockouts.opponents;
  if (eliminator === undefined || qualifier === undefined) {
    throw new Error("The knockout bracket needs three opponent strengths");
  }

  const matches: KnockoutMatch[] = [];

  if (path === "contender") {
    const qualifierOne = playMatch(
      "qualifier_1",
      qualifier,
      strength,
      luck,
      0,
      matches,
    );
    if (qualifierOne.result.won) {
      return { path, matches, finalist: true, exit: null };
    }

    const qualifierTwo = playMatch(
      "qualifier_2",
      qualifier,
      strength,
      luck,
      1,
      matches,
    );
    return {
      path,
      matches,
      finalist: qualifierTwo.result.won,
      exit: qualifierTwo.result.won ? null : "qualifier_exit",
    };
  }

  const eliminatorMatch = playMatch(
    "eliminator",
    eliminator,
    strength,
    luck,
    0,
    matches,
  );
  if (!eliminatorMatch.result.won) {
    return { path, matches, finalist: false, exit: "eliminator_exit" };
  }

  const qualifierTwo = playMatch(
    "qualifier_2",
    qualifier,
    strength,
    luck,
    1,
    matches,
  );
  return {
    path,
    matches,
    finalist: qualifierTwo.result.won,
    exit: qualifierTwo.result.won ? null : "qualifier_two_exit",
  };
}

/** Plays the Final after S16 with the Strength at that moment. */
export function playFinal(
  strength: number,
  luck: readonly number[],
  config: SystemConfig,
): FinalRun {
  if (!Number.isFinite(strength)) throw new Error("Strength must be a number");
  const final = config.knockouts.opponents[2];
  if (final === undefined) {
    throw new Error("The knockout bracket needs a Final opponent");
  }
  if (luck.length < 1) {
    throw new Error("The Final needs a scripted luck entry");
  }
  const match = playMatch("final", final, strength, luck, 0, []);
  return {
    match,
    exit: match.result.won ? "champion" : "runner_up",
  };
}

/**
 * The complete bracket, kept for tooling and tests. Phase close uses the
 * split pre-final/Final functions so each match reads Strength at the right
 * moment.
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
  if (luck.length < 3) {
    throw new Error("The knockout bracket needs three scripted luck entries");
  }

  const pre = playPreFinal(path, strength, luck, config);
  if (!pre.finalist || pre.exit) {
    return { path, matches: pre.matches, exit: pre.exit ?? "qualifier_exit" };
  }

  const final = playFinal(strength, luck.slice(pre.matches.length), config);
  return {
    path,
    matches: [...pre.matches, final.match],
    exit: final.exit,
  };
}
