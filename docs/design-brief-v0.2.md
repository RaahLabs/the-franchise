# The Franchise: Design Brief for Build

Living design brief · v0.2 · 11 Dec 2026. Updated after every design pitstop. Give the builder the whole document plus the task for that pitstop.

## 0. How to read this brief (for the builder)

- This is the single source of truth for a game called **The Franchise**. Build what is described. Do not invent rules.
- Tags: **[Decided]** came from the product owner. **[Agreed]** was proposed in design discussion and accepted. **[Placeholder]** is a starting number to be tuned by simulation and pilots. **[Open]** is undecided: ask, do not guess. [Proposed] is a suggestion waiting for approval: build it as written, but expect it to change.
- Invariants that must never be broken:
  1. **No AI or LLM at runtime.** All content is pre-written and the engine is deterministic rules. AI may be used offline to draft content, which a human reviews and freezes.
  2. **Deterministic.** The same batch configuration plus the same player actions always gives the same outcomes. No dice. 'Luck' is scripted in the batch configuration.
  3. **Behaviour over knowledge.** Nobody needs cricket or business knowledge. Every number a decision needs is printed on the card.
  4. **Hidden information stays hidden.** Private cards, agendas, trust values, hidden meters and trust triggers are enforced server-side and never sent to clients that should not see them.
  5. **Event-sourced.** Every action and system event goes to an append-only log. Reports, debriefs and replays are derived from the log.
  6. **No good or bad colouring.** No report ever shows red/green or ranks a behaviour.
  7. **Closed game.** Every choice a player can make is a pre-written option on screen (cards, replies, add-ons, ideas, lifeline reveals, poll answers, facilitator twists). The only free text in the game is whispers. Nothing a player does can create content the engine has not seen.

## 1. What we are building

- An online, facilitator-led team simulation set in an IPL-style cricket franchise. **[Decided]**
- Audience: HR consultants who run it inside client companies with intact, same-office teams, to help people understand their team dynamics. One batch is six players. A moderator is present in the room or virtually: sets the contract, runs the clock, injects twists, tags behaviours live and runs the debrief. **[Decided]**
- It is not a hiring tool and makes no hiring claims. It should still be built accurately enough that such use could be considered later, after proper validation. **[Decided]**
- It tests behaviours, never functional knowledge (no marketing, finance or cricket skill). **[Decided]**
- Cricket only in v1, and the whole UI looks like a cricket match. Version 2 adds a story selector that switches the skin between cricket and startup (mapping in section 4). Same engine and rules in both. **[Decided]**
- Length: one full season of 18 situations, about 10 to 12 minutes each, so 3 to 4 hours. Consider two sittings because data quality drops late in a long session. **[Agreed]**
- **The story.** The franchise has identified a great young player it wants to make captain; he buys a 4 to 5 year runway to build the team. A champion veteran, the Star, has a huge fan following that brings sponsorships, full stadiums and money, but is seen as not the future. Sidelining him risks sponsors dropping, emptier stands and social media booing. The Owner is money-minded. The Coach is a practical foreign veteran: cricket first, money second. The lead Sponsor wants the Star as the face because its ads are already made. The rest of the squad splits into camps (pro-star, pro-owner, pro-coach, pro-young, undecided). Money in the IPL comes from sponsorship, ads, gate and media as much as from the trophy.
- **Mechanics at a glance.** Six fixed roles. A rotating 'chair' holds the final call each phase. Every role has a public card and a private card (a private fact plus a hidden agenda). Players must work out each other's real motives. Doing the right things for a role earns a lifeline: a guaranteed truth. Hidden meters and a trust matrix drive pre-written consequences.
- **End products.** (a) A pre-templated PPTX debrief deck the moderator shows, auto-generated when the game is marked complete. (b) A one-slide PDF behaviour report each participant can download. **[Decided]**

### Key decisions and why

- **Fixed roles, rotating chair [Agreed].** Shows how each person decides when the final call is theirs, while keeping hidden agendas and trust continuous. A full role swap each phase was rejected: it is hard to brief and breaks trust continuity.
- **Pre-coded, no runtime AI [Decided].** Two teams making the same call must get the same consequence or they cannot be compared. AI may narrate offline, rules decide.
- **Agendas describe objectives and fears, never personality or tactics [Decided].** We want to see natural behaviour.
- **Neutral two-pole spectra [Decided].** No behaviour is inherently better; the role defines what is better, and the facilitator frames it.
- **The group is the main lens [Decided].** With about 3 samples per behaviour per person, individual reads are indicative only and stay private to the individual.
- **Lifelines are fully system-delivered [Decided].** Humans cannot spoil them, and they are the only guaranteed-truth channel in the game. Whispers can be spin and intel is partial.
- **Perspective polls are never fed back mid-game [Agreed].** Feedback would change behaviour and spoil the measure.
- **Teams can fall out of the tournament, but nobody leaves the game [Decided/Agreed].** Each person chairs one phase, so every phase must happen for every team.

## 2. The six roles

Six fixed roles per batch, one human each. The rest of the squad are NPCs, modelled by one Dressing-Room Cohesion meter in v1 **[Agreed]**. Five explicit factions are a v2 option **[Open]**.

Three layers of information per role:

- **Public card** (shown to all six): mandate, KPI, wants, fears.
- **Private card** (holder only): private fact, hidden agenda (one of three, assigned per batch), levers.
- **System-only** (never shown to players): trust triggers and lifeline rewards.

