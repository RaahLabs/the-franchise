import {
  METER_IDS,
  type Card,
  type CardOption,
  type MeterId,
  type Role,
  type SystemConfig,
} from "../engine/types";

export type Corner = "trophy" | "revenue" | "runway" | "people";

export interface CornerProfile {
  trophy: number;
  revenue: number;
  runway: number;
  people: number;
}

export interface LintIssue {
  cardId: string;
  optionId?: string;
  code: string;
  severity: "error" | "warning";
  message: string;
}

function sumEffects(
  blocks: readonly Partial<Record<MeterId, number>>[],
): Partial<Record<MeterId, number>> {
  const total: Partial<Record<MeterId, number>> = {};
  for (const effects of blocks) {
    for (const meter of METER_IDS) {
      const value = effects[meter];
      if (value === undefined) continue;
      total[meter] = (total[meter] ?? 0) + value;
    }
  }
  return total;
}

function combinedEffects(option: CardOption): Partial<Record<MeterId, number>> {
  // Conditional delayed payoffs are not part of the guaranteed static
  // profile: S1 B can pay +8 or +1 depending on Young Potential. A capped
  // auction shows both its win bundle and its loss bundle here because which
  // one lands depends on the hidden rival cap.
  return sumEffects([
    option.effects,
    ...(option.delayed ?? [])
      .filter((delayed) => delayed.when === undefined)
      .map((delayed) => delayed.effects),
    ...(option.auction?.kind === "cap" ? [option.auction.loseEffects] : []),
  ]);
}

function spendEffects(
  option: CardOption,
  config: SystemConfig,
): { strength: number; profit: number } {
  if (!option.spend) return { strength: 0, profit: 0 };
  const level = config.spend[option.spend];
  const mid = config.spend.mid;
  return {
    strength: level.startingStrength,
    // The Revenue corner is the Profit Index; high spend costs Profit and
    // low spend protects it. This is a lint heuristic, not scoring.
    profit: (mid.spendIndex - level.spendIndex) * 0.5,
  };
}

function circuitBreakerMeter(
  effects: Partial<Record<MeterId, number>>,
): MeterId | null {
  for (const meter of METER_IDS) {
    if (Math.abs(effects[meter] ?? 0) > 15) return meter;
  }
  return null;
}

function combinedTrust(option: CardOption): number {
  const immediate = (option.trust ?? []).reduce((sum, delta) => sum + delta.delta, 0);
  const delayed = (option.delayed ?? []).flatMap((effect) => effect.trust ?? []);
  const auctionLoss =
    option.auction?.kind === "cap"
      ? (option.auction.loseTrust ?? []).reduce(
          (sum, delta) => sum + delta.delta,
          0,
        )
      : 0;
  return (
    immediate +
    delayed.reduce((sum, delta) => sum + delta.delta, 0) +
    auctionLoss
  );
}

/**
 * Maps a card option's static effects onto the four corners. Delayed effects
 * are included because they are still part of the option's trade-off.
 */
export function cornerProfile(
  option: CardOption,
  config?: SystemConfig,
): CornerProfile {
  const effects = combinedEffects(option);
  const spend = config ? spendEffects(option, config) : { strength: 0, profit: 0 };
  return {
    trophy: (effects.team_strength ?? 0) + spend.strength,
    revenue:
      (effects.star_brand ?? 0) +
      (effects.new_era_brand ?? 0) +
      (effects.fan_sentiment ?? 0) +
      (effects.sponsor_relationship ?? 0) -
      (effects.media_heat ?? 0) +
      spend.profit,
    runway:
      (effects.new_era_brand ?? 0) +
      (effects.young_selection_odds ?? 0) +
      (effects.cohesion ?? 0),
    people: combinedTrust(option),
  };
}

function expectedPhaseForCard(id: string): number | null {
  const match = /^S(\d{1,2})$/.exec(id);
  if (!match) return null;
  return Math.ceil(Number(match[1]) / 3);
}

const CORNERS: (keyof CornerProfile)[] = [
  "trophy",
  "revenue",
  "runway",
  "people",
];

function dominates(
  a: CardOption,
  b: CardOption,
  config?: SystemConfig,
): boolean {
  const profileA = cornerProfile(a, config);
  const profileB = cornerProfile(b, config);
  const atLeast = CORNERS.every((corner) => profileA[corner] >= profileB[corner]);
  const strict = CORNERS.some((corner) => profileA[corner] > profileB[corner]);
  return atLeast && strict;
}

