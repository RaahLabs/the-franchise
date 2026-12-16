# Architecture

## 1. Shape

```
content (JSON, versioned, schema-validated)
        │
        ▼
   content loader / linter
        │  typed roles, system config, batches, cards
        ▼
   pure rules engine  ──►  events (append-only)
        │                        │
        ▼                        ▼
   projections (per role)   replay / reports
        │
        ▼
   session + API (future)  ──►  PWA client (participant, facilitator)
```

The engine is UI-agnostic. It takes a batch config and typed content, and returns state plus events. It does not read files, call the network, use the wall clock or generate randomness outside its seeded PRNG.

## 2. Invariants and where they are enforced

| Invariant | Enforcement |
|---|---|
| No AI/LLM at runtime | No network calls in the engine; all text is content files. |
| Deterministic | Seeded PRNG, fixed iteration order, canonical JSON, no wall clock in rules. Replay tests. |
| Behaviour over knowledge | Every number is in the card data; no domain formulas in the client. |
| Hidden information stays hidden | The engine holds full state; a future projection layer returns only what each role may see. The engine never sends a private card to another role. |
| Event-sourced | `EngineEvent[]` append-only; reports derive from the log. Whisper text is kept out of the log (metadata only) and lives in a separate 30-day store. |
| No good/bad colouring | Data model has spectra, bands and sample counts only; no grades, ranks or red/green semantics. |
| Closed game | Cards, replies, add-ons, ideas and polls are content IDs. Restate uses stance menus and commitments use templates or promise-tagged options; only whispers are free text (Q1). |

## 3. Modules

### `src/engine`

- `types.ts` — shared types and ID unions.
- `bands.ts` — clamp, band lookup, spiral multiplier, meter delta application.
- `trust.ts` — 30-cell matrix, role biases, per-phase cap, derived trust.
- `revenue.ts` — revenue weight slide, Revenue Index, Profit Index.
- `auction.ts` — S2 purse gate, walk-away depth and top-up Profit cost.
- `league.ts` — per-block wins, league total, qualification path.
- `knockout.ts` — knockout result arithmetic and the Q7 bracket path.
- `trophy.ts` — Q7 missed-playoff score; bracket exit scores still pending.
- `scorecard.ts` — four corners, KPI term evaluation, role KPIs.
- `report.ts` — post-completion report datasets: 12 spectra, scoreboard, turning points, reveal, polls, trust moves, routes, commitments, claims and ideas.
- `conflict.ts` — Content Pack 1 agenda tilts, the 15-pair tilt score and the 729-combination Hot/Standard split.
- `projection.ts` — per-role safe views and the facilitator view.
- `card-projection.ts` — participant and facilitator card views with effects and private inserts stripped, and the participant option, reply and delegate gates applied.
- `lifelines.ts` — trust-trigger progress, lifeline openings and reveal choices.
- `bandwidth.ts` — per-phase spend and reset.
- `levers.ts` — role lever locks applied for the next phase, with `leverAvailable`/`leverLockFor` guards.
- `whispers.ts` — private free-text messages, cost and per-phase cap; the log records metadata only.
- `intel.ts` — truthful meter and trust bands; Young Potential scenario intel.
- `polls.ts` — private perspective-poll questions, answers and raw accuracy.
- `resolve.ts` — card option and reply resolution, trust/effect pipeline, outcomes.
- `delayed.ts` — lands scheduled effects at their due situation.
- `phase.ts` — league block results, phase-end couplings, KPI snapshots, situation and phase advance.
- `commitments.ts` — promise ledger, kept/broken/renegotiated trust, silent breaches and discovery penalties.
- `situations.ts` — situation id arithmetic and the 18-slot bound.
- `state.ts` — initial state from a batch config.
- `rng.ts` — mulberry32 seeded PRNG and shuffle.
- `canonical.ts` — sorted-key JSON and SHA-256.
- `events.ts` — append-only event helpers.
- `replay.ts` — state and log hashes.

Still to add: the browser PPTX/PDF renderers and facilitator review, the remaining F6/F8 prose, the facilitator console and the session/server layer. All 18 cards, Content Pack 1, the twist menu and the findings data are encoded.

### `src/session`

- `whisper-store.ts` — separate whisper-text store with 30-day default retention and injected time. The event log stays metadata-only.

### `src/content`

- `load.ts` — read JSON, validate with Ajv, run semantic checks, typed results.
- `deck.ts` — index cards by situation, enforce one card per slot and phase.
- `lint.ts` — card quality rules: gain/cost on the four corners, possible static dominance, the ±15 circuit breaker, phase, triggers, restate, replies/outcomes.

