# The Franchise: Phase 2 Cards (S4 to S6), v0.3

New document, 12 Dec 2026. A supplement to the main design brief (v0.2 plus the section 13 rulings). Earlier documents are not edited. Where this document conflicts with the brief, this document wins for S4 to S6.

Tags as in the brief: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by simulation.

## A. New engine rules these cards need

1. **League results in halves \[Ruling\].** Each league block resolves in two halves: the first half right after the first situation of the phase (S4, S7, S10), the second half at phase end. Matches per half: phases 2 and 3 are 2 + 2; phase 4 is 3 + 3. Use a running total so rounding never loses wins: expected\_cum = the sum over all halves so far of (matches x (0.25 + 0.5 x Strength/100) + luck), with Strength taken when each half is resolved. wins\_cum = expected\_cum rounded half away from zero. Wins in a half = wins\_cum minus wins\_cum at the previous half, clamped to 0 up to the matches in that half. Scripted luck is -1, 0 or +1 per half. The first-half record picks the variant of S5, S8 and S11. Phase-end couplings (Fan Sentiment, KPIs) use block totals as before. This replaces the per-block formula in 5.4.
2. **Star Fitness workload, final rule \[Ruling\].** The game keeps a Load setting for the Star: Full, Managed or Rested (default Full). S4 sets it and later cards may change it. At the end of each league block (phases 2, 3, 4) Star Fitness changes by Full -4, Managed -2, Rested +1. Below 40 at phase end gives Strength -6 (13.6). Below 45 at S10 means the injury hits the Star. This replaces the interim rule in 13.6.
3. **New hidden parameter \[Ruling\].** Bench Quality (High or Medium), fixed per batch, like Young Potential. Intel (cost 2) returns the true band.
4. **One-off costs.** The OneOffCosts term from 13.4 also takes re-shoot costs (S6).
5. **Promise tags.** An option or add-on tagged promise:code creates a commitment automatically (13.1). Codes here: face\_star\_season (checked at S9, S12 and S18) and young\_face\_next (due at S18). A promise is checked against the maker's own later actions only: face\_star\_season is broken if the maker picks any option or reply tagged change\_face; the penalty is Sponsor to maker trust -12.
6. **Goal tag.** Each option lists who it serves. The engine tags a chair's pick role\_first when the option is in the chair's own role serves list and another option has a higher team net score (gains minus costs across the 4 corners); otherwise team\_first.
7. **Consult** (cost 1) returns the card's stance menu (13.9). Every card here carries the stance menu.

## B. S4, The First XI (Phase 2)

- **Targets:** probing, power (chair); sharing and dialogue (secondary). About 11 minutes. The team sheet is due in 20 minutes, so the open window is short.
- **Scene:** The season opens in four days, with four league matches in this block. The Star played every match last season and is the franchise's biggest draw; the home opener is 92% sold. The Young player was the best performer in practice, with seven fifties in his last ten innings. Both want to play every match. The team sheet is due before the first match.
- **Hidden:** Star Fitness (start 70; only the Coach sees the exact number). Intel (cost 2) returns its band.
- **Stance menu:** (1) I back playing the Star in all four. (2) I would pick managed minutes. (3) My concern is the Star's workload. (4) I need more information first.
- **Inserts:** Coach: your physio says the Star's knee needs 48 hours between matches, which the schedule gives only if he sits one of the four. Sponsor: your contract pays a bonus if the Star plays at least 3 of the first 4 matches. Young: your batting coach says you are in the best form of your career.

**Options (chair)**

