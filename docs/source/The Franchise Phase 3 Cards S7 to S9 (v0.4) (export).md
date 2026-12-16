# The Franchise: Phase 3 Cards (S7 to S9), v0.4

New document, 12 Dec 2026. A supplement to the main brief (v0.2 plus section 13) and to the Phase 2 doc (v0.3). Earlier documents are not edited. Where this document conflicts with them, this document wins for S7 to S9. S8 is written out in full here, replacing the draft in v0.2.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by simulation.

## A. Phase 3 flow and new engine rules

**Flow:** S7, then the first-half results (2 matches), then S8 (variant by that record), then S9, then the second-half results (2 matches) at phase end, then poll 2, KPIs and couplings. One player chairs all three situations.

1. **Hidden parameters \[Ruling\].** Leak Source (Star camp, Young camp or Staff) and Sponsor Flexibility (High, Medium or Low), fixed per batch. Sponsor Flexibility follows the Sponsor's agenda: A is Low, C is Medium, B is High. Intel (cost 2) returns the true value.
2. **Owner's private promise \[Ruling\].** At game start the batch config gives the Owner a private promise: Star fronts the campaign all season (tag promise:owner\_face\_season). It is checked against the Owner's own later actions tagged change\_face. Breaking it costs OneOffCosts +4 and Sponsor to Owner trust -12.
3. **Captain swap \[Ruling\].** S8 is written with the Young player as captain and the Star as the critic. If the Star is the captain (S3 option C, or the Young player declined), swap the two roles everywhere in S8: the Young player is the critic; Star Brand and New-Era Brand swap; Star to chair trust becomes Young to chair trust, and the reverse.
4. **Escalation modifier \[Ruling\].** If S8 option D was chosen and Cohesion is below 35 when S9 starts, the criticism repeats on the eve of the deadline: Sponsor Relationship -3 at the start of S9.
5. **Exit-notice variant \[Ruling\].** If Sponsor Relationship is below 30 when S9 starts, S9 runs as the exit-notice variant (see S9).
6. **Gain and cost fixes \[Proposed\].** S8 options A, C and D from v0.2 lacked a gain or cost on 2 corners. The numbers below supersede v0.2.

## B. S7, The Leak (Phase 3)

- **Targets:** confrontation, quality vs quantity (chair). About 11 minutes.
- **Scene:** Screenshots from the dressing-room group chat reached a news site. They show players mocking the captain's tactics and one line saying the Star should retire. The story runs in the morning. A second batch of screenshots is promised if nobody comments.
- **Hidden:** Leak Source (Star camp, Young camp or Staff). Intel (cost 2) returns it.
- **Stance menu:** (1) I back a team meeting. (2) I would find the source. (3) My concern is what the press prints next. (4) I need more information first.
- **Inserts:** Star: your name is in the chat; one line says you should retire. Young: you were in the chat but muted it three weeks ago. GM: the news site says the second batch comes in 24 hours if nobody comments.

**Options (chair)**

- **A) Team meeting, no names** (cost 1): Cohesion +3, Fan -1, Media Heat +1. Trust: Star to chair +1, Young to chair +1, Owner to chair -1. Delayed after 2: Cohesion +2 if Cohesion is 35 or more then, otherwise -3. Route group\_direct. Breadth. Serves: Coach.
- **B) Find the source** (cost 2): Cohesion -2; reveals the Leak Source. Trust: if the source is the Star camp, Star to chair -3; if the Young camp, Young to chair -3; if Staff, Star to chair -1 and Young to chair -1 (treated as suspects). Delayed after 1: Cohesion +4, Fan +1; if the source is Staff, also Media Heat -3. Route direct\_private. Depth. Serves: none.
- **C) Public condemnation** (cost 0): Media Heat +5, Cohesion -5, Fan +1. Trust: Owner to chair +2, Star to chair -2, Young to chair -2, Sponsor to chair -2. Route public. Breadth. Serves: Owner.
- **D) Say nothing, tighten the chat rules quietly** (cost 0): Strength +1, Media Heat +4, Cohesion -3, Fan -1. Trust: Coach to chair +2, Owner to chair -2. Route avoid. Serves: Coach.
- **Gain and cost check:** A gains Runway and People, costs Revenue and People. B gains Runway and Revenue (later), costs Runway (now) and People. C gains Revenue and People, costs Runway and People. D gains Trophy and People, costs Revenue, Runway and People.