export function lintCard(
  card: Card,
  roles: readonly Role[],
  config?: SystemConfig,
): LintIssue[] {
  const issues: LintIssue[] = [];
  const add = (
    code: string,
    message: string,
    severity: LintIssue["severity"] = "error",
    optionId?: string,
  ) => {
    issues.push({ cardId: card.id, code, severity, message, ...(optionId ? { optionId } : {}) });
  };

  const expectedPhase = expectedPhaseForCard(card.id);
  if (expectedPhase !== null && card.phase !== expectedPhase) {
    add("phase-mismatch", `Card ${card.id} must be in phase ${expectedPhase}, got ${card.phase}`);
  }

  const optionIds = new Set<string>();
  for (const option of card.options) {
    if (optionIds.has(option.id)) {
      add("duplicate-option-id", `Duplicate option id ${option.id}`);
    }
    optionIds.add(option.id);

    const profile = cornerProfile(option, config);
    const values = Object.entries(profile) as [Corner, number][];
    const gains = values.filter(([, value]) => value > 0);
    const costs = values.filter(([, value]) => value < 0);
    const touched = values.filter(([, value]) => value !== 0);
    // Some options buy an outcome the four corners cannot show statically:
    // walking away buys depth from the unspent purse, and an avoidance route
    // may be chosen to stop a clash rather than to gain a meter.
    const dynamicGain =
      option.route === "avoid" || option.auction?.kind === "walk_away";

    if (gains.length === 0 && !dynamicGain) {
      add("no-gain", "Option has no gain on any of the four corners", "error", option.id);
    }
    if (costs.length === 0) {
      add("no-cost", "Option has no cost on any of the four corners", "error", option.id);
    }
    if (touched.length < 2) {
      add(
        "too-narrow",
        `Option touches only ${touched.length} corner(s); the brief requires at least two`,
        "error",
        option.id,
      );
    }

    const optionEffects = combinedEffects(option);
    const breaker = circuitBreakerMeter(optionEffects);
    if (breaker) {
      add(
        "circuit-breaker",
        `Option moves ${breaker} by ${optionEffects[breaker]}, above the ±15 limit`,
        "error",
        option.id,
      );
      continue;
    }

    const addons = card.addons ?? [];
    for (let i = 0; i < addons.length; i++) {
      const single = sumEffects([optionEffects, addons[i]!.effects]);
      const singleBreaker = circuitBreakerMeter(single);
      if (singleBreaker) {
        add(
          "circuit-breaker",
          `Option plus add-on ${addons[i]!.id} moves ${singleBreaker} by ${single[singleBreaker]}, above the ±15 limit`,
          "error",
          option.id,
        );
      }

      for (let j = i + 1; j < addons.length; j++) {
        const pair = sumEffects([
          optionEffects,
          addons[i]!.effects,
          addons[j]!.effects,
        ]);
        const pairBreaker = circuitBreakerMeter(pair);
        if (pairBreaker) {
          add(
            "circuit-breaker",
            `Option plus add-ons ${addons[i]!.id} and ${addons[j]!.id} moves ${pairBreaker} by ${pair[pairBreaker]}, above the ±15 limit`,
            "error",
            option.id,
          );
        }
      }
    }
  }

  for (let i = 0; i < card.options.length; i++) {
    for (let j = i + 1; j < card.options.length; j++) {
      const a = card.options[i]!;
      const b = card.options[j]!;
      if (dominates(a, b, config)) {
        add(
          "possible-dominance",
          `Option ${a.id} may dominate ${b.id} on static effects; verify with the bot simulator`,
          "warning",
          a.id,
        );
      }
      if (dominates(b, a, config)) {
        add(
          "possible-dominance",
          `Option ${b.id} may dominate ${a.id} on static effects; verify with the bot simulator`,
          "warning",
          b.id,
        );
      }
    }
  }

  const triggerIds = new Set(
    roles.flatMap((role) => role.trustTriggers.map((trigger) => trigger.id)),
  );
  for (const option of [...card.options, ...(card.addons ?? [])]) {
    for (const trigger of option.satisfies ?? []) {
      if (!triggerIds.has(trigger)) {
        add("unknown-trigger", `Unknown trust trigger "${trigger}"`, "error", option.id);
      }
    }
  }

  for (const reply of card.replies ?? []) {
    if (!optionIds.has(reply.toOption)) {
      add("orphan-reply", `Reply targets unknown option ${reply.toOption}`);
    }
  }

  for (const optionId of Object.keys(card.outcomes ?? {})) {
    if (!optionIds.has(optionId)) {
      add("orphan-outcome", `Outcome targets unknown option ${optionId}`);
    }
  }

  const restateCards = new Set(["S3", "S8", "S12", "S18"]);
  if (restateCards.has(card.id) && !card.restateStep) {
    add("missing-restate", `Card ${card.id} should have a restate step`);
  }
  if (!restateCards.has(card.id) && card.restateStep) {
    add("unexpected-restate", `Card ${card.id} is not a scheduled restate card`);
  }

  if (card.status === "frozen") {
    for (const option of card.options) {
      if (!card.outcomes?.[option.id]) {
        add(
          "missing-outcomes",
          `Frozen card is missing outcome text for option ${option.id}`,
          "warning",
          option.id,
        );
      }
    }
  }

  return issues;
}

export function lintCards(
  cards: readonly Card[],
  roles: readonly Role[],
  config?: SystemConfig,
): LintIssue[] {
  return cards.flatMap((card) => lintCard(card, roles, config));
}

export function formatLintIssues(issues: readonly LintIssue[]): string {
  return issues
    .map(
      (issue) =>
        `[${issue.severity}] ${issue.cardId}${issue.optionId ? `/${issue.optionId}` : ""} ${issue.code}: ${issue.message}`,
    )
    .join("\n");
}
