import { clamp } from "./bands";
import { applyMeterBundle } from "./effects";
import type { NewEngineEvent } from "./events";
import type {
  GameState,
  RoleId,
  SystemConfig,
  TwistDefinition,
  TwistLibrary,
  TwistStep,
  TwistUse,
} from "./types";

export interface TwistContext {
  step: TwistStep;
  /** The console must confirm the target exists before a timer twist is used. */
  hasOpenWindow?: boolean;
  hasRunningTimer?: boolean;
}

export interface TwistNote {
  to: RoleId;
  text: string;
}

export interface TwistResult {
  state: GameState;
  events: NewEngineEvent[];
  /** The public caption, or null for a private note. */
  caption: string | null;
  timerSeconds?: number;
  note?: TwistNote;
}

/** Luck from twists stacks, then clamps when the next result resolves. */
export function twistLuckFor(
  kind: "league_half" | "knockout",
  pending: number,
): number {
  const limit = kind === "league_half" ? 2 : 7;
  return clamp(pending, -limit, limit);
}

function findTwist(
  library: TwistLibrary,
  twistId: string,
): TwistDefinition {
  const twist = library.twists.find((candidate) => candidate.id === twistId);
  if (!twist) throw new Error(`Unknown twist ${twistId}`);
  return twist;
}

function validTarget(twist: TwistDefinition, context: TwistContext): void {
  if (twist.kind !== "timer") return;
  if (twist.timerTarget === "open_window" && context.hasOpenWindow !== true) {
    throw new Error(`Twist ${twist.id} has no valid target: no open window`);
  }
  if (twist.timerTarget === "any_running" && context.hasRunningTimer !== true) {
    throw new Error(`Twist ${twist.id} has no valid target: no running timer`);
  }
}

/**
 * Applies one facilitator twist. The console owns the clock, so timer twists
 * only return the seconds to add; the engine records the use and returns the
 * public caption. Meter twists run through the normal bundle pipeline with no
 * dial, which means the spiral applies to negative ones. Luck twists stack on
 * the state and are clamped when the next league half or knockout result is
 * resolved.
 */
export function applyTwist(
  state: GameState,
  library: TwistLibrary,
  twistId: string,
  config: SystemConfig,
  context: TwistContext,
): TwistResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot use a twist while the game is ${state.status}`);
  }
  if (context.step === "chair_decision") {
    throw new Error("Twists cannot be used during the chair's decision");
  }
  if (state.situation === "S3") {
    throw new Error("Twists cannot be used in S3");
  }

  const twist = findTwist(library, twistId);
  const usedThisPhase = state.twists.filter(
    (use) => use.phase === state.phase,
  ).length;
  if (usedThisPhase >= library.perPhaseLimit) {
    throw new Error(
      `Phase ${state.phase} has already used its ${library.perPhaseLimit} twists`,
    );
  }
  validTarget(twist, context);

  const use: TwistUse = {
    id: twist.id,
    phase: state.phase,
    situation: state.situation,
    step: context.step,
  };
  const events: NewEngineEvent[] = [
    {
      type: "twist_used",
      actor: "facilitator",
      payload: {
        id: twist.id,
        phase: state.phase,
        situation: state.situation,
        step: context.step,
      },
    },
  ];

  let next: GameState = {
    ...state,
    twists: [...state.twists, use],
  };
  let timerSeconds: number | undefined;
  let note: TwistNote | undefined;

  if (twist.kind === "meter") {
    const bundle = applyMeterBundle(next.meters, [twist.effects ?? {}], config);
    next = { ...next, meters: bundle.meters };
    for (const change of bundle.changes) {
      events.push({
        type: "meter_changed",
        actor: "facilitator",
        payload: {
          meter: change.meter,
          before: change.before,
          delta: change.delta,
          after: change.after,
          source: `twist:${twist.id}`,
        },
      });
    }
  } else if (twist.kind === "luck") {
    next = { ...next, twistLuck: next.twistLuck + (twist.luckDelta ?? 0) };
  } else if (twist.kind === "timer") {
    timerSeconds = twist.seconds;
  } else if (twist.kind === "note" && twist.noteTo && twist.noteText) {
    note = { to: twist.noteTo, text: twist.noteText };
  }

  return {
    state: next,
    events,
    caption: twist.caption,
    ...(timerSeconds === undefined ? {} : { timerSeconds }),
    ...(note === undefined ? {} : { note }),
  };
}
