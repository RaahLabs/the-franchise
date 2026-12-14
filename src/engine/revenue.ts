import {
  REVENUE_METER_IDS,
  type Meters,
  type RevenueMeterId,
  type SpendLevel,
  type SystemConfig,
} from "./types";
import { clamp } from "./bands";

/**
 * Weights start at the phase 1-2 set and slide linearly to the phase 5-6 set.
 * Phases 3 and 4 are the interpolation points. Phase 6 holds the end weights.
 */
export function revenueWeights(
  phase: number,
  config: SystemConfig,
): Record<RevenueMeterId, number> {
  const { startWeights, endWeights, startPhase, endPhase } = config.revenue;
  const span = endPhase - startPhase;
  const t = span <= 0 ? 1 : clamp((phase - startPhase) / span, 0, 1);

  const weights = {} as Record<RevenueMeterId, number>;
  for (const id of REVENUE_METER_IDS) {
    weights[id] = startWeights[id] + (endWeights[id] - startWeights[id]) * t;
  }
  return weights;
}

export function revenueIndex(meters: Meters, phase: number, config: SystemConfig): number {
  const weights = revenueWeights(phase, config);
  return REVENUE_METER_IDS.reduce((sum, id) => sum + meters[id] * weights[id], 0);
}

export function profitIndex(
  meters: Meters,
  phase: number,
  spend: SpendLevel,
  config: SystemConfig,
  oneOffCosts = 0,
): number {
  return (
    revenueIndex(meters, phase, config) -
    0.5 * config.spend[spend].spendIndex -
    oneOffCosts
  );
}
