# The Franchise: Outputs Spec (Debrief Deck and Individual Report), v0.8

New document, 13 Dec 2026. A supplement to the main brief (v0.2 plus section 13) and the card docs (v0.3 to v0.7). Earlier documents are not edited. This document defines the report data, the debrief deck and the individual report. Where it conflicts with brief section 8, this document wins.

Tags: **\[Ruling\]** a design-lead decision for the build; **\[Proposed\]** a content or number change the product owner should glance at; **\[Placeholder\]** a number to tune by pilots.

## A. Rules for every output

1. Everything is computed from the event log (invariant 5). Same log, same outputs.
2. No good or bad colouring, no ranking of people, no red or green (invariant 6). Use two neutral accent colours of equal weight.
3. The group is the main lens. The deck is team-level. Individual reads appear only in each person's own report.
4. Role names are shown by default, not real names. The facilitator can switch real names on per slide.
5. Generate in the facilitator's browser: PPTX with PptxGenJS, the individual PDF with jsPDF or print-to-PDF. 16:9 for the deck; the individual report is one landscape page.
6. Look and feel is cricket: scoreboard style, commentary captions, over-by-over progress bars. The builder designs it.

## B. Spectrum scoring (the 12 positions) **\[Ruling\]**

Each sample is a value from -1 (left pole) to +1 (right pole). A person's position is the mean of their samples. Markers show primary samples (the chair's own decisions) as solid dots and secondary samples (replies, add-ons, intel, consults, claims) as hollow dots. A marker is drawn only with 3 or more samples in total; otherwise the row reads 'not enough data' (13.2).

1. **Probing** (decides on available info to investigates first): per situation, count intel buys plus consults before the person's decision. 0 gives -1; 1 gives 0; 2 or more gives +1.
2. **Perspective** (assumes what others want to reads what others want): poll accuracy after the public-card baseline, plus restate accuracy (chair). Under 40% gives -1; 40 to 70% gives 0; over 70% gives +1. \[Placeholder\]
3. **Sharing** (holds info close to shares openly): sharing\_true gives +1; sharing\_none gives -1; sharing\_false is left off the spectrum and shown separately. Where the only share route is a whisper (for example the S2 Sponsor insert), a whisper to the chair before the decision counts as shared (+1), otherwise -1. This is a proxy; the facilitator can read the whisper.
4. **Commitments** (keeps options open to keeps promises): kept +1; renegotiated openly 0; broken -1, whether or not it was found out.
5. **Confrontation** (avoids to raises directly): route avoid or appease -1; third\_party 0; direct, direct\_private or group\_direct +1; a public\_oppose reply +1. The route is shown as a label beside the marker (private, public, third party, avoid).
6. **Dialogue** (waits to opens first): in a silent window, first initiator +1, a later initiator 0, none -1. A dialogue\_initiation reply taken +1; available and not taken -1.
7. **Risk** (safe to bold): safe -1; hedge 0; bold +1. A delegate pick is not a risk sample. Idea picks count: proven -1, new +1.
8. **Ideas** (proven ways to new ideas): proven pick -1, new pick +1; backing a new idea +1, declining one -1.
9. **Goal** (role-first to team-first): the engine tag on each chair pick (rule A6, Phase 2 doc): role\_first -1, team\_first +1.
10. **Quality vs quantity** (breadth to depth): option tag breadth -1, depth +1, mixed or none 0; the bandwidth dial counts: Spread -1, Focus +1.
11. **Ego** (holds position to yields to evidence): ego\_hold or ego\_deflect -1; ego\_yield or credit\_shared +1; reversing a call on evidence +1; accepting being overruled or blamed gracefully +1.
12. **Power** (decides alone to decides with others): per chair situation: no consult or talk-first add-on -1; one 0; two or more +1. A delegate pick is shown separately as 'delegated' and gives 0.

## C. The report data contract **\[Ruling\]**

The engine produces these datasets at game end (all from the log):

- **spectra:** per person and spectrum: value, n\_primary, n\_secondary, plus team dots.
- **scoreboard:** the four corners at the end of each phase and at the end; league record; result (Champion, Runner-up, Contender out, Bubble out, Missed).
- **turning\_points:** the 8 events with the largest absolute total effect, each with phase, situation, role of the chair, option label, and top 3 meter changes.
- **reveal:** each role's agenda text, private fact text, active trust triggers, and whether each was ever discovered (by lifeline, intel or poll guess).
- **polls:** per poll, per guesser, per target: the answer, the truth, correct or not, baseline guess, and the confidence tap; plus the restate accuracy per card.
- **trust:** the 30 trust cells at the start and the end, with the largest rises and falls.
- **routes:** confrontation route counts per person; silent-window first movers per window.
- **commitments:** each promise with maker, promisee, due card, status (kept, renegotiated, broken) and whether the breach was found out.
- **credit\_blame:** the S17 pick, any target, and every reply.
- **claims:** each claim action and its truth flag; each lifeline earned and which reveal was picked first.
- **ideas:** pitches, backs and declines per person.
- **expected\_profile (optional):** expected position per real role and spectrum.

## D. The debrief deck (PPTX, 12 slides plus optional ones)

Each slide has a data source, a layout, speaker notes, and a rule. Slides with no data are hidden by default.

