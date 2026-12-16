# The Franchise: Builder Handover Index and Content Gap Fill, v0.11

New document, 13 Dec 2026. One index for everything built so far: which documents exist, which wins when two disagree, the fixes to apply, a sprint plan, the approvals still pending, and the outcome text for S1 to S3 that was missing. Earlier documents are not edited.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a decision waiting for the product owner; **\[Placeholder\]** a number to tune by simulation.

## A. The documents, in the order to read them

1. **Design Brief for Build.** The base: vision, roles, 12 behaviours, game structure, state model, mechanics, card template and cards S1 to S3 and S8, outputs, tech plan. The Claude doc also holds section 13, the builder rulings. The downloaded file the-franchise-design-brief-v0.2.md does not include section 13, so give DeepSeek the doc's Markdown export, not the file.
2. **Phase 2 Cards S4 to S6 (v0.3).** Includes the league-halves rule, the Star Fitness workload rule (later corrected), Bench Quality, promise tags and the goal tag.
3. **Phase 3 Cards S7 to S9 (v0.4).** Includes S8 in full, Leak Source, Sponsor Flexibility, the Owner's private promise, the captain swap and the exit-notice variant.
4. **Phase 4 Cards S10 to S12 (v0.5).** Includes the Star Fitness correction, claim actions, Injury Severity, Rival Desperation and the sale in principle.
5. **Phase 5 Cards S13 to S15 (v0.6).** Includes the playoff bracket, the Out versions, the contract commitment at S14 and the S15 order variant.
6. **Phase 6 Cards S16 to S18 (v0.7).** Includes the Final and its aftermath effects, the star\_exit flag, credit and blame, and the S18 promise ledger.
7. **Outputs Spec (v0.8).** Spectrum scoring, the report data contract, the 12-slide deck, the individual report and the findings library.
8. **Content Pack 1 (v0.9).** The 24 idea menus, the 54 lifeline reveal items and the agenda tilts.
9. **Facilitator Guide (v0.10).** Scripts, setup, the twist menu T1 to T8 and the observation sheet. The twist menu is the only engine-relevant part.
10. **This document (v0.11).**

## B. Precedence and the cumulative changes **\[Ruling\]**

Later documents win over earlier ones for the items they name. The base is the brief plus section 13. Each supplement says what it replaces. The changes that matter most:

- **League results:** the per-block formula in 5.4 is replaced by halves with a running total (Phase 2 doc, A1).
- **Star Fitness:** the interim rule in 13.6 and the Phase 2 rule are replaced by the Phase 4 doc, A1: start 75, 62 or 50 per batch; per block Full -6, Managed -3, Rested +2; below 45 at phase end gives Strength -6; S4 option D picks Full at 60 or more, Managed at 45 to 59, Rested below 45; at S10 the Star is injured if Fitness is 50 or below, otherwise the Young player.
- **Media Heat:** the '+8 per public clash' rule in 5.2 is removed (13.6). Media Heat comes only from explicit card numbers.
- **Intel:** always returns the true value and is coarse on purpose; no randomness.
- **Lifelines:** typed rewards (13.8); the reveal count is 48 texts plus 6 templates, not 72 (Content Pack, section C).
- **Restate step and commitments:** closed menus (13.1).
- **Clash matrix:** replaced by agenda tilts and a hot or standard tag by terciles (Content Pack, section D).
- **S1:** retuned, with option E added (13.3).
- **S8:** the brief's draft is replaced by the full card in the Phase 3 doc.
- **Outputs:** section 8 of the brief is replaced by the Outputs Spec.
- **Corner map for the linter:** Revenue also includes OneOffCosts (a negative cost is a gain). Options with hidden-parameter branches are checked on the average of the branches.

## C. Known fixes to apply while building

1. **S12 option B:** add Fan -1 (the Phase 4 doc says so in its notes; its gain-and-cost line is garbled).
2. **S3 option C** creates promise:young\_captain\_next (the brief calls it 'the promise'; the Phase 6 doc names it).
3. **S4 option D** uses the new Fitness thresholds (60 and 45), not 60 and 40.
4. Any card that still says 'captain injured at S10' means the Young player (Phase 4 doc, A2).
5. If two numbers for the same item disagree, the later document wins; if you cannot tell, list the question instead of guessing.

## D. Suggested sprint plan

Feed DeepSeek the whole set each time, plus the sprint task.

