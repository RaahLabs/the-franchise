import { mkdir, readFile, writeFile } from "node:fs/promises";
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
  type Deck,
} from "../content/deck";
import { eventLogHash, stateHash } from "../engine/replay";
import { findRole, roleKpi, teamScorecard } from "../engine/scorecard";
import { createInitialState } from "../engine/state";
import type { Card, EngineEvent, GameState } from "../engine/types";
import { METER_IDS, ROLE_IDS } from "../engine/types";
import { BOT_STRATEGIES, type BotStrategyId } from "./bots";
import { runScript, simulateGame, type RunContext } from "./runner";
import { parseRunRecord, serializeRunRecord, type RunRecord } from "./run-record";

interface Options {
  strategy: BotStrategyId;
  seed?: number;
  fixture: boolean;
  save?: string;
  replay?: string;
}

function usage(): string {
  return [
    "Usage: npm run sim -- [options]",
    "",
    "  --strategy <id>   star-first | young-first | appease | random (default: star-first)",
    "  --seed <number>   RNG seed for the random strategy (default: batch seed)",
    "  --fixture         Use the 18-slot smoke deck from tests/fixtures (engine check only)",
    "  --save <path>     Write the action script and hashes to a JSON run file",
    "  --replay <path>   Replay a saved run and verify its hashes",
    "  --help            Show this message",
  ].join("\n");
}

function readOptions(): Options | null {
  const { values } = parseArgs({
    options: {
      strategy: { type: "string" },
      seed: { type: "string" },
      fixture: { type: "boolean", default: false },
      save: { type: "string" },
      replay: { type: "string" },
      help: { type: "boolean", default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log(usage());
    return null;
  }

  if (values.save !== undefined && values.replay !== undefined) {
    throw new Error("--save and --replay cannot be used together");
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

  return {
    strategy,
    ...(seed !== undefined ? { seed } : {}),
    fixture: values.fixture ?? false,
    ...(values.save !== undefined ? { save: values.save } : {}),
    ...(values.replay !== undefined ? { replay: values.replay } : {}),
  };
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

async function loadDeck(fixture: boolean): Promise<Deck> {
  let cards: Card[];
  if (fixture) {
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
  return deck;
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

  const initial = createInitialState(batch, system);

  let deck: Deck;
  let state: GameState;
  let log: EngineEvent[];
  let actions: RunRecord["actions"];
  let strategy: BotStrategyId;
  let seed: number;
  let fixture: boolean;
  let title: string;

  if (options.replay) {
    const file = path.resolve(process.cwd(), options.replay);
    const record = parseRunRecord(await readFile(file, "utf8"));
    if (record.batchId !== batch.id) {
      throw new Error(
        `Run record is for batch ${record.batchId}, but loaded batch ${batch.id}`,
      );
    }

    deck = await loadDeck(record.fixture);
    const context: RunContext = { batch, roles, config: system, deck };
    const replay = runScript(initial, record.actions, context);
    const actualStateHash = stateHash(replay.state);
    const actualLogHash = eventLogHash(replay.log);

    if (
      actualStateHash !== record.stateHash ||
      actualLogHash !== record.eventLogHash
    ) {
      throw new Error(
        `Replay mismatch: expected state ${record.stateHash.slice(0, 12)} and log ${record.eventLogHash.slice(0, 12)}, got state ${actualStateHash.slice(0, 12)} and log ${actualLogHash.slice(0, 12)}`,
      );
    }

    state = replay.state;
    log = replay.log;
    actions = record.actions;
    strategy = record.strategy;
    seed = record.seed;
    fixture = record.fixture;
    title = "The Franchise — replay";
  } else {
    deck = await loadDeck(options.fixture);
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

    state = run.state;
    log = run.log;
    actions = run.actions;
    strategy = options.strategy;
    seed = options.seed ?? initial.seed;
    fixture = options.fixture;
    title = "The Franchise — bot run";
  }

  if (options.save) {
    const record: RunRecord = {
      schemaVersion: 1,
      batchId: batch.id,
      strategy,
      seed,
      fixture,
      actions,
      stateHash: stateHash(state),
      eventLogHash: eventLogHash(log),
    };
    const target = path.resolve(process.cwd(), options.save);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, serializeRunRecord(record), "utf8");
    console.log(`Saved run to ${target}`);
  }

  const corners = teamScorecard(state, system);
  const roleWidth =
    Math.max(...roles.map((role) => role.name.length), 12) + 2;

  console.log(title);
  console.log(
    `Batch ${batch.id} · strategy ${strategy} · seed ${seed}${fixture ? " · smoke fixture" : ""}`,
  );
  console.log(
    `Phase ${state.phase} · ${state.status} · ${state.resolvedCards.length}/18 situations resolved`,
  );
  console.log(
    `League wins ${state.leagueWins} · path ${state.path ?? "not set"} · closed phases ${state.closedPhases.length}`,
  );

  console.log("\nFour corners");
  console.log(`  ${pad("Trophy", 34)} pending (open question Q7)`);
  console.log(`  ${pad("Revenue (Profit Index)", 34)} ${corners.revenue.toFixed(2)}`);
  console.log(`  ${pad("Runway", 34)} ${corners.runway.toFixed(2)}`);
  console.log(`  ${pad("People", 34)} ${corners.people.toFixed(2)}`);

  console.log("\nFinal meters");
  for (const meter of METER_IDS) {
    const value = state.meters[meter];
    console.log(`  ${pad(system.meters[meter].label, 30)} ${pad(String(value), 4)}`);
  }

  console.log("\nRole KPIs at the end");
  for (const roleId of ROLE_IDS) {
    const role = findRole(roles, roleId);
    console.log(
      `  ${pad(role.name, roleWidth)} ${roleKpi(state, role, system).toFixed(2)}`,
    );
  }

  console.log(
    `\nReplay OK · ${log.length} events · state ${stateHash(state).slice(0, 12)} · log ${eventLogHash(log).slice(0, 12)}`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
