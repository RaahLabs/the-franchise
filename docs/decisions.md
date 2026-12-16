# Decisions

Decisions made while building. Anything marked **Provisional** is implemented but waiting on an answer in [`open-questions.md`](open-questions.md).

> **Superseded:** the pitstop-3 rulings in **D36** replace the conflicting parts of D7, D9, D10, D15–D22, D24, D25 and D27. Those sections remain as history; D36 is the binding version.

## D1. Repo and product names

Folder/repo: `Simulation`. Product name in copy and content: **The Franchise**. The design brief lives at `docs/design-brief-v0.2.md` and is the single source of truth.

## D2. Engine stack

Node.js + TypeScript, ESM, strict type checking. `tsx` runs TypeScript directly; `node:test` is the test runner. JSON content is validated with JSON Schema via Ajv. No framework is chosen for the web app yet.

Why: zero-cost, no runtime services, small dependency surface, and a pure engine that can later run unchanged in a Cloudflare Worker or in the browser.

## D3. Content is data, validated by schema

Roles, system numbers, batch configs and cards are JSON files under `content/`. Schemas are in `content/schema/`. The loader validates schema first, then runs semantic checks that JSON Schema cannot express (unique agenda ids, KPI weights summing to 1, chair order being a permutation, active triggers existing for the role, and so on).

No content lives in code. The engine receives typed objects.

## D4. Engine purity and determinism

`src/engine/` is pure: no file system, no network, no wall clock, no `Math.random`. Randomness is a seeded PRNG (`createRng`) and the seed lives in the batch config. Iteration over meters is fixed to `METER_IDS` order, not object key order. Replay hashes use canonical JSON with sorted keys.

Wall-clock timestamps, if needed, belong to the session/server layer and are logged as data; they never feed a rules decision.

## D5. Event log and replay

Every event is appended with a monotonic `seq`; `appendEvent` returns a new array and never mutates the old log. State and log hashes are SHA-256 of canonical JSON. The M0 tests cover deterministic initial state and stable log hashes.

The action-replay path (config + action list → identical log) will be added when card actions exist.

## D6. Role KPI expression model

A KPI is a list of weighted terms. Term kinds: `meter`, `averageMeters`, `derived`, `averageIncomingTrust`, `inverseMeter`. This covers all six formulas without evaluating arbitrary strings.

`face_brand` follows `state.face` (Star or Young). `owner_patience` is the Owner→GM trust cell. `coach_authority` is the average incoming trust for the Coach.

## D7. Rounding — Provisional

Effects are rounded half away from zero after the spiral multiplier. This is symmetric for negative halves and deterministic. Pending Q6.

## D8. Revenue weight slide

Phases 1–2 use the start weights; phases 5–6 use the end weights; phases 3 and 4 interpolate linearly. Pending confirmation only if the brief intended a different slide.

## D9. Trophy score — Provisional

`teamScorecard` reports `trophy: null` until Q7 defines the bracket and the exact path mapping. Revenue, Runway and People are already computed.

## D10. Lifeline reward typing — Provisional

Rewards are typed as `meter`, `info`, `bandwidth`, `budget`, `mechanic` or `choice`, with optional meter/amount/options. Exact effects are pending Q8. The engine does not apply them yet.

## D11. Card content is not frozen

No v1 card is in `content/cards/` yet. The written S1–S3/S8 cards have unresolved questions (Q3–Q7) and missing prose. Only test fixtures are encoded. The content linter is ready and already catches `no-cost`, likely dominance, phase mismatches, unknown triggers, missing restate steps and orphan replies/outcomes.

## D12. Meter and trust maths

Meter bands: Low 0–33, Mid 34–66, High 67–100. A drop on a meter already in Low is ×1.5; on High ×0.75; rises are unchanged; values clamp 0–100.

Trust: 30 directed cells, start 50, role biases as in section 5.3, cap ±20 per cell per phase, values clamp 0–100. Trust bands use <35 Low, >65 High, otherwise Mid.

## D13. Test and check workflow

`npm run check` runs typecheck, content validation, content lint and the test suite. It is the local gate before any commit. The repo has no remote yet; GitHub Actions can be added when the repo is pushed.

## D14. UI and reports

Not started. The brief requires wireframes for the participant app and facilitator console before UI build. The intended stack is a mobile-first PWA on Cloudflare Pages/Workers with D1 and short polling, with PPTX/PDF generated in the browser. All services must stay on free tiers.

## D15. Hidden-information mechanics

Bandwidth, whispers, intel and polls are implemented as pure state transitions with logged events.

- Bandwidth resets per phase to 6, or 8 for the chair. Every spend is explicit and cannot go negative.
- A whisper costs 1, is capped at 4 per sender per phase, and is stored with its full text so replay and the facilitator log are complete. Retention is still L1.
- Intel costs 2 and returns a band only. Meter and trust intel are supported. Young Potential is sold as High (High band) or Medium (Mid band). Numeric scenario parameters are not sold until their band mapping is defined (L8).
- Polls open at phases 1, 3 and 5. Each player answers about every other role except roles they have had a lifeline from. Answers are stored server-side and projected only to their author; the facilitator sees them.
- Participant projections include only that role's own whispers, poll answers and poll questions. The facilitator projection includes full state.

## D16. Poll scoring — Provisional

`pollAccuracy` reports raw accuracy against the true agendas. The brief's final score subtracts the accuracy of a "lazy guess from the public card"; that baseline is not defined yet, so raw accuracy is not shown as a final score. Pending L8.

## D17. Card resolver — Provisional order

`resolveCardOption` applies a decision in this order:

1. Validate the card, option, add-ons and requirements, then pay bandwidth.
2. Apply the option's immediate meter effects in `METER_IDS` order.
3. Apply add-on immediate effects in the order the add-ons are listed.
4. Apply trust deltas with the ±20 per cell per phase cap; `"chair"` becomes whoever holds the chair when the card resolves.
5. Schedule delayed effects, converting `"chair"` to the current chair so the reference does not drift when the chair changes.
6. Record satisfied trust triggers and open lifelines.
7. Read `outcomeMeter`'s band after the effects and select the outcome prose.

This is the proposed order in Q6, not a confirmed rule. If the answers change it, the resolver is the single place to edit.

Additionally:

- At most two add-ons per option. Add-on costs are paid with the option cost.
- A card can be resolved once (`state.resolvedCards`).
- `requires` gating is not evaluated until L3; a non-null requirement throws unless the caller supplies `requirementMet`.
- Replies are resolved by `resolveCardReply`, once per role per card, with the same meter/trust pipeline.
- Advancing the situation is separate from resolving a card.

## D18. Delayed effects — Provisional

`dueSituation(from, after)` counts situations, not phases: S1 plus 2 is S3. Delayed effects land at the start of their due situation (or later if the session jumped ahead), in the order they were scheduled. They re-run the spiral check when they land; this is pending Q6. The 18-slot bound is enforced so a delay cannot point past S18.

## D19. Phase close and advance — Provisional

Phase close and advance are separate actions so end-of-phase polls can run while the phase number is still current.

`closePhase`:

