import { roundHalfAwayFromZero } from "./bands";
import type { SystemConfig } from "./types";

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
 * granted. Profit is fractional elsewhere, so this is not rounded.
 */
export function topUpProfitCost(
  unitsUsed: number,
  config: SystemConfig,
): number {
  nonNegative(unitsUsed, "Top-up units used");
  return unitsUsed * config.auction.topUpProfitCostPerUnit;
}