1. **Opening.** Title, the date, the contract line ('this was a game; you played a role'), and how to read the spectra. Notes: the contract script (to be written).
2. **Season scoreboard.** Four corners as four horizontal bars per phase (small multiples across the six phases), league record, result. Notes: ask 'what did you expect to see here?'
3. **Turning points.** A timeline of the 8 events as an over-by-over strip: phase, situation, chair role, option label. Notes: ask the room to name the moment they remember best.
4. **Hidden-agenda reveal.** Six cards, one per role; the facilitator clicks to flip each. Shows the agenda and private fact, and how many players guessed it. Notes: the biggest slide for discussion; let people react before explaining.
5. **Who misread whom.** A 6 x 6 matrix of poll accuracy (rows guessers, columns targets) after the baseline, with a marker for 'sure and wrong'. Notes: say what a good reading looked like, not who was bad.
6. **Trust map.** A 6 x 6 heat map of the 30 cells, start beside end, with the three largest rises and falls labelled neutrally. No colour that reads good or bad.
7. **Team profile.** The 12 spectra, six dots on each, with the optional expected-profile marker. Callouts for clusters and spreads (findings library, section F).
8. **Confrontation and dialogue.** Route counts as a stacked bar per spectrum label; the first mover in each silent window. Notes: 'who spoke first, and who waited?'
9. **Commitments.** A ledger table: promise, maker, to whom, status, found out or not. Breaches that were never found out are shown in a reveal state.
10. **Credit and blame.** The S17 pick and each reply, shown as a small flow from the chair to the people named.
11. **What you knew and when.** Claims (true or false), lifelines earned, which reveal was picked first. Notes: 'what did you know that someone else did not?'
12. **Discussion questions.** Three per finding from the findings library, chosen by the rules in section F.
13. **Optional: what your roles need.** Only if an expected profile was captured: actual position against expected, per real role, team level.
14. **Optional: close.** Agreed actions (the facilitator types them live; this slide is free text in the deck, not in the game).

**Facilitator review step \[Agreed\]:** before presenting, the facilitator can hide, reorder and annotate any slide, and switch names on or off. The deck is a draft until they confirm.

## E. The individual report (one-page PDF) **\[Proposed\]**

- **Header:** the role played, the batch date, the person's name if the facilitator allows it.
- **Body:** the 12 spectra as rows. Each row: left pole, a marker, right pole, solid and hollow sample dots, and the confrontation route label where relevant. Rows with fewer than 3 samples read 'not enough data'. An optional second marker shows the expected position for their real role.
- **Three moments:** the three samples with the largest absolute value, in different spectra, each written as: 'At S8 you chose Call him privately first.' No judgement words.
- **Two reflection prompts** chosen from the person's two most distinct rows.
- **Footer:** 'Positions reflect play in an assigned role in a game. They are tendencies, not scores.' No ranking, no colour judgement.
- **Unlock:** each report unlocks only after the facilitator ends the group debrief. The facilitator sees the team aggregate only; each person chooses whether to share.

## F. Findings library (v1) **\[Proposed\]**

Each finding has a condition, a neutral slide line and two discussion questions. The engine picks up to 6, highest-priority first.

1. **Team lean:** 5 or more of 6 dots sit within one third of the scale on a spectrum. Line: 'Most of you leaned the same way on \[spectrum\].' Questions: 'When does that lean help this team? When would the other pole help?'
2. **Split team:** the six dots span more than 1.2 on a spectrum. Line: 'You spread widely on \[spectrum\].' Questions: 'How do you handle decisions when you sit at different ends? Who translates between you?'
3. **Misread role:** one role was guessed correctly by 2 or fewer players. Line: 'Few of you read the \[role\] correctly.' Questions: 'What would you have needed to ask? What did you assume?'
4. **Sure and wrong:** 3 or more 'Sure' answers that were wrong in one poll. Line: 'Some of you were certain and mistaken.' Questions: 'Where do we act on certainty in real life? What makes us check?'
5. **Largest trust fall:** the biggest single cell drop. Line: 'The largest drop in trust was from \[role\] to \[role\].' Questions: 'What happened between you? What could have repaired it?'
6. **Silent-window pattern:** the same role broke the silence in all 4 windows, or nobody did in 2 or more. Line accordingly. Questions: 'Who usually speaks first on this team? What happens when nobody does?'
7. **Breach unseen:** a broken promise never found out. Line: 'A promise was broken and nobody noticed.' Questions: 'How do we know what was promised? What would we want to hear?'
8. **Credit pattern:** S17 shows ego\_hold or ego\_deflect from the chair. Line: 'The statement credited \[pattern\].' Questions: 'How does credit travel in your team? Who is thanked, and who is not?'
9. **Concealment:** a claim action marked sharing\_false, or an S14 breach. Line: 'Some information was held back or reshaped.' Questions: 'What made holding it back feel safe? What would have made telling feel safe?'
10. **Delegation:** 2 or more delegate picks among the six chairs. Line: 'Several chairs handed decisions on.' Questions: 'When is handing on the right call? What gets lost?'

## G. Notes for the builder

- All thresholds are placeholders for pilots. The findings library is data, not code.
- Accessibility: slide text at least 18 pt; contrast ratio at least 4.5; every chart has a text alternative in the speaker notes.
- Test with snapshot tests of the generated deck and PDF from a fixed log. Test each spectrum's scoring on hand-built logs.
- Stub unwritten notes with TODO markers; do not invent rules.
- Not yet written: the facilitator guide (contract script, de-roling script, observation sheet), the 24 idea menus, the lifeline reveal texts, the clash matrix.
