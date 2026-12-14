# Open questions

Status: **Q1–Q8, L1–L3, L5 and L9 were answered by pitstop 3 (11 Dec 2026).** The binding record is D36 in [`decisions.md`](decisions.md), with D38–D43 covering the Phase 3–6 packs, Content Pack 1 and the Outputs Spec. This file lists only what is still genuinely open or unbuilt.

When an answer is agreed, record it in [`decisions.md`](decisions.md) and remove it from this list.

---

## 1. Content still to write

**S1–S3 and S8 mechanics are encoded. Prose and outcomes are not.**

- S1–S3 and the S8 `test_only` fixture are `status: "draft"` with TODO markers for outcome prose and any facilitator text not yet written.
- S1 option E has no final `logTags` value in the brief and no final `openQuestions` prose.
- S3's Owner/Coach visible-backing replies and Young's `written_timeline` reply need final labels and outcome text.
- S2's post-loss Young reply text and the S2/S3 outcome bands need a human pass.
- S4–S18 are not written. The Phase 3–6 source packs are not in the repository, so authoring waits for the source files. Do **not** create placeholder S4–S7 cards. The S8 card stays `testOnly` and is excluded from production decks until it is replaced.
- The Star's refusal is scheduled for S11/S16; those cards are not written yet.
- The 24 idea texts/effects in Content Pack 1 §B are not yet in `content/ideas/menus.json`; the file currently carries TODO labels and empty effects.
- Surface variants, Out/Bubble versions of S13–S16 and the startup skin are not written.
- The findings library and individual-report reflection prompts need the Outputs Spec text; the report data contract is implemented, but no prompt prose is invented.
- The facilitator guide (contract script, de-roling script, observation sheet) has a draft in [`facilitator-guide.md`](facilitator-guide.md), awaiting design-lead review.

## 2. L8. Poll baseline

Still open. Section 6.6 says score = accuracy minus the accuracy a lazy guess from the public card would have scored, but the baseline rule is not written. `pollAccuracy` currently returns raw accuracy only and the report exposes `baseline: null`.

Numeric scenario intel is now wired for all batch scenario keys, including Rival Auction Cap and the Phase 4–6 parameters. The remaining open item is the poll baseline, not the intel mapping.

## 3. L10. Average Profit Index

Still open. The engine records `revenueHistory` at every phase close (after couplings) with both Revenue and Profit, but the scorecard still reports the Profit Index at the moment it is read. Is the intended figure the mean of the six phase-end snapshots, the mean across league blocks, or the final phase's value?

## 4. L7. Wireframes and UI

The first wireframe draft is in [`wireframes.md`](wireframes.md), waiting for review. The participant app and facilitator console cannot be built until that review is done. The intended stack is a mobile-first PWA on Cloudflare Pages/Workers with D1 and short polling; reports are generated in the browser. All services must stay on free tiers.

## 5. Implementation pending (decisions are not open)

- Production whisper storage: encryption, the real backend, tombstone behaviour after 30 days, and who may read deleted-content metadata.
- Facilitator auth: hashed passphrase, six-character room code, one-time four-digit seat PIN, reconnect cookie, PIN reset and seat moves.
- Reports: the participant spectrum dots and team aggregate are derived in `src/engine/report.ts`; the PPTX/PDF renderers, facilitator review screen and debrief unlock remain browser work.
- Facilitator guide: draft contract script, de-roling script and observation sheet are in [`facilitator-guide.md`](facilitator-guide.md); review and pilot wording remain.
- Agenda tilts follow D43 and are implemented in `src/engine/conflict.ts`; product-owner confirmation is still expected before content freeze.

## 6. Implementation note: pool of active trust triggers

The batch config still chooses two active triggers per role. The lifeline reveal 3 reads the role's trigger pool in order and names the first active trigger. If the design changes the pool or the number of active triggers, update the batch and the reveal test together.
