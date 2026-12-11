# Wireframes — first proposal for review

Status: **proposal, not built.** The brief asks the builder to share wireframes before building UI. These are the first pass for the participant app and the facilitator console.

## 1. Design principles

- **Mobile first.** One thumb, one decision at a time. The phone is the participant's dugout; the facilitator console is a laptop/tablet screen.
- **Cricket broadcast, not a dashboard.** The match is the frame: scoreboard, commentary ticker, dugout, press box, third umpire. Numbers are scoreboard numbers, not KPI dials.
- **No good/bad colouring.** Never red/green for behaviour or meter movement. Use neutral ink, cream, pitch green and brass; bands are words (`Low`, `Mid`, `High`) and position, not traffic lights.
- **Hidden information is visible only where it belongs.** Private cards are in the dugout; the public room is the press box; system rulings arrive as third-umpire messages. Nothing on a shared screen reveals a private card, trust cell, poll answer or whisper.
- **Closed choices.** Every action is a button, card or menu. Only whispers have a text field (pending Q1 for restate/commitments).
- **Quiet by default.** No confetti, no streak counters, no "correct" feedback. The game shows consequences, not praise.

## 2. Visual language

| Element | Treatment |
|---|---|
| Header | Scoreboard strip: phase, situation, chair, clock, bandwidth. Tabular numerals. |
| Commentary | Thin ticker under the header: last 3 public events, newest first. |
| Public card | Press-box panel: mandate, KPI, wants, fears. Cream paper on ink. |
| Private card | Dugout panel: darker surface, brass edge, "Only you" label. |
| Options | Full-width rows, label plus bandwidth chips. No effect numbers. |
| Meters | Horizontal scoreboard bars with band words. No red/green. |
| System messages | Third-umpire modal: square, brass rule, short ruling text. |
| Actions | Whisper, Intel, Idea, Commitments in a bottom action bar. |

Palette proposal: ink `#101820`, cream `#F4EBDD`, pitch `#1F5A43`, brass `#C9A227`, fog `#8A9499`. Brass is the only accent; it marks attention, not quality.

## 3. Participant app

### 3.1 Join

```
┌──────────────────────────────┐
│  THE FRANCHISE               │
│  Room 7K2Q                   │
│                              │
│  Your name                   │
│  [________________________]  │
│                              │
│  [ Join the dressing room ]  │
│                              │
│  Whispers are private to the │
│  two people in them and      │
│  visible to the facilitator. │
└──────────────────────────────┘
```

After joining: a waiting screen with the six seats. The facilitator assigns roles (random or reverse hierarchy). The participant sees "Seat assigned" when the lobby starts.

### 3.2 Role reveal

```
┌──────────────────────────────┐
│  YOUR SEAT · OWNER           │
│  ┌─ PRESS BOX ─────────────┐ │
│  │ Mandate: franchise value│ │
│  │ KPI: 0.6 Profit + 0.4   │ │
│  │      brand average      │ │
│  │ Wants: steady profit,   │ │
│  │        a clean story    │ │
│  │ Fears: sponsor exodus,  │ │
│  │        embarrassment    │ │
│  └─────────────────────────┘ │
│  ┌─ DUGOUT · ONLY YOU ─────┐ │
│  │ [ Turn over private card]│ │
│  └─────────────────────────┘ │
│  [ Enter the auction room ]  │
└──────────────────────────────┘
```

Private card flip shows the private fact, the assigned agenda (one of three), and the levers. A persistent "Only you" marker stays on the dugout tab.

### 3.3 Situation and decision

```
┌──────────────────────────────┐
│ P1 · S2 · CHAIR: YOU  04:32  │
│ BW ●●●○○○  Intel 2  Whisper 1│
├──────────────────────────────┤
│ COMMENTARY                   │
│ · Sponsor shared a number    │
│ · Owner asked about the purse│
├──────────────────────────────┤
│ SCENE                        │
│ The youngster is up. A rival │
│ opened the bidding. Analyst  │
│ value 26. Starting bid 12.   │
│ Your purse is 30.            │
├──────────────────────────────┤
│ YOUR INSERT · SPONSOR        │
│ "Their lead sponsor says     │
│  they have about 31 left."   │
├──────────────────────────────┤
│ THE CALL                     │
│ ( ) Cap at 26      [1 BW]    │
│ ( ) Cap at 32      [1 BW]    │
│ ( ) Walk away      [0 BW]    │
│                              │
│ [ Whisper ] [ Intel ] [ Idea]│
│ [ Lock the call ]            │
└──────────────────────────────┘
```