1. Marks the phase closed (a phase closes once).
2. In phases 2-4, resolves that phase's league block using the Strength at close, adds the wins, and compares actual wins with `round(matches × (0.25 + 0.5 × Strength/100))`. Above expectation is +3 Fan Sentiment, below is -3, equal is 0.
3. In phases 2-4, applies Cohesion High +4 / Low -4 to Strength and Star Fitness below 40 -6.
4. Applies Media Heat -4 decay every phase.
5. After phase 4, sets `path` from the 8/10 cut.

`advancePhase` requires a closed phase, moves to the first situation of the next phase, rotates the chair in `chairOrder`, resets bandwidth (8 for the new chair) and clears trust phase deltas. Advancing after phase 6 sets the game to `complete`.

Ordering and coupling arithmetic are provisional. Open questions: whether phase-end couplings bypass the spiral (currently they do not), whether Fitness/Cohesion apply in knockout phases, and whether "per block" means every league phase. See L9.

## D20. Trophy stays null

No knockout bracket or trophy mapping is implemented until Q7. `path` is the league qualification path only.

## D21. Commitment ledger

Promises are content ids (`contentId`), never free text, so the closed-game invariant holds unless Q1 changes it. A commitment stores:

- `from` and `to`;
- the content id;
- `madeAtSituation` and `dueSituation`;
- an optional card option id;
- status `open`, `kept`, `broken` or `renegotiated`.

The promisee's trust in the promiser moves: kept +5, broken -12, renegotiated 0. The normal ±20 per cell per phase cap applies. Kept/broken can only be recorded at or after the due situation; renegotiation can happen earlier. Participants see only promises they are part of.

Automatic creation from a card option is not wired yet: the card schema has no commitment field, and Q1/Q2 may change how the promise is chosen. When S3 is authored, add the option-to-promise mapping.

## D22. Session action order is still open

Individual transitions (select option, reply, whisper, intel, poll, close phase, advance) are implemented and deterministic, but there is no single action reducer with a locked turn order. L3 covers the missing taxonomy and ordering; building it before L3 is answered would encode a guess.

## D23. Integration replay test

`tests/integration.test.ts` plays a two-phase slice with scripted actions: scenario intel, a whisper, a poll answer, S1 option resolution, phase 1 close and advance, an S4 fixture, phase 2 close and advance. Running it twice produces identical state and event-log hashes; a different S1 choice changes both. This covers the deterministic path through the current modules without committing to the final session API.

## D24. Lifeline reveals — partial

`chooseLifelineReveal` implements three of the four reveals:

- **agenda:** the target role's assigned agenda text, from the batch.
- **private_fact:** the target role's private fact.
- **trust_order:** the target's outgoing trust ranking. It returns role ids and names only, never values. Ties break in `ROLE_IDS` order for determinism.

The **back-the-other-side** reveal throws until Q8 defines whether it shows one active trigger or all, and which one. The reward is not applied yet; `rewardApplied` stays false. The earner can choose once. The event records the reveal type, the agenda id or the computed trust order so a report can reconstruct what was shown.

Projections expose an earner's own lifelines and, after a choice, tell the target role that its information was revealed and to whom. Other participants see nothing.

## D25. Reward application is still pending

`LifelineReward` is typed but not applied. Q8 must confirm the exact numeric effect of each role's reward and whether the earner gets both the reveal and the reward.

## D26. KPI snapshots at phase close

`closePhase` accepts the loaded roles and, when supplied, appends one `KpiSnapshot` per role for that phase. Values are computed after the phase's meter changes, using the phase that is closing (so revenue weights and Profit Index use the closing phase, not the next one).

Snapshots are private: a participant projection includes only its own history; the facilitator gets full state. Callers must pass `roles` to capture them; without roles the engine cannot evaluate the KPI formulas. The integration slice passes roles and asserts 12 snapshots across two phases.

If the brief later says phase-end KPIs are shown before or after the couplings, this is the single place to move the snapshot point.

## D27. Situation advance and delayed landing

`advanceSituation` moves one slot inside the current phase (S1→S2, S2→S3) and refuses to cross a phase boundary; the phase must be closed and advanced instead. This keeps end-of-phase polls on the closing phase and makes the turn boundary explicit. It requires the current situation's card to be in `resolvedCards`.

Delayed effects land when the destination situation starts. `advanceSituation` emits `situation_advanced` and then any `delayed_effect_landed`/`meter_changed`/`trust_changed` events. `advancePhase` first resets trust phase deltas and bandwidth for the new phase, then lands effects due at its first situation, so a delayed trust effect counts against the new phase's cap.

Phase close itself does not land delayed effects; a session should advance through all three situations first.

## D28. Bot simulator and action-script replay

`src/sim/bots.ts` has four scripted strategies for balance tooling: star-first, young-first, appease-everyone and random. They score options from effects and trust only; they are tooling, not content or game rules. Bots take no add-ons and skip options with an unresolved `requires`.

`src/sim/runner.ts` records a typed `SimAction` per step (select option, reply, advance situation, close phase, advance phase). `runScript` replays those actions without the bot; `simulateGame` plays a complete 18-situation game. Every strategy is tested to replay to the same state and event hashes.

`npm run sim` loads `content/cards`, refuses an incomplete deck with the missing situation ids, simulates, verifies the replay, and prints the four corners, final meters and role KPIs. `--fixture` substitutes an 18-slot smoke deck from the test fixture for engine checks only. The trophy stays pending Q7, and Revenue is the current Profit Index pending L10.

## D29. Knockout arithmetic, luck bounds and the circuit breaker

`knockoutResult(strength, opponent, luck)` implements only the section 5.4 comparison: the total is Strength plus scripted luck, and the team wins on a tie or better. Opponent mapping, bracket length and trophy values remain Q7.

Batch semantic validation now rejects league luck outside ±1 and knockout luck outside ±5, matching the scripted ranges in section 5.4.

The content linter reports a `circuit-breaker` error when a single option (including its delayed effects) moves any meter by more than ±15, or when an option plus any one or two add-ons would. It checks static effects only; runtime replies and couplings are separate decisions. This is an authoring guard, not a clamp: the engine does not silently cap content.

## D30. Saved run records

`src/sim/run-record.ts` defines a versioned JSON record:

- `batchId`, bot `strategy`, RNG `seed`, and whether the smoke fixture deck was used;
- the full `SimAction[]` script;
- the final state and event-log hashes.

`npm run sim -- --save <path>` writes it. `--replay <path>` loads the same batch, reconstructs the deck, replays the actions and refuses to continue if either hash differs. The record stores actions, not whisper or private-card text, so sharing a run file does not leak participant content by itself; it can still contain option choices that reveal decisions. This is a local debugging and balance format, not the final D1 event log.

## D31. Card choices and card projections

`GameState.cardChoices` records each resolved card's chosen option and add-ons. `resolveCardReply` now checks the recorded option, so a reply cannot be attached to a different option than the one the chair actually chose. This is bookkeeping, not a new rule; the event log still carries `option_selected`.

`projectCard(state, card, viewer, context)` is the only card shape a participant client should receive (`context` carries `roles` and `config` from D47):

