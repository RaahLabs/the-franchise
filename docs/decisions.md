# Decisions

Decisions made while building. Anything marked **Provisional** is implemented but waiting on an answer in [`open-questions.md`](open-questions.md).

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
