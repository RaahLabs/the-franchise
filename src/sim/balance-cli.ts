import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  loadBatchOrThrow,
  loadIdeaMenusOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../content/load";
import { BOT_STRATEGIES, type BotStrategyId } from "./bots";
import { runBalance, type BalanceSummary } from "./balance";
import { loadSimDeck } from "./content-source";
import type { RunContext } from "./runner";

interface Options {
  strategies: BotStrategyId[];
  runs: number;
  seed?: number;
  fixture: boolean;
  verify: boolean;
  json?: string;
}

function usage(): string {
  return [
    "Usage: npm run balance -- [options]",
    "",
    "  --strategy <ids>  Comma-separated strategies, or all (default: all)",
    "  --runs <number>   Runs per strategy (default: 20)",
    "  --seed <number>   First seed; run i uses seed + i (default: batch seed)",
    "  --fixture         Use the 18-slot smoke deck from tests/fixtures",
    "  --verify          Replay every run and compare state and log hashes",
    "  --json <path>     Write the full runs and summaries as JSON",
    "  --help            Show this message",
  ].join("\n");
}

function readStrategies(raw: string | undefined): BotStrategyId[] {
  const value = raw ?? "all";
  if (value === "all") return [...BOT_STRATEGIES];

  const parsed = value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  if (parsed.length === 0) {
    throw new Error("--strategy needs at least one strategy id");
  }
  for (const entry of parsed) {
    if (!BOT_STRATEGIES.includes(entry as BotStrategyId)) {
      throw new Error(
        `Unknown strategy "${entry}". Choose one of ${BOT_STRATEGIES.join(", ")}`,
      );
    }
  }
  if (new Set(parsed).size !== parsed.length) {
    throw new Error("--strategy lists the same strategy more than once");
  }
  return parsed as BotStrategyId[];
}

function readOptions(): Options | null {
  const { values } = parseArgs({
    options: {
      strategy: { type: "string" },
      runs: { type: "string" },
      seed: { type: "string" },
      fixture: { type: "boolean", default: false },
      verify: { type: "boolean", default: false },
      json: { type: "string" },
      help: { type: "boolean", default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log(usage());
    return null;
  }

  const runs = Number(values.runs ?? "20");
  if (!Number.isInteger(runs) || runs <= 0) {
    throw new Error(`--runs must be a positive integer, got "${values.runs}"`);
  }

  let seed: number | undefined;
  if (values.seed !== undefined) {
    seed = Number(values.seed);
    if (!Number.isInteger(seed) || seed < 0) {
      throw new Error(`--seed must be a non-negative integer, got "${values.seed}"`);
    }
  }

  return {
    strategies: readStrategies(values.strategy),
    runs,
    ...(seed !== undefined ? { seed } : {}),
    fixture: values.fixture ?? false,
    verify: values.verify ?? false,
    ...(values.json !== undefined ? { json: values.json } : {}),
  };
}

function pad(value: string, width: number): string {
  return value.padEnd(width, " ");
}

function printSummary(summary: BalanceSummary): void {
  console.log(
    [
      pad(summary.strategy, 12),
      pad(String(summary.runs), 5),
      pad(String(summary.paths.contender), 10),
      pad(String(summary.paths.bubble), 7),
      pad(String(summary.paths.out), 4),
      pad(summary.leagueWins.mean.toFixed(1), 9),
      pad(summary.corners.revenue.mean.toFixed(2), 9),
      pad(summary.corners.runway.mean.toFixed(2), 8),
      pad(summary.corners.people.mean.toFixed(2), 8),
      summary.meters.team_strength.mean.toFixed(1),
    ].join(" "),
  );
}

async function main(): Promise<void> {
  const options = readOptions();
  if (!options) return;

  const roles = await loadRolesOrThrow();
  const system = await loadSystemOrThrow();
  const batch = await loadBatchOrThrow("sample-001", roles);
  const deck = await loadSimDeck(options.fixture);
  const ideas = await loadIdeaMenusOrThrow();
  const context: RunContext = { batch, roles, config: system, deck, ideas };

  const result = runBalance({
    context,
    strategies: options.strategies,
    runsPerStrategy: options.runs,
    ...(options.seed !== undefined ? { baseSeed: options.seed } : {}),
    verify: options.verify,
  });

  console.log("The Franchise — balance sweep");
  console.log(
    `Batch ${batch.id} · ${options.fixture ? "smoke fixture" : "content deck"} · ${result.runsPerStrategy} runs/strategy · base seed ${result.baseSeed}`,
  );
  if (options.verify) {
    console.log(
      `Replay verified for ${result.verifiedRuns}/${result.runs.length} runs`,
    );
  }
  console.log("");

  console.log(
    [
      pad("Strategy", 12),
      pad("Runs", 5),
      pad("Contender", 10),
      pad("Bubble", 7),
      pad("Out", 4),
      pad("Wins avg", 9),
      pad("Revenue", 9),
      pad("Runway", 8),
      pad("People", 8),
      "Strength",
    ].join(" "),
  );
  for (const summary of result.summaries) printSummary(summary);

  if (options.json) {
    const payload = {
      schemaVersion: 1,
      batchId: batch.id,
      fixture: options.fixture,
      baseSeed: result.baseSeed,
      runsPerStrategy: result.runsPerStrategy,
      strategies: options.strategies,
      summaries: result.summaries,
      runs: result.runs,
    };
    const target = path.resolve(process.cwd(), options.json);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`\nSaved balance report to ${target}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