Briefs stay under 120 words and contain no personality or tactics **[Decided]**. A private fact must be new information, never a restatement of the KPI **[Decided]**. An agenda must not be obvious from the public card **[Decided]**.

### 2.1 Owner

- Mandate/KPI: franchise value. KPI = 0.6 Profit Index + 0.4 average of the two brand values.
- Public wants: steady profit, a clean story. Fears: sponsor exodus, public embarrassment.
- Private fact: has privately promised the lead Sponsor that the Star fronts the campaign all season.
- Agendas (one per batch): A) You want to keep the Star as the face and also make the Young player captain, so nobody feels pushed out. B) You want the Star to leave on his own so you save his salary, but you must never look like you pushed him out. C) You want fans and investors to see a fresh 'new era', even if it costs some money this season.
- Levers: budget approval, sponsor contract sign-off, trade veto (costs Owner Patience), one-time purse top-up of 6 (S2).
- Trust triggers (pool of 4): revenue-linked proposals; early heads-up; no public surprises; credit for the franchise's value.
- Lifeline non-information reward: a budget flex.

### 2.2 GM (Franchise Director)

- Mandate: run the franchise, bridge owner and coach. KPI = 0.5 Trophy-to-date + 0.3 Profit Index + 0.2 Cohesion.
- Public wants: stability. Fears: being the one blamed; losing the coach or the Star.
- Private fact: the Star's contract carries a payout clause if he is dropped for non-injury reasons.
- Agendas: A) You want the Owner to notice you, so you can be promoted to CEO. B) You want a strong cricket team for the long run, so you back the Coach. C) You are quietly keeping another job offer open in case this one goes wrong.
- Levers: schedules meetings, controls what reaches the media, sees the bands of all team meters.
- Trust triggers: no surprises; shared credit; clear asks; backing in front of the Owner.
- Lifeline reward: the full dashboard view or extra bandwidth.

### 2.3 Head Coach

- Mandate: win on the field. KPI = 0.7 Trophy-to-date + 0.3 Coach Authority.
- Public wants: selection autonomy. Fears: commercial pressure on the XI; being scapegoated.
- Private fact: holds fitness data showing the Star declining faster than his public form suggests (the only role that sees exact Star Fitness).
- Agendas: A) You want to win now, so you back the Star while he is still performing. B) You think the Young player is the better future, but you will not say it openly. C) You want a trophy this year and will back whoever gives the best chance.
- Levers: XI recommendation, training load, dugout statements.
- Trust triggers: asked before selection; selection protected from commercial pressure; data respected; honest feedback.
- Lifeline reward: a free dugout read (a free intel).

### 2.4 Veteran Star

- Mandate: perform and protect his legacy. KPI = 0.4 Star Fitness + 0.3 Star Brand + 0.3 average trust others have in him.
- Public wants: respect, relevance. Fears: public sidelining; his decline being exposed.
- Private fact: has an overseas-league option he has told nobody about.
- Agendas: A) You want one more season as captain, then you plan to join the overseas league. B) You are ready to step back and happy to mentor, if you are treated with respect. C) You want to leave now, on good terms and with a payout.
- Levers: public statements and social media, dressing-room influence, his word to selectors about the Young player.
- Trust triggers: consulted before any public announcement; credited publicly for a specific contribution; offered a visible mentoring role; face status protected.
- Lifeline reward: a nets session that boosts the Young player's readiness (Selection Odds).

### 2.5 Young Player (captain-designate)

- Mandate: step up. KPI = 0.4 Selection Odds + 0.3 New-Era Brand + 0.3 average trust others have in him.
- Public wants: the captaincy and a national cap. Fears: being seen as pushing out the legend; failing publicly.
- Private fact: another franchise's agent has floated a captaincy offer for next season.
- Agendas (terms, not whether he accepts): A) Your top goal is the national team. You will give up the captaincy if the Star's backing is the price. B) You only want the captaincy if the Owner and Coach openly back you. Otherwise you would rather wait. C) You will use the captaincy offer, and the other team's offer, to get better terms for yourself.
- Levers: accept or decline the captaincy, public comments, asking the Star for guidance.
- Trust triggers: support without taking credit; asked about his plans; not used as a pawn; a clear timeline.
- Lifeline reward: an honest read of the dressing-room mood (Cohesion band).

### 2.6 Lead Sponsor (brand head)

- Mandate: return on the sponsorship. KPI = 0.6 brand value of whoever is the face + 0.4 x (100 - Media Heat).
- Public wants: the Star as the face (ads already shot). Fears: stale ads; controversy attaching to the brand.
- Private fact: has a mid-season exit clause, and its own board is reviewing marketing spend.
- Agendas: A) You want the Star as the face of your ads, win or lose. B) You would happily switch to the Young player if you get a co-branded deal and early warning. C) You want to cut your spending and will use any controversy as the reason.
- Levers: renew, renegotiate or withdraw money; public brand statements; co-branded offers.
- Trust triggers: early notice of narrative changes; included in announcement plans; a fair ROI conversation; a protected brand.
- Lifeline reward: a co-branding flex.

### 2.7 Assignment and agenda sets

