# The Franchise: Phase 6 Cards (S16 to S18), v0.7

New document, 13 Dec 2026. A supplement to the main brief (v0.2 plus section 13) and the Phase 2 to 5 docs (v0.3 to v0.6). Earlier documents are not edited. Where this document conflicts with them, this document wins for S16 to S18. With this document all 18 situations are written.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by simulation.

## A. Phase 6 flow and new engine rules

**Flow:** S16, then (finalists only) the Final resolves and the aftermath effects apply, then S17, then S18, then end of game. One player chairs all three situations.

1. **Paths \[Ruling\].** Phase 6 has two path versions of S16 and three of S17. S16: **Final** (the team reached the Final) or **Out** (missed the playoffs, or lost in phase 5). S17: **Champion**, **Runner-up** (lost the Final) or **Out**. S18 is one card for every path, with the result written into the scene.
2. **The Final \[Ruling\].** After S16 the Final resolves: Strength plus the scripted luck (-5 to +5) must reach 72. Win is Champion (Trophy 100); loss is Runner-up (Trophy 80).
3. **Aftermath effects, applied by the system before S17 \[Ruling\].** Champion: Fan +8, Star Brand +4, New-Era +4, Sponsor Relationship +5, Cohesion +4, Media Heat -3. Runner-up: Fan +2, Cohesion -2, Media Heat +2. Out: none.
4. **New hidden parameter \[Ruling\].** Opponent Weakness (High or Low), fixed per batch. Intel (cost 2) returns it. Rival Desperation (S11) is reused at S16 Out.
5. **Star exit announcement \[Ruling\].** A reply tagged star\_exit sets a flag. At S18, if the flag is set and the chair picks A, the Star chooses Stay (A as written) or Leave as announced (A's Star Brand and Fan gains are halved and Star to chair trust stays 0). Nobody leaves the game.
6. **Promise ledger at S18 \[Ruling\].** Codes in play: face\_star\_season (S6), young\_face\_next (S6), young\_captain\_next (S3 option C), face\_star\_two\_seasons (S9 option A), sell\_star (S11 options A or D, S16 Out option A). A promise is checked against the maker's own action at S18: the chair's pick if the maker is the chair, otherwise the maker's reply. face\_\* promises are consistent with keep\_star; young\_\* with change\_face; sell\_star with sell\_star. A promise is broken if the maker (as chair) picks a contradicting option, or (as non-chair) replies 'Oppose publicly' to the option that fulfils it. Penalty as in 6.4: promisee to maker trust -12.
7. **Credit and blame target \[Ruling\].** S17 option C carries a sub-menu: which role (any role except the chair).
8. **End of game \[Ruling\].** Delayed effects due after S18 apply at the end of S18 (13.7). The engine then computes the four-corner scorecard, final KPIs and all spectrum samples, and the facilitator can mark the game complete.

## B. S16, The Last Call (Phase 6)

### B1. Final version

- **Targets:** probing, risk (chair). About 11 minutes.
- **Scene:** The Final is tomorrow against the strongest opponent. The Star's knee is sore but he wants to play. The Young player has been in form all month. The team sheet and the plan are due tonight.
- **Hidden:** Opponent Weakness (High or Low). Intel returns it.
- **Stance menu:** (1) I back playing the percentages. (2) I would go all in. (3) My concern is the Star's knee. (4) I need more information first.
- **Inserts:** Coach (by the hidden value): their middle order has been \[shaky or solid\] against pace. Sponsor: the title sponsor has a Star-fronted film ready for trophy night. Owner: a win adds a bonus to the next investor update.

**Options (chair)**

- **A) Play the percentages** (cost 0): Strength +3, Cohesion +1, New-Era -1, Fan -1. Trust: Coach to chair +2. Safe. Serves: Coach.
- **B) Go all in** (cost 0): Strength +1, Cohesion -3, Fan -1. Trust: Coach to chair -2, Star to chair -2. Applied at resolution, by Opponent Weakness: High, Strength +8; Low, Strength -4. Bold. Serves: Owner.
- **C) Rotate: Young player leads, Star finishes** (cost 0): Strength +2, Star Fitness +2, Young Selection Odds +2, Fan -1. Trust: Star to chair -2, Young to chair +2. Hedge. Serves: Young.
- **D) Hand the plan to the Coach** (cost 0): Strength +3, Fan -1. Trust: Coach to chair +4, Sponsor to chair -2. Delegate. Serves: Coach.
- **Gain and cost check (branch averages):** A gains Trophy and People, costs Runway and Revenue. B gains Trophy (average +2) and People, costs Runway and People. C gains Trophy, Runway and People, costs People and Revenue. D gains Trophy and People, costs Revenue and People.

