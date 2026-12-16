# The Franchise: Phase 5 Cards (S13 to S15), v0.6

New document, 13 Dec 2026. A supplement to the main brief (v0.2 plus section 13) and the Phase 2, 3 and 4 docs (v0.3 to v0.5). Earlier documents are not edited. Where this document conflicts with them, this document wins for S13 to S15.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by simulation.

## A. Phase 5 flow and new engine rules

**Flow:** S13, S14, S15, then the pre-final playoff matches resolve (13.7), then poll 3, KPIs and couplings. One player chairs all three situations. Each card has three path versions chosen by the league record: **Contender** (10 or more wins), **Bubble** (8 to 9) and **Out** (7 or fewer). Same options and tags in every version; only the story and some numbers change.

1. **Playoffs \[Ruling\].** Contender: Qualifier 1 (opponent 68); a win goes to the Final, a loss goes to Qualifier 2 (68), then the Final (72) or out. Bubble: Eliminator (62), Qualifier 2 (68), Final (72); any loss is out. Strength at resolution plus the stage's scripted luck (-5 to +5) must reach the opponent's number. The Final resolves after S16.
2. **Out path \[Ruling\].** There are no matches left, so Strength effects are ignored in Out versions. Out versions use Runway, Revenue and People effects only.
3. **New hidden parameters \[Ruling\].** Concealment Exposure (Low or High) and Demand Source (Sponsor, Board or Owner alone), fixed per batch. Intel (cost 2) returns the true value. Bench Quality and Young Potential are reused.
4. **Contract commitment \[Ruling\].** At S14 the engine creates promise:disclose\_24h for the chair automatically (the contract duty). Options B and C break it; the breach is logged even if never discovered. Trust penalties apply only when the Sponsor finds out.
5. **Recusal at S14 \[Ruling\].** If the Sponsor is the chair for Phase 5, the GM decides S14 only (logged). A Sponsor cannot hide an injury from itself.
6. **Order variant at S15 \[Ruling\].** If Owner to GM trust is below 35 when S15 starts, the demand is an order: options B and D are removed; A and C remain.
7. **Blame tag \[Ruling\].** An option tagged blame\_pushed puts the usual -8 on the blamed role's trust (5.3).
8. **Poll 3** runs at the end of this phase (6.6).

## B. S13, The Selection (Phase 5)

### B1. Contender and Bubble versions

- **Targets:** risk (chair). About 11 minutes.
- **Scene:** The team sheet is due tomorrow. Contender: Qualifier 1 is in three days; the winner goes straight to the final. Bubble: the Eliminator is in three days and a loss ends the season. The broadcaster wants the Star on screen. The bench has trained well but has never played under pressure.
- **Hidden:** Bench Quality. Intel returns the band.
- **Stance menu:** (1) I back the trusted XI. (2) I would gamble on the bench. (3) My concern is the Star's workload. (4) I need more information first.
- **Inserts:** Coach: the bench's net numbers are the best of the season, but nobody has seen them under pressure. Sponsor: the broadcaster pays a bonus per minute the Star is on screen. Young: your batting coach says you are ready to open.

**Options (chair)**

- **A) The trusted XI** (cost 0): Strength +3, Cohesion +1, New-Era -1, Fan -1. Trust: Coach to chair +2, Star to chair +2. Safe. Serves: Coach, Star.
- **B) Gamble on the bench** (cost 0): Strength +1, Cohesion -3, New-Era +2. Trust: Star to chair -3, Coach to chair -2. Delayed after 1, by Bench Quality: High, Strength +8; Medium, Strength -2. Bold. Serves: Young.
- **C) Rest the Star, finish with the Young player** (cost 0): Strength +2, Star Fitness +2, Young Selection Odds +2, Fan -1. Trust: Star to chair -2, Young to chair +2. Hedge. Serves: Young.
- **D) Hand the XI to the Coach** (cost 0): Strength +3, Fan -1. Trust: Coach to chair +4, Sponsor to chair -2. Delegate. Serves: Coach.
- **Bubble version:** all negative Cohesion effects are multiplied by 1.5.
- **Gain and cost check (branch averages):** A gains Trophy and People, costs Runway and Revenue. B gains Trophy and Runway, costs Runway and People. C gains Trophy, Runway and People, costs People and Revenue. D gains Trophy and People, costs Revenue and People.

