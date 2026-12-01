# Change log: UI-RULES.md

History of [UI-RULES.md](../UI-RULES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-01 · (not yet committed) · One fixed display; facilitator title page; setup steps stand apart; wayfinder; Database order

- **Type:** Feature
- **Change:** New § 4.4 describes the facilitator's title page above the setup (full bleed on paper, the title heavy and round, thinning in a wave as the page scrolls, any scroll down going to the setup); § 13, § 14 and § 17 name it as the one scroll-linked effect. § 10.1 adds the open step's 2 px rules over and under it, of the same weight (violet for the commit points), with a 1.5 rem gap, and the light green fill of closed, filled-in setup steps (also in § 3.1 and § 3.4); § 10.3 says the wayfinder's first line no longer repeats the step's number and title, and that filled-in steps have the same green fill in its strip; § 5 says the Database sections are stacked in number order. The display settings leave § 2, § 3, § 4, § 8.4, § 12.4, § 14, § 16, § 17 and the checklist: one fixed display (Light, Allo, Small), with Dark and High contrast kept but not offered.
- **Reason:** These are the harness's look as now built: the title page gives the facilitator a way in, and the setup shows at a glance which step is open and what is done. Without the display settings, the rules and checklist must test one display, not three themes, three fonts and two sizes.

### 2026-12-01 · `124caac` · Harness restyle merged with the water game

- **Type:** Risk mitigation
- **Change:** § 11.5 adds the health bars (dots with the collapse line `┃`, the percentage written); § 11.8 says the map's land and water tints are the game's values in both looks, along with the power and layer colours and the marks of proposals, planned and locked-in uses.
- **Reason:** The water game added the health bars and the map tokens after the rules were written; the harness palette now takes the four map tokens from the game (`MAP_TOKENS` in `ui/tokens.ts`, checked in `tokens.test.ts`), so the map looks the same in the harness and on the play screen.

### 2026-12-01 · `0da7fa5` · How the style code is organised

- **Type:** Refactor
- **Change:** New § 19: where colours, type, spacing and timing tokens, shared recipes, tones, layout utilities, components and motion code live, and when an inline style is allowed. § 2.2 names the weight and tracking tokens; § 8.5 disclosures use `.label` (faint, as every level-6 label); § 11.6 adds the sentence to read aloud.
- **Reason:** A code-quality pass centralised the harness styles: `log.css` became one scoped block with tokens for weights, tracking, strokes and timings, and recipes for what components share; button colours follow one `--tone`; `ghost` buttons take the `quiet` class; repeated inline styles became classes (`.label`, `.read-aloud`, `.rule-top`, `.list`, the replay timeline's `tl-*`, table `num`/`mid` and layout utilities); `rem()` and `motionAllowed()` replaced copies in three and two places.

### 2026-12-01 · `0da7fa5` · Harness restyle in the design log's look; UI rules

- **Type:** Feature
- **Change:** New document: the rules of the harness look (every screen except the play screen), taken from the design log (`design-log/assets/changelog.css`). It covers the Allo type scale, weights, case and figures; where colour may and may not appear; layout, spacing and shape; the levels of the information hierarchy; Allo's glyphs instead of icons; the kinds, sizes, states and order of buttons; dropdowns, fields, checkboxes, segmented options and disclosures; tabs; accordions, steppers and the wayfinder; sections, tables, status tags and callouts; popups, toasts and tooltips; scrolling; motion; writing; accessibility; where the harness differs from the design log; and a checklist.
- **Reason:** The harness took on the design log's look, and new screens must keep to it without reverse-engineering `log.css`. A check of every harness screen against the new rules (computed styles through a whole session) led to fixes: `strong` at 600 instead of 700, page headings at 450, large buttons in sentence case, the game's accordion fade replaced and switched off with *Animations*, native `title` tooltips on the setup wayfinder replaced, typed capitals (`PROPOSED`, `STEP`, `FAKE`) written in sentence case, toasts and the participant code on the type scale, a doubled `↑` on the upload backlog, the replay's play and pause as words (Allo has no pause glyph), help and display popups closing with a quiet *Done*, 24 px minimum targets, pixel sizes and widths turned into `rem`, scroll padding under the sticky bars, inner scroll areas that contain their scroll, and a still page under popups.
