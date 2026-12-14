# Simulation

The engineering workspace for **The Franchise** — a deterministic, facilitator-led team simulation set in an IPL-style cricket franchise.

The design brief is the single source of truth: [`docs/design-brief-v0.2.md`](docs/design-brief-v0.2.md).

## Status

M0 core is in place. The current slice is the deterministic core plus the Phase 3–6 engine scaffolding: content schema and loader, role definitions, state model, meter/trust/revenue/scorecard maths, seeded RNG, append-only event log, replay hashes, a content linter, idea menus, claims, card variants and report datasets.

Card prose and card effects for S1–S3/S8 are intentionally **not frozen** until the remaining design details in [`docs/open-questions.md`](docs/open-questions.md) are agreed. S1–S3 and the S8 test fixture are in `content/cards`; S4–S18 wait for their source packs and will not get placeholder cards.

What already works:

- the six roles load and validate, including agendas, trust triggers and KPI formulas;
- the sample batch validates (chair order, agendas, 2-of-4 active triggers, hidden scenario parameters, luck);
- a seeded initial state prints all nine meters, the biased trust cells, six role KPIs, the four corners and a league preview;
- the hidden-information projection layer gives each role only their own private card, public cards, public meters, own whispers, own poll answers and their own KPI at phase ends; only the GM sees all meter bands, only the Coach sees exact Star Fitness, and the facilitator gets the full state;
- card projections hide effect numbers, trust deltas, outcomes, facilitator notes and other roles' inserts; after the call they expose only the viewer's reply labels, if any;
- the trust-trigger tracker records satisfactions, ignores inactive triggers, refuses self-satisfaction and opens each role's lifeline for at most two players;
- bandwidth is spent and reset per phase (6, or 8 for the chair); whispers cost 1 with a cap of 4 per sender per phase, their text stays out of the event log, and the separate `src/session/whisper-store.ts` keeps content with 30-day retention; intel costs 2 and returns a truthful band without randomness; perspective polls are built and recorded privately for phases 1, 3 and 5;
- the card resolver applies option and add-on effects, trust with the per-phase cap, schedules delayed effects at an exact due situation, records trigger satisfactions and reads the outcome band; replies resolve in a separate step;
- phase close resolves the league block, moves Fan Sentiment against expectation, applies Cohesion/Fitness couplings, decays Media Heat, captures one KPI snapshot and one Revenue/Profit snapshot per phase and sets the qualification path after phase 4; advance rotates the chair, resets bandwidth and clears trust phase deltas;
- a situation advance moves S1→S2 inside a phase and lands delayed effects as the new situation starts; crossing a phase boundary requires close then advance;
- a bot simulator plays all 18 situations with four scripted strategies, records its actions, and replays the run to identical state and event hashes; runs can be saved to a JSON action record and replayed later; `npm run sim` prints the four-corner scorecard once a complete deck exists;
- a balance sweep plays each strategy over consecutive seeds and reports path counts plus the range and mean of league wins, the four corners, every meter and every role KPI; `--verify` replays each run before aggregating; `npm run balance -- --fixture` exercises it today;
- the commitment ledger logs promises as content ids, resolves kept/broken/renegotiated with the trust rules, shows each promise only to its two sides, and settles the S18 promise ledger (including silent breaches and discovery);
- lifelines can reveal the target's true agenda, private fact or computed trust order; the earner sees the reveal and the target is told what was revealed and to whom;
- the Phase 3–6 scaffolding covers idea pitch/back/decline/defer, free claim menus with logged truth, target sub-menus with blame, card variants by record/path/result/injury/captain/agenda/trust, S9 escalation, S10 injury target, S14 disclosure commitment and GM recusal, S15 order removal, S16 Final/aftermath, Star exit and the S18 promise ledger;
- the content linter catches no-cost options, likely dominance, circuit-breaker moves above ±15, phase mismatches, unknown triggers, missing restate steps and orphan replies/outcomes, and averages hidden-parameter branches for dominance checks;
- Content Pack 1 agenda tilts replace the clash matrix: 729 combinations are scored from the 15 role pairs and the top third are tagged Hot;
- the post-completion report dataset derives twelve spectra, the team view, scoreboard, eight turning points, reveal, polls, trust moves, routes, commitments, claims and ideas from state and the event log; the participant slice selects three moments in different spectra and the two most mixed reflection rows;
- a scripted two-phase integration slice (intel, whisper, poll, S1→S2→S3 with a delayed landing, card resolution, phase close/advance) replays to identical state and event hashes;
- the S2 auction formulas are in place: top-up is gated below a 32 purse, walk-away depth is 0.15 × unspent purse, and the top-up costs 0.5 Profit per unit used;
- a missed playoff scores 40 minus 4 per missing win, floored at 20, in both the scorecard and the `trophyToDate` written at the phase-4 close; the knockout bracket is implemented, and the Final's Champion/Runner-up exit scores feed the trophy corner;
- 227 tests pass with `npm test`.

See [`docs/architecture.md`](docs/architecture.md) for the module map, [`docs/decisions.md`](docs/decisions.md) for decisions and provisional calls, [`docs/card-authoring.md`](docs/card-authoring.md) for the card workflow, [`docs/facilitator-guide.md`](docs/facilitator-guide.md) for the contract, de-roling and observation scripts, and [`docs/wireframes.md`](docs/wireframes.md) for the first screen proposal.

## Commands

```bash
npm install
npm run check       # typecheck + content validation + content lint + tests
npm run demo        # print a seeded initial state and four-corner scorecard
npm run sim         # play a complete 18-card deck with a scripted bot
npm run sim -- --fixture   # engine smoke run with the 18-slot fixture deck
npm run sim -- --save runs/last.json   # write the action record and hashes
npm run sim -- --replay runs/last.json # replay and verify the saved run
npm run balance -- --fixture --verify  # sweep all strategies and verify each run
npm run validate    # validate roles, system config and the sample batch
npm run lint:content
npm test
```

## Layout

```
content/
  schema/       JSON Schemas for roles, batch config and cards
  roles/        the six role definitions
  system/       tunable rules and starting numbers
  batch/        batch configurations
  cards/        card content (frozen only after review)
src/
  engine/       pure rules engine: state, meters, trust, revenue, scorecards, replay
  content/      loading, schema validation, semantic checks and deck indexing
  sim/          bot simulator, balance sweep, replay runner, demo and content CLIs
tests/          node:test suites
docs/           brief, architecture, decisions, open questions
```

## Invariants

- No AI/LLM at runtime.
- Deterministic: same batch config + same actions → same outcomes and log.
- Hidden information is enforced server-side; clients receive only projections.
- Event-sourced: every action and system event is appended to the log; reports derive from it.
- No good/bad colouring of behaviour.
- Closed game: every choice is pre-written; only whispers are free text.

## Stack

Node.js + TypeScript for the engine. JSON content validated with JSON Schema (Ajv). `node:test` for tests. The web app will be a mobile-first PWA on Cloudflare Pages/Workers with D1, using short polling; reports will be generated in the browser (PptxGenJS / jsPDF). All services must remain on free tiers.