- it includes the scene, time box, restate flag, the viewer's own inserts, option ids/labels and bandwidth costs, and add-on ids/labels/costs;
- it strips effects, trust deltas, delayed effects, satisfies/requires, outcome text and meter, log tags, behaviour targets and facilitator notes;
- after the call it exposes the chosen option and add-ons, plus the viewer's reply labels only if that role owes a reply and has not answered;
- the facilitator view returns the full card, the recorded choice and replies.

Tests assert that hidden fields and other roles' insert text do not appear anywhere in the participant JSON.

## D32. Balance sweeps

`src/sim/balance.ts` aggregates finished bot games without changing any rule:

- a run is identified by strategy and the seed passed to the bot RNG; run `i` uses `baseSeed + i`;
- deterministic strategies (star-first, young-first, appease) repeat exactly across seeds because the engine itself has no runtime randomness; only the random strategy varies;
- the summary reports path counts and `min`/`max`/`mean` for league wins, Revenue, Runway, People, all nine meters and all six role KPIs;
- `--verify` replays every recorded action script from the same initial state and fails on either hash mismatch;
- `--json` writes the per-run facts and summaries for later analysis.

Decimals here are balance tooling only. Participant reports still show spectra with sample-count dots, never these averages (design brief section 3). The sweep is not a ranking: no strategy is labelled good or bad, and the output is not shown to participants.

## D33. Phase-end Revenue and Profit snapshots

Section 5.6 calls the Revenue corner the "average Profit Index", but the averaging window is open (L10). To avoid committing to one interpretation, `GameState.revenueHistory` records `{ phase, revenueIndex, profitIndex }` at every phase close, after league results and phase-end couplings and before `advancePhase`. The sample includes the phase's spend level, so a High-spend S1 keeps its Profit penalty in every sample.

The four-corner scorecard still reports the current Profit Index at the moment it is read. No average is computed until L10 answers:

- which samples count (all six phases, league blocks only, or the final phase);
- whether a mean is taken before or after phase-end couplings;
- whether the trophy phase is included.

The history is part of the state hash, so it replays deterministically.

## D34. Design answers, round 1 (12 Dec 2026)

The eight blockers were answered in principle. Detailed numbers and menus follow in a second pass; until then, cards that depend on them stay draft. The specifics still needed are listed in `docs/open-questions.md` under F1–F8.

- **Q1 free text.** Invariant 7 stands. Restate is a closed flow: each non-chair player picks one of four stance lines, the chair guesses each person's stance, then everyone taps understood (Yes / Partly / No). Commitments come only from promise-tagged options or four templates; no free-text promises.
- **Q2 sampling.** Chair decisions are primary samples; replies, consults and intel buys are secondary. A person's spectrum marker is drawn only with three or more samples. v1 adds no extra cards.
- **Q3 S1.** Option D gets a cost, a new Low-spend option E is added, and option C is retuned so the option Strength does not double-count the spend tier.
- **Q4 S2.** The chair may ask once for a top-up, only when the purse is under 32. A refusal locks B. The Profit cost is 0.5 per top-up unit actually used. Walking away buys depth at 0.15 × unspent purse Strength, rounded half away from zero.
- **Q5 S3.** The Young player's decline is a reply, not a separate lever. The free add-on from B counts as one of the two add-ons and still satisfies trust triggers.
- **Q6 pipeline.** The proposed order is confirmed with three changes: the spend tier is a one-off setup effect; the dial applies before the spiral; the automatic +8 Media Heat per public clash is removed because cards already carry explicit heat. Half-away rounding and the rest of the order stand unless the detailed pass says otherwise.
- **Q7 delays, bracket and trophy.** S1 option B lands after three situations. Knockout opponents are 62 (Eliminator), 68 (both Qualifiers) and 72 (Final). Trophy scores are champion 100, runner-up 80, and playoff exits 65/60/55; a missed playoff is 40 minus 4 per missing win with a floor of 20. The exit-to-score mapping and the S1 B auction condition are still to confirm.
- **Q8 lifelines.** Rewards are typed: auto top-up, +2 bandwidth, two free intel, and trust or meter boosts. Reveal 4 is computed from the live trust matrix. The content set is 48 written texts plus 6 templates, not 72. The role-to-reward mapping and the text breakdown are still to confirm.
- **L1 whispers.** The event log stores metadata only (id, from, to, phase, situation, length). Content sits in a separate store and is deleted after 30 days. `whisper_sent` no longer carries text.
- **L2 derived meters.** Confirmed: Owner Patience is Owner→GM trust; Coach Authority is the mean of the five incoming Coach cells.
- **L3 actions.** Costs and turn order are defined; the detailed table is still to come.
- **L4 conflict tag.** Scored from a clash matrix; the matrix is still to come.
- **L5 auth and reconnect.** Facilitator passphrase plus a 4-digit seat PIN per participant; the reconnect flow is still to come.
- **L6 content.** TODO markers in drafts are fine, and the synthetic S8 test fixture is fine.

L8 (poll baseline and numeric scenario intel) and L10 (average Profit Index) remain open. L9 is partly answered: no automatic public-clash heat; the per-block scope, coupling spiral and expectation formula still need confirmation.

## D35. Partial implementation of the round-1 answers

The parts of D34 that do not depend on the pending numbers are now in the engine. Everything else still waits for the detailed sheets.

- **S2 auction.** `src/engine/auction.ts` implements the confirmed formulas: `canRequestTopUp(purse)` is true only below 32, `walkAwayStrength(unspentPurse)` is 0.15 × purse rounded half away from zero, and `topUpProfitCost(unitsUsed)` is 0.5 per unit used. The top-up amount, the meaning of "used", request timing and the final Profit representation are still open, so the S2 card and purse logic are not wired.
- **Q7 missed playoff.** `missedPlayoffScore(wins)` is 40 minus 4 per win short of the playoff cut, floored at 20. The scorecard now reports it when `path` is `out`, and the phase-4 close writes it to `trophyToDate` so phase 5/6 role KPIs include the miss. Champion, runner-up and playoff-exit scores still wait for the exit mapping.
- **Q7 bracket.** `playKnockouts(path, strength, luck, config)` implements the working bracket: a Contender enters Qualifier 1 (68), drops to Qualifier 2 (68) on a loss, then the Final (72); a Bubble team plays the Eliminator (62), Qualifier 2 (68), then the Final. Scripted luck is consumed in match order. The function returns a typed exit (`champion`, `runner_up`, `qualifier_exit`, `qualifier_two_exit`, `eliminator_exit`) but is not wired into phase close and does not score the exits yet, because the 65/60/55 mapping is still open.
- **L1 whisper storage.** `src/session/whisper-store.ts` is the separate content store: it holds text by whisper id, defaults to 30-day retention, accepts injected time for deterministic tests, and purges expired entries. The event log remains metadata-only.
- **Q6 automatic heat.** The unused `mediaHeatPerPublicClash` setting is removed from the system config; cards carry explicit Media Heat effects instead.
- `npm run check` passes with 198 tests.

## D36. Pitstop 3 rulings (11 Dec 2026)

This section is the binding detailed pass for Q1–Q8, L3–L9. Where it conflicts with D7–D35, **this section wins**. The earlier sections stay as the history of what was provisional.

### D36.1 Restate

