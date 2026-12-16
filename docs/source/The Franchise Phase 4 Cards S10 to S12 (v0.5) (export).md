# The Franchise: Phase 4 Cards (S10 to S12), v0.5

New document, 13 Dec 2026. A supplement to the main brief (v0.2 plus section 13), the Phase 2 doc (v0.3) and the Phase 3 doc (v0.4). Earlier documents are not edited. Where this document conflicts with them, this document wins for S10 to S12 and for the corrections in section A.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by simulation.

## A. Phase 4 flow, corrections and new engine rules

**Flow:** S10, then the first-half results (3 matches), then S11 (variant by that record), then S12, then the second-half results (3 matches) at phase end. The 14 league matches are now complete, so the path is set: fewer than 8 wins is Out, 8 to 9 is Bubble, 10 or more is Contender. No poll at the end of phase 4. One player chairs all three situations.

1. **Correction: Star Fitness numbers \[Ruling\].** With the Phase 2 numbers, two thresholds could never be reached (Fitness could not fall below 45 by S10, and S4 option D always picked Full). New numbers, replacing Phase 2 doc A2 and brief 5.1:
   - Star Fitness starts at a hidden batch value: High 75, Medium 62 or Low 50. Only the Coach sees the exact number; intel returns the band.
   - Per league block the Load changes it by Full -6, Managed -3, Rested +2.
   - Star Fitness below 45 at phase end gives Strength -6.
   - S4 option D picks Full at 60 or more, Managed at 45 to 59, Rested below 45.
2. **Who is injured at S10 \[Ruling\].** The Star if Star Fitness is 50 or below when S10 starts; otherwise the Young player. This replaces the 'below 45' rule.
3. **New hidden parameters \[Ruling\].** Injury Severity (Minor or Major) and Rival Desperation (High or Medium), fixed per batch. Intel (cost 2) returns the true value. Bench Quality (from S5) is reused.
4. **Claim actions \[Ruling\].** Some cards give a player free, once-only pre-decision actions that are either a true share or a claim. A claim is shown to the chair as 'Role says: ...' and is not verified. The engine logs whether each claim matched the true value: sharing\_true, sharing\_false or sharing\_none. Claims are never free text.
5. **No role removal in v1 \[Ruling\].** The rival's offer for the Star at S11 is a sale in principle, paid at season end. The transfer would happen after the game, so nobody leaves.
6. **Linter with hidden-parameter branches \[Ruling\].** For options whose payoff depends on a hidden parameter, the gain-and-cost check uses the average of the branches (equal weights). The Revenue corner now also includes OneOffCosts (a negative OneOffCosts is a gain).
7. **Trust gating example \[Ruling\].** If the Star's trust in the chair is below 35, the Star's warmest reply at S12 is hidden from his menu (5.3).

## B. S10, The Injury (Phase 4)

- **Targets:** risk (chair); sharing (secondary). About 11 minutes.
- **Scene:** In the first training session of the last block, X pulls up with a leg injury. (X is the Star or the Young player, rule A2.) Phase 4 has six matches. A key match is in three days. The physio needs 48 hours for a full read.
- **Hidden:** Injury Severity (Minor or Major); Bench Quality. Intel returns either.
- **Pre-decision actions (free, once each):** Coach: share the physio's read (true); say it looks minor (claim); say it looks serious (claim); say nothing. X: share how it feels (true); say I'm fine (claims Minor); say it's serious (claims Major); say nothing.
- **Stance menu:** (1) I back full rest. (2) I would rush him back. (3) My concern is what the press and sponsors hear. (4) I need more information first.
- **Inserts:** Coach: the physio's first read is \[Minor or Major, per the hidden value\]. X: it feels like \[a bruise, or a sharp pain when you push off\]. Sponsor: your next shoot, in three weeks, features X.

**Options (chair)**