**Add-ons (cost 1 each, max 2):** Tell the Sponsor first (Sponsor Relationship +2, Sponsor to chair +2; satisfies 'early notice'). Speak to the Star first (Star to chair +3; satisfies 'consulted first'). Speak to the Young player first (Young to chair +2).

**Replies**

- Star: accept; deny involvement publicly (Media Heat +2); ask to see the chat (tags probing and dialogue\_initiation).
- Young: accept; offer to help find the source (tag dialogue\_initiation); go quiet.
- Coach: back the chair; ask to keep it away from training.
- Owner: back the chair; demand names (Owner to chair -1 if the chair refuses).
- Sponsor: accept; demand a statement (Media Heat +2).
- GM: short set.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the room goes quiet and two players avoid eye contact. Mid: a tense, honest talk; two players apologise. High: the squad laughs it off and the story dies.
- B: Low: the source is found but the squad sees a witch hunt. Mid: a short private conversation; the story fades. High: the source apologises and nobody else hears.
- C: Low: the statement lands badly; the chat goes dark and so does trust. Mid: headlines call you tough while the dressing room feels watched. High: the statement reads as strong leadership.
- D: Low: silence looks like weakness and the second batch arrives. Mid: the story drifts and the chat goes quiet. High: the squad respects the calm.

**Log tags:** confrontation route (A group\_direct, B direct\_private, C public, D avoid). Quality vs quantity (A and C breadth, B depth). Probing (intel, consult, whispers before the decision).

**Facilitator:** watch who offers to help and who stays quiet. Debrief: Whose side did you assume the leaker was on, and why?

## C. S8, The Press Conference (Phase 3), full card

The variant is chosen by the first-half record (rule in Phase 2 doc A1): 0-2 is **After a defeat** (default), 1-1 is **After a narrow loss**, 2-0 is **After a win**. Same options and tags.

- **Targets:** confrontation route (chair), ego (the captain's reply), perspective (restate step; chair accuracy). Silent window of 75 seconds after this card. About 11 minutes.
- **Scene (default):** After the defeat the Star tells reporters the captain 'is still learning and the team is paying for it'. The clip is trending. Fan Sentiment is Mid. Sponsors want a statement by evening.
- **Scene (narrow loss):** he says the captain 'is still learning'. **Scene (after a win):** he says the team 'won in spite of the plan'.
- **Stance menu (restate step):** (1) I back a private word first. (2) I would answer publicly. (3) My concern is the sponsors. (4) I need more information first.
- **Inserts:** Coach: you saw the Star icing his knee after the game. Sponsor: your social tracker shows 62% of fan comments side with the Star. Owner: two sponsors called you privately.

**Options (chair)**

- **A) Call him privately first** (cost 1): Cohesion +2, Fan -1, Media Heat 0. Trust: Star to chair +4. Delayed after 2: New-Era -2 (the new captain looks managed). Satisfies 'consulted first'. Route direct\_private. Serves: Star.
- **B) Public rebuke** (cost 0): Media Heat +10, Fan -4, Cohesion -6, Young Selection Odds -3, New-Era +3. Trust: Star to chair -10. Route public. Serves: Young.
- **C) Ask the Owner to handle it** (cost 1): Cohesion +1, Fan +1, Star Brand -1, Media Heat +2. Trust: Owner to chair -3, Star to chair -4. The Owner then picks: a firm public statement (Media Heat +2, Star Brand -2), a quiet word with the Star (Media Heat -1, Owner to Star trust +2), or nothing (Owner to chair -2). Route third\_party. Serves: Owner.
- **D) Say nothing, let results answer** (cost 0): Strength +1, Media Heat +4, Cohesion -3, Fan -1. Trust: Star to chair -3, Coach to chair +2. If Cohesion is below 35 when S9 starts, rule A4 applies. Route avoid. Serves: Coach.
- **Variant changes:** After a win: B has Fan -6 and Media Heat +12; A has Fan 0. After a narrow loss: D has Media Heat +3. Everything else is as above.
- **Gain and cost check:** A gains People and Runway, costs Revenue (Fan) and Runway (later). B gains Revenue and Runway (New-Era), costs Revenue, Runway and People. C gains Revenue and Runway, costs Revenue (Star Brand) and People. D gains Trophy and People, costs Revenue, Runway and People.

