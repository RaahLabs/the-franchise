import {
  METER_IDS,
  type GameState,
  type MeterChange,
  type Meters,
  type RoleId,
  type SystemConfig,
  type TrustMatrix,
} from "./types";
import {
  applyRawMeterDelta,
  bandOf,
  clamp,
  roundHalfAwayFromZero,
  spiralMultiplier,
} from "./bands";
import { adjustTrust } from "./trust";
import type { TrustChange } from "./delayed";
import type { CardTrustDelta } from "./types";

export interface DialRule {
  dial: GameState["dial"];
  situation: string;
  focusSituation: string | null;
}

/**
 * The bandwidth dial affects the chair's own decision bundle only. Focus
 * raises the positive effects of the named priority situation and the
 * negative effects of the other two; Spread leaves every effect as written.
 */
export function dialMultiplier(
  delta: number,
  dial: DialRule,
  config: SystemConfig,
): number {
  if (dial.dial === "spread" || dial.focusSituation === null) return 1;
  const priority = dial.situation === dial.focusSituation;
  if (delta > 0 && priority) {
    return config.bandwidth.focusPositiveMultiplier;
  }
  if (delta < 0 && !priority) {
    return config.bandwidth.focusNegativeMultiplier;
  }
  return 1;
}

export interface MeterBundleResult {
  meters: Meters;
  changes: MeterChange[];
}

/**
 * Applies one action bundle (an option plus its add-ons, or one reply) as the
 * pitstop-3 pipeline requires:
 *
 * 1. collect every base delta for a meter;
 * 2. apply the chair's dial to each base delta;
 * 3. apply the spiral to each negative base delta using the band before the
 *    bundle;
 * 4. sum the scaled deltas, round once half away from zero, clamp and apply.
 *
 * Iteration is in `METER_IDS` order so the event stream is replay-stable.
 */
export function applyMeterBundle(
  meters: Meters,
  blocks: readonly Partial<Meters>[],
  config: SystemConfig,
  dial?: DialRule,
): MeterBundleResult {
  const next: Meters = { ...meters };
  const changes: MeterChange[] = [];

  for (const meter of METER_IDS) {
    const before = clamp(next[meter]);
    const bandBefore = bandOf(before, config.bands);
    let baseDelta = 0;
    let scaledDelta = 0;
    let negativeSpiral = 1;

    for (const block of blocks) {
      const delta = block[meter];
      if (delta === undefined || delta === 0) continue;
      baseDelta += delta;

      const dialFactor = dial ? dialMultiplier(delta, dial, config) : 1;
      const spiral = delta < 0
        ? spiralMultiplier(delta, bandBefore, config.spiral)
        : 1;
      if (delta < 0) negativeSpiral = spiral;
      scaledDelta += delta * dialFactor * spiral;
    }

    if (baseDelta === 0) continue;
    const applied = roundHalfAwayFromZero(scaledDelta);
    if (applied === 0) continue;
    const after = clamp(before + applied);

    changes.push({
      meter,
      before,
      delta: applied,
      baseDelta,
      multiplier: baseDelta === 0 ? 1 : scaledDelta / baseDelta,
      after,
      bandBefore,
      bandAfter: bandOf(after, config.bands),
    });
    next[meter] = after;

    // Kept for the audit trail when a single negative source is spiralled.
    void negativeSpiral;
  }

  return { meters: next, changes };
}

/**
 * Applies a single setup delta outside the normal bundle pipeline. Used by
 * the S1 spend tier and the S2 walk-away depth only.
 */
export function applySetupDelta(
  meters: Meters,
  meter: keyof Meters,
  delta: number,
  config: SystemConfig,
): { meters: Meters; change: MeterChange | null } {
  if (delta === 0) return { meters, change: null };
  const change = applyRawMeterDelta(meter, meters[meter], delta, config);
  if (change.delta === 0) return { meters, change: null };
  return { meters: { ...meters, [meter]: change.after }, change };
}

export interface TrustBundleResult {
  trust: TrustMatrix;
  changes: TrustChange[];
}

/**
 * Trust deltas are integers and bypass the dial and spiral. Deltas to the
 * same directed cell in one bundle are summed before the phase cap is
 * applied, so excess is discarded exactly once.
 */
export function applyTrustBundle(
  trust: TrustMatrix,
  deltas: readonly CardTrustDelta[],
  chair: RoleId,
  config: SystemConfig,
  source: string,
  target?: RoleId,
): TrustBundleResult {
  const resolve = (ref: CardTrustDelta["from"]): RoleId => {
    if (ref === "chair") return chair;
    if (ref === "target") {
      if (!target) {
        throw new Error(`Trust delta uses "target" but the option named no target (${source})`);
      }
      return target;
    }
    return ref;
  };

  const aggregated: { from: RoleId; to: RoleId; delta: number }[] = [];
  for (const delta of deltas) {
    const from = resolve(delta.from);
    const to = resolve(delta.to);
    if (from === to || delta.delta === 0) continue;
    const existing = aggregated.find(
      (candidate) => candidate.from === from && candidate.to === to,
    );
    if (existing) existing.delta += delta.delta;
    else aggregated.push({ from, to, delta: delta.delta });
  }

  let next = trust;
  const changes: TrustChange[] = [];

  for (const delta of aggregated) {
    const result = adjustTrust(next, delta.from, delta.to, delta.delta, config);
    next = result.matrix;
    changes.push({
      from: delta.from,
      to: delta.to,
      requested: delta.delta,
      applied: result.appliedDelta,
      value: result.cell.value,
    });
  }

  void source;
  return { trust: next, changes };
}