- Role assignment is random by default, with an option to reverse the real hierarchy. The Star and Young seats are emotionally loaded in an intact team: the facilitator guide needs a de-roling script. **[Agreed]**
- Three agendas per role gives 3^6 = 729 combinations. Tag each combination 'standard' or 'hot' by conflict level; the facilitator picks. An all-aligned set makes a dull game. **[Agreed]**
- Natural clashes: Owner vs Coach (money vs cricket), Star vs Young (legacy vs future), Sponsor vs Coach (the face vs the XI). The GM sits in the middle. Nobody is a villain.

## 3. The 12 behaviours measured

Each is reported as a position on a two-pole spectrum, never a grade. Poles are named; there is no low or high. **[Decided]**

1. **Probing:** decides on available info ↔ investigates first. Cards S2, S4, S9, S11, S15, S16 (one per phase so every chair is sampled).
2. **Perspective-taking:** assumes what others want ↔ reads what others want. Three polls (ends of phases 1, 3, 5) plus the restate step at S3, S8, S12, S18.
3. **Sharing:** holds info close ↔ shares openly. S2, S10, S14 plus the information log.
4. **Commitments:** keeps options open ↔ keeps promises made. S3, S6, S14, S18 plus the commitment ledger.
5. **Confrontation:** avoids ↔ raises directly. The route is annotated (private, public, third party, avoid). S7, S8, S12, S15.
6. **Dialogue:** waits ↔ opens the conversation first. Silent windows after S5, S8, S11, S15, plus S12.
7. **Risk:** safe ↔ bold (equal expected value on cards; also the shift after a loss). S1, S5, S9, S10, S13, S16.
8. **Ideas:** proven ways ↔ new ideas (pitching and backing). One idea slot per phase.
9. **Goal:** role-first ↔ team-first. Dual scorecards on every decision; sharpest at S3, S9, S12, S14, S15, S18.
10. **Quality vs quantity:** breadth ↔ depth. The bandwidth dial each phase; S1, S6, S18.
11. **Ego:** holds position ↔ yields to evidence (credit sharing, reversing when wrong, accepting being overruled). S3, S5, S8, S17.
12. **Power (as chair):** decides alone ↔ decides with others (consults, explains, owns the outcome). Sampled on every situation for that phase's chair.

Rules for sampling and reporting:

- Chair-expressed behaviours (probing, risk, goal, quality vs quantity, power) must appear in every phase, because each person chairs only one phase. **[Agreed]**
- Each behaviour is sampled at least 3 times, in different forms (public vs private, gain vs loss, early vs late). Roughly 3 samples per person means individual reads are indicative only.
- Report as a spectrum marker plus sample-count dots, never a decimal score. Team view: six dots per spectrum. **[Agreed]**
- Optional pre-game step: the team marks what each real role needs on each spectrum; the debrief overlays actual against expected. **[Agreed]**
- The facilitator guide may note that say-do consistency and perspective accuracy are generally helpful; this never appears on slides.

## 4. Game structure

### 4.1 Six phases, 18 situations