- If the viewer is not the chair, the call list is read-only and the action bar leads with Whisper / Intel / Idea / Commitments.
- If the viewer is the chair, tapping an option opens a confirmation sheet: label, bandwidth cost, who will be asked to reply. No effect numbers.
- Disabled options explain why in one line ("Purse is below 32; ask the Owner for the top-up").

### 3.4 Reply

```
┌──────────────────────────────┐
│ THE CALL IS IN · REPLY       │
│ The chair named you captain. │
│ ┌─ WHAT DO YOU DO? ────────┐ │
│ │ ( ) Accept publicly      │ │
│ │ ( ) Ask for a timeline   │ │
│ │ ( ) Leak your frustration│ │
│ └──────────────────────────┘ │
│ [ Send reply ]               │
└──────────────────────────────┘
```

Replies are private to the role and the facilitator. The chair sees the outcome that the engine allows, not the reply text of every role.

### 3.5 Whisper drawer

```
┌──────────────────────────────┐
│ WHISPERS          1 BW each  │
│ To: [Coach v]                │
│ [__________________________] │
│ [ Send ]            2 of 4   │
│                              │
│ Coach: "Ask the Owner first."│
│ You: "I will."               │
│                              │
│ Visible to you, Coach and    │
│ the facilitator.             │
└──────────────────────────────┘
```

### 3.6 Intel market

```
┌──────────────────────────────┐
│ INTEL · 2 BW                 │
│ ( ) Team meter band          │
│     [ choose meter v ]       │
│ ( ) Trust band               │
│     [ from v ] → [ to v ]    │
│ ( ) Hidden parameter         │
│     [ Young potential v ]    │
│ [ Buy intel ]                │
│ Always truthful, always a    │
│ band. People can still spin. │
└──────────────────────────────┘
```

### 3.7 Perspective poll

```
┌──────────────────────────────┐
│ END OF PHASE 1 · POLL        │
│ What does the OWNER most     │
│ want right now?              │
│ ( ) Keep Star as face and    │
│     make Young captain       │
│ ( ) Star leaves on his own   │
│ ( ) A visible new era        │
│ ( ) No idea                  │
│                              │
│ How sure? [Sure][Think][Guess]│
│ Private until the debrief.   │
└──────────────────────────────┘
```

### 3.8 Restate step (S3, S8, S12, S18)

```
┌──────────────────────────────┐
│ BEFORE THE CALL              │
│ What should the chair        │
│ understand? [closed menu]    │
│ ( ) The Star must not be     │
│     surprised                │
│ ( ) The squad needs a date   │
│ ( ) The sponsor is watching  │
│ [ Send to the chair ]        │
└──────────────────────────────┘
```

Chair screen mirrors the lines back; the other players rate "Did I feel understood?" 1–5. (Input format pending Q1.)

### 3.9 Commitment ledger

```
┌──────────────────────────────┐
│ COMMITMENTS                  │
│ To: [Young v]                │
│ Promise: [menu of promises]  │
│ Due: S18                     │
│ [ Log promise ]              │
│                              │
│ OPEN   To Sponsor · S6       │
│ KEPT   To Coach · S4         │
└──────────────────────────────┘
```

### 3.10 Phase end

```
┌──────────────────────────────┐
│ PHASE 1 CLOSED               │
│ YOUR KPI · ONLY YOU          │
│                    47.2      │
│ No rank. No colour.          │
│ Bandwidth reset to 6.        │
│ [ Continue ]                 │
└──────────────────────────────┘
```

### 3.11 Lifeline and silent window

Lifeline is a third-umpire modal: "A lifeline opened. Choose one reveal." Four cards: agenda, private fact, what would make them back the other side, who they trust most. The earner is not told which actions opened it.

Silent window: full-screen timer 60–90 seconds, no prompts, action bar still available. The facilitator sees who acts first.

## 4. Facilitator console

### 4.1 Lobby and role assignment