- **Sprint 1 (M0), the engine.** The data schema (brief 7.2 plus every added field: stance menus, add-on tags, promise codes, route tags, serves lists, claim actions, hidden parameters, path versions, trust gating). The effect pipeline (13.6). Trust and derived values. Delays and the league halves. The playoff bracket and Trophy scores. The batch config and seed. The append-only event log and replay. A command-line bot simulator. **Done when:** S1 to S3 and S8 run deterministically from a batch config, the log replays identically, and one bot run prints the four-corner scorecard.
- **Sprint 2, content and balance.** Load all 18 cards (all path versions), the idea menus, reveal items and tilts from data. The promise ledger, lifelines, polls, ideas and claim actions. The content linter (gain and cost on at least 2 corners, branch averages). Full-season bot runs with the strategies in the brief (always-star, always-young, appease-everyone, random, and so on). **Done when:** a full season runs for every path and no strategy tops all four corners.
- **Sprint 3, apps.** Wireframes first, shared for review; then the participant app, the facilitator console (pause, extend, skip, twist menu, live whisper viewer, notes box), the room code, seat PIN and facilitator passphrase, short polling. Cricket-match look and feel.
- **Sprint 4, outputs.** Spectrum scoring, the report data contract, the deck (PptxGenJS), the individual PDF, the findings library. Snapshot tests from a fixed log.
- **Sprint 5, pilot prep.** Privacy notices on the join screen, whisper retention and deletion, accessibility checks, and one full dry run with a real team.

## E. Approvals still pending **\[Proposed\]**

These were built as written and are waiting for the product owner. Reply 'approve all' to mark them Agreed in the next index, or name any to change.

- Bandwidth dial (Spread or Focus) and the 'on notice' rule instead of removing roles.
- The 24 idea menus and their effects; the defer rule.
- Whispers kept 30 days and deleted; facilitator passphrase and seat PINs.
- S1 retuned with option E; the S2 top-up cost; the S3 decline effects.
- Typed lifeline rewards.
- S4 option D, the S5 ego add-ons, the S6 promise add-ons.
- The S8 gain-and-cost fixes.
- The Star Fitness numbers; the S11 sale in principle; the S12 trust gating.
- The S14 contract-breach rule and the S15 order variant.
- The Final aftermath numbers and the S18 promise-consistency rule.
- Outputs: the individual report layout, the findings library, the whisper proxy for the Sharing spectrum.
- Agenda tilts and the terciles.
- The facilitator guide: the twist menu T1 to T8 and the practice of reading whispers only for understanding.

## F. Content gap fill: outcome text for S1 to S3

These replace the TODO stubs. The text is shown to everyone after the effects resolve.

**S1, The Purse** (by Cohesion band: Low, Mid, High)

- A, Star-heavy: Low: the Star's contract eats the budget and the squad feels it. Mid: a familiar, star-led squad; the Young player waits. High: the squad likes the stability and the Young player nods and trains harder.
- B, Back the youngster: Low: a bold bet and a nervous room. Mid: the camp splits on the kid and the Coach shrugs. High: the squad warms to the new face.
- C, Build depth: Low: more bodies and no spark. Mid: a deeper squad and a quieter mood. High: everyone feels part of something.
- D, Split: Low: a bit of everything and enough of nothing. Mid: a cautious squad that pleases nobody. High: a balanced squad and an easy mood.
- E, Lean season: Low: a thin squad and an angry Coach. Mid: the Owner smiles while the staff counts the cost. High: the squad accepts the squeeze and trains harder.

**S2, Auction Day** (by result)

- A, cap 26: rival Low: you win him at 26 and the room hums. Rival High: the bidding runs past 26 and he goes to the rival.
- B, cap 32: rival Low: he is yours at 26 and the Sponsor's tip paid off. Rival High: he is yours at 32, six over his value, and the Owner winces.
- C, walk away: you hold your money for depth and the Young player asks what the plan is.

**S3, The Armband** (by Cohesion band: Low, Mid, High)

- A, name him now: Low: the announcement lands like a coup. Mid: the news breaks cleanly and splits the room. High: the squad takes it as the start of something new.
- B, name him at the launch: Low: the wait gives the rumours time to spread. Mid: a planned reveal and the room is ready. High: the reveal is a celebration.
- C, the Star stays, the Young player is promised next year: Low: the promise sounds hollow to the Young player. Mid: a steady season ahead and a promise on file. High: the squad believes the plan.
- D, co-captains: Low: two captains and no leader. Mid: a workable split with each player watching the other. High: the squad likes the shared load.

## G. What remains

- The startup-skin versions of all content (version 2).
- The participant pre-read as a formatted handout.
- Outcome text and replies for any cards that still have short sets: stub with TODO markers.
- A validation plan before any hiring-style use. No hiring claims until then.
