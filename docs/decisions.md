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

`projectCard(state, card, viewer)` is the only card shape a participant client should receive:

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