```
┌──────────────────────────────────────────────────────────┐
│ THE FRANCHISE · FACILITATOR        Room 7K2Q   [Copy]     │
├──────────────────────────────────────────────────────────┤
│ SEATS                                                    │
│ 1 Owner      Player 1   connected   [randomise]          │
│ 2 GM         Player 2   connected   [reverse hierarchy]  │
│ 3 Coach      Player 3   waiting                          │
│ 4 Star       —          empty                            │
│ 5 Young      —          empty                            │
│ 6 Sponsor    —          empty                            │
│                                                          │
│ [ Assign randomly ] [ Start batch ]                      │
└──────────────────────────────────────────────────────────┘
```

### 4.2 Batch configuration

```
┌──────────────────────────────────────────────────────────┐
│ BATCH CONFIG                                             │
│ Skin: cricket          Conflict tag: [standard|hot]     │
│ Seed: 20261211         [Generate]                        │
│ Chair order: Coach → Owner → Sponsor → GM → Young → Star │
│ Agendas: Owner A · GM B · Coach B · Star B · Young A ... │
│ Active triggers: 2 of 4 per role [expand]                │
│ Hidden: Young potential [high] · Rival cap [31]          │
│ Luck: league [0,0,0] · knockouts [0,0,0]                 │
│ Surfaces: S1 v1 · S2 v1 · ...                            │
│ [ Save draft ] [ Lock batch ]                            │
└──────────────────────────────────────────────────────────┘
```

### 4.3 Live console

```
┌──────────────────────────────────────────────────────────┐
│ P3 · S8 · CHAIR: STAR        12:04   [Pause] [Advance]   │
├────────────────────────────┬─────────────────────────────┤
│ PUBLIC SCOREBOARD          │ WHISPERS                    │
│ Fan Sentiment  High        │ Owner → Coach   3           │
│ Revenue Index  68.4        │ Star → GM       1           │
│ League 6-5                 │ [Open log]                  │
│                            │                             │
│ METERS (facilitator)       │ COMMITMENTS                 │
│ Strength      62  Mid      │ Owner → Young · S18 · open  │
│ Cohesion      48  Mid      │ Coach → Star · S12 · open   │
│ Star Fitness  43  Mid      │                             │
│ ...                        │ SILENT WINDOW               │
│                            │ First: Young (whisper)      │
│                            │ [Start 90s]                 │
├────────────────────────────┴─────────────────────────────┤
│ [Inject twist v] [Observation sheet] [Mark complete]     │
└──────────────────────────────────────────────────────────┘
```

The facilitator sees all meters and trust cells, but the console separates "public" from "facilitator only" with a persistent label. Private cards open in a side drawer and never project to the room.

### 4.4 Observation sheet

A grid of six players by twelve behaviours, with a note field. Tapping a cell cycles a neutral marker (seen / not seen / unclear) and opens a note. No good/bad labels. Export to the debrief notes.

### 4.5 Debrief review

Slide thumbnails with hide, reorder and annotate. Speaker notes on the right. "Present" opens the deck; "End debrief" unlocks each participant's one-slide report. The facilitator sees the team aggregate only.

## 5. Debrief deck outline (12 slides)

1. Title and batch.
2. Outcome scorecard: four corners, no total.
3. Timeline of turning points.
4. Hidden agendas: what each role wanted vs what others guessed.
5. Who-misread-whom matrix.
6. Team profile on the 12 spectra (six dots each).
7. Confrontation routes and who broke silences.
8. Commitments kept, broken and renegotiated.
9. Credit and blame.
10. Discussion questions per finding.
11. Role needs.
12. Close.

## 6. Individual report

One slide: twelve spectrum markers with sample-count dots, plus own KPI at phase ends. No red/green, no rank, no decimal score. Unlocks only after the facilitator ends the group debrief; each person chooses whether to share.

## 7. Open design questions

- Seats: facilitator-assigned only, or can players pick and then swap? The brief says role assignment is random by default with a reverse-hierarchy option, so facilitator-assigned is the default.
- Do players see the full chair order and future agendas, or only the current chair? Proposal: current chair and own agenda only.
- Does the player clock show time remaining, or only the facilitator? Proposal: both, because time pressure is part of the behaviour sample.
- How much of the event log is visible in the commentary ticker? Proposal: public events only; whispers and private replies never.
- How does the facilitator "inject a twist" without breaking determinism? Proposal: pre-written twist menu per phase, logged as an action.
- Restate/commitment input: pending Q1.