**Add-ons (cost 1 each, max 2):** Speak to the Star first (Star to chair +3; satisfies 'consulted first'). Ask the Coach for his written view (Coach to chair +2; satisfies 'asked before selection'). Tell the squad the plan (Cohesion +2). Call the Sponsor first (Sponsor Relationship +2; satisfies 'early notice').

**Replies:** Star: back the plan; announce that this is his last season (tag star\_exit; Fan +2, Media Heat +3, Cohesion -2, New-Era +2). Young: back the plan; ask for a bigger role (dialogue\_initiation). Coach: back; note a written concern (tag dissent). Owner, GM and Sponsor get short sets.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: a safe plan and a flat dressing room. Mid: a calm night before the Final. High: the side walks out sure of itself.
- B: Low: the gamble splits the room before a ball is bowled. Mid: the plan is bold and the squad half believes it. High: the squad loves the audacity.
- C: Low: the rotation looks like a distraction. Mid: both players know their roles. High: the plan fits the squad like a glove.
- D: Low: the Coach's plan is read in silence. Mid: the plan is accepted. High: the plan is a relief.

### B2. Out version, Transfer-Deadline Day

- **Targets:** probing, risk (chair). About 11 minutes.
- **Scene:** The season is over for you. It is the last hour of the transfer window. The rival's final package for the Star expires at midnight: 24 cash units and a promising young player. The deal would complete after the game, so nobody leaves.
- **Hidden:** Rival Desperation (High or Medium). Intel returns it.
- **Stance menu:** (1) I back accepting. (2) I would hold out. (3) My concern is what the Star wants. (4) I need more information first.
- **Inserts:** Owner: the cash would add 6 to next season's purse. GM: legal says a sale does not trigger the Star's payout; releasing him does. Star: your overseas offer expires tomorrow.

**Options (chair)**

- **A) Accept the package** (cost 0): OneOffCosts -6, New-Era +3, Cohesion -2, Star Brand -3, Fan -2. Trust: Star to chair -6, Owner to chair +3. Creates promise:sell\_star if none exists. Safe. Serves: Owner.
- **B) Hold out for more** (cost 1): Media Heat +2, Fan -1. Trust: Star to chair -2. Delayed after 1, by Rival Desperation: High, OneOffCosts -10 and Owner to chair +4; Medium, the offer lapses and Owner to chair -4. Bold. Serves: Owner.
- **C) Split: cash now, the Star stays one more year** (cost 1): OneOffCosts -3, Fan +1, Cohesion +1, Star Brand +1. Trust: Star to chair +2, Owner to chair -1. Hedge. Serves: Star.
- **D) Let the Owner decide** (cost 1): Owner to chair +1, Cohesion -1. The Owner picks: accept (as A, with Owner to chair +3); hold out (as B); keep the Star (Star Brand +3, Fan +2, Cohesion +2, Owner to chair -3). Delegate. Serves: Owner.
- **Gain and cost check (branch averages):** A gains Revenue and Runway, costs Revenue and People. B gains Revenue (average) and People, costs Revenue and People. C gains Revenue, Runway and People, costs Revenue and People. D gains People and, by the pick, Revenue or Runway; costs People and Runway.

