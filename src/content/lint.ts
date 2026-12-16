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

function averageBlocks(
  blocks: readonly Partial<Record<MeterId, number>>[],
): Partial<Record<MeterId, number>> {
  if (blocks.length === 0) return {};
  const total = sumEffects(blocks);
  const averaged: Partial<Record<MeterId, number>> = {};
  for (const meter of METER_IDS) {
    const value = total[meter];
    if (value === undefined) continue;
    averaged[meter] = value / blocks.length;
  }
  return averaged;
}

function conditionKey(branch: {
  when?: { scenario: string };
  whenFlag?: { flag: string };
}): string {
  if (branch.when) return `scenario:${branch.when.scenario}`;
  if (branch.whenFlag) return `flag:${branch.whenFlag.flag}`;
  return "always";
}

function averageConditionalEffects(
  branches: CardOption["conditional"],
): Partial<Record<MeterId, number>> {
  if (!branches || branches.length === 0) return {};
  const groups = new Map<string, Partial<Record<MeterId, number>>[]>();
  for (const branch of branches) {
    const key = conditionKey(branch);
    const group = groups.get(key) ?? [];
    group.push(branch.effects ?? {});
    groups.set(key, group);
  }
  const averaged: Partial<Record<MeterId, number>>[] = [];
  for (const group of groups.values()) averaged.push(averageBlocks(group));
  return sumEffects(averaged);
}

function averageConditionalTrust(
  branches: CardOption["conditional"],
): number {
  if (!branches || branches.length === 0) return 0;
  const groups = new Map<string, number[]>();
  for (const branch of branches) {
    const key = conditionKey(branch);
    const group = groups.get(key) ?? [];
    group.push(trustSum(branch.trust));
    groups.set(key, group);
  }
  let total = 0;
  for (const group of groups.values()) {
    total += group.reduce((sum, value) => sum + value, 0) / group.length;
  }
  return total;
}

function delegateEffects(
  option: CardOption,
): Partial<Record<MeterId, number>> {
  if (!option.delegate) return {};
  const branches = option.delegate.choices.map((choice) =>
    sumEffects([choice.effects, averageConditionalEffects(choice.conditional)]),
  );
  return averageBlocks(branches);
}

