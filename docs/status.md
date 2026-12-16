# Build status

Last verified: 16 Dec 2026.

## What is complete

- **Rules engine (M0):** deterministic state, seeded RNG, append-only event log, replay hashes, hidden-information projection, bandwidth, whispers (metadata-only in the log), intel, polls, delayed effects, phase close/advance, league halves, playoff bracket, trophy and revenue scores, role KPIs, trust caps and derived values.
- **Content:** all 18 situations S1–S18 are authored and load from `content/cards` with no test-only fixtures. Phase 2–6 packs are encoded, including path/finalist/record/injury/captain/agenda variants, S9 escalation, S10 injury target, S14 disclosure promise and GM recusal, S15 order variant, S16 Final, S17 credit/blame and S18 promise ledger.
- **Content Pack 1:** the 24 idea menus are in `content/ideas/menus.json`; the 18 agendas, 6 private facts, 24 trigger lines and 6 trust-order templates are encoded in `content/roles`; agenda tilts replace the clash matrix and mark 243 of 729 combinations Hot.
- **Actions:** idea pitch/back/decline/defer, claims, consults with target menus, targeted options, delegate sub-menus, conditional effects, negative and delayed one-off costs, promise `toFallback` and `createIfMissing`.
- **Tooling:** card linter with branch averaging, bot simulator, balance sweep with replay verification, content validator, demo and replay CLIs.
- **Outputs data:** the report dataset covers the twelve spectra, team view, scoreboard, turning points, reveal, polls, routes, commitments, claims and ideas. Renderers and the findings library are still outstanding.
- **Facilitator guide:** reconciled with the authored v0.10; the twist menu remains prose until it is encoded.

## Verified

```
npm run check                    238 tests pass
npm run validate                 18 cards, 6 roles, sample batch valid
npm run lint:content             warnings only (possible dominance)
npm run sim                      18/18 situations, replay OK
npm run balance -- --runs 5 --verify
                                 20/20 runs replay-verified; no strategy
                                 tops all four corners
```

## Pending review

The following were built as written and await the product owner (v0.11 section E): bandwidth dial and on-notice rule, idea menus and defer rule, whisper retention/PINs, S1 option E and S2 top-up cost, S3 decline effects, typed lifeline rewards, S4 option D, S5/S6 add-ons, S8 gain-and-cost fixes, Star Fitness numbers and S11–S12 rules, S14 breach rule and S15 order variant, Final aftermath and S18 ledger, report layout and findings library, agenda tilts and terciles, facilitator twist menu.

Also pending:

- confirmation of the S18 "leave as announced" gain-halving interpretation;
- the S14 breach rule and the S15 order variant;
- the exact findings-library text and priority conditions;
- individual-report reflection prompts and startup-skin content;
- the S1/S2 consult stance menus before consult is enabled there.

## Not built yet

- Facilitator console: pause/extend/skip, twist menu data, live whisper viewer, notes box.
- Participant web app, room code, seat PINs and facilitator passphrase.
- PPTX/PDF renderers and the browser debrief deck.
- Production whisper tombstone service and D1 persistence.
- Participant pre-read handout and startup-skin versions.
- Pilot Plan v0.12 is reviewed; the post-session survey, research export and per-spectrum quality report are not built.

## Source precedence

Later packs override earlier text for the items they name. The key corrections are Star Fitness start 75/62/50 and load Full −6 / Managed −3 / Rested +2; injury at Fitness 50 or below; Media Heat from explicit card numbers only; the clash matrix replaced by agenda tilts. See [`decisions.md`](decisions.md) D36–D43.
