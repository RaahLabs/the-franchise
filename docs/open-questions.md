# Open questions

Status: **Q1–Q8, L1–L3, L5 and L9 were answered by pitstop 3 (11 Dec 2026).** The binding record is D36 in [`decisions.md`](decisions.md). This file now lists only what is still genuinely open or unbuilt.

When an answer is agreed, record it in [`decisions.md`](decisions.md) and remove it from this list.

---

## 1. Content still to write

**S1–S3 and S8 mechanics are encoded. Prose and outcomes are not.**

- S1–S3 and the S8 `test_only` fixture are `status: "draft"` with TODO markers for outcome prose and any facilitator text not yet written.
- S1 option E has no final `logTags` value in the brief and no final `openQuestions` prose.
- S3's Owner/Coach visible-backing replies and Young's `written_timeline` reply need final labels and outcome text.
- S2's post-loss Young reply text and the S2/S3 outcome bands need a human pass.
- S4–S18 are not written. Do **not** create placeholder S4–S7 cards. The S8 card stays `testOnly` and is excluded from production decks.
- The final Star Fitness workload rule arrives with the S4 card. Meanwhile the engine uses −3 Fitness per league block.
- The Star's refusal is scheduled for S11/S16; those cards are not written yet.
- Promise content ids, the T1–T4 template texts and their due situations need a content sheet.
- Idea menus (about 24 ideas) and their proven/new effect text are not written.
- Surface variants, Out/Bubble versions of S13–S16 and the startup skin are not written.

## 2. L8. Poll baseline and numeric scenario intel

Still open. Section 6.6 says score = accuracy minus the accuracy a lazy guess from the public card would have scored, but the baseline rule is not written. `pollAccuracy` currently returns raw accuracy only.

The rival's 25/31 auction cap has no numeric band mapping for intel yet. Young Potential is sold as High/Medium and is already wired.

## 3. L10. Average Profit Index

Still open. The engine records `revenueHistory` at every phase close (after couplings) with both Revenue and Profit, but the scorecard still reports the Profit Index at the moment it is read. Is the intended figure the mean of the six phase-end snapshots, the mean across league blocks, or the final phase's value?

## 4. L4. Conflict tag

Still open. The score is the sum of a 15-pair `clash_matrix` with weights 0/1/2; Standard is 6 or less and Hot is 10 or more, with the gap still Standard. The matrix content and the exact pair ordering still need to come from the design lead.

## 5. L7. Wireframes and UI

The first wireframe draft is in [`wireframes.md`](wireframes.md), waiting for review. The participant app and facilitator console cannot be built until that review is done. The intended stack is a mobile-first PWA on Cloudflare Pages/Workers with D1 and short polling; reports are generated in the browser. All services must stay on free tiers.

## 6. Implementation pending (decisions are not open)

- Production whisper storage: encryption, the real backend, tombstone behaviour after 30 days, and who may read deleted-content metadata.
- Facilitator auth: hashed passphrase, six-character room code, one-time four-digit seat PIN, reconnect cookie, PIN reset and seat moves.
- Reports: the participant spectrum dots, team aggregate, PPTX/PDF output and the facilitator review step.

## 7. Implementation note: pool of active trust triggers

The batch config still chooses two active triggers per role. The lifeline reveal 3 reads the role's trigger pool in order and names the first active trigger. If the design changes the pool or the number of active triggers, update the batch and the reveal test together.