### `src/sim`

- `bots.ts` — four scripted strategies (star-first, young-first, appease, random).
- `runner.ts` — typed action script, deterministic replay and a full-game simulation loop.
- `run-record.ts` — JSON action record format with hash verification.
- `content-source.ts` — shared deck loading: validated content or the 18-slot smoke fixture.
- `run.ts` — bot-run CLI: simulate, save/replay, print the four corners and final state.
- `balance.ts` — sweep aggregation: path counts, ranges and means for wins, corners, meters and role KPIs. Tuning policy (D46.5): placeholder values are starting points, autonomous changes are capped at 25% per effect, and larger changes need product-owner sign-off.
- `balance-cli.ts` — sweep CLI over strategies and consecutive seeds, with optional replay verification and JSON output.
- `demo.ts` — seeded initial state, meters, biased trust cells, role KPIs, four corners, league preview.
- `validate.ts` — content validation CLI.
- `lint.ts` — content lint CLI.

## 4. State model

`GameState` holds:

- identity: `batchId`, `seed`, `phase`, `situation`, `chair`, `status`;
- story flags: `face` (star/young), `spend`;
- meters: nine values, 0–100;
- trust: 30 directed cells with value and phase delta;
- resources: bandwidth per role;
- private channels: whispers with content and phase, poll answers;
- ledgers: commitments, pending delayed effects, lever locks;
- calls: `resolvedCards`, `cardChoices`, `replyChoices`;
- results: `trophyToDate`, `leagueWins`, `path`, `closedPhases`, `kpiHistory`, `revenueHistory`;
- extensible `flags` map.

Everything is JSON-serialisable and canonical-hashable.

## 5. Determinism checklist

- No `Date.now()`, `Math.random()`, `crypto.randomUUID()` in `src/engine`.
- Random choices only through `Rng` seeded from the batch.
- Meter effects iterate `METER_IDS`, not object keys.
- Trust matrix iterates `ROLE_IDS`.
- Rounding is explicit (`roundHalfAwayFromZero`).
- Delayed effects carry an explicit due situation.
- Replay hashes use sorted keys and SHA-256.
- A future action log is `(batch config, ordered actions) → events → state`; no action may depend on client-only state.

## 6. Hidden information boundary (planned)

The engine state is server-side only. A projection layer will build a per-role view:

- public: league table, revenue index, headlines, Fan Sentiment band;
- GM: bands of all team meters;
- Coach: exact Star Fitness;
- each role: own KPI at phase ends, own private card, own inserts, own whispers, own poll answers;
- facilitator: full state during play, plus whisper log and observation tools;
- debrief: full data only after the facilitator marks the session complete.

The client never receives the full state "to be safe". Reports are generated from a post-completion projection.

## 7. Planned web stack (M1+)

- Cloudflare Pages: static PWA.
- Cloudflare Workers: API, rules engine, polling endpoint.
- Cloudflare D1: append-only event log and session metadata.
- Short polling every 3–5 seconds; no WebSockets.
- Participant join by room code; no accounts.
- Facilitator passphrase/session (pending L5).
- Reports in the browser: PptxGenJS for the deck, jsPDF or print-to-PDF for the one-slide report.
- All free tier; check current limits and commercial-use terms before charging.

## 8. Testing strategy

- Unit tests for bands, trust, revenue, league, knockout, scorecard, RNG, replay.
- Schema/semantic tests for roles, system config and batch config.
- Linter tests using fixtures.
- Hidden-projection tests for private cards, whispers, polls and promises.
- An integration slice covering intel, whisper, poll, S1→S2→S3 with a delayed landing, card resolution, phase close and phase advance, replayed to identical state and event hashes.
- Bot tests: deck completeness, strategy choices, a full 18-situation run for each strategy, action-script replay and reply handling.
- Balance tests: path counts, min/max/mean aggregation, a verified multi-strategy sweep over consecutive seeds, and rejected sweep settings.
- Next: snapshot tests for report generation, then the browser renderers once the wireframes are approved.
- `npm run check` is the local gate.

## 9. Next slices

1. Resolve the remaining product-owner approvals listed in v0.11 section E and `docs/status.md`.
2. Add the console controls for the encoded twist menu and the facilitator actions.
3. Add snapshot tests for the report contract and deck data.
4. Review the wireframes, then build M1 (participant app + facilitator console) on the free stack.
5. Build the PPTX/PDF renderers from [`render-spec.md`](render-spec.md), wire the findings selector into the deck, and write the individual-report prompts.
6. Write the L8 poll baseline and settle the L10 Profit Index definition.
7. Run the v0.12 pilot stages and record the validation evidence.
