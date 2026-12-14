import {
  ROLE_IDS,
  type RoleId,
  type SystemConfig,
  type TrustCell,
  type TrustDeltaKey,
  type TrustMatrix,
} from "./types";
import { clamp } from "./bands";

export function createTrustMatrix(config: SystemConfig): TrustMatrix {
  const cells: TrustCell[] = [];

  for (const from of ROLE_IDS) {
    for (const to of ROLE_IDS) {
      if (from === to) continue;
      const bias = config.trust.biases.find((b) => b.from === from && b.to === to);
      cells.push({
        from,
        to,
        value: clamp(
          config.trust.start + (bias?.delta ?? 0),
          config.trust.min,
          config.trust.max,
        ),
        phaseDelta: 0,
      });
    }
  }

  return cells;
}

export function getTrustCell(matrix: TrustMatrix, from: RoleId, to: RoleId): TrustCell {
  const cell = matrix.find((c) => c.from === from && c.to === to);
  if (!cell) throw new Error(`Missing trust cell ${from} -> ${to}`);
  return cell;
}

export function getTrust(matrix: TrustMatrix, from: RoleId, to: RoleId): number {
  return getTrustCell(matrix, from, to).value;
}

/**
 * Applies a trust delta with a per-cell, per-phase cap. The cap applies to
 * the accumulated signed delta, so a cell can recover from a bad phase but
 * cannot swing more than +/- phaseCap in one phase.
 */
export function adjustTrust(
  matrix: TrustMatrix,
  from: RoleId,
  to: RoleId,
  delta: number,
  config: SystemConfig,
): { matrix: TrustMatrix; appliedDelta: number; cell: TrustCell } {
  const index = matrix.findIndex((c) => c.from === from && c.to === to);
  if (index < 0) throw new Error(`Missing trust cell ${from} -> ${to}`);

  const cell = matrix[index]!;
  const cap = config.trust.phaseCap;
  const proposed = cell.phaseDelta + delta;
  const cappedDelta = Math.max(-cap, Math.min(cap, proposed));
  const appliedDelta = cappedDelta - cell.phaseDelta;

  const nextCell: TrustCell = {
    ...cell,
    value: clamp(cell.value + appliedDelta, config.trust.min, config.trust.max),
    phaseDelta: cappedDelta,
  };

  const nextMatrix = [...matrix];
  nextMatrix[index] = nextCell;

  return { matrix: nextMatrix, appliedDelta, cell: nextCell };
}

/** Sets one trust cell exactly, used only by explicit authored replies. */
export function setTrust(
  matrix: TrustMatrix,
  from: RoleId,
  to: RoleId,
  value: number,
  config: SystemConfig,
): { matrix: TrustMatrix; appliedDelta: number; cell: TrustCell } {
  const index = matrix.findIndex((c) => c.from === from && c.to === to);
  if (index < 0) throw new Error(`Missing trust cell ${from} -> ${to}`);
  const cell = matrix[index]!;
  const clamped = clamp(value, config.trust.min, config.trust.max);
  const nextCell: TrustCell = {
    ...cell,
    value: clamped,
    phaseDelta: cell.value - clamped + cell.phaseDelta,
  };
  const nextMatrix = [...matrix];
  nextMatrix[index] = nextCell;
  return {
    matrix: nextMatrix,
    appliedDelta: clamped - cell.value,
    cell: nextCell,
  };
}

export function resetPhaseTrustDeltas(matrix: TrustMatrix): TrustMatrix {
  return matrix.map((cell) =>
    cell.phaseDelta === 0 ? cell : { ...cell, phaseDelta: 0 },
  );
}

export function averageIncomingTrust(matrix: TrustMatrix, role: RoleId): number {
  const incoming = matrix.filter((cell) => cell.to === role);
  if (incoming.length === 0) throw new Error(`No incoming trust cells for ${role}`);
  return incoming.reduce((sum, cell) => sum + cell.value, 0) / incoming.length;
}

export function allTrustValues(matrix: TrustMatrix): number[] {
  return matrix.map((cell) => cell.value);
}

export function trustBand(
  value: number,
  config: SystemConfig,
): "low" | "mid" | "high" {
  if (value < config.trust.bandLowBelow) return "low";
  if (value > config.trust.bandHighAbove) return "high";
  return "mid";
}

export function ownerPatience(matrix: TrustMatrix): number {
  return getTrust(matrix, "owner", "gm");
}

export function coachAuthority(matrix: TrustMatrix): number {
  return averageIncomingTrust(matrix, "coach");
}

export function applyTrustEvent(
  matrix: TrustMatrix,
  from: RoleId,
  to: RoleId,
  event: TrustDeltaKey,
  config: SystemConfig,
): { matrix: TrustMatrix; appliedDelta: number; cell: TrustCell } {
  return adjustTrust(matrix, from, to, config.trust.deltas[event], config);
}