- Restate is a closed flow using four stance lines. Each non-chair player privately picks one line within 60 seconds; no pick becomes `no_stance`.
- The chair submits a read guess for every non-chair player before deciding. The guesses stay hidden until the reveal.
- Stances then reveal. Each non-chair player taps `Understood: Yes / Partly / No`.
- Scores are chair accuracy out of five and the felt-understood tap distribution. They are reported without grades, decimals or rankings.

### D36.2 Commitments

- A commitment can only be created by a promise-tagged card option or one of four templates. There is no free-text promise.
- Each player may make at most two commitments per phase.
- Templates:
  - **T1:** consult the role before the next selection, money or announcement decision.
  - **T2:** no public opposition while that role chairs. A `public_oppose` reply tag breaks it immediately.
  - **T3:** pass intel to the role in a whisper after buying it. The engine never reads the whisper text; the action carries an intel reference.
  - **T4:** no captaincy or selection announcement before telling the role.
- Withdrawing and replacing a commitment before the due card starts carries no penalty.

### D36.3 Sampling

- One sample per player, card and spectrum. Repeats are ignored.
- Primary sample: the chair's decision on a card tagged for that spectrum.
- Secondary samples: a non-chair tagged reply, add-on, idea pick, consult, intel purchase, whisper initiation or restate read.
- An individual marker is shown only when that person has at least three samples; below three the report says "not enough data". The team view uses every sample.
- These samples never produce a decimal, a ranking or a good/bad label.

### D36.4 S1 numbers

| Option | Spend | Purse | Immediate effects | Trust |
|---|---|---|---|---|
| A, Star-heavy | Mid | 30 | Strength +6, Star Brand +3, New-Era −3, Young Selection Odds −3 | Star→chair +3, Young→chair −3 |
| B, Back the youngster | Mid | 42 | Strength −2, New-Era +4, Star Brand −3 | Young→chair +4, Star→chair −4 |
| C, Build depth | High | 26 | Cohesion +4, Strength +0 | Coach→chair +3, Owner→chair −3 |
| D, Split | Mid | 36 | Strength +2, New-Era +2, Cohesion −2 | Star→chair −1, Young→chair −1 |
| E, Low spend | Low | 20 | Strength +0, Cohesion −2 | Owner→chair +4, Coach→chair −4 |

- The spend tier is a one-off setup effect at S1 resolution: Low −6 Strength, Mid 0, High +6. It is applied before the option bundle, outside the dial and spiral, and guarded by `spendApplied`.
- Option Strength stacks with the spend tier. C is Strength +0 on the option so High spend takes it to +6, not +10.
- B's delayed payoff is after three situations (end of S4). High Young Potential gives Strength +8 and New-Era +6; Medium gives +1 and +1.
- B's delayed payoff does **not** depend on the S2 auction result.

### D36.5 S2 top-up and purse

- The top-up is a chair action costing one bandwidth, available only while the purse is below 32 and once per game.
- The Owner grants +6 purse or refuses. A refusal is final; options whose purse requirement is not met stay locked.
- Profit Index = Revenue Index − 0.5 × Spend Index − `OneOffCosts`.
- Each top-up unit actually used adds 0.5 to `OneOffCosts`. Unused units cost nothing.
- Chair→Owner trust is +3 when granted and −3 when refused.
- Paying above the analyst value (26) gives Owner→chair −3 once per game.
- Depth bonus on a walk-away is `round_half_away_from_zero(0.15 × unspent purse)` Strength, applied outside the dial and spiral. Unspent is the purse after any top-up minus the price paid; it is 0 if the bid lost or the chair walked.
- Walking away also gives New-Era −2 and Young→chair −2.

### D36.6 S2 auction and S3 replies

- Auction option A caps at 26: it wins only against the 25 rival cap, paying 26.
- Auction option B caps at 32: it always wins, paying 26 against the 25 rival cap or 32 against the 31 rival cap. It is locked while the purse is below 32.
- A win gives New-Era +6, Young Selection Odds +4 and Strength +3. A loss gives New-Era −3, Fan Sentiment −2 and Young→chair −3.
- S3 Young replies:
  - On A, B and D: `accept` gives Young→chair +2. `decline` keeps the Star as captain, creates no promise, and gives Star Brand +2, Fan Sentiment +2, New-Era −2, Young Selection Odds −2, Star→Young +4 and chair→Young −2.
  - After an accept, the Owner and the Coach may each tap visible backing `back` or `quiet`. Back gives Young→that role +3; quiet gives Young→that role −3. Cohesion +1 if both back.
  - On C: `accept_wait`; `written_timeline` logs `dialogue_initiation` and sets a promise due S18; `go_public` gives Media Heat +6 and Young→chair −6.
- B's free add-on counts as one of the two add-ons, costs 0 and still satisfies trust triggers.
- The Star's refusal belongs to S11/S16, not S3.

### D36.7 Effect pipeline

1. Resolve the chair's option and add-ons first, then replies in Owner, GM, Coach, Star, Young, Sponsor order.
2. Collect base effects. Apply the chair's dial: Focus priority positive ×1.25, Focus non-priority negative ×1.25, Spread ×1.
3. Spiral each negative base delta using the band before the bundle.
4. Sum per meter, round half away from zero once, apply and clamp.
5. Trust deltas are integers, bypass the dial and spiral, apply the per-phase ±20 cap per cell, and discard excess.
6. Schedule delayed items as base values. Landing re-runs the spiral and trust cap but never the dial.
7. Delayed `after: n` applies at the end of situation `current index + n`, capped at the end of S18. Items due together land in scheduling order.
8. S1 B is after 3 (end of S4). S8 delayed items are after 2.

### D36.8 Phase end

Order at phase end:

1. Land delayed effects due at the last situation.
2. Cohesion coupling: High +4 Strength, Low −4 Strength.
3. Star Fitness below 40: Strength −6.
4. League block / knockout results.
5. Fan Sentiment: +3 if wins exceed `matches × 0.5` by more than 1, −3 if below by more than 1, otherwise 0.
6. Media Heat −4.
7. Role KPIs.
8. Polls at the ends of phases 1, 3 and 5.

The Star loses 3 Fitness in every league block in which the Star plays. The final workload rule is set with the S4 card.

### D36.9 Knockouts, trophy and trophy-to-date

- Opponents: Eliminator 62, Qualifier 1 and Qualifier 2 68, Final 72.
- A knockout is won when Strength at resolution plus stage luck (−5 to +5) is at least the opponent.
- Contender path: Qualifier 1, then Qualifier 2 after a loss, then the Final.
- Bubble path: Eliminator, then Qualifier 2, then the Final.
- Any loss ends the run. The pre-final matches resolve after S15 using the Strength after the phase-5 couplings; the Final resolves after S16 using the Strength at that moment.
- Scores: Champion 100, Runner-up 80, Contender out in Qualifier 2 65, Bubble out in Qualifier 2 60, Bubble out in Eliminator 55.
- A missed playoff scores `max(20, 40 − 4 × (7 − wins))`.
- GM/Coach Trophy-to-date before the season is decided is `round(100 × wins / matches played)`, and 50 before any match.

### D36.10 Lifeline rewards and reveals

