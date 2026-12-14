import type { NewEngineEvent } from "./events";
import {
  ROLE_IDS,
  type GameState,
  type RoleId,
  type SystemConfig,
} from "./types";

export interface BandwidthSpend {
  state: GameState;
  event: NewEngineEvent;
}

/**
 * Spends a player's bandwidth. Bandwidth is a per-phase resource; the chair
 * starts with more than everyone else (8 vs 6). Spending is always explicit
 * and logged so a replay can rebuild the balance.
 */
export function spendBandwidth(
  state: GameState,
  actor: RoleId,
  amount: number,
  reason: string,
): BandwidthSpend {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error(`Bandwidth spend must be a positive integer, got ${amount}`);
  }

  const remaining = state.bandwidth[actor];
  if (remaining < amount) {
    throw new Error(
      `${actor} cannot spend ${amount} bandwidth for ${reason}; ${remaining} left`,
    );
  }

  return {
    state: {
      ...state,
      bandwidth: { ...state.bandwidth, [actor]: remaining - amount },
    },
    event: {
      type: "bandwidth_spent",
      actor,
      payload: { amount, reason, remaining: remaining - amount },
    },
  };
}

/**
 * The chair's per-situation decision budget. Spread allows the same cap in
 * every situation; Focus allows more in the named priority situation and much
 * less in the other two. The cap applies to the chair's option plus add-ons.
 */
export function chairSituationCap(
  state: GameState,
  config: SystemConfig,
): number {
  if (state.dial === "spread") return config.bandwidth.spreadSituationMax;
  if (state.focusSituation === null) {
    throw new Error("Focus dial needs a priority situation");
  }
  return state.situation === state.focusSituation
    ? config.bandwidth.focusPrioritySituationMax
    : config.bandwidth.focusOtherSituationMax;
}

/**
 * Resets every player's bandwidth at the start of a phase. The chair receives
 * the chair allowance.
 */
export function resetBandwidth(
  state: GameState,
  config: SystemConfig,
): GameState {
  const bandwidth = {} as Record<RoleId, number>;
  for (const role of ROLE_IDS) bandwidth[role] = config.bandwidth.perPhase;
  bandwidth[state.chair] = config.bandwidth.chairPerPhase;
  return { ...state, bandwidth };
}
