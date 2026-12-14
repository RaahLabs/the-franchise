import { roundHalfAwayFromZero } from "./bands";
import { spendBandwidth } from "./bandwidth";
import type { NewEngineEvent } from "./events";
import { adjustTrust } from "./trust";
import type { GameState, RoleId, SystemConfig } from "./types";

function nonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative number`);
  }
}

/**
 * Q4: the chair may ask the Owner for a top-up once, and only while the purse
 * is under the configured threshold. This checks the purse gate only; the
 * caller also has to know that the player being bid for is unaffordable and
 * that the once-per-game request has not been used.
 */
export function canRequestTopUp(purse: number, config: SystemConfig): boolean {
  nonNegative(purse, "Purse");
  return purse < config.auction.topUpRequestBelow;
}

/**
 * Q4: walking away buys depth at 0.15 x the unspent purse, rounded half away
 * from zero. The formula is deliberately unrounded until the end.
 */
export function walkAwayStrength(
  unspentPurse: number,
  config: SystemConfig,
): number {
  nonNegative(unspentPurse, "Unspent purse");
  return roundHalfAwayFromZero(
    unspentPurse * config.auction.walkAwayStrengthPerPurse,
  );
}

/**
 * Q4: the top-up costs 0.5 Profit per unit actually used, not per unit
 * granted. Profit is fractional elsewhere, so this is not rounded. A lifeline
 * auto-top-up halves the rate.
 */
export function topUpProfitCost(
  unitsUsed: number,
  config: SystemConfig,
  rate = config.auction.topUpProfitCostPerUnit,
): number {
  nonNegative(unitsUsed, "Top-up units used");
  nonNegative(rate, "Top-up Profit rate");
  return unitsUsed * rate;
}

/**
 * Evaluates the small closed requirement language used by the S1-S3 draft.
 * It deliberately supports only purse gates until the final gating language
 * is authored.
 */
export function meetsRequirement(
  state: GameState,
  requires: string,
  config: SystemConfig,
): boolean {
  const purse = /^purse>=(\d+)$/.exec(requires);
  if (purse) return state.purse >= Number(purse[1]);

  const topUp = /^topup=(granted|refused)$/.exec(requires);
  if (topUp) {
    return topUp[1] === "granted"
      ? state.topUpGranted
      : state.topUpRequested && !state.topUpGranted;
  }

  if (requires === "always") return true;
  void config;
  return false;
}

export interface TopUpResult {
  state: GameState;
  granted: boolean;
  event: NewEngineEvent;
  events: NewEngineEvent[];
}

/**
 * S2 top-up: one chair action, one bandwidth, once per game, only while the
 * purse is under 32. The Owner grants or refuses; a refusal is final. A
 * lifeline auto-top-up consumes its reward and grants at half Profit cost
 * without an Owner decision.
 */
export function requestTopUp(
  state: GameState,
  actor: RoleId,
  grantedByOwner: boolean,
  config: SystemConfig,
): TopUpResult {
  if (state.status !== "in_progress") {
    throw new Error(`Cannot request a top-up while the game is ${state.status}`);
  }
  if (actor !== state.chair) {
    throw new Error(`Only the chair can request a top-up`);
  }
  if (state.topUpRequested) {
    throw new Error("The chair has already used the once-per-game top-up request");
  }
  if (!canRequestTopUp(state.purse, config)) {
    throw new Error(
      `A top-up can only be requested while the purse is under ${config.auction.topUpRequestBelow}`,
    );
  }

  const auto = state.rewardGrants.find(
    (grant) => grant.kind === "auto_topup" && !grant.used && grant.earner === actor,
  );
  const granted = auto ? true : grantedByOwner;

  const paid = spendBandwidth(state, actor, 1, "top_up_request");
  const events: NewEngineEvent[] = [paid.event];
  let next = paid.state;

  const trustResult = adjustTrust(
    next.trust,
    actor,
    "owner",
    granted ? 3 : -3,
    config,
  );
  next = { ...next, trust: trustResult.matrix };
  events.push({
    type: "trust_changed",
    actor,
    payload: {
      from: actor,
      to: "owner",
      requested: granted ? 3 : -3,
      applied: trustResult.appliedDelta,
      value: trustResult.cell.value,
      source: "top_up",
    },
  });

  let basePurse: number | null = null;
  let rate = config.auction.topUpProfitCostPerUnit;
  let grants = next.rewardGrants;

  if (granted) {
    basePurse = next.purse;
    next = { ...next, purse: next.purse + config.auction.topUpAmount };
    if (auto) {
      rate *= 0.5;
      grants = grants.map((grant) =>
        grant.id === auto.id ? { ...grant, used: true } : grant,
      );
      events.push({
        type: "reward_applied",
        actor,
        payload: { rewardId: auto.id, kind: auto.kind, effect: "auto_topup" },
      });
    }
  }

  next = {
    ...next,
    topUpRequested: true,
    topUpGranted: granted,
    topUpBasePurse: basePurse,
    topUpProfitRate: rate,
    rewardGrants: grants,
  };

  const event: NewEngineEvent = {
    type: "top_up_resolved",
    actor,
    payload: {
      granted,
      amount: granted ? config.auction.topUpAmount : 0,
      purse: next.purse,
      automatic: Boolean(auto),
    },
  };
  events.push(event);

  return { state: next, granted, event, events };
}
