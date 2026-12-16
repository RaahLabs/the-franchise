# Card authoring

Cards live in `content/cards/S<n>.json`. The template is [`content/templates/card.template.json`](../content/templates/card.template.json). The schema is [`content/schema/card.schema.json`](../content/schema/card.schema.json).

Do not freeze a card while an answer in [`open-questions.md`](open-questions.md) can change it. Use `"status": "draft"` until the prose, effects and open questions are cleared.

## 1. Field guide

| Field | Meaning |
|---|---|
| `id` | `S1` to `S18`. The phase is derived from the number: S1–S3 phase 1, S4–S6 phase 2, and so on. The linter checks this. |
| `phase` | 1–6. Must match the id. |
| `title` | Short card title. |
| `status` | `draft`, `reviewed` or `frozen`. Frozen cards should have outcome text for every option. |
| `targets` | Behaviour IDs sampled by this card. See section 3 of the brief: `probing`, `perspective_taking`, `sharing`, `commitments`, `confrontation`, `dialogue`, `risk`, `ideas`, `goal`, `quality_vs_quantity`, `ego`, `power`. |
| `selectWhen` | Variant selection. The exact expression language is pending; leave `{}` for the base variant. |
| `timeBoxMin` | Target minutes. |
| `scene` | Public text. Every number a decision needs must be printed here or in an insert. No effect numbers. |
| `inserts` | Private text per role. Write one where the wording needs it; omit roles with nothing private to say. |
| `restateStep` | True only on S3, S8, S12, S18. |
| `options` | At least two. The chair picks one. |
| `addons` | Optional paid extras. `cost` is bandwidth. `satisfies` maps to trust triggers. |
| `replies` | Per-role reactions to a chosen option. Choices are closed. |
| `outcomes` | Prose per option, keyed by the band of `outcomeMeter`. |
| `logTags` | Behaviour tags for the event log. Never shown to players. |
| `facilitator` | What to watch and what to ask in the debrief. |
| `openQuestions` | Unresolved content or rule questions. Remove when answered. |

## 2. Option rules

- Every option needs a gain and a cost on at least two of the four corners. The linter enforces this.
- No dominant option. The linter flags static dominance; the bot simulator is the real test.
- Labels are qualitative. Players never see `effects` numbers; they see the scene, their insert, and the bandwidth cost.
- `effects` are integers. Small ±2–4, medium ±5–8, large ±10–15. Replies ±1–5.
- `trust` entries name the role whose trust moves. Use `"chair"` when the target is whoever holds the chair.
- `satisfies` entries must be real trigger IDs from `content/roles/`.
- `delayed` effects need an exact `after` count. Do not write "2 to 3" (pending Q7).
- `requires` is for option gating (purse, flags, seat). The gating language is pending L3.
- `leverLocks` on an option or delegate choice locks `{ role, lever, label }` for the phase after the card's phase; `leverAvailable` guards use. S13 Out's `coach_notice` choices lock the Coach's `override_xi` lever for phase 6.

## 3. Four-corner mapping used by the linter

- **Trophy:** `team_strength`.
- **Revenue:** `star_brand`, `new_era_brand`, `fan_sentiment`, `sponsor_relationship`, minus `media_heat`.
- **Runway:** `new_era_brand`, `young_selection_odds`, `cohesion`.
- **People:** trust deltas.

Delayed effects count toward the option's profile. The mapping is a lint heuristic; it is not the scoring formula.

## 4. Content quality checklist

- Readable in 90 seconds on a phone.
- No cricket or business knowledge required; all numbers are on the card.
- Every option has a real trade-off, not a correct answer.
- The private insert adds new information, never a restatement of the public KPI.
- The agenda is not obvious from the public card.
- All surface variants of a slot keep the same behaviour tags and decision structure.
- Wording is role-agnostic where the chair is meant: use "the chair", "the captain".
- No good/bad colouring, no grades, no "right answer" language.

## 5. Workflow

1. Copy the template to `content/cards/S<n>.json`.
2. Fill the mechanics first, then the prose.
3. Run `npm run validate` and `npm run lint:content`.
4. Fix or record every linter error. Warnings need a note.
5. Mark `status: "reviewed"` after a human review; `frozen` only when the prose and effects are final.
6. Run `npm run check` before committing.

## 6. Pending before freezing

- Q1: restate and commitment text.
- Q2: sampling unit.
- Q3: S1 balance.
- Q4: S2 top-up amount, usage and card wiring (the purse gate, walk-away formula and cost helper are implemented).
- Q5: S3 levers and free add-on.
- Q6: effect pipeline order and rounding.
- Q7: S1 B's auction condition, knockout timing and the exit-to-trophy mapping (the exact delay, missed-playoff formula and bracket path are implemented).
- Q8: lifeline rewards and reveals.

Record answers in [`decisions.md`](decisions.md), then update this guide.
