import { bandOf } from "./bands";
import { spendBandwidth } from "./bandwidth";
import type { NewEngineEvent } from "./events";
import { ACTION_SAMPLE_TAGS, recordSample } from "./sampling";
import { scenarioValue } from "./scenario";
import { compareSituations } from "./situations";
import { getTrust, trustBand } from "./trust";
import type {
  Band,
  BatchConfig,
  GameState,
  IntelPurchase,
  MeterId,
  RoleId,
  ScenarioKey,
  SystemConfig,
} from "./types";

export type IntelQuery =
  | { kind: "meter"; meter: MeterId }
  | { kind: "trust"; from: RoleId; to: RoleId };

export type IntelQueryRecord =
  | IntelQuery
  | { kind: "scenario"; key: ScenarioKey };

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

export const SCENARIO_LABELS: Record<ScenarioKey, string> = {
  youngPotential: "Young Potential",
  benchQuality: "Bench Quality",
  rivalAuctionCap: "Rival Auction Cap",
  starFitness: "Star Fitness Start",
  leakSource: "Leak Source",
  sponsorFlexibility: "Sponsor Flexibility",
  injurySeverity: "Injury Severity",
  rivalDesperation: "Rival Desperation",
  concealmentExposure: "Concealment Exposure",
  demandSource: "Demand Source",
  opponentWeakness: "Opponent Weakness",
};

function titleCase(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Scenario intel is built from the batch's hidden values rather than the
 * public state. It returns the true value in words; the band is only a
 * neutral coarse map for the UI and never an invented number.
 */
export function scenarioIntelAnswer(
  key: ScenarioKey,
  value: string | number,
): IntelAnswer {
  const text =
    typeof value === "number"
      ? String(value)
      : key === "leakSource" && value === "star_camp"
        ? "Star camp"
        : key === "leakSource" && value === "young_camp"
          ? "Young camp"
          : key === "demandSource" && value === "owner_alone"
            ? "Owner alone"
            : titleCase(value);
  const lower = String(value).toLowerCase();
  const band: Band =
    lower === "high" || lower === "contender" || Number(value) >= 28
      ? "high"
      : lower === "low" || lower === "minor" || lower === "staff" || Number(value) < 28
        ? "low"
        : "mid";
  return {
    label: SCENARIO_LABELS[key],
    band,
    detail: text,
  };
}

export function buyScenarioIntel(
  state: GameState,
  actor: RoleId,
  key: ScenarioKey,
  batch: BatchConfig,
  config: SystemConfig,
): IntelResult {
  const value = scenarioValue(batch, key);
  if (value === undefined) {
    throw new Error(`Batch ${batch.id} has no scenario value ${key}`);
  }
  const answer = scenarioIntelAnswer(key, value as string | number);
  return payAndLog(
    state,
    actor,
    { kind: "scenario", key },
    answer,
    config,
  );
}