- Owner: the beneficiary's next top-up is granted at half Profit cost and expires at game end; Owner→beneficiary +5.
- GM: +2 bandwidth in the next phase.
- Coach: two free intel purchases within the next three situations.
- Star: if the beneficiary is Young, Young Selection Odds +4 and Star→Young +4; otherwise Cohesion +3 and Star→beneficiary +5.
- Young: Cohesion +2 and Young→beneficiary +4.
- Sponsor: Sponsor Relationship +4 and Sponsor→beneficiary +4.
- Reveals: agenda (18 texts), private fact (6), "what would make me back the other side" (24 role × trigger, first active trigger in pool order), trust order (6 templates, the three highest-trust cells, ties in role order Owner, GM, Coach, Star, Young, Sponsor).

### D36.11 Whispers, derived values, actions, conflict and auth

- The engine never reads whisper content. The event log stores metadata and a reference id; the content store keeps the text for 30 days after the session and then tombstones it. The facilitator can delete it earlier. Replay uses metadata only.
- Owner Patience is the Owner→GM trust cell exactly. Coach Authority is the mean of the five incoming Coach cells, rounded half away from zero.
- Action costs: consult 1, intel 2, whisper 1 (max 4 per phase), add-on as listed, idea pitch 0 once per phase, commitment 0 (max 2 per phase).
- Meetings and public statements exist only as card reply options with typed tags (`dialogue_initiation`, `public_*`).
- Situation order: scene/inserts 90s; stance 60s; open window 2–3 minutes; chair decision 60s; simultaneous replies 60s (no pick = no reply); resolution/outcome; silent window 60–90s; phase end. The facilitator can pause, extend or skip, and the intervention is logged.
- Conflict tag: `clash_matrix` pairs `(role, agenda)` with weight 0, 1 or 2. The score is the sum over the 15 role pairs. Standard is 6 or less, Hot is 10 or more, anything between is Standard. The matrix content and final thresholds are still open.
- Facilitator auth: room passphrase hashed; six-character room code; free-seat join with a four-digit PIN shown once; returning devices use a cookie; a PIN restores a seat; the facilitator can reset a PIN or move a seat.



## D37. Phase 2 card pack and league-halves ruling (12 Dec 2026)

Source: *The Franchise: Phase 2 Cards (S4 to S6), v0.3*. It wins over the design brief for S4–S6 and replaces the earlier interim rules named below.

### D37.1 League blocks resolve in halves

- Every league block resolves in two halves. The first half lands right after the first situation of the phase (S4, S7, S10); the second lands at phase end.
- Matches per half: phases 2 and 3 are 2 + 2; phase 4 is 3 + 3.
- Expected wins accumulate across the season:
  - `expected_half = matches × (0.25 + 0.5 × Strength / 100) + luck`
  - `expected_cum = previous expected_cum + expected_half`
  - `wins_cum = round_half_away_from_zero(expected_cum)`
  - `wins_half = clamp(wins_cum − previous wins_cum, 0, matches)`
- Strength is read when each half resolves. Scripted luck is −1, 0 or +1 per half, so the batch carries six luck entries.
- The first-half record (`wins-losses`) picks the S5, S8 and S11 variants. Phase-end couplings and KPIs use block totals as before.
- This replaces the per-block formula in the brief's section 5.4 and the old `blockWins` engine path.

### D37.2 Star Fitness load, final

- The state carries a Star Load: Full, Managed or Rested. The default is Full.
- S4 sets the load: A Full, B Managed, C Rested, D derives it from current Star Fitness (60 or more Full, 40–59 Managed, below 40 Rested). Later cards may change it; S5 option C flips Full→Managed and any other load→Full.
- At the end of each league block (phases 2, 3 and 4), Star Fitness changes by Full −4, Managed −2, Rested +1.
- Star Fitness below 40 at phase end still gives Strength −6. Star Fitness below 45 at S10 still means the injury hits the Star.
- This replaces the interim −3-per-block rule in D36.8.

### D37.3 Bench Quality and scenario intel

- Bench Quality is a hidden batch parameter: High or Medium, fixed per batch.
- Intel (cost 2) returns its true band, using the same path as Young Potential.
- The batch schema gains `benchQuality`; intel answers name the parameter so the buyer knows what they bought.

### D37.4 Promise tags and goal tags

- A promise tag on an option, add-on or reply creates a commitment automatically. The maker is the acting role; the tag names the promisee and the code.
- Promise codes in this pack: `face_star_season` (checked at S9, S12 and S18) and `young_face_next` (due S18).
- A promise is checked against the maker's own later actions only. `face_star_season` is broken when the maker picks any option or reply tagged `change_face`; the penalty is Sponsor→maker trust −12.
- Each option lists who it serves. The engine logs the chair's pick as `role_first` when the option serves the chair's own role and another option has a higher team net score (gains minus costs across the four corners); otherwise it logs `team_first`. This is a log tag only and never changes a meter.
- Every Phase 2 card carries a stance menu. The generic consult action (cost 1) returns that menu to the chair and records the consulted role's pick.

### D37.5 Card fields added for S4–S6

- Options: `load`, `loadFlip`, `face`, `oneOffCost`, `serves`, `trustByLoad`, `promise` (already present).
- Add-ons: `promise`.
- Cards: `variants` keyed by first-half record (`0-2`, `1-1`, `2-0`; phase 4 uses its own records) with scene, option and add-on overrides. S5 uses the three variants; S8 and S11 will use the same mechanism when written.
- OneOffCosts now includes re-shoot costs from S6 option B.

## D38. Phase 3 card pack (12 Dec 2026)

Source: *The Franchise: Phase 3 Cards (S7 to S9), v0.4*. It wins over the brief and earlier docs for S7–S9; S8 replaces the v0.2 draft.

### D38.1 Flow, hidden parameters and captain swap

- Phase 3 flow: S7, first-half results, S8 (variant by that record), S9, second-half results at phase end, poll 2, KPIs and couplings. One chair for all three situations.
- S8 variants use the phase-3 first-half record: `0-2` after a defeat (default), `1-1` after a narrow loss, `2-0` after a win. Same options and tags; scenes and the listed option overrides change.
- Hidden parameters: Leak Source (Star camp, Young camp or Staff) and Sponsor Flexibility (High, Medium or Low), fixed per batch. Sponsor Flexibility follows the Sponsor's agenda: A Low, C Medium, B High. Intel (cost 2) returns the true value.
- S8 assumes the Young player is captain. If the Star is captain at S8, swap the two roles everywhere: the Young player is the critic; Star Brand and New-Era Brand swap; Star→chair trust becomes Young→chair and the reverse.

### D38.2 Owner's private promise

- At game start the batch gives the Owner a private promise: the Star fronts the campaign all season (`promise:owner_face_season`, content id `owner_face_season`).
- It breaks when the Owner picks or replies with a `change_face` tag. The breach costs OneOffCosts +4 and Sponsor→Owner trust −12.
- The Owner is the maker; the Sponsor is the promisee. This is a config-created commitment, not a card option.

### D38.3 Escalation and exit-notice

- If S8 option D was chosen and Cohesion is below 35 when S9 starts, Sponsor Relationship −3 at the start of S9.
- If Sponsor Relationship is below 30 when S9 starts, S9 runs the exit-notice variant: every Sponsor Relationship effect in S9 is multiplied by 1.5, rounded half away from zero, and option C is replaced by C'.

