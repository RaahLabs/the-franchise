# Open questions

Status: **Q1–Q8, L1–L3, L5 and L9 were answered by pitstop 3 (11 Dec 2026).** The binding record is D36 in [`decisions.md`](decisions.md), with D38–D43 covering the Phase 3–6 packs, Content Pack 1 and the Outputs Spec. This file lists only what is still genuinely open or unbuilt.

When an answer is agreed, record it in [`decisions.md`](decisions.md) and remove it from this list.

---

## 1. Content still to write

**All 18 cards, the 24 ideas and the 54 lifeline reveal items are encoded.**

The remaining prose gaps are small and marked with TODO in the card files:

- S1 and S2 have no card-specific stance menu, so the generic consult action is unavailable there; S3 has a restate step but no authored stance menu. Do not invent lines without design review.
- S2's post-loss Young reply is still a TODO.
- S3's reply/sampling tags need a final pass; S1 option E still carries open design notes.
- The findings library and individual-report reflection prompts need the Outputs Spec text; the report data contract is implemented, but no prompt prose is invented.
- The startup-skin versions and the participant pre-read handout are not written.
- The facilitator guide is reconciled with v0.10 in [`facilitator-guide.md`](facilitator-guide.md); the twist menu still needs encoding as data.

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
- Facilitator guide: reconciled with v0.10 in [`facilitator-guide.md`](facilitator-guide.md); pilot wording and the twist data remain.
- Agenda tilts follow D43 and are implemented in `src/engine/conflict.ts`; product-owner confirmation is still expected before content freeze.

## 6. Implementation note: pool of active trust triggers

The batch config still chooses two active triggers per role. The lifeline reveal 3 reads the role's trigger pool in order and names the first active trigger. If the design changes the pool or the number of active triggers, update the batch and the reveal test together.