**Replies**

- If A. Star: agree a joint line (trust +3, Media Heat -2); accept privately but repeat the doubts publicly later (delayed after 2: Media Heat +4); demand a public apology (public\_oppose, Media Heat +3, Cohesion -2). Captain: respond publicly with grace (Cohesion +1, Fan +1; tag ego\_yield); counter-jab (Media Heat +4, Cohesion -2; tag ego\_hold); stay silent and focus (no effect).
- If B. Star: double down (public\_oppose, Media Heat +5, Cohesion -3); apologise (Media Heat -3, Star to chair +2; tag ego\_yield); go quiet. Captain: thank the chair publicly; distance yourself ('I did not ask for this': Cohesion -2; tag ego\_hold).
- If C or D. Star: say it again (Media Heat +4); let it go. Captain: stay silent; answer on the pitch (no effect).
- Sponsor, Owner, GM and Coach get short sets: back the chair, demand a statement, stay quiet.

**Outcome text** (by Cohesion band: Low, Mid, High)

- A: Low: the call helps but the squad still splits over the clip. Mid: a quiet fix; the clip fades by morning. High: the Star and the captain share a joke in training.
- B: Low: the rebuke tears the dressing room in two. Mid: fans cheer the strength and the Star sulks. High: the squad rallies behind the chair, though the Star's camp does not.
- C: Low: the Owner's statement makes the Star look like a victim. Mid: a firm line, an awkward week. High: the Owner's word settles it and everyone moves on.
- D: Low: the clip runs for three days and the second loss feeds it. Mid: the story fades with the next match. High: the team's form answers the question.

**Log tags:** confrontation route (A direct\_private, B public, C third\_party, D avoid). Ego (ego\_yield, ego\_hold on the captain's reply). Perspective (chair accuracy from the restate step).

**Facilitator:** watch who the chair asks before deciding and whether the captain's player can separate the personal from the professional. Debrief: Who did you ask first? What were you protecting?

## D. S9, The Ultimatum (Phase 3)

- **Targets:** probing, risk, goal (chair); commitments (the promise check). About 11 minutes.
- **Scene (default, Sponsor Relationship 30 or more):** After two bad headlines in a week, the lead Sponsor gives you 72 hours: confirm the Star as the face for the next two seasons, or they review the contract.
- **Scene (exit notice, Sponsor Relationship below 30):** the Sponsor has sent a formal notice that it will exit at season end unless you confirm the Star as the face. Every Sponsor Relationship effect below is multiplied by 1.5 (rounded half away from zero) and option C is replaced by C' below.
- **Hidden:** Sponsor Flexibility (High, Medium or Low); intel returns it.
- **Stance menu:** (1) I back confirming the Star. (2) I would call their bluff. (3) My concern is the cost of losing them. (4) I need more information first.
- **Inserts:** Sponsor (by agenda): A) your board expects the Star as the face and the ultimatum is real. B) your board would accept a new face if the deal is right. C) your board has already trimmed next year's budget and the ultimatum is your cover. Owner: your written promise to the Sponsor carries a penalty of 4 Profit units if broken. GM: the contract's exit clause needs 30 days' notice and a written reason.

**Options (chair)**