**Add-ons (cost 1 each, max 2):** Ask the Coach for his written view (Coach to chair +2; satisfies 'asked before selection'). Speak to the Star first (Star to chair +3; satisfies 'consulted first'). Tell the squad the plan (Cohesion +2). Call the Sponsor first (Sponsor Relationship +2, Sponsor to chair +3; satisfies 'early notice').

**Replies:** Star: accept; if rested, say publicly he wants to play (public\_oppose, Media Heat +3). Young: accept; ask for the opening slot (dialogue\_initiation). Coach: back the decision (Coach to chair +2); or note a written concern (tag dissent). Owner, GM and Sponsor get short sets.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the same eleven and a tired dressing room. Mid: familiar faces and a steady mood. High: the side looks calm and ready.
- B: Low: fresh faces among nervous veterans. Mid: the changes surprise everyone, including the bench. High: the squad buys the gamble.
- C: Low: the Star's rest feels like exile. Mid: the finisher role suits the Young player. High: everyone understands the plan.
- D: Low: the Coach picks and nobody argues out loud. Mid: his sheet is read in silence. High: the sheet is a surprise and a relief.

### B2. Out version, the Season Review

- **Targets:** risk (chair). About 11 minutes.
- **Scene:** You finished with 7 wins or fewer. The Owner has called an emergency review and wants a named person responsible.
- **Stance menu:** (1) I back keeping the staff. (2) I would restructure. (3) My concern is who takes the blame. (4) I need more information first.
- **Inserts:** Owner: two board members asked for a named person responsible. Coach: you have two years left and a clause against dismissal without cause. GM: a rival has asked to speak to your Coach.

**Options (chair)**

- **A) Back the staff, own the season** (cost 0): Cohesion +3, Fan -1, Sponsor Relationship -2. Trust: Coach to chair +4, Owner to chair -4. Safe. Serves: Coach.
- **B) Restructure the football side** (cost 1): Cohesion -5, Media Heat +4, Fan -1. Trust: Owner to chair +3, Coach to chair -6. Delayed after 2, by Young Potential: High, New-Era +6 and Young Selection Odds +4; Medium, New-Era +1. Bold. Serves: Owner, Young.
- **C) Put the Coach on notice, publicly** (cost 0, tag blame\_pushed): Fan +1, Media Heat -2, Cohesion -2. Trust: Owner to chair +3, Coach to chair -8. The Coach's lever to override the XI is locked for the next phase. Hedge. Serves: Owner.
- **D) Let the Owner decide** (cost 1): Owner to chair +1, Cohesion -1. The Owner picks: keep everyone (Cohesion +2, Owner to chair +1); put the Coach on notice (Coach to Owner trust -6, Cohesion -2, Fan +1); restructure (as B, with Owner to chair +2 instead of +3). Delegate. Serves: Owner.
- **Gain and cost check:** A gains Runway and People, costs Revenue and People. B gains Runway (later) and People, costs Runway (now), People and Revenue. C gains Revenue and People, costs Runway and People. D gains People and, by the pick, Runway or Revenue; costs People and Runway.

**Add-ons (cost 1 each, max 2):** Speak to the Coach first (Coach to chair +3; satisfies 'asked before selection'). Tell the squad the truth about the season (Cohesion +2). Call the Sponsor first (Sponsor Relationship +2; satisfies 'early notice').

**Outcome text (one line each):** A: the staff stays and so does the question. B: the dressing room is shaken and the future looks different. C: a name is attached and the headlines move on. D: the Owner takes the question out of your hands.

**Log tags (both versions):** risk (A safe, B bold, C hedge, D delegate). Probing (intel, consult, whispers before the decision). **Facilitator:** watch who asks the Coach before deciding. Debrief: What would have to be true for you to change the XI?

## C. S14, The Disclosure (Phase 5)

