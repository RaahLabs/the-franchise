import { bandOf } from "./bands";
import { spendBandwidth } from "./bandwidth";
import type { NewEngineEvent } from "./events";
import { ACTION_SAMPLE_TAGS, recordSample } from "./sampling";
import { compareSituations } from "./situations";
import { getTrust, trustBand } from "./trust";
import type {
  Band,
  BatchConfig,
  GameState,
  IntelPurchase,
  MeterId,
  RoleId,
  SystemConfig,
} from "./types";

export type IntelQuery =
  | { kind: "meter"; meter: MeterId }
  | { kind: "trust"; from: RoleId; to: RoleId };

export type IntelQueryRecord =
  | IntelQuery
  | { kind: "scenario"; key: "youngPotential" | "benchQuality" };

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
  const free = state.rewardGrants.find(
    (grant) =>
      grant.kind === "free_intel" &&
      grant.earner === actor &&
      !grant.used &&
      (grant.expiresSituation === undefined ||
        compareSituations(state.situation, grant.expiresSituation) <= 0),
  );

  let next = state;
  const events: NewEngineEvent[] = [];

  if (free) {
    next = {
      ...next,
      rewardGrants: next.rewardGrants.map((grant) =>
        grant.id === free.id
          ? { ...grant, used: grant.amount <= 1, amount: Math.max(0, grant.amount - 1) }
          : grant,
      ),
    };
    events.push({
      type: "reward_applied",
      actor,
      payload: { rewardId: free.id, kind: free.kind, effect: "free_intel" },
    });
  } else {
    const paid = spendBandwidth(state, actor, config.bandwidth.intelCost, "intel");
    next = paid.state;
    events.push(paid.event);
  }

  events.push({
    type: "intel_purchased",
    actor,
    payload: { query, label: answer.label, band: answer.band },
  });

  const purchase: IntelPurchase = {
    id: `I${next.intelPurchases.length + 1}`,
    role: actor,
    situation: state.situation,
    phase: state.phase,
    target: answer.label,
  };
  next = { ...next, intelPurchases: [...next.intelPurchases, purchase] };

  const sampled = recordSample(next.samples, {
    player: actor,
    cardId: state.situation,
    situation: state.situation,
    tag: ACTION_SAMPLE_TAGS.intel,
    source: "secondary",
  });
  next = { ...next, samples: sampled.samples };
  if (sampled.added.length > 0) {
    events.push({
      type: "samples_recorded",
      actor,
      payload: {
        cardId: state.situation,
        count: 1,
        spectra: sampled.added.map((sample) => sample.spectrum),
      },
    });
  }

  return { state: next, answer, events };
}

/**
 * Buys one truthful, coarse intel answer about a team meter or a trust cell.
 * Intel never rolls dice: the same query at the same state always returns
 * the same band. Numeric hidden parameters are deliberately unsupported until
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
export function scenarioIntelAnswer(
  key: "youngPotential" | "benchQuality",
  value: "high" | "medium",
): IntelAnswer {
  return {
    label: key === "youngPotential" ? "Young Potential" : "Bench Quality",
    band: value === "high" ? "high" : "mid",
    detail: value === "high" ? "High" : "Medium",
  };
}

export function buyScenarioIntel(
  state: GameState,
  actor: RoleId,
  key: "youngPotential" | "benchQuality",
  batch: BatchConfig,
  config: SystemConfig,
): IntelResult {
  const value = batch.scenario[key];
  const answer = scenarioIntelAnswer(key, value);
  return payAndLog(
    state,
    actor,
    { kind: "scenario", key },
    answer,
    config,
  );
}