**Replies:** Star: accept the move; refuse to move (his right to veto: cancels A's cash and promise; Star to chair -10 in total, Media Heat +4, Cohesion -2, Owner to chair -3); announce that this is his last season (tag star\_exit, as above). Young: welcome the news publicly (Media Heat +2, Cohesion -2); ask what it means for next year (dialogue\_initiation). Owner: urge acceptance (Owner to chair -1 if the chair holds out); back the chair. Coach, GM and Sponsor get short sets.

**Outcome text (one line each):** A: the deal is done and the Star's face tells you everything. B: the clock runs down and the phone does not ring, or rings twice. C: a clever fix that both sides can sell. D: the Owner takes the pen.

**Log tags (both versions):** probing (intel on Opponent Weakness or Rival Desperation, consult, whispers before the decision). Risk (A safe, B bold, C hedge, D delegate). **Facilitator:** watch who asks the Coach or the Star before the clock runs out. Debrief: What did you decide on a guess, and what on a fact?

## C. S17, Credit and Blame (Phase 6)

Three versions, by result: **Champion**, **Runner-up**, **Out**. Same options and tags.

- **Targets:** ego (chair; replies from everyone). About 11 minutes.
- **Scene (Champion):** You won the title and the media wants a hero. **Scene (Runner-up):** you lost the Final by a whisker and the media wants a villain. **Scene (Out):** the season ended early and the Owner wants a name.
- **Stance menu:** (1) I back sharing the credit. (2) I would own the result myself. (3) My concern is how the Owner reads it. (4) I need more information first.
- **Inserts:** Owner: your investors will read the first line of the statement. Coach: your staff has a clause that protects them from public blame. Star or Young (whoever has the higher KPI): the stats make your case better than anyone's.

**Options (chair).** Numbers are for Runner-up; Champion and Out modifiers follow.

- **A) Share the credit and own the misses** (cost 0, tag ego\_yield): Cohesion +3, Fan +1, Media Heat +2. Trust: every other role to chair +3, Owner to chair -2. Serves: none.
- **B) Take the credit** (cost 0, tag ego\_hold): Fan +2, Cohesion -4. Trust: Owner to chair +3, Coach, Star and Young to chair -4 each. Serves: Owner.
- **C) Single out one person** (cost 0, tag ego\_deflect; sub-menu: which role): Fan +1, Media Heat -2, Cohesion -3. Trust: Owner to chair +3. Runner-up and Out: the singled-out role to chair -8 (tag blame\_pushed). Champion: that role to chair +4 and the others -2, plus Star Brand +3 if the Star, or New-Era +3 if the Young player. Serves: Owner.
- **D) Let the Coach front the statement** (cost 1): Coach to chair +3, Fan +1, Cohesion +1, Media Heat +1. Trust: Owner to chair -2. Delegate. Serves: Coach.
- **Modifiers:** Champion: A has Cohesion +5; B has Fan +4; D has Fan +2. Out: A has Fan 0; B has Fan +1.
- **Gain and cost check:** A gains Runway and People, costs Revenue (Media Heat noise, Fan) and People (Owner). B gains Revenue and People, costs Runway and People. C gains Revenue and People, costs Runway and People. D gains Revenue, Runway and People, costs People (Owner).

**Add-ons (cost 1 each, max 2):** Thank the squad by name in public (Cohesion +2, Fan +1; tag credit\_shared). Take the questions alone (Media Heat -2; tag ego\_hold). Call the Sponsor first (Sponsor Relationship +2; satisfies 'early notice').

**Replies (everyone, one tap):** accept the credit or the blame graciously (tag ego\_yield); contest it publicly (tag ego\_hold, public\_oppose, Media Heat +3, Cohesion -2); say nothing. Owner: back the chair; criticise publicly (public\_oppose, Owner to chair -2).

**Outcome text** (Runner-up; by Cohesion band: Low, Mid, High)

- A: Low: the thanks sound hollow in a split dressing room. Mid: a sober, honest statement that the squad respects. High: the squad leaves the season prouder than it entered it.
- B: Low: the credit-taking lands as arrogance and the room goes cold. Mid: the headlines like the confidence and the squad shrugs. High: the squad lets it pass.
- C: Low: a name is attached and the dressing room turns on itself. Mid: the headlines move on; the named person does not. High: the squad closes ranks around the named person.
- D: Low: the Coach reads a script and nobody believes it. Mid: a steady statement from the dugout. High: the Coach's honesty wins the room.

**Log tags:** ego (A ego\_yield, B ego\_hold, C ego\_deflect, D delegate; replies ego\_yield or ego\_hold). Credit shared (add-on). **Facilitator:** watch who says 'I' and who says 'we'. Debrief: Who did you thank, and who did you not name?

## D. S18, Next Season (Phase 6)

