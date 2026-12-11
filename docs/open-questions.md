# Open questions

Status: **these block card content and the full effect pipeline.** The engine primitives, roles, schema, loader, state model, scorecards and linter are already built around the answers below.

When an answer is agreed, record it in [`decisions.md`](decisions.md) and remove it from this list.

---

## Q1. Free text vs invariant 7

**Sections:** 0 (invariant 7), 6.4 (commitment ledger), 6.7 (restate step).

Invariant 7 says the only free text in the game is whispers. The restate step says each non-chair player "writes a one-line view"; the commitment ledger implies a player records a promise.

**Needed:** are restate lines and commitments chosen from closed menus, or is invariant 7 amended to allow these two written inputs? If they are written, what is logged, what is retained, and are they ever analysed?

**Current implementation:** the commitment ledger stores a `contentId`, not text (see D21). Restate input is not built. This keeps invariant 7 intact until the answer arrives.

**Answer:**

---

## Q2. Behaviour sampling

**Sections:** 3 (sampling rules), 3.1, 3.7, 4.2.

Section 3 says every behaviour is sampled at least three times per person. Probing is on one card per phase (S2, S4, S9, S11, S15, S16) and risk on one card per phase (S1, S5, S9, S10, S13, S16). Each person chairs exactly one phase, so that is one probing sample and one risk sample per person unless multiple decisions inside a card count separately.

**Needed:** define the sampling unit. Does each option, add-on, reply, intel purchase or consult count as a sample? Or do we add more probing/risk cards per phase? This changes content volume and the individual report.

**Answer:**

---

## Q3. S1 balance and spend levels

**Sections:** 5.5, 7.1 (card quality rules), 7.3 S1.

Two issues:

1. S1 option D (Split) has Strength +2 and New-Era +2 with no cost, which breaks "every option has a gain and a cost on at least two of the four corners". It also looks like the safest pick.
2. S1 never uses Low spend (A/B/D are Mid, C is High), so the Low spend row (30 index, -6 starting Strength) is unused in v1.

**Needed:** do I tune option D and add a Low-spend option, or encode as written and let the content linter flag it? The linter currently flags D as `no-cost`.

**Answer:**

---

## Q4. S2 top-up and walk-away

**Sections:** 2.1 (Owner lever), 7.3 S2.

The Owner can top up the purse once by 6 in S2, at "a cost to your Profit KPI". Option B is greyed below a purse of 32, so a Star-heavy or Depth S1 forces the chair to ask. The exact flow and cost are not written. Option C says "unspent purse buys depth at about +0.15 Strength per unit", which is not deterministic as written.

**Needed:**

- Is the top-up a pre-decision before option selection, available only when B is unaffordable?
- Does a refusal lock B?
- What exact Profit Index cost does the top-up carry?
- What is the exact Strength formula for walking away (rounding, cap, per unit)?

**Answer:**

---

## Q5. S3 levers and the free add-on

**Sections:** 4.2, 7.3 S3.

Section 4.2 says a player's right to refuse (for example the Young player declining the captaincy) still exists and costs meters. S3's replies have no decline option: the Young player may ask for a written timeline, accept, or leak. Option B also grants "one add-on free"; add-ons cost 1 each and are capped at 2 per option.

**Needed:**

- Where does the Young player's decline live: a reply option, a separate lever after the chair's call, or a later card?
- If the captaincy is declined, what happens to the decision and the meters?
- Does the free add-on still satisfy trust triggers, and does it count toward the max 2?
- Same question for the Star's right to refuse retirement (which card offers it?).

**Answer:**

---

## Q6. Effect pipeline, rounding and spend

**Sections:** 5.2, 5.5, 7.3 S1.

The brief gives effects, the spiral rule, clamps, delayed effects, trust caps and phase-end couplings, but not the order in which they run. It also does not say whether S1's option Strength is separate from the Spend level's starting Strength.

**Proposed order (pending confirmation):**

1. Base option and add-on effects.
2. Spend starting-Strength adjustment.
3. Spiral multiplier: check the band **before** the delta; drops only.
4. Clamp 0-100.
5. Trust deltas, then the ±20 per cell per phase cap.
6. Schedule delayed effects.
7. Phase-end couplings (Cohesion→Strength, Fitness→Strength, Media Heat decay, Fan Sentiment by block results).
8. Recompute derived values (Owner Patience, Coach Authority, Revenue, Profit).

**Also needed:**

- Rounding: I have implemented half away from zero. Confirm, or specify another rule.
- Is S1 option C "Strength +4, Spend High" plus High spend's +6 starting Strength (= +10 total), or is +4 the total?
- Do delayed effects re-run the spiral check when they land?

**Answer:**

---

## Q7. Delays, knockouts and trophy mapping

**Sections:** 4.3, 5.4, 5.6, 7.3 S1.

S1 option B says the delayed payoff is "2 to 3 situations" away. Determinism needs an exact rule. The knockout opponents are 62, 68, 72 (the final), but the bracket is not written. The Trophy score maps champion 100, runner-up 80, playoff exit 55-65, miss 20-40, but it is not clear which band a Bubble qualifier loss, a Contender semi-final loss, or an Out phase-5 exit uses.