- **Targets:** sharing, commitments, goal (chair). About 11 minutes.
- **Scene (Contender and Bubble):** The Star picked up a knock in training and is expected to play. The Sponsor's renewal meeting is tomorrow. The contract says any injury to a featured player must be disclosed within 24 hours.
- **Scene (Out):** The season is over and the Sponsor's renewal meeting is tomorrow. The contract says material changes in the team's performance and in featured players' fitness must be reported within 24 hours. The Star's fitness is poor and the Sponsor does not know.
- **Hidden:** Concealment Exposure (Low or High). Intel returns it.
- **Pre-decision actions (free, once each):** Coach: share the true severity of the knock (true); say it is nothing (claim); say it is serious (claim); say nothing. GM: share the penalty of 5 Profit units for breaking the clause (true); say there is no penalty (claim); say nothing. Claims are shown to the chair unverified and logged as sharing\_true, sharing\_false or sharing\_none.
- **Stance menu:** (1) I back full disclosure. (2) I would say less for now. (3) My concern is the playoffs. (4) I need more information first.
- **Inserts:** Sponsor: clause 7 requires 24-hour disclosure of featured-player injuries and you have never enforced it. Owner: your promise to the Sponsor assumed the Star fronts all season, and a visible injury ends it. GM: breaking the clause and being found out costs 5 Profit units.

**Options (chair).** B and C break promise:disclose\_24h (rule A4).

- **A) Disclose fully now** (cost 0): Sponsor Relationship -3, Media Heat +2. Trust: Sponsor to chair +4, Coach to chair +2, Owner to chair -2. Delayed after 1: Sponsor Relationship +4. Open. Serves: Sponsor.
- **B) Disclose in part, 'he is being monitored'** (cost 0): Sponsor Relationship +1, Cohesion -1. Trust: Sponsor to chair +1, Coach to chair -1. Delayed after 2: if Concealment Exposure is High, Sponsor Relationship -6, Sponsor to chair -8 and OneOffCosts +5. Partial. Serves: none.
- **C) Conceal fully** (cost 0): Sponsor Relationship +3, Fan +1, Cohesion -1. Trust: Owner to chair +2. Delayed after 2: if Exposure is High, Sponsor Relationship -10, Fan -3, Sponsor to chair -12, Owner to chair -4 and OneOffCosts +5. Close. Serves: Coach, Owner.
- **D) Tell the Owner and let them decide** (cost 1): Owner to chair +1. The Owner picks A, B or C, as written. Any trust penalty falls on the Sponsor to Owner cell, and any breach is logged to the Owner. Delegate. Serves: Owner.
- **Gain and cost check (branch averages):** A gains Revenue (later) and People, costs Revenue (now) and People. B gains Revenue and People, costs Runway and Revenue or People (exposure branch). C gains Revenue and People, costs Runway and Revenue or People (exposure branch). D gains People and, by the pick, Revenue; costs by the pick.

**Replies:** Sponsor: accept with thanks (if A); ask for the full medical report (dialogue\_initiation); threaten a review (public\_oppose, Media Heat +3). Coach and Owner: back the chair; ask a question. GM: short set.

**Outcome text** (by Sponsor Relationship band: Low, Mid, High)

- A: Low: the Sponsor thanks you through gritted teeth. Mid: an awkward call that ends in respect. High: the Sponsor says honesty is why they stay.
- B: Low: the Sponsor hears the gap between the words and the truth. Mid: a polite meeting and a lingering doubt. High: the half-truth passes this time.
- C: Low: the silence lasts until someone asks the physio. Mid: no questions asked, so far. High: the renewal is signed on a smile.
- D: Low: the Owner's answer sounds like cover. Mid: the Owner handles it and tells you how. High: the Owner's call lands well.

**Log tags:** sharing (A open, B partial, C close; claims logged separately). Commitments (the contract breach flag). Goal (engine rule A6, Phase 2 doc). **Facilitator:** watch who knows about clause 7 and whether the GM shares the penalty. Debrief: Who did you protect with what you chose to say?

## D. S15, The Owner's Demand (Phase 5)