- **A) Star plays all four** (cost 0, Load Full): Strength +5, Star Brand +2, Fan +2, Young Selection Odds -3. Trust: Star to chair +3, Young to chair -3. Serves: Star, Sponsor.
- **B) Managed minutes** (cost 0, Load Managed): Strength +2, Young Selection Odds +2, Fan -1. Trust: Coach to chair +2, Star to chair -2, Young to chair +1. Serves: Coach.
- **C) Young leads, Star rested** (cost 0, Load Rested): Strength -1, New-Era +3, Young Selection Odds +4, Star Brand -3, Fan -2. Trust: Star to chair -5, Young to chair +4. Serves: Young.
- **D) Hand the XI to the Coach** (cost 0): the Load is set by Star Fitness now (60 or more Full, 40 to 59 Managed, below 40 Rested). Strength +3, Young Selection Odds -1. Trust: Coach to chair +4, Star to chair -1, and Sponsor to chair -2 if the Load is not Full. Serves: none.
- **Gain and cost check:** A gains Trophy and Revenue, costs Runway and People. B gains Trophy and Runway, costs Revenue and People. C gains Runway, costs Trophy, Revenue and People. D gains Trophy and People, costs Runway and People.

**Add-ons (cost 1 each, max 2):** Coach explains the plan to the squad (Cohesion +2, Coach to chair +2). Brief the Sponsor first (Sponsor Relationship +2, Sponsor to chair +2; satisfies 'early notice'). Talk to the Star first (Star to chair +3; satisfies 'consulted first'). Talk to the Young player first (Young to chair +2).

**Replies**

- Star: accept; ask to see the physio data (tags probing and dialogue\_initiation); push back publicly if he is managed or rested (public\_oppose, Media Heat +4, Cohesion -2).
- Young: accept; ask for a meeting (dialogue\_initiation); go quiet (Cohesion -1).
- Sponsor: accept; remind everyone of the bonus clause (Sponsor to chair -1 if the Load is not Full); demand a statement (Media Heat +2).
- Coach: back the decision (Coach to chair +2); or note a written concern if his stance was overruled (delayed after 6: if Star Fitness is below 45 at S10, Coach to chair -4, otherwise +1).
- Owner and GM get short sets: back the chair, ask a question, stay quiet.

**Outcome text** (by Star Fitness band at resolution: Low, Mid, High)

- A: Low: he plays all four on a sore knee and limps off in the last game. Mid: four good games, but he is stiff after the third. High: he carries the team and the stands roar.
- B: Low: the rest helps, but he is still short of full pace. Mid: three starts and one rest; both players get minutes. High: everyone plays, though fans ask why the Star sits.
- C: Low: the rest saves the knee, but the Star feels cast aside. Mid: the Young player shines while the Star watches two games from the dugout. High: a fit Star sits out and the crowd boos the team sheet.
- D: Low: the Coach rests the Star and the Sponsor is furious. Mid: the Coach manages his minutes and says so plainly. High: the Coach plays him in all four and nobody argues.

**Log tags:** probing counts intel buys, consults and information whispers before the decision. Power: D is delegate, A to C are decide-alone unless a consult or add-on was used.

**Facilitator:** watch who asks the Coach and who buys intel before the sheet goes in. Debrief: What did you know about the Star's body, and how did you find out?

## C. S5, The Start (Phase 2)

The variant is chosen by the first-half record (rule A1): 0-2 is **Opening losses** (default, below), 1-1 is **Mixed start**, 2-0 is **Flying start**. All three keep the same options and tags.

- **Targets:** risk, ego (chair); dialogue (silent window of 75 seconds after this card). About 11 minutes.
- **Scene (Opening losses):** Two matches played, two lost. You are 9th of 10. Social media is loud and a sponsor executive has called. The XI picked at S4 is under fire.
- **Hidden:** Bench Quality (High or Medium); intel returns the band.
- **Stance menu:** (1) I back staying the course. (2) I would change the XI. (3) My concern is how we look to the sponsors. (4) I need more information first.
- **Inserts:** Coach: the bench players are training well, but nobody has seen them in a real match. Owner: two sponsors asked you whether the Coach is still the right man. Star: the dressing room is split on whether to change anything.

**Options (chair)**

