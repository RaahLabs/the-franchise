import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  loadBatchOrThrow,
  loadCards,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../content/load";
import {
  buildDeck,
  missingSituations,
  requireCompleteDeck,
} from "../content/deck";
import { eventLogHash, stateHash } from "../engine/replay";
import { findRole, roleKpi, teamScorecard } from "../engine/scorecard";
import { createInitialState } from "../engine/state";
import type { Card } from "../engine/types";
import { METER_IDS, ROLE_IDS } from "../engine/types";
import { BOT_STRATEGIES, type BotStrategyId } from "./bots";
import { runScript, simulateGame, type RunContext } from "./runner";

interface Options {
  strategy: BotStrategyId;
  seed?: number;
  fixture: boolean;
}

function usage(): string {
  return [
    "Usage: npm run sim -- [options]",
    "",
    "  --strategy <id>   star-first | young-first | appease | random (default: star-first)",
    "  --seed <number>   RNG seed for the random strategy (default: batch seed)",
    "  --fixture         Use the 18-slot smoke deck from tests/fixtures (engine check only)",
    "  --help            Show this message",
  ].join("\n");
}

function readOptions(): Options | null {
  const { values } = parseArgs({
    options: {
      strategy: { type: "string" },
      seed: { type: "string" },
      fixture: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log(usage());
    return null;
  }

  const strategy = (values.strategy ?? "star-first") as BotStrategyId;
  if (!BOT_STRATEGIES.includes(strategy)) {
    throw new Error(
      `Unknown strategy "${strategy}". Choose one of ${BOT_STRATEGIES.join(", ")}`,
    );
  }

  let seed: number | undefined;
  if (values.seed !== undefined) {
    seed = Number(values.seed);
    if (!Number.isInteger(seed) || seed < 0) {
      throw new Error(`Seed must be a non-negative integer, got "${values.seed}"`);
    }
  }

  return { strategy, ...(seed !== undefined ? { seed } : {}), fixture: values.fixture ?? false };
}

async function fixtureCards(): Promise<Card[]> {
  const text = await readFile(
    path.resolve(process.cwd(), "tests/fixtures/cards/valid.json"),
    "utf8",
  );
  const base = JSON.parse(text) as Card;

  return Array.from({ length: 18 }, (_, index) => {
    const number = index + 1;
    const card = structuredClone(base);
    card.id = `S${number}`;
    card.phase = Math.ceil(number / 3);
    card.title = `Smoke fixture ${card.id}`;
    return card;
  });
}

function pad(value: string, width: number): string {
  return value.padEnd(width, " ");
}

async function main(): Promise<void> {
  const options = readOptions();
  if (!options) return;

  const roles = await loadRolesOrThrow();
  const system = await loadSystemOrThrow();
  const batch = await loadBatchOrThrow("sample-001", roles);

  let cards: Card[];
  if (options.fixture) {
    cards = await fixtureCards();
  } else {
    const loaded = await loadCards();
    if (loaded.issues.length > 0) {
      throw new Error(
        loaded.issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n"),
      );
    }
    cards = loaded.value;
  }

  const deck = buildDeck(cards);
  const missing = missingSituations(deck);
  if (missing.length > 0) {
    throw new Error(
      `Deck is incomplete; missing ${missing.join(", ")}. Add the cards under content/cards or run with --fixture for a smoke test.`,
    );
  }
  requireCompleteDeck(deck);

  const initial = createInitialState(batch, system);
  const context: RunContext = { batch, roles, config: system, deck };
  const run = simulateGame({
    state: initial,
    context,
    strategy: options.strategy,
    ...(options.seed !== undefined ? { seed: options.seed } : {}),
  });
  const replay = runScript(initial, run.actions, context);

  if (
    stateHash(run.state) !== stateHash(replay.state) ||
    eventLogHash(run.log) !== eventLogHash(replay.log)
  ) {
    throw new Error("Replay mismatch: the same actions did not reproduce the run");
  }

  const corners = teamScorecard(run.state, system);
  const roleWidth =
    Math.max(...roles.map((role) => role.name.length), 12) + 2;

  console.log("The Franchise — bot run");
  console.log(
    `Batch ${batch.id} · strategy ${options.strategy} · seed ${options.seed ?? initial.seed}${options.fixture ? " · smoke fixture" : ""}`,
  );
  console.log(`Phase ${run.state.phase} · ${run.state.status} · ${run.state.resolvedCards.length}/18 situations resolved`);
  console.log(
    `League wins ${run.state.leagueWins} · path ${run.state.path ?? "not set"} · closed phases ${run.state.closedPhases.length}`,
  );

  console.log("\nFour corners");
  console.log(`  ${pad("Trophy", 34)} pending (open question Q7)`);
  console.log(`  ${pad("Revenue (Profit Index)", 34)} ${corners.revenue.toFixed(2)}`);
  console.log(`  ${pad("Runway", 34)} ${corners.runway.toFixed(2)}`);
  console.log(`  ${pad("People", 34)} ${corners.people.toFixed(2)}`);

  console.log("\nFinal meters");
  for (const meter of METER_IDS) {
    const value = run.state.meters[meter];
    console.log(`  ${pad(system.meters[meter].label, 30)} ${pad(String(value), 4)}`);
  }

  console.log("\nRole KPIs at the end");
  for (const roleId of ROLE_IDS) {
    const role = findRole(roles, roleId);
    console.log(
      `  ${pad(role.name, roleWidth)} ${roleKpi(run.state, role, system).toFixed(2)}`,
    );
  }

  console.log(
    `\nReplay OK · ${run.log.length} events · state ${stateHash(run.state).slice(0, 12)} · log ${eventLogHash(run.log).slice(0, 12)}`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