**Needed:**

- Exact delay rule per card (fixed 2, fixed 3, or scripted per batch).
- Does S1 option B's delayed payoff require that the youngster was actually bought at S2?
- Exact knockout bracket: Bubble qualifier opponent, Contender semi/final opponents, and where the final result is resolved (S16?).
- Trophy score mapping for every path.
- Playoff exit range 55-65: what determines the exact number inside the range?

**Answer:**

---

## Q8. Lifeline reward types and reveal texts

**Sections:** 2.1–2.6, 6.5.

Section 6.5 says the non-information reward is "applied automatically to the meters". The rewards in section 2 include meter effects, information (dugout read, Cohesion band), bandwidth, a budget flex and a co-branding flex, so they are not all meter effects. The reveal menu also says 72 pre-written texts (4 reveals × 3 agendas × 6 roles), but reveal 3 depends on which two of four triggers are active and reveal 4 is the live trust order.

**Needed:**

- Confirm the typed effect of each role's lifeline reward, and whether the earner gets both the reveal and the reward.
- Is reveal 4 computed from the hidden trust matrix (my preference) rather than pre-written?
- Is reveal 3 written per active trigger (6 roles × 3 agendas × 4 triggers = 72 texts for that reveal alone), or can it name the trigger generically?
- What exactly does "a budget flex", "extra bandwidth" and "a co-branding flex" do in numbers?

**Current implementation:** agenda, private-fact and trust-order reveals are built (see D24). Trust order is computed from the hidden matrix, names only. The back-the-other-side reveal and all rewards wait for this answer.

**Answer:**

---

# Later questions (not blocking the engine core)

## L1. Whisper retention

Section 6.2 leaves retention [Open]. An append-only event log plus replay cannot delete whisper content without breaking replay. Options: keep forever, redact content while keeping metadata, or store content outside the event log with a retention job. Needs a privacy decision.

## L2. Derived trust values

"Owner Patience = the Owner's trust in the GM" and "Coach Authority = average trust others have in the Coach" are implemented as derived values. Confirm that Owner Patience is exactly the Owner→GM cell and Coach Authority is the average of the five incoming Coach cells.

## L3. Action taxonomy and turn order

"Consult", "meeting request", "public statement", "whisper", "intel purchase", "idea pitch" and "commitment log" need exact definitions, bandwidth costs and a per-situation turn order. The brief gives most costs but not the sequence or who can act when.

## L4. Conflict tag

729 agenda combinations need a standard/hot tag. Is this a hand-curated list, a conflict score computed from agenda pairings, or a smaller curated set of recommended batches?

## L5. Facilitator auth and player reconnect

Participants join by room code with no accounts; facilitators "log in". Need a free, no-card auth approach (for example a facilitator passphrase + signed session), plus reconnect behaviour for a dropped phone.

## L6. Content still to write

S4–S7 and S9–S18; Out/Bubble versions of S13–S16; full reply/outcome prose for S8; outcome prose for S1–S3; about 24 idea-menu items; facilitator twist catalogue; de-roling script; observation sheet; deck slide specs.

## L7. Wireframes

The brief says the builder proposes participant-app and facilitator-console wireframes before building UI. First draft is in [`wireframes.md`](wireframes.md), waiting for review.

## L8. Poll baseline and numeric scenario intel

Two mechanics are implemented but not final.

- **Poll score.** Section 6.6 says score = accuracy minus the accuracy a lazy guess from the public card would have scored. The baseline rule is not written. `pollAccuracy` currently returns raw accuracy only.
- **Numeric scenario intel.** Section 5.1 lists the rival's auction cap (25 or 31) as a hidden parameter, and section 6.3 says intel returns a band. There is no band mapping for 25 vs 31. Only Young Potential (already High/Medium) is currently sold.

## L9. Phase-end coupling details

Section 5.2 gives values but not all of their application rules. The engine currently:

- treats "per block" as each league phase (2, 3, 4), so Cohesion and Fitness only affect Strength at those phase ends, not phases 1, 5 or 6;
- runs coupling drops through the spiral rule, so Media Heat -4 on a Low meter lands as -6;
- defines expectation as `round(matches × (0.25 + 0.5 × Strength/100))`, with +3/-3 Fan Sentiment when actual wins are above/below it;
- does not auto-apply the "+8 Media Heat per public clash", because cards already carry explicit Media Heat effects and double-counting is likely. A public clash helper can be added once the intent is clear.

Needed: confirm each of these, especially whether phase-end couplings bypass the spiral and whether the knockout phases use the Fitness/Cohesion couplings.

## L10. Average Profit Index

Section 5.6 says the team Revenue corner is the "average Profit Index". The engine now records `revenueHistory` at every phase close (after couplings) with both Revenue and Profit, but the scorecard still reports the Profit Index at the moment it is read, which is phase 6 at game end. Is the intended figure the mean of phase-end profit snapshots across the six phases, the mean across league blocks, or the final phase's value? If it is a mean, when is each sample taken, and is it before or after phase-end couplings?