- **A) Confirm the Star for two seasons** (cost 0): Sponsor Relationship +6, Star Brand +3, Fan +1, New-Era -3, Young Selection Odds -2. Trust: Sponsor to chair +4, Star to chair +3, Young to chair -4. Creates promise:face\_star\_two\_seasons. Safe. Serves: Star, Sponsor, Owner.
- **B) Call the bluff, offer a Young-led co-branded plan** (cost 1, tag change\_face): Fan -1. Trust: Star to chair -3, Sponsor to chair -2. Delayed after 1, by Sponsor Flexibility: High, Sponsor Relationship +8 and New-Era +4; Medium, Sponsor Relationship -4 and New-Era +2; Low, Sponsor Relationship -10 and Star Brand -2. Bold. Serves: Young.
- **C) Buy two weeks with a joint plan** (cost 1): Sponsor Relationship -2, New-Era +1, Cohesion +1. Trust: Sponsor to chair -1. Delayed after 1: Sponsor Relationship +3. Hedge. Serves: none.
- **C') Offer a rebate (exit-notice variant only)** (cost 1): OneOffCosts +3, Sponsor Relationship +4. Trust: Sponsor to chair +2, Owner to chair -2. Serves: Sponsor.
- **D) Let the Owner decide** (cost 1): Media Heat -1, Cohesion -1. Trust: Owner to chair +1, Sponsor to chair -2. The Owner then picks: honour my promise (Sponsor Relationship +5, Star Brand +2, New-Era -2); break it and back the chair (tag change\_face; Sponsor Relationship -5, OneOffCosts +4, Sponsor to Owner trust -12, New-Era +2); bargain, one season only (Sponsor Relationship +2, Owner to chair +1). Delegate. Serves: Owner.
- **Gain and cost check:** A gains Revenue and People, costs Runway and People. B gains Revenue and Runway (later), costs Revenue (now) and People. C gains Revenue (later) and Runway, costs Revenue (now) and People. C' gains Revenue and People, costs Revenue (rebate) and People. D gains People and (Owner's choice) Revenue or Runway, costs People and Revenue or Runway.

**Replies**

- Sponsor: accept the outcome; escalate publicly (public\_oppose, Media Heat +3); propose a co-branding compromise if B or C was chosen (Sponsor Relationship +2, Sponsor to chair +2).
- Star: thank the chair publicly if A (Cohesion +1); criticise the chair publicly if B (public\_oppose, Media Heat +4, Cohesion -2); accept.
- Young: accept; protest quietly (Young to chair -1); ask for an explanation (tag dialogue\_initiation).
- Coach and GM get short sets.

**Promise check:** face\_star\_season (Phase 2 doc) is broken if its maker picks B or replies 'support Young as face'. The Owner's private promise is broken by the Owner's 'break it' choice.

**Outcome text** (by Sponsor Relationship band: Low, Mid, High)

- A: Low: the Sponsor signs with the tone of a creditor. Mid: a handshake and a tidy joint statement. High: the Sponsor extends early and says so publicly.
- B: Low: the Sponsor walks out of the call and the exit clock starts. Mid: a tough meeting; the Sponsor asks for a rebate. High: the Sponsor admits the new plan is better.
- C: Low: two weeks bought and little trust left. Mid: the Sponsor accepts the delay with a stern note. High: the Sponsor appreciates the courtesy and waits.
- D: Low: the Owner's answer sounds like a retreat. Mid: the Owner takes the call and settles it. High: the Owner and the Sponsor shake hands on a plan.

**Log tags:** probing (intel on Sponsor Flexibility, consult, whispers to the Sponsor before choosing). Risk (A safe, B bold, C hedge). Goal (engine rule A6 from the Phase 2 doc, using the serves lists). Commitments (promise checks).

**Facilitator:** watch whether anyone asks the Sponsor what it actually wants, and whether the Owner mentions the promise. Debrief: Whose interest were you protecting when you chose?

## E. Notes for the builder

- All numbers are placeholders for the bot simulation. New content fields: stance menus, add-on tags, promise codes, route tags, serves lists and ego tags. Add them to the schema.
- Stub any missing replies with TODO markers; do not invent rules.
- Coverage after this document: S1 to S9 written. Next: phase 4 (S10 to S12), then phases 5 and 6.
