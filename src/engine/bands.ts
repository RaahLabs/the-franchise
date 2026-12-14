import { METER_IDS, type Band, type MeterChange, type MeterId, type Meters, type SystemConfig } from "./types";

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Meter bands are configured as low 0-33, mid 34-66, high 67-100.
 * The comparison is written so fractional values (from derived numbers)
 * fall into a band predictably instead of falling through a gap.
 */
export function bandOf(value: number, bands: SystemConfig["bands"]): Band {
  const v = clamp(value);
  if (v <= bands.low[1]) return "low";
  if (v <= bands.mid[1]) return "mid";
  return "high";
}

/**
 * Deterministic rounding. Math.round is not symmetric for negative halves,
 * so we round the absolute value and restore the sign.
 */
export function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

export function spiralMultiplier(
  delta: number,
  bandBefore: Band,
  config: SystemConfig["spiral"],
): number {
  if (delta >= 0) return 1;
  if (bandBefore === "low") return config.lowDropMultiplier;
  if (bandBefore === "high") return config.highDropMultiplier;
  return 1;
}

export function applyMeterDelta(
  meter: MeterId,
  current: number,
  delta: number,
  config: SystemConfig,
): MeterChange {
  const before = clamp(current);
  const bandBefore = bandOf(before, config.bands);
  const multiplier = spiralMultiplier(delta, bandBefore, config.spiral);
  const applied = roundHalfAwayFromZero(delta * multiplier);
  const after = clamp(before + applied);

  return {
    meter,
    before,
    delta: applied,
    baseDelta: delta,
    multiplier,
    after,
    bandBefore,
    bandAfter: bandOf(after, config.bands),
  };
}

/**
 * Setup effects (the S1 spend tier and the S2 walk-away depth) are applied
 * as printed: no dial, no spiral. They still round half away from zero and
 * clamp to the meter range.
 */
export function applyRawMeterDelta(
  meter: MeterId,
  current: number,
  delta: number,
  config: SystemConfig,
): MeterChange {
  const before = clamp(current);
  const applied = roundHalfAwayFromZero(delta);
  const after = clamp(before + applied);

  return {
    meter,
    before,
    delta: applied,
    baseDelta: delta,
    multiplier: 1,
    after,
    bandBefore: bandOf(before, config.bands),
    bandAfter: bandOf(after, config.bands),
  };
}

/**
 * Applies a set of meter effects in METER_IDS order, not object key order.
 * Fixed iteration order is required for byte-identical replays.
 */
export function applyMeterEffects(
  meters: Meters,
  effects: Partial<Meters>,
  config: SystemConfig,
): { meters: Meters; changes: MeterChange[] } {
  const next: Meters = { ...meters };
  const changes: MeterChange[] = [];

  for (const meter of METER_IDS) {
    const delta = effects[meter];
    if (delta === undefined || delta === 0) continue;
    const change = applyMeterDelta(meter, next[meter], delta, config);
    next[meter] = change.after;
    changes.push(change);
  }

  return { meters: next, changes };
}