function delegateTrust(option: CardOption): number {
  if (!option.delegate) return 0;
  const values = option.delegate.choices.map(
    (choice) => trustSum(choice.trust) + averageConditionalTrust(choice.conditional),
  );
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function delegateOneOffCost(option: CardOption): number {
  if (!option.delegate) return 0;
  const values = option.delegate.choices.map((choice) => choice.oneOffCost ?? 0);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function combinedEffects(option: CardOption): Partial<Record<MeterId, number>> {
  // Hidden-parameter branches are averaged with equal weights. A capped
  // auction has two branches: win with the option's own bundle, lose with
  // the printed loss bundle. Unconditional delayed payoffs are guaranteed.
  const base = option.auction?.kind === "cap"
    ? averageBlocks([option.effects, option.auction.loseEffects])
    : option.effects;
  const unconditional = (option.delayed ?? []).filter(
    (delayed) => delayed.when === undefined && delayed.whenState === undefined,
  );
  const conditional = new Map<number, Partial<Record<MeterId, number>>[]>();
  for (const delayed of option.delayed ?? []) {
    if (delayed.when === undefined && delayed.whenState === undefined) continue;
    const group = conditional.get(delayed.after) ?? [];
    group.push(delayed.effects);
    conditional.set(delayed.after, group);
  }
  return sumEffects([
    base,
    averageConditionalEffects(option.conditional),
    delegateEffects(option),
    ...unconditional.map((delayed) => delayed.effects),
    ...[...conditional.values()].map((group) => averageBlocks(group)),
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

function trustSum(deltas: readonly { delta: number }[] | undefined): number {
  return (deltas ?? []).reduce((sum, delta) => sum + delta.delta, 0);
}

function combinedTrust(option: CardOption): number {
  const base = trustSum(option.trust);
  const auction =
    option.auction?.kind === "cap"
      ? (base + trustSum(option.auction.loseTrust)) / 2
      : base;

  let total = auction;
  total += averageConditionalTrust(option.conditional);
  total += delegateTrust(option);
  const conditional = new Map<number, number[]>();
  for (const delayed of option.delayed ?? []) {
    const trust = trustSum(delayed.trust);
    if (delayed.when === undefined && delayed.whenState === undefined) {
      total += trust;
      continue;
    }
    const group = conditional.get(delayed.after) ?? [];
    group.push(trust);
    conditional.set(delayed.after, group);
  }
  for (const group of conditional.values()) {
    total += group.reduce((sum, value) => sum + value, 0) / group.length;
  }
  return total;
}

/**
 * Gain/cost signs at effect level. A corner can be both a gain and a cost
 * across branches or across individual effects; the brief's rule is that an
 * option offers at least one gain and one cost and reaches two corners.
 */
interface CornerSigns {
  gains: Set<Corner>;
  costs: Set<Corner>;
  touched: Set<Corner>;
}

function recordCorner(
  signs: CornerSigns,
  corner: Corner,
  value: number,
): void {
  if (value > 0) signs.gains.add(corner);
  if (value < 0) signs.costs.add(corner);
  if (value !== 0) signs.touched.add(corner);
}

function addBlockSigns(
  signs: CornerSigns,
  effects: Partial<Record<MeterId, number>>,
  trust: readonly { delta: number }[] | undefined,
  oneOffCost = 0,
  spend: { strength: number; profit: number } = { strength: 0, profit: 0 },
): void {
  recordCorner(signs, "trophy", (effects.team_strength ?? 0) + spend.strength);
  recordCorner(
    signs,
    "revenue",
    (effects.star_brand ?? 0) +
      (effects.fan_sentiment ?? 0) +
      (effects.sponsor_relationship ?? 0) -
      (effects.media_heat ?? 0) +
      spend.profit,
  );
  // New-Era Brand sits on both Revenue (brand value) and Runway (depth).
  recordCorner(signs, "revenue", effects.new_era_brand ?? 0);
  recordCorner(
    signs,
    "runway",
    (effects.new_era_brand ?? 0) +
      (effects.young_selection_odds ?? 0) +
      (effects.cohesion ?? 0),
  );
  recordCorner(signs, "revenue", -oneOffCost);
  for (const delta of trust ?? []) recordCorner(signs, "people", delta.delta);
}

function cornerSigns(
  option: CardOption,
  config?: SystemConfig,
): CornerSigns {
  const signs: CornerSigns = {
    gains: new Set(),
    costs: new Set(),
    touched: new Set(),
  };
  const spend = config ? spendEffects(option, config) : { strength: 0, profit: 0 };
  addBlockSigns(signs, option.effects, option.trust, option.oneOffCost ?? 0, spend);
  if (option.auction?.kind === "cap") {
    addBlockSigns(
      signs,
      option.auction.loseEffects,
      option.auction.loseTrust,
      0,
    );
  }
  for (const branch of option.conditional ?? []) {
    addBlockSigns(signs, branch.effects ?? {}, branch.trust, 0);
  }
  for (const delayed of option.delayed ?? []) {
    addBlockSigns(
      signs,
      delayed.effects,
      delayed.trust,
      delayed.oneOffCost ?? 0,
    );
  }
  for (const choice of option.delegate?.choices ?? []) {
    addBlockSigns(
      signs,
      choice.effects,
      choice.trust,
      choice.oneOffCost ?? 0,
    );
    for (const branch of choice.conditional ?? []) {
      addBlockSigns(signs, branch.effects ?? {}, branch.trust, 0);
    }
    for (const delayed of choice.delayed ?? []) {
      addBlockSigns(
        signs,
        delayed.effects,
        delayed.trust,
        delayed.oneOffCost ?? 0,
      );
    }
  }
  return signs;
}

export function cornerProfile(
  option: CardOption,
  config?: SystemConfig,
): CornerProfile {
  const effects = combinedEffects(option);
  const spend = config ? spendEffects(option, config) : { strength: 0, profit: 0 };
  const oneOffCost = (option.oneOffCost ?? 0) + delegateOneOffCost(option);
  return {
    trophy: (effects.team_strength ?? 0) + spend.strength,
    revenue:
      (effects.star_brand ?? 0) +
      (effects.new_era_brand ?? 0) +
      (effects.fan_sentiment ?? 0) +
      (effects.sponsor_relationship ?? 0) -
      (effects.media_heat ?? 0) -
      oneOffCost +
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

    const signs = cornerSigns(option, config);
    // Some options buy an outcome the four corners cannot show statically:
    // walking away buys depth from the unspent purse, an avoidance route may
    // be chosen to stop a clash, and a delegate option pays with control.
    const dynamicGain =
      option.route === "avoid" || option.auction?.kind === "walk_away";
    const dynamicCost =
      option.route === "avoid" || option.delegate !== undefined;

    if (signs.gains.size === 0 && !dynamicGain) {
      add("no-gain", "Option has no gain on any of the four corners", "error", option.id);
    }
    if (signs.costs.size === 0 && !dynamicCost) {
      add("no-cost", "Option has no cost on any of the four corners", "error", option.id);
    }
    if (signs.touched.size < 2) {
      add(
        "too-narrow",
        `Option touches only ${signs.touched.size} corner(s); the brief requires at least two`,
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
