# Open questions

Status: **Q1–Q8 were answered in principle on 12 Dec 2026** and are recorded in D34. The detailed numbers and menus are still coming, so cards that depend on them stay draft. The items below are the remaining specifics, followed by the later questions that are still open.

When an answer is agreed, record it in [`decisions.md`](decisions.md) and remove it from this list.

---

## F1. Restate and commitment details

**Decided (Q1):** invariant 7 stands. Restate is a closed flow: four stance lines, the chair guesses each person's stance, then everyone taps understood (Yes / Partly / No). Commitments come only from promise-tagged options or four templates.

**Still needed:**

- the four stance lines, and whether they are global or authored per restate card;
- whether stance picks are hidden from the chair until the guess, and whether the chair's guesses are public;
- what exactly the "understood" tap attaches to, and whether the chair also taps;
- the four commitment templates with their content ids, due situations and the options that carry the promise tag.

## F2. Sampling and markers

**Decided (Q2):** chair decisions are primary samples; replies, consults and intel buys are secondary. A person's marker is drawn only with three or more samples. v1 adds no extra cards.

**Still needed:**

- the schema tag that records a behaviour and a pole on an option, add-on or reply;
- whether one choice can carry more than one behaviour sample;
- whether primary and secondary samples count equally toward the three-sample threshold;
- how the marker is computed from the samples (mean position, median, or only the side of the spectrum), and how many dots are shown;
- how consults are recorded as actions, which waits on L3.

## F3. S1 numbers

**Decided (Q3):** option D gets a cost, a new Low-spend option E is added, and option C is retuned so it does not double-count the spend tier.

**Still needed:**

- D's new cost (corner and amount);
- E's label, effects, trust, spend level, S2 purse, replies and log tag;
- C's retuned Strength and effects, and all five S2 purses;
- confirmation that A, B, D and E do not also need retuning for the spend tier.

## F4. S2 top-up and walk-away

**Decided (Q4):** the chair may ask once for a top-up, only when the purse is under 32. A refusal locks B. Profit cost is 0.5 per top-up unit actually used. Walk-away depth is 0.15 × unspent purse Strength, rounded half away from zero.

**Implemented:** `src/engine/auction.ts` holds the purse gate, the walk-away formula and the 0.5-per-unit cost helper. The card and the purse state still wait for the rest.

**Still needed:**

- whether the top-up is still 6, and what happens to units that are topped up but not used;
- the mechanics of "actually used" (does the used amount depend on the final B price?);
- whether the request is a pre-decision before option choice or attached to B, and whether the Owner answers from a closed prompt;
- how the Profit cost is represented (a direct Profit Index adjustment, a Spend Index change, or another state field);
- whether the top-up purse counts as unspent for a walk-away, and whether a cap applies to the depth bonus.

## F5. S3 decline and free add-on

**Decided (Q5):** the Young player's decline is a reply. The free add-on from B counts as one of the two add-ons and still satisfies trust triggers.

**Still needed:**

- which options carry the decline reply, and whether the decline cancels the appointment or triggers a fallback;
- the exact meter and trust effects of declining;
- whether a declining Young player can also use another reply (timeline, leak) in the same card;
- whether the free add-on is chosen from the existing list and when it is chosen;
- whether the Star's retirement refusal exists in v1 at all.

## F6. Effect pipeline details

**Decided (Q6):** the proposed order is confirmed, with three changes: the spend tier is a one-off setup effect, the dial applies before the spiral, and the automatic +8 Media Heat per public clash is removed.

**Still needed:**

- which dial this is (the proposed bandwidth / quality-versus-quantity dial?) and its exact meter effect;
- when the spend tier is applied (at S1 resolution, before or after the option effects) and how the one-off guard is stored;
- confirmation that half-away-from-zero rounding applies everywhere, including the depth bonus and trophy miss;
- confirmation that delayed effects re-check the spiral when they land;
- confirmation that phase-end couplings still run through the spiral, which overlaps with L9.

## F7. Bracket and trophy mapping

**Decided (Q7):** S1 B lands after three situations. Opponents are 62 (Eliminator), 68 (both Qualifiers) and 72 (Final). Trophy scores are 100, 80, 65, 60 and 55; a missed playoff is 40 minus 4 per missing win, floor 20.

**Implemented:** `missedPlayoffScore` is live in the scorecard and the phase-4 close. `playKnockouts` implements the working bracket above, consumes scripted luck in match order and returns a typed exit, but it is not yet wired into phase close. The S1 delay of three situations is supported and tested.

**Still needed:**

- whether S1 B's delayed payoff requires that the S2 auction was won;
- confirmation that the implemented bracket shape is the intended one;
- whether knockout checks resolve at phase-5 close after S15 or at S16;
- which exit maps to 65, 60 and 55;
- what "missing win" is measured against (the 8-win playoff cut?) and whether the floor applies to every miss.

## F8. Lifeline rewards and texts

**Decided (Q8):** rewards are typed: auto top-up, +2 bandwidth, two free intel, and trust or meter boosts. Reveal 4 is computed from the live trust matrix. The content set is 48 written texts plus 6 templates, not 72.

**Still needed:**

- which role gets which reward and the exact numbers (including whether the earner gets both the reveal and the reward);
- when the reward is applied and whether it can be saved;
- the breakdown of the 48 written texts and the 6 templates (which reveal is written per role/agenda and which is templated);
- whether reveal 4 shows names only, as implemented, or also values.

---

# Later questions

## L1. Whisper retention

**Decided:** the event log keeps metadata only. Content sits in a separate store and is deleted after 30 days. `whisper_sent` now carries id, from, to, phase, situation and length, never text.

**Implemented:** `src/session/whisper-store.ts` is the separate content store, with injected time and a default 30-day retention. **Still needed:** encryption and the production storage backend, who can read deleted-content metadata, and how replay and state hashes treat content that has expired.

## L2. Derived trust values

**Decided:** Owner Patience is the Owner→GM trust cell. Coach Authority is the mean of the five incoming Coach cells. This matches the implementation.

## L3. Action taxonomy and turn order

**Decided:** action costs and turn order are defined. **Still needed:** the detailed table to encode the reducer.

## L4. Conflict tag

**Decided:** the tag is scored from a clash matrix. **Still needed:** the matrix and the score thresholds for standard/hot.

## L5. Facilitator auth and player reconnect

**Decided:** a facilitator passphrase plus a 4-digit seat PIN per participant. **Still needed:** PIN distribution, reconnect and expiry behaviour, and facilitator session rules.

## L6. Content still to write

**Decided:** TODO markers in draft cards are fine, and the synthetic S8 test fixture is fine.

## L7. Wireframes

First draft is in [`wireframes.md`](wireframes.md), waiting for review.

## L8. Poll baseline and numeric scenario intel

Still open. Section 6.6 says score = accuracy minus the accuracy a lazy guess from the public card would have scored, but the baseline rule is not written. `pollAccuracy` currently returns raw accuracy only. Numeric scenario intel for the rival's 25/31 cap also has no band mapping.

## L9. Phase-end coupling details

Partly answered by Q6 (no automatic +8 Media Heat). Still to confirm: "per block" means phases 2–4 only, coupling drops run through the spiral, and expectation is `round(matches × (0.25 + 0.5 × Strength/100))` with ±3 Fan Sentiment.

## L10. Average Profit Index

Still open. The engine records `revenueHistory` at every phase close (after couplings) with both Revenue and Profit, but the scorecard still reports the Profit Index at the moment it is read. Is the intended figure the mean of the six phase-end snapshots, the mean across league blocks, or the final phase's value?