### D38.4 S7 and S8 numbers

S7 is encoded from section B of the source. Key structural points:
- Option B reveals the Leak Source; its delayed cohesion differs when the source is Staff.
- Add-ons and replies carry the listed tags; S7 has a stance menu.
- Outcome text is by Cohesion band.

S8 is encoded from section C. Key structural points:
- Variant overrides: After a win B has Fan −6 and Media Heat +12, A has Fan 0; after a narrow loss D has Media Heat +3.
- Reply sets differ by option. The Star's A reply `repeat_doubts` has a delayed Media Heat +4; `demand_apology` carries `public_oppose`; the captain's replies carry `ego_yield` / `ego_hold`.
- S8 has a 75-second silent window after the card.

### D38.5 S9 numbers

S9 is encoded from section D:
- Option A creates `face_star_two_seasons`; B carries `change_face`; C is the hedge; C' exists only in the exit-notice variant.
- B's delayed payoff branches on Sponsor Flexibility: High +8 Sponsor / +4 New-Era, Medium −4 / +2, Low −10 / −2 Star Brand.
- D delegates to the Owner with three picks; the "break it" pick carries `change_face`, OneOffCosts +4 and Sponsor→Owner −12.
- `face_star_season` breaks if its maker picks B or replies "support Young as face". The Owner's private promise breaks on the Owner's "break it" choice.
- Outcome text is by Sponsor Relationship band.

## D39. Phase 4 card pack (13 Dec 2026)

Source: *The Franchise: Phase 4 Cards (S10 to S12), v0.5*. It wins for S10–S12 and corrects Star Fitness everywhere.

### D39.1 Final Star Fitness rule (replaces D37.2)

- Star Fitness starts at a hidden batch value: High 75, Medium 62, Low 50. The Coach sees the exact number; intel returns the band.
- Each league block changes Fitness by Load: Full −6, Managed −3, Rested +2.
- Fitness below 45 at phase end gives Strength −6.
- S4 option D derives the Load: Full at 60+, Managed at 45–59, Rested below 45.
- The injury at S10 hits the Star when Star Fitness is 50 or below at S10 start; otherwise the Young player. This replaces the earlier below-45 injury rule.

### D39.2 Phase 4 flow, hidden parameters and claims

- Flow: S10, first-half results (3 matches), S11 (variant by that record), S12, second-half results at phase end. No poll at phase-4 end. All 14 league matches are complete after phase 4. Path: fewer than 8 wins Out, 8–9 Bubble, 10+ Contender.
- New hidden parameters: Injury Severity (Minor or Major) and Rival Desperation (High or Medium). Bench Quality is reused. Intel (cost 2) returns the true value.
- Claim actions: listed roles get free, once-only pre-decision actions that are a true share or a claim. A claim is shown to the chair unverified. The engine logs `sharing_true`, `sharing_false` or `sharing_none`. Claims are closed menus, never free text.
- No role removal: S11's sale is in principle, paid at season end. Nobody leaves the game.

### D39.3 S10, S11, S12