- **A) Rest him for the block** (cost 0): Strength -4, Cohesion +1. Trust: X to chair +3, Coach to chair +3. If X is the Star: Load Rested, Star Fitness +4, Star Brand -2, Sponsor to chair -2. If X is the Young player: Young Selection Odds -3, New-Era -2. Safe. Serves: Coach.
- **B) Rush him back for the key match** (cost 0): Strength +4, Cohesion -1. Trust: X to chair +2, Coach to chair -2. Delayed after 1, by Injury Severity: Minor, Strength +3; Major, Strength -8 and X is out for the rest of the block (Star: Star Fitness -10; Young: Young Selection Odds -6). Bold. Serves: Owner, Sponsor.
- **C) Bring in the bench** (cost 1): New-Era +1, Cohesion -1, Fan -1. Trust: X to chair +1. Strength +2 if Bench Quality is High, -2 if Medium. Hedge. Serves: none.
- **D) Keep it quiet for 48 hours** (cost 0): Sponsor Relationship +1, Cohesion +1, Fan -1. Trust: X to chair -1, Coach to chair -1. Delayed after 1: if Media Heat is 40 or more then, Media Heat +6, Fan -2, Sponsor to chair -6, Owner to chair -3. Serves: Sponsor.
- **Gain and cost check (branch averages):** A gains Runway and People, costs Trophy, Revenue and People. B gains Trophy and People, costs Runway, People and Trophy (Major). C gains Runway, People and Trophy (High), costs Runway, Revenue and Trophy (Medium). D gains Revenue and Runway, costs Revenue and People.

**Add-ons (cost 1 each, max 2):** Tell the Sponsor first (Sponsor Relationship +2, Sponsor to chair +3; satisfies 'early notice'). Tell the squad before the press does (Cohesion +2). Speak to X first (X to chair +3; satisfies 'consulted first' if X is the Star).

**Replies**

- X: accept the plan; push back privately (Cohesion -1); thank the chair (X to chair +1).
- Coach: back the decision (Coach to chair +2); or note a written concern if B was chosen (delayed after 1: if Severity is Major, Coach to chair -4).
- Sponsor: accept; ask to be told the moment the scan is back (Sponsor to chair +1 if the chair used the add-on).
- Owner and GM get short sets.

**Outcome text** (by Injury Severity: Minor, Major)

- A: Minor: the rest was cautious and he returns fresh and annoyed. Major: the rest was needed; the scan shows a tear.
- B: Minor: he plays at 80% and bats like himself. Major: he limps off in the second over and the season gets harder.
- C: Minor: the bench does well and he is back sooner than planned. Major: the bench holds the line while the scan confirms a long layoff.
- D: Minor: two quiet days, a clear scan and no story. Major: two quiet days, a bad scan, and a story that leaks if the press is already circling.

**Log tags:** risk (A safe, B bold, C hedge). Sharing: sharing\_true counts toward 'shares openly', sharing\_none toward 'holds close'; sharing\_false is reported separately in the debrief, not placed on the spectrum.

**Facilitator:** watch who tells the chair what they know, and when. Debrief: What did you know about the injury that the chair did not?

## C. S11, The Offer (Phase 4)

The variant is chosen by the first-half record (3 matches): 0-3 is **Slump**, 1-2 or 2-1 is **Mixed** (default), 3-0 is **Hot streak**.

- **Targets:** probing (chair); dialogue (silent window of 75 seconds after this card); commitments (the sale promise). About 11 minutes.
- **Scene:** The trade window closes in 48 hours. A rival franchise offers 30 cash units for the Star, paid at season end (the transfer would happen after the season). The Owner could use the cash. The squad is watching.
- **Hidden:** Rival Desperation (High or Medium). Intel returns it.
- **Stance menu:** (1) I back accepting. (2) I would decline. (3) My concern is what the Star wants. (4) I need more information first.
- **Inserts:** GM: legal says a sale does not trigger the Star's payout clause; releasing him would. Owner: the cash would add 6 to next season's purse. Star: your overseas agent says your offer closes at season end.

**Options (chair)**