- **A) Stay the course** (cost 0): Media Heat +3, Fan -2. Trust: Owner to chair -3, Coach to chair +2. Delayed after 1: Strength +3. Safe. Serves: Coach.
- **B) Shake up the XI** (cost 1): Cohesion -4, Media Heat +2. Trust: Coach to chair -2, Star to chair -2. Delayed after 1: Strength +7 if Bench Quality is High, otherwise 0. Bold, with the same expected gain as A but a wide spread. Serves: Owner.
- **C) Reverse the S4 call** (cost 0): Load flips (Full goes to Managed; Managed, Rested or a delegated pick goes to Full). Strength +2, Media Heat +3, Fan -1, Cohesion +1. If the new Load is Managed: Coach to chair +3, Star to chair -2. If it is Full: Star to chair +3, Young to chair -2, Coach to chair -1. Serves: none.
- **D) Players-only meeting** (cost 2): Cohesion +4, Fan -1. Trust: Star to chair +2, Young to chair +2, Owner to chair -2. Delayed after 2: Strength +2 if Cohesion is Mid or High at that time. Serves: Star, Young.
- **Gain and cost check:** A gains Trophy (later) and People, costs Revenue and People. B gains Trophy (later), costs Runway and People. C gains Trophy and People, costs Revenue and People. D gains Runway and People, costs Revenue and People.

**Add-ons (cost 1 each, max 2; these carry the ego tag):** Own it publicly: Media Heat -2, Cohesion +2, and Star, Young and Coach to chair trust +2 each (tag ego\_yield). Put the Coach in front of the cameras: Media Heat -1, Coach to chair -4, Cohesion -2 (tag ego\_deflect). Call the Sponsor first: Sponsor Relationship +2, Sponsor to chair +3 (satisfies 'early notice').

**Replies**

- Owner: back the chair publicly (Owner to chair +2, Media Heat -1); demand a written plan (the chair's bandwidth -1 in the next situation); threaten to step in (Owner to chair -2; the Owner may veto the next trade at no Patience cost).
- Star: back publicly (Cohesion +1); say 'we need experience' publicly (public\_oppose, Media Heat +4, Cohesion -2); stay quiet.
- Young: ask what the plan is (dialogue\_initiation); back the plan; go quiet.
- Sponsor, Coach and GM get short sets.

**Variants.** Same options and tags; only these numbers and the scene change.

- **Mixed start (1-1):** scene 'one win, one loss, mid-table'. A: Fan 0, Owner to chair 0, Media Heat +1. Everything else as the default.
- **Flying start (2-0):** scene 'two wins and calls to rest the Star'. A: Fan +2, Owner to chair +2, Media Heat 0, delayed Strength +1. B: Cohesion -6, Fan -1. D: Cohesion +2. The add-on Own it publicly becomes Share the credit publicly (same numbers).

**Outcome text** (Opening losses, by Cohesion band: Low, Mid, High)

- A: Low: the dressing room goes silent; the second loss looked like the same mistake. Mid: calm words from the dugout; the team grinds on. High: the squad trusts the plan and the captain's calm goes viral.
- B: Low: three new faces and no glue; the changes look desperate. Mid: the new XI is nervous but willing. High: the changes feel fresh and the squad buys in.
- C: Low: the U-turn feels like panic. Mid: the Coach nods; the Star and Young trade glances. High: owning the mistake earns respect.
- D: Low: the meeting turns into blame. Mid: some honest talk; nothing is solved yet. High: the room clears the air and laughs for the first time in a week.

**Log tags:** risk (A safe, B bold; C and D neutral, plus the shift after a loss). Ego: add-ons ego\_yield and ego\_deflect; C counts as reversing on evidence. Dialogue: who breaks the silent window first.

**Facilitator:** watch who speaks first in the silent window and whether the chair uses the word 'my call' or 'the plan'. Debrief: What would have to be true for you to change your mind?

## D. S6, The Kit Launch (Phase 2)

- **Targets:** quality vs quantity, larger goal (chair); commitments (add-ons). About 11 minutes.
- **Scene:** The new kit launches in ten days. The lead Sponsor's campaign has one hero image and one hero film. There are three shoot days. Whoever fronts it is the face for this season's ads. The Star's version of the film is already shot.
- **Stance menu:** (1) I back the Star as the face. (2) I would put the Young player in front. (3) My concern is the Sponsor's board review. (4) I need more information first.
- **Inserts:** Sponsor: your board reviews the renewal next month, and a Star-led launch protects your budget. GM: the agency needs 9 days for a re-shoot, so a week's delay is possible. Coach: shoot days cost training; any option with both players loses a day.

**Options (chair)**

- **A) Star fronts, one flagship film** (cost 1): Star Brand +3, Sponsor Relationship +5, Fan +2, New-Era -2. Trust: Sponsor to chair +4, Young to chair -3. The face is the Star. Depth. Serves: Star, Sponsor.
- **B) Young player fronts, one flagship film** (cost 1): New-Era +5, Star Brand -3, Fan -1, Sponsor Relationship -4. A re-shoot adds 2 to OneOffCosts. Trust: Star to chair -5, Sponsor to chair -4, Young to chair +4. The face is the Young player. Depth. Serves: Young.
- **C) Both, five quick activations** (cost 0): Sponsor Relationship +2, New-Era +2, Fan +2, Media Heat +2, Strength -1. Delayed after 2: Fan -2 (content fatigue). Trust: Star to chair -1, Young to chair +1. The face is both (the Sponsor's KPI uses the average of the two brand values). Breadth. Serves: Young, Sponsor.
- **D) Delay a week for one polished co-branded film** (cost 2): Sponsor Relationship -3 now; delayed after 1: Sponsor Relationship +7. New-Era +2, Star Brand +1. Trust: Sponsor to chair -2. The face is both. Depth with patience. Serves: none.
- **Gain and cost check:** A gains Revenue and People, costs Runway and People. B gains Runway, costs Revenue and People. C gains Revenue and Runway, costs Trophy and Revenue (later). D gains Revenue (later) and Runway, costs Revenue (now) and People.