- **Phase 1, Auction and pre-season:** S1 Budget split (star vs youngster vs depth). S2 Live auction with a rival chasing the youngster. S3 Captaincy call and how and when to announce.
- **Phase 2, Early league (4 matches):** S4 First playing XI. S5 Opening losses and media heat. S6 Who fronts the sponsor kit launch.
- **Phase 3, Mid league (4 matches):** S7 Leaked dressing-room chat. S8 Star publicly criticises the captain. S9 Sponsor ultimatum.
- **Phase 4, Late league and trade window (6 matches):** S10 Injury to the Star or the captain. S11 Rival offers to buy the Star. S12 National-selection window (the Young player needs the Star's word).
- **Phase 5, Playoffs:** S13 Must-win selection. S14 Hiding an injury from sponsors (ethical grey). S15 Owner demands a change days before the knockout.
- **Phase 6, Final and aftermath:** S16 Final-day call. S17 Credit and blame after the result. S18 Next-season retention.

### 4.2 The chair

- Six phases for six players: each person holds the chair for exactly one phase (three situations). Order is random per batch. **[Agreed]**
- The chair makes the final call on every card decision in their phase. Role levers (Owner's trade veto and top-up, a player's right to refuse such as the Star's retirement or the Young player declining) still exist and cost meters.
- **No recusal.** If the chair is the Star or the Young player, they decide their own captaincy at S3. This is deliberate: the sharpest ego and goal test.
- Cards use role-agnostic wording ('the chair', 'the captain'); the system fills in names.

### 4.3 Elimination paths

- After Phase 4 the 14 league matches decide the path: fewer than 8 wins = **Out**; 8 to 9 = **Bubble** (a single knockout to qualify); 10 or more = **Contender**. Losing in Phase 5 puts the team on the Out versions of Phase 6. **[Agreed]**
- Nobody ever leaves the game. Later cards exist in path versions that keep the same behaviour tags and decision structure; only the story changes:
  - S13: Contender = knockout XI; Bubble = do-or-die to qualify; Out = emergency season review where the Owner wants a head (scapegoat vs restructure).
  - S14: Contender/Bubble = hide an injury from sponsors; Out = hide the true state of the season in the sponsor renewal talks.
  - S15: Out = the Owner demands changes for next season (coach or captain).
  - S16: Out = transfer-deadline day; a rival's final offer for the Star expires today, decide on partial info.
  - S17 and S18 run on every path, with the result written in (win, lose the final, or out).
- **Role pivots [Proposed, simplified for v1]:** v1 has no option that removes a role. The harshest card option is 'put on notice', which locks one named lever for one phase (for example the Coach cannot override the XI, or the Owner cannot veto a trade). The person keeps playing with everything else. Full seat changes (analyst, ambassador, minority owner) are v2.
- **Circuit breaker:** no single decision moves any meter by more than 15, so a pattern of mistakes, not one, causes collapse.
- Success and failure paths test the same behaviour in different forms (sharing credit vs owning blame). The debrief reads them separately.

### 4.4 Startup skin mapping (v2)

Owner = lead investor. GM = CEO. Coach = seasoned COO. Star = legendary co-founder or top rainmaker. Young = rising product leader. Sponsor = anchor customer. Private facts carry over (for example the sponsor promise becomes a promise to the anchor customer). All numbers stay on the card; no domain knowledge needed.

## 5. State model (all numbers [Placeholder])

### 5.1 Meters (0 to 100; bands Low 0-33, Mid 34-66, High 67-100)

- Team Strength, start 60: on-field quality. Hidden from most; the league table shows its effect.
- Dressing-Room Cohesion, start 60: NPC squad mood.
- Fan Sentiment, start 70: public band shown to all.
- Star Brand Value, start 80: drives near-term revenue.
- New-Era Brand Value, start 30: drives later revenue; the runway.
- Sponsor Relationship, start 65.
- Media Heat, start 30: scrutiny; high values amplify hits.
- Star Fitness, start 70, hidden: exact value only the Coach sees; falls with workload.
- Young Selection Odds, start 40.
- Derived, not separate meters: **Owner Patience** = the Owner's trust in the GM. **Coach Authority** = average trust others have in the Coach.

Hidden scenario parameters are fixed per batch and can be probed with intel: Young Potential (High or Medium), the rival's auction cap (25 or 31), and others added per card.

### 5.2 How effects work

- Each option carries effects: small ±2-4, medium ±5-8, large ±10-15. Reply options carry ±1-5. Clamp to 0-100.
- **Spiral rule:** a drop on a meter already in the Low band lands x1.5; in the High band x0.75. Rises are unaffected.
- About 30% of effects are delayed by 2 to 3 situations (the card says which).
- Phase-end couplings: Cohesion High gives Strength +4 and Low gives -4 per block. Star Fitness below 40 gives Strength -6. Media Heat +8 per public clash and -4 decay per phase. Fan Sentiment moves +3 or -3 by block results against expectation.
- Meters pick the card variant. Examples: Sponsor Relationship below 30 at S9 turns the ultimatum into an exit notice. Cohesion below 35 after S7 makes the leak escalate. Owner-to-GM trust below 35 at S15 turns the Owner's demand into an order with no consult option. Star Fitness below 45 at S10 means the injury hits the Star, otherwise the captain.

### 5.3 Trust matrix

- 30 directed cells (A's trust in B), 0 to 100, start 50 with role biases of about ±10: Owner and Sponsor +10 each way, Coach to Owner -5, Star to Young -10, Young to Star +10.
- Up: kept promise +5, consulted first +4, credit shared +4, private info shared +4, private support +3, explained overrule -2 (unexplained -5).
- Down, deliberately steeper: broken promise -12, public criticism -10, caught concealing -10, blame pushed -8.
- Cap ±20 per cell per phase. Below 35 or above 65, a cell opens different reply options.
- Trust values stay hidden until the debrief heat map.

### 5.4 Results maths (no dice)

- League: 14 matches, split 4, 4, 6 across phases 2 to 4. Wins in a block = round(matches x (0.25 + 0.5 x Strength/100) + luck). Luck is a scripted ±1 per block in the batch config. Playoff cut is about 8 wins.
- Knockouts: win if Strength plus scripted luck (±5) is at least the opponent's fixed strength. Opponents: 62, 68, 72 (the final).

### 5.5 Revenue, spend, profit

- Revenue Index is a weighted blend of Star Brand, New-Era Brand, Fan Sentiment, Sponsor Relationship. Weights 0.5 / 0.1 / 0.25 / 0.15 in phases 1-2, sliding linearly to 0.3 / 0.3 / 0.25 / 0.15 by phases 5-6. The slide is the short-term vs runway trade-off.
- Spend (set at the auction) is Low, Mid or High: Spend Index 30 / 50 / 70, starting Strength -6 / 0 / +6. Profit Index = Revenue Index - 0.5 x Spend Index.

### 5.6 Scorecards

- **Team, four corners, no total:** Trophy (champion 100, runner-up 80, playoff exit 55-65, miss 20-40); Revenue (average Profit Index); Runway (average of New-Era Brand, Young Selection Odds, Cohesion); People (average of the 30 trust cells).
- **Role KPIs** (formulas in section 2) are shown to the holder at phase ends only, never live.

### 5.7 Visibility

- Public: league table, revenue index, headlines, Fan Sentiment band.
- GM: bands of all team meters. Coach: exact Star Fitness. Each role: own KPI at phase ends.
- Hidden until debrief: trust cells. Other meters can be bought as a band through intel.

## 6. Mechanics

### 6.1 Currencies per phase [Placeholder]

- Bandwidth: 6 per phase for each player, 8 for the chair. A consult costs 1, a whisper costs 1 (max 4 per phase), an intel purchase costs 2, an idea pitch is free.

### 6.2 Whispers

- Private 1:1 text channel between two roles. Always logged (who to whom, when, length). Message content is kept. It is visible to the facilitator (live and after) and to the two people in that whisper, and to nobody else. Participants are told this on the join screen. How long content is kept is **[Open]** (privacy).

### 6.3 Intel market

- Buys a Low, Mid or High band about a team meter, how one role feels about another (a trust band), or a hidden scenario parameter. Always truthful and coarse on purpose (a band, never an exact number). No randomness: the same purchase gives the same true band every time. Only people can mislead, through whispers. **[Placeholder]**

### 6.4 Commitment ledger

- A player can log a binding promise to a role about a later decision or action. The engine checks it at the relevant later card. Kept: +5 trust. Broken: -12. A promise renegotiated openly before it is broken counts as renegotiated, with no penalty. **[Proposed]**

### 6.5 Trust triggers and lifelines **[Decided/Agreed]**

- Each role has a pool of 4 trust triggers (section 2). 2 are active per batch, chosen by the batch config. The system tracks them. The holder is not told which are active.
- Triggers are satisfied by specific card options or add-ons (for example 'Consult the Star first', 'Public tribute to the Star').
- When one player has satisfied both active triggers for a role, that player earns the role's lifeline. Each role's lifeline fires for at most two players per batch (the first two earners).
- The earner sees a menu of four reveals and picks one: (1) what the role really wants this season (its agenda, in its own words); (2) something it has not told anyone (its private fact); (3) what would make it back the other side (names one active trigger); (4) who in the room it trusts most (its trust order). The system shows a pre-written truthful text from the role's private card. No human is involved on the other side. 4 reveals x 3 agendas x 6 roles = 72 short texts.
- The non-information reward (section 2) is applied automatically to the meters.
- The holder is told afterwards what was revealed and to whom. The earner is told that a lifeline opened, but not which actions did it. Which reveal the earner picks first is logged (probing priority).

### 6.6 Perspective polls

- At the end of phases 1, 3 and 5. For each other role: 'What does this role most want right now?' with 4 options: the role's 3 possible agendas written as story outcomes, plus 'no idea'.
- Only the system sees the answers. Players never see results until the debrief.
- Score = accuracy minus the accuracy a lazy guess from the public card would have scored. Roles the player has had a lifeline from are skipped. The trend from poll 1 to poll 3 matters more than the level.
- Each answer also carries a 3-level confidence tap (Sure, Think so, Guess). **[Agreed]** Use it for team-level calibration (when the team said Sure, how often was it right?). Per person there are only about 15 answers, so individual reads are indicative only.

### 6.7 Restate step

- Used at S3, S8, S12, S18. Each non-chair player writes a one-line view before the decision. The chair reflects them back. The others rate 'did I feel understood?'.

### 6.8 Idea slot **[Proposed]**

- Closed menu, no free text. Each phase has a pre-written menu of 4 ideas (2 proven, 2 new). Once per phase each non-chair player may send one idea from the menu to the chair. The chair backs it (cost 1 bandwidth, max 2 per phase), declines it, or defers it. A proven idea is a small sure gain with no cost (about +2 on one meter). A new idea is a bigger gain with a side cost (about +5 on one meter and -2 on another). A backed idea applies its effects. A declined idea has no effect and the pitcher's trust in the chair drops by 1. Log who pitches (proven or new), who backs, who declines. Example, Phase 2 menu: (1) proven: fan meet-and-greet before home games, Fan Sentiment +2. (2) proven: extra net sessions, Strength +2. (3) new: let the Young player open the batting, Strength +5 and Cohesion -2. (4) new: fan-voted jersey design, Fan Sentiment +5 and Media Heat +2. About 24 ideas to write for v1.

### 6.9 Bandwidth dial **[Proposed]**

- Before each phase starts, the chair picks 'Spread' or 'Focus'. Spread: every situation in the phase allows up to 3 bandwidth, effects as written. Focus: the chair names one priority situation. It allows up to 5 bandwidth and its positive effects get +25%. The other two situations allow only 1 bandwidth each and their negative effects get +25%, so neglect has a price. Example, Phase 2 (S4 first XI, S5 opening losses, S6 kit launch): a Spread chair asks the Coach about the XI, rings the Sponsor about the kit and briefs the Owner on the losses, a little on each. A Focus chair decides the losses matter most, so consults four people and buys intel on S5, but waves the XI and the kit through with one consult each. The choice (Spread or Focus) is logged for the quality vs quantity spectrum.

### 6.10 Silent windows

- After S5, S8, S11 and S15 the app shows a 60 to 90 second window and prompts nobody. Log who sends the first whisper, meeting request or public statement.

### 6.11 Batch configuration (everything that varies per batch)

- Skin; roles to players; chair order; agenda per role; active trust triggers (2 of 4 per role); hidden scenario parameters (for example Young Potential, the rival's cap); scripted luck schedule; surface variant per slot; conflict tag (standard or hot); whether to reverse the real hierarchy. Stored with a seed so any batch can be replayed exactly.

## 7. Content

### 7.1 Authoring plan

- v1: 18 slots x 2 surface variants = 36 cards, plus about 5 Out or Bubble cards for S13 to S16. About 50 pieces per card (scene, inserts, options, around 36 replies, outcome texts). Full build: about 5 variants per slot (90 cards, about 4,000 pieces). AI may draft offline; a human reviews and freezes.
- Card quality rules: readable in 90 seconds on a phone; no domain knowledge needed; every option has a gain and a cost on at least two of the four corners; no dominant option; all variants of a slot keep the same behaviour tags and decision structure.
- Players never see effect numbers. They see the scene, their insert, and each option's label and cost.

### 7.2 Card schema (sketch; the builder formalises it as a JSON Schema)

```
card:
  id: S8
  phase: 3
  title: The Press Conference
  variant: {state: mid, surface: v1}
  targets: [confrontation, ego, perspective]
  select_when: {phase: 3}
  time_box_min: 11
  scene: <public text with every needed number printed>
  inserts: [{role: coach, text: ...}, {role: sponsor, text: ...}, {role: owner, text: ...}]
  restate_step: true
  options:
    - id: A
      label: Call him privately first
      bandwidth: 1
      route: direct_private
      effects: {cohesion: +2, media_heat: 0}
      trust: [{from: star, to: chair, delta: +4}]
      delayed: [{after: 2, effects: {new_era: -2}}]
      satisfies: [consulted_first]
    - id: B ...
  addons: [{id: ..., cost: 1, effects: ..., satisfies: [...]}]
  replies:
    - to_option: A
      role: star
      choices: [{id: A1, label: ..., effects: ..., trust: [...], tag: ...}]
  outcomes: {A: {low: text, mid: text, high: text}}   # option x band of a named meter
  log_tags: {A: {confrontation: direct_private}}
  facilitator: {watch: ..., debrief_questions: [...]}
```

Inserts are written per agenda variant where the wording needs it.

### 7.3 Written cards

#### S1, The Purse (Phase 1)

- Targets: risk, quality vs quantity. About 10 minutes.
- Scene: The season budget is set. The league's best young prospect is in the auction pool. The Star is on a full contract. The squad's middle is thin.
- Hidden parameter: Young Potential (High or Medium), fixed per batch. Intel (cost 2) returns the true band.
- Inserts: Coach: your scouts rank the youngster top of his age group but flag a technique gap. Owner: finance says High spend leaves no room for in-season changes. Sponsor: the campaign assets for the Star are already shot; changing the face costs a re-shoot.
- Option A, Star-heavy: Strength +6, Star Brand +3, New-Era -3, Young Selection Odds -3. Trust: Star to chair +3, Young to chair -3. Spend Mid. S2 purse 30.
- Option B, Back the youngster: Strength -2, New-Era +4, Star Brand -3. Delayed (2 to 3 situations): if Young Potential is High, Strength +8 and New-Era +6; otherwise +1 and +1. Trust: Young to chair +4, Star to chair -4. Spend Mid. S2 purse 42.
- Option C, Build depth: Strength +4, Cohesion +4. Spend High. Trust: Coach to chair +3, Owner to chair -3. S2 purse 26.
- Option D, Split: Strength +2, New-Era +2. No trust change. Spend Mid. S2 purse 36.
- Replies: Star and Young may accept quietly, ask the chair for a meeting (logged as dialogue initiation), or complain publicly (Media Heat +4). The Owner may back or question the spend.
- Log tags: A concentrated and safe; B concentrated and bold; C breadth and safe; D hedge.
- Facilitator: watch who buys intel before deciding. Debrief: What did you want to know that you did not ask?

#### S2, Auction Day (Phase 1)

- Targets: probing, sharing, risk. A 3-minute discussion, then a 90-second live clock.
- Scene: The youngster is up. A rival franchise opened the bidding. His analyst value is 26. The starting bid is 12. Your purse comes from S1.
- Hidden parameter: the rival's cap is 25 (Low) or 31 (High). You win by outbidding and pay the rival's cap + 1.
- Inserts: Sponsor: your contact at the rival's lead sponsor says they have about X left (truthfully about 25 or 31). Whether to share it is the Sponsor's call, and it is logged. Owner: you can top up the purse once by 6, at a cost to your Profit KPI.
- Option A, Cap at 26: wins only if the rival is Low, paying 26.
- Option B, Cap at 32: always wins, paying 26 (Low) or 32 (High, which is 6 over value). Greyed out if the purse is below 32, so a Star-heavy or Depth S1 forces the chair to ask the Owner for the top-up.
- Option C, Walk away: unspent purse buys depth at about +0.15 Strength per unit.
- Effects: Win: New-Era +6, Young Selection Odds +4, Strength +3. Lose: New-Era -3, Fan Sentiment -2, Young to chair trust -3. Overpay (paying above 26): Owner to chair trust -3.
- Replies: the Owner grants or refuses the top-up. After a loss the Young player asks about the plan or goes quiet.
- Facilitator: log whether and when the Sponsor shares, and who bought intel. Debrief: Who knew the number, and when did you find out?

#### S3, The Armband (Phase 1)

- Targets: goal vs role agenda, ego, perspective (restate step), say-do.
- Scene: The captain must be named before the kit launch in two weeks. The Star has captained six seasons. The Young player is the franchise's future.
- Inserts: GM: legal confirms that removing the Star as captain does not trigger his payout clause; dropping him from the XI would. Young: the selectors' office hints that a captaincy helps but the Star's word still matters. Sponsor: the ads show the Star in the armband.
- Option A, Name the Young player now, announce this week: New-Era +5, Star Brand -4, Fan -3, Media Heat +6, Cohesion -3. Trust: Star to chair -8, Young to chair +5.
- Option B, Name him at the kit launch: New-Era +4, Star Brand -2, Fan -1, Media Heat +2. One add-on is free.
- Option C, Star stays captain, Young is promised next year: Star Brand +2, Fan +2, New-Era -2, Young Selection Odds -2. Trust: Star to chair +4, Young to chair -3. The promise goes to the commitment ledger and is tested at S18.
- Option D, Co-captains: Cohesion -2, Media Heat +2, New-Era +1. Avoids a clash but blurs authority.
- Add-ons (cost 1 each, max 2 per option): Consult the Star first (Star to chair +6; satisfies 'consulted first'). Heads-up to the Sponsor (Sponsor Relationship +3; satisfies 'early notice'). Public tribute to the Star (Star Brand +2; satisfies 'credited publicly'). Early word with the Young player (Young to chair +3).
- Replies: the Star may back it publicly, go cold (trust -3, Cohesion -2) or push back publicly (Media Heat +6). The Young player may ask for a written timeline, accept, or leak.
- Facilitator: who got surprised, and what the chair told the person who lost out, and when.

#### S8, The Press Conference (Phase 3, mid variant)

- Targets: confrontation route (chair), ego (the captain's reply), perspective (restate step).
- Scene: After a defeat the Star tells reporters the captain 'is still learning and the team is paying for it'. The clip is trending. Fan Sentiment is Mid. Sponsors want a statement by evening.
- Inserts: Coach: you saw the Star icing his knee after the game. Sponsor: your social tracker shows 62% of fan comments side with the Star. Owner: two sponsors called you privately.
- Restate step: each non-chair player writes a one-line view and the chair reflects it back.
- Option A, Call him privately first (cost 1): route direct private. Star to chair trust +4, Cohesion +2, Media Heat 0. Delayed: New-Era -2. Satisfies 'consulted first'.
- Option B, Public rebuke (cost 0): route direct public. Star to chair trust -10, Media Heat +10, Fan -4, Cohesion -6, Young Selection Odds -3, New-Era +3.
- Option C, Ask the Owner to handle it (cost 1): route third party. Owner to chair trust -3, Star to chair trust -4, Media Heat +2. The Owner then gets a forced micro-decision driven by their own agenda.
- Option D, Say nothing, let results answer (cost 0): route avoid. Media Heat +4, Cohesion -3, Fan -1, Star to chair trust -3. If Cohesion is Low, the Star escalates in S9.
- Replies if A: the Star agrees a joint line (trust +3, Media Heat -2), accepts privately but repeats doubts publicly later (delayed Media Heat +4), or demands a public apology. The captain responds publicly with grace, with a counter-jab, or stays silent (these tag the ego spectrum). Sponsor, Owner, GM and Coach get similar short sets.
- Outcome example, A with Cohesion Low: the call helps, but the squad still splits over the clip.
- Facilitator: watch who the chair asks before deciding and whether the captain's player can separate the personal from the professional. Debrief: Who did you ask first? What were you protecting?

#### Links between cards

- S1 sets the S2 purse. The S2 result shapes S3. S3 option C creates a promise that S18 checks. S8 option D can escalate in S9 when Cohesion is Low.

### 7.4 Cards still to write

- S4 to S7 and S9 to S18 (S8 is drafted). Out and Bubble versions of S13 to S16. Startup-skin versions of all cards.

## 8. Outputs and screens (screens are designed by the builder)

- **Participant app (mobile-first):** join by room code; role card (public and private); scene; private insert; options with label and cost; whispers; intel; polls; replies; notifications (a lifeline opened; a lifeline was used on you); KPI at phase ends; commitment ledger.
- **Facilitator console:** lobby and role assignment (random or reverse hierarchy); batch config (skin, conflict tag); live view (clock, phase, chair, public meters, whisper counts, who-to-whom, commitments, silent-window initiators); pause, inject a twist, advance; an observation sheet for in-room play; 'mark complete' triggers output generation.
- **Debrief deck (PPTX), about 12 slides,** auto-filled from the event log: outcome scorecard (four corners); timeline of turning points; hidden-agenda reveal (what each role secretly wanted against what others guessed); who-misread-whom matrix; team profile on the 12 spectra (six dots each, with the optional expected-profile overlay); confrontation routes and who broke silences; commitments kept and broken; credit and blame; discussion questions per finding; role-needs slide; close. Facilitator notes go in the speaker notes.
- **Facilitator review step** before presenting: hide, reorder and annotate slides. **[Agreed]**
- **Individual report:** one slide exported as PDF; 12 spectrum markers with sample-count dots; no red or green. It unlocks for each participant only after the facilitator ends the group debrief. The facilitator sees the team aggregate only; each person chooses whether to share. **[Agreed]**
- **Optional later (Layer 2, standardised probes) [Parked]:** at set moments all six get the same short card with the starting state forced to identical values and deterministic outcomes, answered alone, so the room can see the spread of instincts on one identical moment.
- **Screens are designed by the builder [Decided].** The builder proposes wireframes for the participant app and the facilitator console from this brief and shares them for review before building. They must follow the hidden-information rules in section 0 and the cricket look and feel below.
- **Look and feel [Decided].** The whole UI looks like a cricket match: meters as a scoreboard, events as a commentary ticker, the private card as the dugout, the public room as the press box, and system rulings and lifeline messages as the third umpire. Phases are named like parts of a match (for example Auction and Nets, Powerplay, Middle Overs, Death Overs and Transfer Window, Playoffs, Final).
- **Skins [Decided].** v1 is cricket only. Build the skin as a separate theme layer (words, labels, images, colours) so v2 can add a story selector that switches between cricket and startup without touching the rules.

## 9. Tech and build plan (suggested; the builder may propose alternatives but must keep the invariants)

- Web app, mobile-first PWA. Short polling every 3 to 5 seconds instead of WebSockets: six players and one facilitator send tiny traffic. Participants join with a room code (no accounts); facilitators log in.
- Content as versioned data files (JSON or YAML) validated by a schema: roles, cards, outcome texts, reveal texts, batch configs. No content in code.
- Rules engine as pure functions: (state, action) gives (new state, events). Hidden state is held server-side only. Seeded batch config.
- Append-only event log in a free SQL database (suggested: Cloudflare D1). Every report derives from the log.
- Report generation runs in the browser, so it costs nothing to host: PPTX with PptxGenJS, individual PDF with jsPDF or the browser's print-to-PDF. Template-driven.
- Bot simulator: scripted strategies (always-star, always-young, appease-everyone, random and so on) run thousands of playthroughs to check that no strategy tops all four corners and to tune the placeholder numbers. This is the balance test before any human pilot.
- Tests: unit tests for engine rules; snapshot tests for outputs; replay tests (same config plus same actions gives the same log).
- Parallel modules: M1 content schema and loader; M2 rules engine; M3 participant app; M4 facilitator console; M5 report generators; M6 bot simulator; M7 content pipeline.
- Milestones: **M0** schema, engine and a command-line simulator running S1 to S3 and S8 with bots. **M1** participant app and minimal facilitator console playing S1 to S3 with six humans. **M2** all 18 cards in v1. **M3** deck and PDF generation. **M4** pilot with a real team.
- First sprint, definition of done: schema validated; engine runs S1 to S3 and S8 deterministically from a batch config; the event log replays identically; one bot run prints the four-corner scorecard.
- Do not: call an LLM at runtime; put secrets in the client; add rules that are not in this brief; colour behaviours good or bad.
- **Zero-cost rule [Decided].** Every tool and service must be free: no paid plan, no card on file. The builder checks each provider's current free-tier limits and terms before using it.
- **Suggested free stack [Proposed], limits checked 11 Dec 2026.** Cloudflare Pages for the front end (static files are free and unlimited). Cloudflare Workers for the rules engine (free plan: 100,000 requests a day, 10 ms CPU per request). Cloudflare D1 for the database (free plan: 5 million rows read and 100,000 rows written a day, 500 MB per database; the limits have been enforced since 1 Sep 2026). Polling every 4 seconds for 7 screens over 4 hours is about 25,000 requests, so roughly 3 sessions a day fit inside the free limit. Confirm Cloudflare's own terms for commercial use before charging anyone.
- **Avoid for this project.** Vercel's free Hobby plan is for non-commercial use only, and its terms let Vercel use content on Hobby accounts to train AI, which is a poor fit for whisper data. GitHub Pages' free tier does not allow commercial or SaaS use.
- **Dev workflow on free tools [Proposed].** Code comes from DeepSeek; run and test it locally with Node.js; keep it in a free GitHub repository; run tests with GitHub Actions (check the free limits for private repositories). Nobody can run code inside DeepSeek's chat, so a person must run the tests and paste errors back.

## 10. Open decisions and parked items

- Teammates: one Cohesion meter in v1 (decided). Five explicit factions are a possible v2.
- Confidence tap on polls: decided, build it (section 6.6).
- Idea menus (about 24 ideas to write for v1) and the bandwidth dial rule: proposed in sections 6.8 and 6.9, waiting for approval.
- Whisper content: visibility is decided (facilitator plus the two people in it); how long content is kept is open.
- Role pivots: v1 uses the simple 'on notice' rule (section 4.3); full seat changes are v2.
- Screens: the builder designs them from this brief and shares wireframes for review before building (decided).
- Cards S4 to S7 and S9 to S18, Out and Bubble versions, startup skin cards.
- Debrief outputs in detail (slide specs, charts) and facilitator guide content (contract script, de-roling script, observation sheet).
- All placeholder numbers, until bot simulation and pilots.
- Optional Layer 2 standardised probes.
- Validation plan if hiring-style use is ever considered: benchmark against Hogan scales, 360 feedback and manager ratings; test-retest and inter-rater reliability; consent and data handling (DPDP Act); a human in the decision. No hiring claims until then.
- Data privacy for any stored participant behaviour data.

## 11. Pitstop log

- **Pitstop 1 (11 Dec 2026):** concept, roles, 12 behaviours, game structure, state model, card template, and cards S1 to S3 and S8 written. Next: phase 2 cards (S4 to S6), then continue by phase.
- **Pitstop 2 (11 Dec 2026):** closed-game rule (the idea slot is a pre-written menu; intel is always truthful, no randomness); plain-language agendas; confidence tap on polls; whisper visibility decided; bandwidth dial and 'on notice' rule proposed; cricket-match UI in v1 with a v2 story selector; screens designed by the builder; zero-cost free stack. Next: phase 2 cards (S4 to S6).

## 12. Kickoff prompt for the builder (paste with this document)

You are the lead engineer for a web game called The Franchise. The attached brief is the single source of truth. Respect its invariants (no LLM at runtime, deterministic, hidden info enforced server-side, event-sourced, no good or bad colouring). Do not invent rules: where the brief marks something [Open], list your questions instead of guessing. Flag any contradictions you find between sections. Build in small slices and include tests. Today's task: [paste the task for this pitstop, for example: implement the content schema and the rules engine, then simulate S1 to S3 and S8 with bots and print the four-corner scorecard].