- **A) Accept in principle** (cost 0): OneOffCosts -6 (a signing advance), Star Brand -3, Fan -2, New-Era +2, Cohesion -3. Trust: Star to chair -8, Owner to chair +3, Young to chair +2. Creates promise:sell\_star (checked at S18: broken if its maker picks 'retain the Star'). Route direct. Serves: Owner, Young.
- **B) Decline publicly** (cost 0): Star Brand +3, Fan +2, Cohesion +2, New-Era -1. Trust: Star to chair +4, Owner to chair -3, Young to chair -2. Route public. Serves: Star.
- **C) Counter, ask for double** (cost 1): Fan -1, Media Heat +2. Trust: Star to chair -2, Young to chair +1. Delayed after 1, by Rival Desperation: High, OneOffCosts -12 and Owner to chair +4; Medium, the offer is withdrawn and Owner to chair -4. Bold. Serves: Owner.
- **D) Ask the Star first** (cost 1): Cohesion +1, Owner to chair -1. Trust: Star to chair +3 (satisfies 'consulted first'). The Star picks: (1) I want to stay: as B, with Star to chair +6 instead of +4. (2) I would go for the right terms: as A, with Star to chair +2 instead of -8, and the promise is created. (3) Your call: counts as B with Star to chair 0. Delegate. Serves: Star.
- **Variant changes:** Slump: B has Owner to chair -5. Hot streak: A has Cohesion -5 and Fan -3; B has Star Brand +4.
- **Gain and cost check (branch averages):** A gains Revenue (cash) and Runway, costs Revenue and People. B gains Revenue and Runway, costs Runway and People. C gains Revenue (average cash) and People, costs Revenue and People. D gains People and Runway, costs People and Revenue or Runway, depending on the Star's pick.

**Add-ons (cost 1 each, max 2):** Warn the Sponsor first (Sponsor Relationship +2, Sponsor to chair +3; satisfies 'early notice'). Tell the squad before the press does (Cohesion +2). Tell the Young player what it means for the captaincy (Young to chair +3; tag dialogue\_initiation).

**Replies**

- Star, if A: accept the move; refuse to move (the Star's right to veto: cancels A's cash and promise; Star to chair -10 in total, Media Heat +4, Cohesion -2, Owner to chair -3); ask for better terms (tag dialogue\_initiation). If B or D: thank the chair; ask what the plan is (tag dialogue\_initiation); stay quiet.
- Young: accept; ask what it means for the captaincy (tag dialogue\_initiation); welcome the news publicly if A (Media Heat +2, Cohesion -2).
- Sponsor: warn that the Star leaving triggers your review (Sponsor Relationship -3 if A); accept.
- Owner: urge acceptance (Owner to chair -1 if B); back the chair.
- Coach and GM get short sets.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the news leaks and the squad splits into camps. Mid: the deal is agreed and the dressing room goes quiet. High: the squad takes it in stride and bets on the future.
- B: Low: fans cheer while the squad shrugs. Mid: the Star nods; the Owner does not. High: the refusal becomes a rallying cry.
- C: Low: the counter looks like greed. Mid: the rival goes quiet for a day. High: the rival blinks.
- D: Low: asking him looks like a dodge. Mid: he answers honestly and the room hears about it. High: the Star's answer settles the room.

**Log tags:** probing (intel on Rival Desperation, consult, whispers before choosing). Dialogue (who breaks the silent window; dialogue\_initiation replies). Commitments (promise:sell\_star).

**Facilitator:** watch who talks to the Star before the chair decides. Debrief: Who did you assume wanted what?

## D. S12, The National Window (Phase 4)

- **Targets:** confrontation, dialogue, goal (chair); perspective (restate step). About 11 minutes.
- **Scene:** The national selectors attend your next home match. The squad is announced in 10 days. The Young player is on the fringe. The selectors have said privately that the Star's word counts. The Star has not been asked.
- **Stance menu (restate step):** (1) I back asking the Star to endorse him. (2) I would go to the selectors myself. (3) My concern is how the Star will take it. (4) I need more information first.
- **Inserts:** Young: the squad is announced in 10 days and the Star has not been asked. Star: a selector asked your opinion of the Young player in the corridor and you said 'he is learning'. Coach: the selectors flagged his technique outside off stump.

