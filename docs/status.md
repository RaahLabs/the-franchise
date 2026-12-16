# Build status

Last verified: 16 Dec 2026.

## What is complete

- **Rules engine (M0):** deterministic state, seeded RNG, append-only event log, replay hashes, hidden-information projection, bandwidth, whispers (metadata-only in the log), intel, polls, delayed effects, phase close/advance, league halves, playoff bracket, trophy and revenue scores, role KPIs, trust caps and derived values.
- **Content:** all 18 situations S1–S18 are authored and load from `content/cards` with no test-only fixtures. Phase 2–6 packs are encoded, including path/finalist/record/injury/captain/agenda variants, S9 escalation, S10 injury target, S14 disclosure promise and GM recusal, S15 order variant, S16 Final, S17 credit/blame and S18 promise ledger. S1–S3 carry the authored stance menus.
- **Content Pack 1:** the 24 idea menus are in `content/ideas/menus.json`; the 18 agendas, 6 private facts, 24 trigger lines and 6 trust-order templates are encoded in `content/roles`; agenda tilts replace the clash matrix and mark 243 of 729 combinations Hot.
- **Actions:** idea pitch/back/decline/defer, claims, consults with target menus, targeted options, delegate sub-menus, conditional effects, negative and delayed one-off costs, promise `toFallback` and `createIfMissing`.
- **Card gates:** participant card views filter unavailable options, reply choices and delegate menus with the resolution gates; S6 hides the cost question until a one-off cost exists, S10 gates the Sponsor's ask-scan trust on the add-on, S12 hides the public endorsement below 35 trust, and S17 delivers the stats insert only to the higher-KPI role.
- **Lever locks:** S13 Out's "put the Coach on notice" choices (C and D's `coach_notice`) lock the Coach's `override_xi` lever for the next phase; the lock is logged as `lever_locked`, guarded by `leverAvailable`, and exposed in projections.
- **Tooling:** card linter with branch averaging, bot simulator, balance sweep with replay verification, content validator, demo and replay CLIs, and a local HTML session review sheet (`npm run preview`).
- **Outputs data:** the report dataset covers the twelve spectra, team view, scoreboard, turning points, reveal, polls, routes, commitments, claims, ideas and findings. The findings library is data plus a selector; the PPTX/PDF renderers are still outstanding.
- **Facilitator guide:** reconciled with the authored v0.10; the twist menu is encoded as data and engine rules.

## Verified

```
npm run check                    280 tests pass
npm run validate                 18 cards, 6 roles, 8 twists, 10 findings
npm run lint:content             warnings only (possible dominance)
npm run sim                      18/18 situations, replay OK
npm run preview                  writes runs/preview.html
npm run balance -- --runs 5 --verify
                                 20/20 runs replay-verified; no strategy
                                 tops all four corners
```

Latest replay: `318 events · state d7abd807e4eb · log 2b3510bad1f7`.

## Pending review

The product owner approved agenda tilts and terciles, the S14 breach rule, the S15 order variant, S18 "leave as announced" and the placeholder-tuning policy (D46).

Still awaiting review (v0.11 section E): bandwidth dial and on-notice rule, idea menus and defer rule, whisper retention/PINs, S1 option E and S2 top-up cost, S3 decline effects, typed lifeline rewards, S4 option D, S5/S6 add-ons, S8 gain-and-cost fixes, Star Fitness numbers and S11–S12 rules, Final aftermath and S18 ledger, report layout.

Also pending:

- F6's two silent-window lines and F8's `[pattern]` display text;
- individual-report reflection prompts and startup-skin content.

## Not built yet

- Hosted deployment. The repository has no git remote and nothing is deployed; `npm run preview` writes a local HTML review sheet.
- Facilitator console: pause/extend/skip controls, twist buttons, live whisper viewer, notes box.
- Participant web app, room code, seat PINs and facilitator passphrase.
- PPTX/PDF renderers and the browser debrief deck; the geometry and palette are recorded in [`render-spec.md`](render-spec.md).
- Production whisper tombstone service and D1 persistence.
- Participant pre-read handout and startup-skin versions.
- Pilot Plan v0.12 is reviewed; the post-session survey, research export and per-spectrum quality report are not built.

## Source precedence

Later packs override earlier text for the items they name. The key corrections are Star Fitness start 75/62/50 and load Full −6 / Managed −3 / Rested +2; injury at Fitness 50 or below; Media Heat from explicit card numbers only; the clash matrix replaced by agenda tilts. See [`decisions.md`](decisions.md) D36–D46.