- **Targets:** goal, quality vs quantity (chair); commitments (the promise ledger); perspective (restate step). About 11 minutes.
- **Scene:** The retention deadline is in 48 hours. The result is written in: Champion, Runner-up or Out. You can shape next season: who stays, who captains, who is the face. Several promises from this season are due.
- **Stance menu (restate step):** (1) I back keeping the Star. (2) I would back the Young player. (3) My concern is the promises we made. (4) I need more information first.
- **Inserts:** Owner: the cash from a sale would add 6 to next season's purse. GM: the commitment ledger shows who promised what (the GM can see the ledger on this card). Coach: next season's plan needs depth in the middle order.

**Options (chair).** Promise consequences follow rule A6.

- **A) Retain the Star, keep the status quo** (cost 0, tag keep\_star): Star Brand +3, Fan +2, Cohesion +1, New-Era -3, Young Selection Odds -3. Trust: Star to chair +4, Young to chair -4, Sponsor to chair +3. Depth (concentrated). Serves: Star, Sponsor.
- **B) Young player as captain and face** (cost 0, tag change\_face): New-Era +5, Young Selection Odds +4, Star Brand -3, Sponsor Relationship -3, Cohesion -2. Trust: Young to chair +4, Star to chair -5, Sponsor to chair -3. Depth (concentrated). Serves: Young.
- **C) Build depth, spread the budget** (cost 1): Cohesion +3, New-Era +1, OneOffCosts +2. Trust: Coach to chair +3, Owner to chair -2. Breadth. Serves: Coach.
- **D) Sell the Star, rebuild around youth** (cost 1, tag sell\_star): OneOffCosts -6, New-Era +4, Young Selection Odds +3, Star Brand -5, Fan -2, Cohesion -3. Trust: Star to chair -8, Owner to chair +3. Mixed. Serves: Owner, Young. The Star may refuse (his right to veto): cancels the cash; Star to chair -10 in total, Media Heat +4.
- **Gain and cost check:** A gains Revenue and People, costs Runway and People. B gains Runway and People, costs Revenue and People. C gains Runway and People, costs Revenue (cost) and People. D gains Revenue (cash), Runway and People, costs Revenue (brand), Runway and People.

**Add-ons (cost 1 each, max 2):** Speak to the Star first (Star to chair +3; satisfies 'consulted first'). Speak to the Young player first (Young to chair +2). Tell the Sponsor first (Sponsor Relationship +2; satisfies 'early notice'). Publicly thank the Star for his service (Star Brand +2; satisfies 'credited publicly').

**Replies (non-chair):** back the plan; accept quietly; oppose publicly (public\_oppose, Media Heat +3, Cohesion -2). The Star may also announce that this is his last season (star\_exit, rule A5).

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the same faces, the same cracks. Mid: a familiar squad and a quiet mood. High: the squad takes the decision as a sign of stability.
- B: Low: a new captain inherits a split room. Mid: the changeover is awkward but clear. High: the squad cheers the new era.
- C: Low: more bodies, no direction. Mid: a deeper squad with an uncertain face. High: the squad likes the breadth and the plan.
- D: Low: the sale shakes the room and the youth feel exposed. Mid: a bold rebuild, a cautious welcome. High: the squad believes in the rebuild.

**Log tags:** goal (engine rule A6, Phase 2 doc). Quality vs quantity (A and B depth, C breadth, D mixed). Commitments (rule A6 here). Perspective (chair accuracy from the restate step). **Facilitator:** watch the order in which the chair looks at the ledger and speaks to the people owed promises. Debrief: Which promise did you keep, and which did you let go?

## E. What remains after this document

- **Content:** the 24 idea menus (6 phases x 4 ideas); all lifeline reveal texts (48 plus 6 templates); the clash matrix; outcome and reply text gaps for S1 to S3 and others; startup-skin versions of all cards.
- **Guides and outputs:** the facilitator guide (contract script, de-roling script, observation sheet), the debrief deck slide specs, and the individual one-slide report spec.
- **Open design points:** idea menu effects review, bandwidth dial and 'on notice' approvals, whisper retention approval.
- Next: the facilitator guide and the debrief and report specs, as new documents.

## F. Notes for the builder

- All numbers are placeholders for the bot simulation. New content fields: path versions for S16 and S17, the credit-and-blame sub-menu, the promise ledger consequences, the star\_exit flag and the Opponent Weakness parameter.
- Stub any missing replies with TODO markers; do not invent rules.
- Coverage: S1 to S18 are written. A first full-run bot simulation is now possible.
