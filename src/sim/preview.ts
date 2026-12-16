import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  loadBatchOrThrow,
  loadFindingsOrThrow,
  loadIdeaMenusOrThrow,
  loadRolesOrThrow,
  loadSystemOrThrow,
} from "../content/load";
import { bandOf } from "../engine/bands";
import { buildReport } from "../engine/report";
import { eventLogHash, stateHash } from "../engine/replay";
import { findRole, teamScorecard } from "../engine/scorecard";
import { createInitialState } from "../engine/state";
import { METER_IDS, type EngineEvent, type RoleId } from "../engine/types";
import { BOT_STRATEGIES, type BotStrategyId } from "./bots";
import { loadSimDeck } from "./content-source";
import { simulateGame } from "./runner";

interface Options {
  strategy: BotStrategyId;
  seed: number | undefined;
  out: string;
}

function usage(): string {
  return [
    "Usage: npm run preview -- [options]",
    "",
    "  --strategy <id>   star-first | young-first | appease | random (default: star-first)",
    "  --seed <number>   RNG seed (default: batch seed)",
    "  --out <path>      Output HTML file (default: runs/preview.html)",
    "  --help            Show this message",
  ].join("\n");
}

function parseOptions(): Options {
  const { values } = parseArgs({
    options: {
      strategy: { type: "string", default: "star-first" },
      seed: { type: "string" },
      out: { type: "string", default: "runs/preview.html" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) {
    console.log(usage());
    process.exit(0);
  }
  const strategy = values.strategy as BotStrategyId;
  if (!BOT_STRATEGIES.includes(strategy)) {
    throw new Error(
      `Unknown strategy ${values.strategy}; use ${BOT_STRATEGIES.join(", ")}`,
    );
  }
  const seed =
    values.seed === undefined ? undefined : Number.parseInt(values.seed, 10);
  if (seed !== undefined && !Number.isFinite(seed)) {
    throw new Error(`Invalid seed ${values.seed}`);
  }
  return { strategy, seed, out: values.out };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function bar(value: number): string {
  return `<span class="bar"><span style="width:${Math.max(0, Math.min(100, value))}%"></span></span>`;
}

function main(): Promise<void> {
  return run();
}

async function run(): Promise<void> {
  const options = parseOptions();
  const roles = await loadRolesOrThrow();
  const system = await loadSystemOrThrow();
  const batch = await loadBatchOrThrow("sample-001", roles);
  const deck = await loadSimDeck(false);
  const ideas = await loadIdeaMenusOrThrow();
  const findingsLibrary = await loadFindingsOrThrow();

  const initial = createInitialState(batch, system);
  const result = simulateGame({
    state: initial,
    context: { batch, roles, config: system, deck, ideas },
    strategy: options.strategy,
    seed: options.seed ?? batch.seed,
  });

  const report = buildReport({
    state: result.state,
    events: result.log,
    roles,
    batch,
    config: system,
    findingsLibrary,
  });

  const roleName = (role: RoleId) => findRole(roles, role).name;
  const corners = teamScorecard(result.state, system);
  const optionEvents = result.log.filter(
    (event: EngineEvent) => event.type === "option_selected",
  );
  const outcomes = new Map(
    result.log
      .filter((event) => event.type === "outcome_resolved")
      .map((event) => [
        (event.payload as { cardId: string }).cardId,
        (event.payload as { text?: string }).text ?? "",
      ]),
  );

  const timeline = optionEvents
    .map((event) => {
      const payload = event.payload as {
        cardId: string;
        optionId: string;
        route?: string | null;
        delegateLabel?: string;
        target?: string;
      };
      const card = deck.bySituation.get(payload.cardId);
      if (!card) return "";
      const option = card.options.find(
        (candidate) => candidate.id === payload.optionId,
      );
      const chair =
        event.actor && event.actor !== "system" && event.actor !== "facilitator"
          ? roleName(event.actor as RoleId)
          : "System";
      const outcome = outcomes.get(card.id) ?? "No authored outcome text.";
      const extras = [
        payload.route ? `Route: ${payload.route}` : "",
        payload.delegateLabel ? `Delegate: ${payload.delegateLabel}` : "",
        payload.target ? `Target: ${roleName(payload.target as RoleId)}` : "",
      ].filter(Boolean);

      return `
      <article class="situation">
        <p class="eyebrow">Phase ${card.phase} · ${card.id} · Chair: ${escapeHtml(chair)}</p>
        <h3>${escapeHtml(card.title)}</h3>
        <p class="choice">${escapeHtml(option?.label ?? payload.optionId)}</p>
        <p class="outcome">${escapeHtml(outcome)}</p>
        ${extras.length > 0 ? `<p class="meta">${extras.map(escapeHtml).join(" · ")}</p>` : ""}
      </article>`;
    })
    .join("\n");

  const meters = METER_IDS.map((meter) => {
    const value = result.state.meters[meter];
    return `<tr>
      <th scope="row">${escapeHtml(system.meters[meter].label)}</th>
      <td class="number">${value}</td>
      <td>${bar(value)}</td>
      <td class="band">${bandOf(value, system.bands)}</td>
    </tr>`;
  }).join("\n");

  const findings =
    report.findings.length === 0
      ? `<p class="muted">No findings threshold was met in this run.</p>`
      : report.findings
          .map(
            (finding) => `<li>
              <p class="finding-label">${escapeHtml(finding.label)}</p>
              <p>${escapeHtml(finding.line)}</p>
              <p class="muted">${finding.questions.map(escapeHtml).join(" ")}</p>
            </li>`,
          )
          .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Franchise — session review</title>
<style>
  :root {
    --text: #1B2A3A;
    --paper: #FAF7F0;
    --accent: #1F5F7A;
    --brass: #C9A227;
    --grey: #6B7280;
    --line: #E5E7EB;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--paper);
    color: var(--text);
    font-family: Arial, Helvetica, sans-serif;
    line-height: 1.45;
  }
  main { max-width: 1080px; margin: 0 auto; padding: 32px 20px 64px; }
  header { border-bottom: 3px solid var(--accent); padding-bottom: 18px; }
  .eyebrow {
    margin: 0 0 6px;
    color: var(--grey);
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  h1 { margin: 0; font-size: 38px; }
  h2 { margin: 40px 0 14px; font-size: 22px; }
  h3 { margin: 0 0 6px; font-size: 20px; }
  .subtitle { margin: 8px 0 0; color: var(--grey); }
  .scoreboard {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 12px;
    margin-top: 24px;
  }
  .corner {
    border: 1px solid var(--line);
    background: #fff;
    padding: 16px;
  }
  .corner p { margin: 0; }
  .corner .value { font-size: 28px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; background: #fff; }
  th, td { border-bottom: 1px solid var(--line); padding: 9px 10px; text-align: left; }
  th[scope="row"] { width: 30%; font-weight: normal; }
  td.number { width: 60px; font-variant-numeric: tabular-nums; }
  td.band { width: 70px; color: var(--grey); text-transform: lowercase; }
  .bar { display: block; height: 9px; background: var(--line); }
  .bar > span { display: block; height: 9px; background: var(--accent); }
  .situation {
    background: #fff;
    border-left: 4px solid var(--brass);
    padding: 16px 18px;
    margin-bottom: 12px;
  }
  .choice { margin: 0 0 8px; font-weight: bold; }
  .outcome { margin: 0; }
  .meta, .muted { color: var(--grey); font-size: 13px; }
  .meta { margin: 8px 0 0; }
  ul.findings { padding-left: 20px; }
  ul.findings li { margin-bottom: 18px; }
  .finding-label { margin: 0; font-weight: bold; }
  footer { margin-top: 48px; border-top: 1px solid var(--line); padding-top: 14px; color: var(--grey); font-size: 12px; }
</style>
</head>
<body>
<main>
  <header>
    <p class="eyebrow">The Franchise · session review sheet</p>
    <h1>${escapeHtml(batch.id)}</h1>
    <p class="subtitle">Seed ${batch.seed} · strategy ${options.strategy} · ${result.state.status}</p>
  </header>

  <section class="scoreboard">
    <div class="corner"><p class="eyebrow">Trophy</p><p class="value">${corners.trophy === null ? "pending" : corners.trophy.toFixed(1)}</p></div>
    <div class="corner"><p class="eyebrow">Revenue (Profit Index)</p><p class="value">${corners.revenue.toFixed(1)}</p></div>
    <div class="corner"><p class="eyebrow">Runway</p><p class="value">${corners.runway.toFixed(1)}</p></div>
    <div class="corner"><p class="eyebrow">People</p><p class="value">${corners.people.toFixed(1)}</p></div>
  </section>

  <h2>Final meters</h2>
  <table>
    <tbody>
${meters}
    </tbody>
  </table>

  <h2>Findings</h2>
  <ul class="findings">
${findings}
  </ul>

  <h2>Situations</h2>
${timeline}

  <footer>
    Replay · state ${stateHash(result.state)} · log ${eventLogHash(result.log)} · ${result.log.length} events.
    Generated by <code>npm run preview</code>. This is a review artifact, not the participant app.
  </footer>
</main>
</body>
</html>
`;

  await mkdir(path.dirname(options.out), { recursive: true });
  await writeFile(options.out, html, "utf8");
  console.log(
    `Wrote ${options.out} · ${result.log.length} events · state ${stateHash(result.state)} · log ${eventLogHash(result.log)}`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
