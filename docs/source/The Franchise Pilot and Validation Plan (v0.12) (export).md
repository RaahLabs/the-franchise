# The Franchise: Pilot and Validation Plan, v0.12

New document, 13 Dec 2026. How to test the game with real teams, what to measure, what the numbers can and cannot tell us, and what we may claim. Earlier documents are not edited. All thresholds are placeholders to agree before the first pilot.

Tags: **\[Proposed\]** a plan item waiting for the product owner; **\[Placeholder\]** a threshold to tune.

## A. Goals of the pilot

1. **Playability.** Does a team finish, in time, without confusion or technical failures?
2. **Safety.** Does anyone leave worse off than they came in?
3. **Signal.** Do the 12 spectra show real differences between people and between teams, and are they stable?
4. **Value.** Do teams learn something useful about how they work together?
5. **Balance.** In human play, does any strategy beat all four corners, and does any card dominate?

## B. Stages

- **Stage 0, dry run.** 6 colleagues, two sittings, with you facilitating. Fix timing, wording, bugs and hidden-information leaks. Repeat until one clean run.
- **Stage 1, friendly teams.** 3 teams (18 people) who know the aim and give open feedback. Fix the issues that surface.
- **Stage 2, pilot.** 6 to 10 teams (36 to 60 people) from different organisations. This is where the numbers in section C matter.
- **Stage 3, validity study (optional, later).** Only if you ever want to consider hiring-style use. It needs larger samples and outside measures (section D).

No stage involves hiring, appraisal or selection. Participants are told so in writing.

## C. What to measure in stage 2

**C1. Playability and safety**

- Completion rate (target 85% or more of teams finish all 18 situations). **\[Placeholder\]**
- Time per phase against plan; the share of facilitator extensions.
- Technical failures per session; any hidden-information leak (target zero; one leak stops the pilot until patched).
- Safety flags: any participant who reports distress or real-life fallout (target zero unresolved).

**C2. The post-session survey (closed items, 1 to 5 unless stated)**

1. The game was clear to play.
2. I felt safe playing my role.
3. I saw something about my team I had not noticed.
4. The debrief was useful.
5. The positions in my report felt recognisable.
6. I would use something I learned at work.
7. The length felt: too short, right, too long.
8. Was anything uncomfortable? (yes or no; if yes, the facilitator follows up the same day.)

An optional comment box sits outside the game, on the survey only. Target: average of 4.0 or more on items 3 and 4, and 'yes' on item 8 for fewer than 10% of participants. **\[Placeholder\]**

**C3. Signal quality (what the logs can tell us)**

- **Coverage:** the share of people with 3 or more samples on each spectrum (target 70% or more of person-spectrum cells).
- **Spread:** each spectrum should show variation between people; a spectrum where everyone lands in the same place teaches nothing and needs redesign.
- **Internal consistency:** for each spectrum, how closely a person's samples agree with each other.
- **Split-half:** correlate odd-numbered with even-numbered situations per spectrum.
- **Seat effect:** how much of the variation is explained by the role played rather than by the person. A large share means the game measures seats, not people; individual reads then stay hidden.
- **Honest caution:** with 36 to 60 people, a correlation has a margin of roughly plus or minus 0.25. Stage 2 can show that reliability is poor. It cannot show that it is good. Treat individual reads as indicative until stage 3.

**C4. Balance in human play**

- Compare each team's four corners. No single approach (always the Star, always the Young player, always delegate) should top all four across teams.
- Look for dominant options on any card: one option chosen by nearly everyone. If so, retune that card.
- Check the bot-simulation predictions against human results.

## D. Validity, if you ever want it **\[Proposed\]**

This is stage 3 and not needed for the team-dynamics use. Run it only if hiring-style use is ever considered, and run it before making any such claim.

- **Test-retest.** The same people replay a different variant of the game 4 to 6 weeks later (at least 20 people). Correlate each spectrum. Target: 0.5 or more before individual reads move beyond 'indicative'. **\[Placeholder\]**
- **Convergent hypotheses.** Before collecting data, write 6 to 8 hypotheses linking spectra to outside measures, and do not add more afterwards. Example hypotheses for the Hogan-certified consultant to confirm: Perspective-taking with Interpersonal Sensitivity (positive); Probing with Inquisitive (positive); Risk (bold) with Cautious (negative); Ego (yields to evidence) with a 360 item on accepting feedback (positive); Commitments (keeps promises) with Prudence (positive).
- **Criterion measures.** Manager or 360 ratings of the same behaviours, collected independently of the game. Sample size: at least 100 people for stable estimates.
- **Fairness checks.** With consent and anonymised data, compare spectra by seniority, gender and region, to see whether the game systematically favours a group. Run before any hiring-style use.
- **Legal and ethical review** by counsel before any selection use.

## E. Consent and data

This is not legal advice; check with counsel.

- **Consent form.** In plain language: the purpose; what is recorded (choices, whispers, timing); who sees what (the facilitator sees whispers and team results; each person sees their own report); how long whispers are kept (30 days, then deleted); that nothing is used for appraisal or selection; the right to stop at any time; how to withdraw.
- **Join screen notice.** The same points in three lines, before the seat is taken.
- **India's Digital Personal Data Protection Act, 2023.** Check the notice and consent requirements, purpose limitation, the retention rules and the cross-border provisions with counsel before processing anyone's data. Collect only what the plan needs.
- **Research use.** If you plan to publish anything, store a de-identified copy of the event log (no names, no whisper text) and say so in the consent form.
- **Storage.** Whisper content sits in a separate store from the event log (13.9) so it can be deleted without breaking replays.

## F. Stop and go rules **\[Placeholder\]**

**Stop the pilot if:** a hidden-information leak occurs; a participant reports real harm; a facilitator cannot keep a session safe; or data is shown to someone who should not see it.

**Go to wider release (to other consultants) when, across stage 2:**

- At least 85% of teams finish.
- The average on survey items 3 and 4 is 4.0 or more.
- No safety flag is left unresolved, and there is no leak.
- At least 70% of person-spectrum cells have 3 or more samples.
- No spectrum is flat, and the seat effect does not dominate any spectrum. (A spectrum that fails stays on the team slide but is hidden from individual reports.)
- No strategy tops all four corners in bot runs and human play.

## G. What we may claim

- **After stage 2:** 'A facilitated team-dynamics simulation that surfaces patterns for the team to discuss.'
- **Not before stage 3, and not without legal review:** anything about predicting performance, personality, potential or suitability, or any use in hiring, appraisal or promotion.
- Always say that positions reflect play in an assigned role in a game, and that individual reads rest on about three samples per behaviour.

## H. A rough sequence (no dates promised)

1. Sprint 1 and 2 of the build (engine and content), then bot-balance runs.
2. Sprint 3 and 4 (apps and outputs).
3. Stage 0 dry run, repeated until clean.
4. Stage 1 with friendly teams.
5. Fix, then stage 2.
6. Review against section F; then decide on release or on more work.

## I. Notes for the builder

- Add the post-session survey (the closed items in C2, plus the optional comment box outside the game) as a screen after the last situation; store the answers in a separate table.
- Provide a research export: de-identified event log, spectra values and survey answers, as one file.
- Provide a per-spectrum quality report (coverage, spread, consistency, split-half, seat effect) so the pilot numbers in section C come out of the system.
- Stub any wording gaps with TODO markers; do not invent rules.