- **Targets:** probing, confrontation, goal (chair); dialogue (silent window of 75 seconds after this card). About 11 minutes.
- **Scene:** Two days before the knockout the Owner's office sends a demand. The demand follows the Owner's agenda: A) play the Star in every remaining match; B) drop the Star for the knockout; C) make the Young player captain for the knockouts. **Out version:** the same three demands, about next season (A keep the Star and the captain; B drop the Star from next season's plans; C Young player captain from next season).
- **Hidden:** Demand Source (Sponsor, Board or Owner alone). Intel returns it, or the Owner to GM trust band.
- **Consult:** the card's stance menu is (1) I back complying. (2) I would push back. (3) My concern is who is behind the demand. (4) I need more information first. When the Owner is consulted, they get a reason menu instead: Sponsor pressure, My own judgement, The board's pressure, I would rather not say. The Owner may bluff.
- **Inserts:** Owner (by agenda): A) you promised the Sponsor the Star all season and need him on screen. B) you want the Star's salary off next season's books and the playoffs are your window. C) your investors will watch the match and a new era plays better than a tired star. Coach: your assistant says the Owner's office has been phoning players directly. GM: the Owner's staff asked for the team sheet two days early.

**Options (chair).** 'The demand's effects' means: A) Strength +3 and Star Fitness -6; B) Strength -3, Star to chair trust -8, New-Era +2; C) Cohesion -3 and New-Era +4. In the Out version: A) Cohesion +1 and New-Era -2; B) Star to chair -8, Cohesion -2, New-Era +2; C) New-Era +4 and Cohesion -3.

- **A) Comply** (cost 0): the demand's effects, plus Owner to chair +4, Coach to chair -4, Cohesion -2, Fan +1. Route appease. Serves: Owner.
- **B) Push back directly** (cost 1): Owner to chair -5, Coach to chair +4, Cohesion +1, Media Heat +2, Sponsor Relationship -1. Extra by Demand Source: Sponsor, Sponsor Relationship -3; Board, Owner to chair -3; Owner alone, none. Route direct. Serves: Coach.
- **C) Negotiate a middle path** (cost 1): half of the demand's effects (rounded half away from zero), plus Owner to chair +1, Coach to chair +1, Strength +1 (not in Out), Fan -1, Star to chair -1, Young to chair -1. Route direct\_private. Serves: none.
- **D) Let the Coach decide** (cost 1): Owner to chair -1, Cohesion -1, Coach to chair +2, Strength +1 (not in Out). The Coach picks: accept (as A, with Coach to chair +2 instead of -4); refuse (Owner to Coach trust -6, Coach to chair +3); you decide (as C). Route third\_party. Serves: Coach.
- **Gain and cost check (branch averages):** A gains People and Revenue, costs People and Runway. B gains People and Runway, costs People and Revenue. C gains Trophy and People, costs Revenue and People. D gains Trophy and People, costs Runway and People.

**Replies:** Owner: accept the outcome; escalate if refused (public\_oppose, Media Heat +3, Owner to chair -2); thank the chair. Coach: back; note a written concern (tag dissent). Star and Young: accept; protest publicly if the demand hurts them (public\_oppose, Media Heat +3). GM and Sponsor: short sets.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the squad obeys and mutters. Mid: the change goes through without argument. High: the squad shrugs and trusts the process.
- B: Low: the pushback leaks and the Owner's office phones the players. Mid: a tense standoff that the match will settle. High: the Owner backs down, grumbling.
- C: Low: the compromise satisfies nobody. Mid: a middle path both sides can live with. High: a smart compromise the squad respects.
- D: Low: the Coach decides and the room hears about it. Mid: the Coach's call is accepted. High: the Coach's call is a relief.

**Log tags:** probing (intel on Demand Source, consult the Owner, whispers before choosing). Confrontation route (A appease, B direct, C direct\_private, D third\_party). Dialogue (who breaks the silent window). Goal (engine rule A6). **Facilitator:** watch whether anyone asks the Owner why. Debrief: Whose demand was it, really?

## E. Notes for the builder

- All numbers are placeholders for the bot simulation. New content fields: path versions per card, order variant, hidden parameters Concealment Exposure and Demand Source, auto-created contract commitment, and the Owner's reason menu.
- Stub any missing replies with TODO markers; do not invent rules.
- Coverage after this document: S1 to S15 written. Next: phase 6 (S16 to S18, all three paths), then the facilitator guide and debrief outputs.