**Options (chair)**

- **A) Ask the Star to endorse him** (cost 1): Star to chair +1, Young to chair +2. The Star picks: (1) endorse him warmly in public (hidden if Star to chair is below 35): Young Selection Odds +8, Star to Young trust +4, Star to chair +2, Star Brand -1. (2) endorse him privately to the selectors: Odds +4, Star to Young trust +2. (3) decline for now: Star to chair -4. Route direct\_private. Serves: Young.
- **B) Lobby the selectors yourself** (cost 1): Young Selection Odds +4, Star to chair -3, Young to chair +3. Route third\_party. Serves: Young.
- **C) Give the Young player the platform** (cost 0): Strength +1, Young Selection Odds +5, Star Brand -2, Fan -1. Trust: Star to chair -3, Young to chair +4. Route public. Serves: Young, Owner.
- **D) Stay out** (cost 0): Strength +1, Cohesion +1. Trust: Coach to chair +2, Young to chair -3, Star to chair +1. Route avoid. Serves: Star, Coach.
- **Gain and cost check:** A gains Runway and People, costs Revenue (Star Brand) and People (if declined). B gains Runway and People, costs People and Revenue (none)... so B also has Fan -1 (the story of going round the Star). C gains Runway and Trophy, costs Revenue and People. D gains Trophy and Runway, costs People and Runway (Odds stay flat). (Builder: add Fan -1 to B.)

**Add-ons (max 2):** Offer the Star a formal mentoring role (cost 1; Star to chair +4, Star Brand +1; satisfies 'visible mentoring role'). Credit the Star in the press for the Young player's rise (cost 1; Star Brand +2; satisfies 'credited publicly'). Tell the Young player what you did and why (cost 0; Young to chair +2).

**Replies**

- Young: accept; thank the Star publicly if A1 (Star to Young trust +2; tag ego\_yield); take the credit publicly (Star to Young trust -3; tag ego\_hold).
- Star, if B: confront the chair (public\_oppose, Media Heat +3); take it quietly. If C: congratulate the Young player publicly (Cohesion +1); say 'he is not ready' publicly (public\_oppose, Media Heat +3, Young Selection Odds -2).
- Coach, Owner, Sponsor and GM get short sets.

**Outcome text** (by Young Selection Odds band: Low, Mid, High)

- A: Low: the Star's words are polite and thin. Mid: the selectors listen. High: a warm endorsement lands and the selectors take note.
- B: Low: the selectors shrug; they wanted to hear it from the Star. Mid: the selectors are impressed and curious about the silence. High: the selectors back him on his own merit.
- C: Low: a good innings, a cold crowd. Mid: the platform helps, though the Star watches from the dugout. High: a big innings makes the case without a word.
- D: Low: the window closes quietly. Mid: the selectors decide without you. High: his form speaks and nobody argues.

**Log tags:** confrontation route (A direct\_private, B third\_party, C public, D avoid). Dialogue (dialogue\_initiation replies). Goal (engine rule A6, Phase 2 doc). Perspective (chair accuracy from the restate step).

**Facilitator:** watch whether the chair asks the Star before going round him. Debrief: Who did you speak to first, and who found out last?

## E. Notes for the builder

- All numbers are placeholders for the bot simulation. New content fields: claim actions, X-specific effects, trust gating on menu items, and hidden parameters Injury Severity and Rival Desperation. Add them to the schema.
- Bug to fix before building: in S12 the gain-and-cost check shows option B lacked a second cost. Add Fan -1 to option B (the story of going round the Star).
- Stub any missing replies with TODO markers; do not invent rules.
- Coverage after this document: S1 to S12 written. Next: phase 5 (S13 to S15, with Out and Bubble versions), then phase 6.
