import { bandOf } from "./bands";
import { spendBandwidth } from "./bandwidth";
import type { NewEngineEvent } from "./events";
import { getTrust, trustBand } from "./trust";
import type {
  Band,
  BatchConfig,
  GameState,
  MeterId,
  RoleId,
  SystemConfig,
} from "./types";

export type IntelQuery =
  | { kind: "meter"; meter: MeterId }
  | { kind: "trust"; from: RoleId; to: RoleId };

export type IntelQueryRecord =
  | IntelQuery
  | { kind: "scenario"; key: "youngPotential" };

export interface IntelAnswer {
  label: string;
  band: Band;
  /** The source value in words, for enum scenarios such as High/Medium. */
  detail?: string;
}

export interface IntelResult {
  state: GameState;
  answer: IntelAnswer;
  events: NewEngineEvent[];
}

function payAndLog(
  state: GameState,
  actor: RoleId,
  query: IntelQueryRecord,
  answer: IntelAnswer,
  config: SystemConfig,
): IntelResult {
  const paid = spendBandwidth(
    state,
    actor,
    config.bandwidth.intelCost,
    "intel",
  );

  return {
    state: paid.state,
    answer,
    events: [
      paid.event,
      {
        type: "intel_purchased",
        actor,
        payload: { query, label: answer.label, band: answer.band },
      },
    ],
  };
}

/**
 * Buys one truthful, coarse intel answer about a team meter or a trust cell.
 * Intel never rolls dice: the same query at the same state always returns the
 * same band. Numeric hidden parameters are deliberately unsupported until
 * their band mapping is defined, so the engine cannot invent one.
 */
export function buyIntel(
  state: GameState,
  actor: RoleId,
  query: IntelQuery,
  config: SystemConfig,
): IntelResult {
  let answer: IntelAnswer;

  if (query.kind === "meter") {
    answer = {
      label: config.meters[query.meter].label,
      band: bandOf(state.meters[query.meter], config.bands),
    };
  } else {
    if (query.from === query.to) {
      throw new Error("Trust intel needs two different roles");
    }
    answer = {
      label: `${query.from} → ${query.to} trust`,
      band: trustBand(getTrust(state.trust, query.from, query.to), config),
    };
  }

  return payAndLog(state, actor, query, answer, config);
}

/**
 * Scenario intel is built from the batch's hidden values rather than the
 * public state. Young Potential is already a band (High or Medium), so it
 * can be sold without inventing a numeric mapping.
 */
export function scenarioIntelAnswer(value: "high" | "medium"): IntelAnswer {
  return {
    label: "Young Potential",
    band: value === "high" ? "high" : "mid",
    detail: value === "high" ? "High" : "Medium",
  };
}

export function buyScenarioIntel(
  state: GameState,
  actor: RoleId,
  batch: BatchConfig,
  config: SystemConfig,
): IntelResult {
  const answer = scenarioIntelAnswer(batch.scenario.youngPotential);
  return payAndLog(
    state,
    actor,
    { kind: "scenario", key: "youngPotential" },
    answer,
    config,
  );
}
