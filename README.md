# Simulation

The engineering workspace for **The Franchise** — a deterministic, facilitator-led team simulation set in an IPL-style cricket franchise.

The design brief is the base source: [`docs/design-brief-v0.2.md`](docs/design-brief-v0.2.md). Later packs override it for the items they name; [`docs/status.md`](docs/status.md) tracks the current build and [`docs/decisions.md`](docs/decisions.md) records the rulings.

## Status

M0 is complete and the full authored deck runs end to end. All 18 situations S1–S18 load from `content/cards`; there are no test-only fixtures.

What works:

- the six roles load and validate, including agendas, private facts, trust triggers, trust-order templates and KPI formulas;
- the sample batch validates (chair order, agendas, active triggers, hidden scenario parameters, luck);
- a seeded initial state prints all nine meters, the biased trust cells, six role KPIs, the four corners and a league preview;
- the hidden projection gives each role only their own private card, public meters, own whispers, own poll answers and their own KPI at phase ends; only the GM sees all meter bands, only the Coach sees exact Star Fitness, and the facilitator gets the full state;
- card projections hide effects, trust deltas, outcomes and other roles' inserts; replies and reply choices whose flag or tag gates are closed are not shown;
- bandwidth, whispers, intel, polls, consults, claims, idea menus and lifelines follow the authored rules;
- the resolver applies option, add-on, target, delegate and conditional effects; trust with the per-phase cap; negative and delayed one-off costs; promises with fallback and duplicate guards; delayed effects; claims; outcomes by meter band, hidden scenario or auction flag; and replies;
- phase close resolves league halves, Fan Sentiment expectation, Cohesion/Fitness couplings, Media Heat decay, KPI and revenue snapshots, and the qualification path; advance rotates the chair, resets bandwidth and clears trust phase deltas;
- the commitment ledger keeps promises as content ids, supports silent breaches and discovery, and settles the S18 promise ledger;
- variants cover record, path, finalist, knockout exit, injury, captain, Owner agenda, trust, meter and flag conditions, with option/add-on/reply replacement and removal;
- the content linter catches no-cost options, likely dominance, circuit-breaker moves above ±15, phase mismatches, unknown triggers, missing restate steps and orphan replies/outcomes, and averages hidden-parameter branches;
- agenda tilts replace the clash matrix: 729 combinations are scored from the 15 role pairs and the top third are tagged Hot;
- the report dataset derives twelve spectra, the team view, scoreboard, eight turning points, reveal, polls, trust moves, routes, commitments, claims and ideas from state and the event log;
- the bot simulator plays a complete deck and replays to identical state and event hashes; the balance sweep verifies every run and checks that no strategy tops all four corners;
- 238 tests pass with `npm run check`.

The report renderers, findings library, facilitator console and participant app are not built yet. The twist menu is documented in the facilitator guide but not yet encoded. See [`docs/status.md`](docs/status.md) for the verified commands, pending approvals and remaining gaps.

## Commands

```bash
npm install
npm run check       # typecheck + content validation + content lint + tests
npm run demo        # print a seeded initial state and four-corner scorecard
npm run sim         # play the complete 18-card deck with a scripted bot
npm run sim -- --fixture   # engine smoke run with the 18-slot fixture deck
npm run sim -- --save runs/last.json   # write the action record and hashes
npm run sim -- --replay runs/last.json # replay and verify the saved run
npm run balance -- --verify            # sweep all strategies and verify each run
npm run balance -- --fixture --verify  # same, on the smoke deck
npm run validate    # validate roles, system config and the sample batch
npm run lint:content
npm test
```

## Layout

```
content/
  schema/       JSON Schemas for roles, batch config, cards and ideas
  roles/        the six role definitions and reveal texts
  system/       tunable rules and starting numbers
  batch/        batch configurations
  cards/        the 18 authored situations
  ideas/        the 24 idea menus
src/
  engine/       pure rules engine: state, meters, trust, revenue, scorecards, replay
  content/      loading, schema validation, semantic checks and deck indexing
  sim/          bot simulator, balance sweep, replay runner, demo and content CLIs
tests/          node:test suites and fixtures
docs/           brief, phase packs, decisions, architecture, guide and status
```

## Invariants

- No AI/LLM at runtime.
- Deterministic: same batch config + same actions → same outcomes and log.
- Hidden information is enforced server-side; clients receive only projections.
- Event-sourced: every action and system event is appended to the log; reports derive from it.
- No good/bad colouring of behaviour.
- Closed game: every choice is pre-written; only whispers are free text.
- Participant reports never show ranks, decimals, percentages or good/bad labels.

## Stack

Node.js + TypeScript for the engine. JSON content validated with JSON Schema (Ajv). `node:test` for tests. The web app will be a mobile-first PWA on Cloudflare Pages/Workers with D1, using short polling; reports will be generated in the browser (PptxGenJS / jsPDF). All services must remain on free tiers.
