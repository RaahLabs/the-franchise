# Renderer spec

Source: product-owner handoff, 16 Dec 2026. **All values are placeholders** for the first renderer pass; they are recorded here so the browser PPTX/PDF work starts from one source.

## Deck

- Page: 13.333 × 7.5 in, 16:9.
- Margins: 0.5 in.
- Titles: 28 pt bold.
- Body: 18 pt or larger.
- Footer: 12 pt, batch id and page number.
- Font: Arial.
- Palette: text `#1B2A3A`, paper `#FAF7F0`, accent 1 `#1F5F7A`, accent 2 `#C9A227`, greys `#6B7280` and `#E5E7EB`.
- No red and no green.
- Charts are native shapes so they stay editable in PowerPoint.

### Spectrum bars

- Grey track: 10 in.
- Solid circles: primary samples.
- Hollow circles: secondary samples.
- Brass diamond: expected position.

### Slides

- Slide 2 (scoreboard): 4 rows by 6 mini-bars (phase ends), plus the result text.
- Slide 4 (reveal): one overview slide plus six hidden role slides, because PPTX cannot flip cards.
- Slide 5 (misread matrix) and slide 6 (trust map): 6 × 6 grid, shaded with light-to-dark tints of accent 1. "Sure and wrong" gets a brass border.
- Slide 7 (team profile): 12 rows with six dots each, labelled by role initial; finding callouts on the right.

## Individual report

- A4 landscape, 12 mm margins.
- Left 70%: 12 rows, each 11 mm tall — left pole (35 mm), track (150 mm), right pole (35 mm), dots, route label.
- Right 30%: three moments and two reflection prompts.
- Footer caption along the bottom.

## Status

The HTML session review sheet (`npm run preview`) uses the same palette but is not the deck renderer. The PPTX/PDF renderer, slide geometry and individual report layout are not built yet.
