import { applyMeterEffects } from "./bands";
import { discoverCommitment } from "./commitments";
import type { NewEngineEvent } from "./events";
import { compareSituations } from "./situations";
import { adjustTrust } from "./trust";
import type {
  GameState,
  MeterChange,
  RoleId,
  SystemConfig,
  TrustMatrix,
} from "./types";

export interface TrustChange {
  from: RoleId;
  to: RoleId;
  requested: number;
  applied: number;
  value: number;
}

export interface DelayedLanding {
  state: GameState;
  events: NewEngineEvent[];
  changes: MeterChange[];
  trustChanges: TrustChange[];
  landed: string[];
}

function roleRef(ref: RoleId | "chair", chair: RoleId): RoleId {
  return ref === "chair" ? chair : ref;
}

/**
 * Lands pending effects due at or before the given situation. Landing happens
 * at the end of a situation, in the order effects were scheduled. Meter
 * effects re-run the spiral check when they land; delayed landings never use
 * the chair's dial.
 */
export function landDelayedEffects(
  state: GameState,
  situation: string,
  config: SystemConfig,
): DelayedLanding {
  const due = state.pendingEffects.filter(
    (pending) => compareSituations(pending.dueSituation, situation) <= 0,
  );

  if (due.length === 0) {
    return { state, events: [], changes: [], trustChanges: [], landed: [] };
  }

  const dueIds = new Set(due.map((pending) => pending.id));
  let meters = state.meters;
  let trust: TrustMatrix = state.trust;
  let oneOffCosts = state.oneOffCosts;
  const changes: MeterChange[] = [];
  const trustChanges: TrustChange[] = [];
  const events: NewEngineEvent[] = [];

  for (const pending of due) {
    if (pending.whenState) {
      const value = meters[pending.whenState.meter];
      const atLeast = pending.whenState.atLeast;
      const atMost = pending.whenState.atMost;
      const met =
        (atLeast === undefined || value >= atLeast) &&
        (atMost === undefined || value <= atMost);
      if (!met) {
        events.push({
          type: "delayed_effect_skipped",
          actor: "system",
          payload: {
            pendingId: pending.id,
            sourceCard: pending.sourceCard,
            dueSituation: pending.dueSituation,
            meter: pending.whenState.meter,
            value,
          },
        });
        continue;
      }
    }

    events.push({
      type: "delayed_effect_landed",
      actor: "system",
      payload: {
        pendingId: pending.id,
        sourceCard: pending.sourceCard,
        dueSituation: pending.dueSituation,
        landedAt: situation,
        ...(pending.oneOffCost ? { oneOffCost: pending.oneOffCost } : {}),
      },
    });

    if (pending.oneOffCost) {
      oneOffCosts += pending.oneOffCost;
      events.push({
        type: "one_off_cost_applied",
        actor: "system",
        payload: {
          source: pending.id,
          amount: pending.oneOffCost,
          total: oneOffCosts,
        },
      });
    }

    const applied = applyMeterEffects(meters, pending.effects, config);
    meters = applied.meters;
    changes.push(...applied.changes);
    for (const change of applied.changes) {
      events.push({
        type: "meter_changed",
        actor: "system",
        payload: {
          meter: change.meter,
          before: change.before,
          delta: change.delta,
          after: change.after,
          source: pending.id,
        },
      });
    }

    for (const delta of pending.trust ?? []) {
      const from = roleRef(delta.from, state.chair);
      const to = roleRef(delta.to, state.chair);
      if (from === to) continue;
      const result = adjustTrust(trust, from, to, delta.delta, config);
      trust = result.matrix;
      trustChanges.push({
        from,
        to,
        requested: delta.delta,
        applied: result.appliedDelta,
        value: result.cell.value,
      });
      events.push({
        type: "trust_changed",
        actor: "system",
        payload: {
          from,
          to,
          requested: delta.delta,
          applied: result.appliedDelta,
          value: result.cell.value,
          source: pending.id,
        },
      });
    }
  }

  let discoveredState: GameState = {
    ...state,
    meters,
    trust,
    oneOffCosts,
    pendingEffects: state.pendingEffects.filter(
      (pending) => !dueIds.has(pending.id),
    ),
  };
  for (const pending of due) {
    if (!pending.discovery) continue;
    const commitment = discoveredState.commitments.find(
      (candidate) =>
        candidate.id === pending.discovery ||
        candidate.contentId === pending.discovery,
    );
    if (!commitment || commitment.status !== "broken") continue;
    const discovered = discoverCommitment(
      discoveredState,
      commitment.id,
      config,
    );
    discoveredState = discovered.state;
    trust = discoveredState.trust;
    events.push(...discovered.events);
  }

  return {
    state: discoveredState,
    events,
    changes,
    trustChanges,
    landed: due.map((pending) => pending.id),
  };
}