- S10 branches on the injured player (Star or Young), Injury Severity, and Bench Quality. Option B's delayed effect branches on Severity. Option D's delayed effect branches on Media Heat ≥40 at the due situation.
- S11 variants by the phase-4 first-half record: `0-3` Slump, `1-2`/`2-1` Mixed, `3-0` Hot streak. A creates `sell_star`; D's Star pick can also create it. The Star can refuse a sale (veto).
- S11 B has Owner→chair −5 in Slump; A has Cohesion −5 and Fan −3 in Hot streak; B has Star Brand +4 in Hot streak.
- S12 option B gains Fan −1 (correction to the source's garbled gain/cost line). Option A's warmest endorsement is hidden from the menu when Star→chair trust is below 35.

### D39.4 Linter rule for branches

- For options whose payoff depends on a hidden parameter, the gain/cost profile averages the branches with equal weights.
- The Revenue corner also includes OneOffCosts; a negative OneOffCosts (cash in) is a gain.

## D40. Phase 5 card pack (13 Dec 2026)

Source: *The Franchise: Phase 5 Cards (S13 to S15), v0.6*.

### D40.1 Flow, paths and playoffs

- Flow: S13, S14, S15, then pre-final playoff matches, poll 3, KPIs and couplings. One chair for all three.
- S13–S15 each have Contender (10+ wins), Bubble (8–9) and Out (7 or fewer) versions. Same options and tags; scenes/numbers change. Out versions ignore Strength because no matches remain.
- Playoff bracket: Contender → Qualifier 1 (68) → Final or Qualifier 2 (68) → Final (72); Bubble → Eliminator (62) → Qualifier 2 (68) → Final (72). Strength at resolution plus stage luck (−5..+5) reaches the opponent. The Final resolves after S16. Any loss is out.
- S13 Bubble multiplies all negative Cohesion effects by 1.5.
- New hidden parameters: Concealment Exposure (Low or High) and Demand Source (Sponsor, Board or Owner alone). Bench Quality and Young Potential are reused. Intel returns them.

### D40.2 S14 contract commitment and recusal

- At S14 the engine creates `disclose_24h` for the chair automatically. Options B and C break it; the breach is logged even if never discovered. Trust penalties only apply when the Sponsor finds out.
- If the Sponsor is the Phase 5 chair, the GM decides S14 only, logged. This is the only recusal.
- S14 claims are Coach and GM pre-decision actions, logged sharing_true/false/none.

### D40.3 S15 order variant and blame

- If Owner→GM trust is below 35 when S15 starts, S15 runs the order variant: options B and D are removed; A and C remain.
- The Owner may be consulted with a reason menu: Sponsor pressure, My own judgement, The board's pressure, I would rather not say. The Owner may bluff.
- An option tagged `blame_pushed` applies the usual −8 to the blamed role's trust (the "usual" blame cell, not plus −8 elsewhere).

## D41. Phase 6 card pack (13 Dec 2026)

Source: *The Franchise: Phase 6 Cards (S16 to S18), v0.7*. All 18 situations are now written.

### D41.1 Paths, Final and aftermath

- S16 has Final (reached Final) and Out (missed playoffs or lost in phase 5) versions. S17 has Champion, Runner-up and Out versions. S18 is one card for every path with the result in the scene.
- The Final resolves after S16: Strength + stage luck (−5..+5) reaches 72. Win = Champion (100); loss = Runner-up (80).
- Aftermath applies before S17: Champion Fan +8, Star Brand +4, New-Era +4, Sponsor Relationship +5, Cohesion +4, Media Heat −3; Runner-up Fan +2, Cohesion −2, Media Heat +2; Out none.
- New hidden parameter: Opponent Weakness (High or Low). Rival Desperation is reused at S16 Out. Intel returns it.

### D41.2 Star exit and promise ledger

- A reply tagged `star_exit` sets a flag. At S18, if the flag is set and the chair picks A, the Star chooses Stay or Leave as announced. Leave halves A's Star Brand and Fan gains and leaves Star→chair trust at 0.
- Promise codes in play: `owner_face_season`, `face_star_season`, `young_face_next`, `young_captain_next`, `face_star_two_seasons`, `sell_star`.
- At S18 a promise is checked against the maker's own action: the chair's pick if the maker is the chair, otherwise the maker's reply.
  - `face_*` are consistent with `keep_star`; `young_*` with `change_face`; `sell_star` with `sell_star`.
  - Broken if the maker as chair picks a contradicting option, or as non-chair replies "Oppose publicly" to the option that fulfils it.
  - Penalty: promisee→maker trust −12.

### D41.3 S16–S18 structure

- S16 Final: B's delayed payoff branches on Opponent Weakness (High +8, Low −4). Out: A/B/D options with sale/hold/split/delegate; A creates `sell_star` if none exists.
- S17 credit and blame: C has a sub-menu naming any role except the chair; Champion and Out modifiers as listed. `blame_pushed` tags apply the blame trust rule.
- S18: A/B/C/D as listed; the Star's exit choice and the promise ledger are resolved here. Delayed effects due after S18 land at end of S18, then final scorecard/KPIs/spectra.
- End of game: compute four-corner scorecard, final KPIs and all spectrum samples, then the facilitator can mark complete.

## D42. Outputs and spectrum scoring (13 Dec 2026)

Source: *The Franchise Outputs Spec, Debrief Deck and Individual Report, v0.8*.

### D42.1 Spectrum values

Each sample is in −1..+1; a person's position is the mean of their samples. A marker is drawn only with 3+ samples. Primary = the chair's decision; secondary = replies, add-ons, intel, consults, claims. Team view uses every sample. No colours, rankings or good/bad labels.

1. Probing: per situation, intel buys + consults before the decision: 0 → −1, 1 → 0, 2+ → +1.
2. Perspective: poll accuracy after the public-card baseline plus restate accuracy (chair): under 40% −1, 40–70% 0, over 70% +1.
3. Sharing: `sharing_true` +1, `sharing_none` −1, `sharing_false` off the spectrum and shown separately. Whisper-only routes count a pre-decision whisper as +1.
4. Commitments: kept +1, renegotiated openly 0, broken −1.
5. Confrontation: avoid/appease −1, third_party 0, direct/direct_private/group_direct +1; a `public_oppose` reply +1. Route label shown.
6. Dialogue: silent-window first initiator +1, later 0, none −1. A `dialogue_initiation` reply +1; available and not taken −1.
7. Risk: safe −1, hedge 0, bold +1. Delegate is not a risk sample. Idea picks: proven −1, new +1.
8. Ideas: proven pick −1, new pick +1; backing a new idea +1, declining −1.
9. Goal: chair pick tag role_first −1, team_first +1.
10. Quality vs quantity: breadth −1, depth +1, mixed/none 0; Spread −1, Focus +1.
11. Ego: ego_hold/ego_deflect −1; ego_yield/credit_shared +1; reversing on evidence +1; accepting overrule/blame +1.
12. Power: per chair situation, no consult or talk-first add-on −1, one 0, two+ +1; delegate shown separately and gives 0.

### D42.2 Report data contract

At game end the engine produces datasets from the log: spectra, scoreboard, turning_points (8 events with largest absolute total effect), reveal (agenda/fact/triggers + discovered), polls (answers, truth, baseline, confidence, restate accuracy), trust (start/end and largest moves), routes, commitments (status + found out), credit_blame, claims, ideas, optional expected_profile.

### D42.3 Deck and individual report

- Deck: 12 slides + 2 optional, generated in the facilitator's browser, PPTX via PptxGenJS; 16:9; neutral two-colour cricket look; no judgement colours; role names by default with per-slide real-name switch; facilitator review can hide/reorder/annotate and switch names before presenting.
- Individual report: one landscape page PDF via jsPDF or print; 12 spectra with dots, "not enough data" under 3; three moments in different spectra; two reflection prompts from the most distinct rows; footer; unlock after the group debrief; facilitator sees team aggregate only.
- Findings library v1: up to 6 findings by priority, with the listed conditions and neutral lines/questions.

## D43. Content Pack 1 (13 Dec 2026)

Source: *The Franchise Content Pack 1, Idea Menus, Reveal Texts and Agenda Tilts, v0.9*.

### D43.1 Idea slots

- Each phase shows one menu of 4 ideas (2 proven, 2 new). Each non-chair may send one idea to the chair per phase.
- The chair backs it (cost 1 bandwidth, max 2 per phase), declines it (pitcher's trust in chair −1), or defers it.
- A deferred idea returns once, in the next phase's menu for the same pitcher; deferred twice = declined.
- A backed idea applies effects through the normal pipeline. Proven = small sure gain, no cost. New = bigger gain with a side cost.
- When no matches remain (Out in phases 5 and 6), any Strength effect of an idea is ignored.
- The 24 idea texts/effects in section B are the content source.

### D43.2 Lifeline reveals

- Reveal wording is "The [Role] tells you:" + truthful role-voice text.
- 54 items: 18 agenda texts (reveal 1), 6 private facts (reveal 2), 24 role×trigger "what would make me back the other side" texts (reveal 3), 6 trust-order templates (reveal 4).
- Reveal 3 names the first active trigger in pool order. Reveal 4 fills the three highest trust cells; ties by role order Owner, GM, Coach, Star, Young, Sponsor.

### D43.3 Agenda tilts replace the clash matrix

- Each agenda has a tilt: −1 leans Star-central, 0 neutral, +1 Young/new-era.
- Owner A 0, B +1, C +1. GM A/B/C 0. Coach A −1, B +1, C 0. Star A −1, B +1, C +1. Young A 0, B +1, C 0. Sponsor A −1, B +1, C 0.
- The clash between two roles is the absolute tilt difference. A combination's score is the sum over the 15 role pairs.
- Compute all 729 combinations; tag the top third **Hot**, the rest **Standard**. This replaces the fixed ≤6/≥10 thresholds and the 135-weight matrix.

## D44. Content Pack reveals and handover fixes (16 Dec 2026)

Source: Content Pack 1 v0.9 section C and Builder Handover v0.11.

- **Reveal fields.** Each trust trigger carries a `tell` line, read by reveal 3 in pool order. Each role carries a `trustOrderTemplate` with `[A]`, `[B]`, `[C]` placeholders, filled from the live trust matrix. Every reveal text is prefixed with "The [Role] tells you:" so the client renders the role voice directly.
- **Outcome selection.** An option may pick outcome text by a state flag (`outcomeFlag`) as well as a meter band or hidden scenario. The S2 auction sets `auction_won` and `auction_overpaid`; A and C read `auction_won`, B reads `auction_overpaid`.
- **Participant reply gates.** The card projection applies the same `requiresTag`, `requiresOptionTag` and `requiresFlag` gates as resolution, then filters choices by `replyChoiceAvailable`. A participant never sees a reply that would fail on selection.
- **Handover v0.11 fixes.** S12 B includes Fan Sentiment -1; S3 C creates `young_captain_next`; S4 D uses the 60/45 Fitness thresholds; S1-S3 carry the authored outcome text by Cohesion band (S1, S3) or auction result (S2). The Facilitator Guide is reconciled with v0.10; the twist menu remains prose until encoded.
- **Branch averaging.** The linter checks gain and cost at effect level across branches and delegate choices, so a static four-corner net cannot hide the trade-off. The static dominance check still uses the averaged profile.

## D45. Stance menus, twists, findings and renderer data (16 Dec 2026)

Source: product-owner handoff, 16 Dec 2026.

- **Stance menus.** S1, S2 and S3 use the four authored stance lines supplied for each card. Consult is now available on all three; S1 and S2 keep no card-specific `consultMenus`, so the stance menu is the menu.
- **Twist menu.** T1–T8 are data in `content/system/twists.json`. Up to two per phase; never in S3 and never during the chair decision. T1/T2 move the console clock, T3/T4/T8 apply one meter bundle with no dial (so the spiral applies to negative ones), T5/T6 add pending luck, T7 returns a private note to the Owner. Every use logs `twist_used` with id, phase, situation and step. Pending luck stacks, clamps at ±2 for a league half and ±7 for a knockout result, then clears.
- **Findings library.** F1–F10 are data in `content/system/findings.json`, with the authored thresholds, priority order, maximum of six findings, and at most two of F1/F2 combined. The selector is `src/engine/findings.ts`. Spectrum positions use people with at least three mapped samples. F6's two silent-window lines and F8's `[pattern]` display text remain TODO; the engine returns the context and does not improvise prose.
- **Renderer spec.** Deck and individual-report geometry, type, palette and chart rules are recorded in `docs/render-spec.md`. Every value is a placeholder for the first renderer pass. The deck is 16:9, Arial, 28 pt titles, 18 pt body, with no red or green and native editable shapes.
- **Session review sheet.** `npm run preview` renders a local HTML facilitator review sheet from a bot run, using the authored cards and outcomes and the renderer palette. It is a review artifact, not the participant app.

## D46. Five product-owner decisions: tilts, S14, S15, S18 and tuning (16 Dec 2026)

Source: product-owner review, 16 Dec 2026. All five are approved.

### D46.1 Agenda tilts confirmed

- Each of the 18 agendas carries a tilt of −1 (Star-central), 0 (neutral) or +1 (new era), using the D43.3 table.
- Two roles clash by the absolute gap between their tilts; a combination's score is the sum over the 15 role pairs.
- All 729 combinations are scored and the top third (243) is tagged Hot; the rest are Standard.
- This is the product owner's judgement and is rechecked after the pilot. It remains the replacement for the fixed clash-matrix thresholds.

### D46.2 S14 breach rule

- At S14 entry the contract duty `disclose_24h` is created automatically for the chair, due at S18. When the Sponsor chairs, the GM decides and the duty is the GM's (D38 recusal).
- Partial disclosure and concealment break the duty, including when chosen through the option D delegate sub-menu. The breach is logged at once with `silent: true` and `foundOut: false`.
- No trust penalty and no 5 Profit-unit cost apply at breach time.
- If the concealment is exposed (high `concealmentExposure`), discovery marks the duty `foundOut: true` and applies the authored discovered trust deltas and the 5-unit one-off cost exactly once. If it is never exposed, the breach stays unseen and the F7 finding can surface it.

### D46.3 S15 order variant

- If the Owner's trust in the GM is below 35 when S15 is played, the demand becomes an order.
- "Push back directly" (B) and "Let the Coach decide" (D) disappear; only "Comply" (A) and "Negotiate a middle path" (C) remain.
- At 35 or above, B and D return. The gate applies to the base card and every path/agenda variant.

### D46.4 S18 "leave as announced"

- It is story only. Nobody leaves the game, and the Star keeps playing to the end.
- If the Star announced his exit at S16 and the chair picks "Retain the Star" (A), the Star chooses Stay or Leave as announced.
- Stay is option A as written.
- Leave halves A's gains with the remaining half rounded up: Star Brand +3 becomes +2, Fan Sentiment +2 becomes +1, and the Star-to-chair +4 becomes 0.
- The reply zeroes the trust A actually applied to Star→chair rather than adding a matching −4, so the net change is 0 even when the phase cap clipped A's gain.
- The option stays tagged `keep_star`.

### D46.5 Placeholder numbers and tuning

- The authored placeholder numbers are approved as starting values.
- Balance work may tune any effect by up to 25% on its own to hit the bot-balance targets. A larger change comes back to the product owner.
- Every autonomous tune is recorded in the commit message and the balance notes so the change can be reviewed.

## D47. Card gate follow-ups (16 Dec 2026)

Implements the authored card TODOs without changing approved numbers or prose.

- **S6 cost question.** `requiresOneOffCostsAbove` hides a reply choice unless `OneOffCosts` is above that value. The Owner's "Question the cost" reply appears only when the resolved option added a one-off cost (S6 B adds 2).
- **S10 Sponsor trust.** `conditionalTrust` on a reply applies its trust only when the recorded option took the named add-on. The Sponsor's `ask_scan` +1 applies only with `sponsor_first`; the choice itself stays available.
- **S12 delegate projection.** A participant card view filters options with `optionAvailable` and the same requirement gate as resolution (so S2 B is hidden below a purse of 32 as well as trust/flag gates such as S15 B/D), and carries a `delegateMenu` when the viewer is the delegate role, before the card is resolved. Its choices pass `delegateChoiceAvailable`, the same trust gate as resolution; bots filter delegate choices the same way. This keeps the Star's public endorsement hidden below 35 Star→chair trust.
- **S17 KPI insert.** `CardInsert.roleByHigherKpi` delivers the insert to whichever of the pair has the higher current role KPI, computed from live state with `roleKpi` (so `projectCard` now takes a context with roles and the system config). S17's stats insert uses `star` with `young` as the alternative, and the parenthetical meta text is removed to match the authored line. A tie goes to the primary role (Star), earlier in `ROLE_IDS`, matching the role-order tie break used by the trust-order reveals.

## D48. S13 lever lock (16 Dec 2026)

Implements the authored S13 Out consequence using the v1 on-notice rule: lock one named lever for one phase instead of removing a role.

- **State and authoring.** `GameState.leverLocks` stores each lock with id, role, lever key, display label, the single `lockedPhase`, and its source card/option (plus delegate choice when applicable). An option or delegate choice can carry `leverLocks: [{ role, lever, label }]`; the schema validates the field and the resolver schedules each lock for the phase after the card's phase.
- **S13 Out.** Option C "Put the Coach on notice, publicly" and option D's `coach_notice` Owner pick lock the Coach's `override_xi` lever for phase 6. The prior loose `coach_on_notice` flag is removed because the lock record carries the rule. Resolution logs one `lever_locked` event; the lock does not bind during the rest of phase 5 and expires after phase 6.
- **Guard and visibility.** `src/engine/levers.ts` exports `leverLockFor`, `leverAvailable` and `assertLeverAvailable` for any lever action to call. The lock is public: participant projections carry upcoming/active `public.leverLocks` and the affected holder sees it in `own.privateCard.leverLocks`; expired locks disappear. The facilitator projection already includes the full state.
- **Scope.** No authored card or action yet invokes the Coach's `override_xi` lever, so no meter effect is invented. The rule is encoded in state, event log, projection and a guard ready for the future lever action.