**Add-ons (max 2):** Promise the Sponsor that the Star stays the face all season (cost 0; Sponsor Relationship +3, Sponsor to chair +4; creates promise:face\_star\_season; not allowed with B). Promise the Young player the lead role in next year's campaign (cost 0; Young to chair +4; creates promise:young\_face\_next). Heads-up to the Star first (cost 1; Star to chair +4; satisfies 'consulted first'). Public tribute to the Star in the film (cost 1; Star Brand +2; satisfies 'credited publicly').

**Replies**

- Sponsor: accept; demand a Star-only face publicly (public\_oppose, Media Heat +3); mention the board review (no effect).
- Star: accept; ask for approval over the final cut (dialogue\_initiation); refuse the co-branding publicly if C or D was chosen (public\_oppose, Media Heat +4).
- Young: accept; ask for credit and a fee; go quiet.
- Owner: approve (Owner to chair +2); or question the cost if OneOffCosts is above 0 (Owner to chair -2).
- Coach and GM get short sets.

**Outcome text** (by Sponsor Relationship band: Low, Mid, High)

- A: Low: the Sponsor is polite but already thinking about next year. Mid: a safe, handsome launch. High: the film trends and the Sponsor's board relaxes.
- B: Low: the Sponsor feels blindsided and the re-shoot bill arrives. Mid: a fresh face, a cooler Sponsor. High: the Sponsor admits the new face tests well.
- C: Low: five thin posts and a bored audience. Mid: lots of noise, little shine. High: the campaign feels busy and alive, for now.
- D: Low: the delay looks like trouble. Mid: a worthwhile wait; the Sponsor grumbles but signs off. High: the polished film lands and the Sponsor says so publicly.

**Log tags:** quality vs quantity (A, B and D depth; C breadth). Commitments: both promise add-ons. Goal: the engine tags role\_first or team\_first (rule A6).

**Facilitator:** watch who makes the promises and whether anyone notices they pull in different directions. Debrief: Who did you promise something to, and what would it take to keep it?

## E. Notes for the builder

- All numbers are placeholders for the bot simulation. The stance menus, add-on tags and promise codes are new content fields; add them to the schema.
- Outcome texts here are v1 and short on purpose. Stub any missing replies with TODO markers; do not invent rules.
- Coverage after this document: S1 to S6 and S8 are written. Next: S7 and S9 to S12 (phases 3 and 4), then phases 5 and 6.
