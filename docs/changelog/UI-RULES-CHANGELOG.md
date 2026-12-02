# Change log: UI-RULES.md

History of [UI-RULES.md](../UI-RULES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-02 · (not yet committed) · Crop advice on the board: tokens on the farms, yield squares, ▲✓ badges

- **Type:** Feature
- **Change:** § 20.2: a farm on an advised crop shows `▲` / `▼` after its land; the crop-yield layer is one small square per point on the block's farms; a crop's effect badge is `▲✓` / `▼✗`; a crop's piece is a token on each farm of the block. The trust frames and the campaign lines between the tiles are gone: every piece and mark now sits on the tiles it is about. § 20.3: the pool's options are the rule, the crop and the parcel's direction; a crop lifts only the block's farms. Generated: the `rolePd` icon now means crop advice.
- **Reason:** The farm advisory's power and layer changed (game design steps AR-47, AR-48), and the board must show them; it also removes the only marks drawn outside the tiles.

### 2026-12-02 · (not yet committed) · Where the look of each role is defined

- **Type:** Risk mitigation
- **Change:** § 20.2 and § 20.3 name `apps/client/src/map/roleLook.tsx` as the place where each layer's mark and each option's tiles are drawn, and the role files as the source of the options.
- **Reason:** The pool and the board now read the roles instead of naming each power, so the document points at the one place to change their look.

### 2026-12-02 · `140c717` · The play screen as a table: shared, action pool, hand; cards over the board; lifted tiles

- **Type:** Feature
- **Change:** § 20 is rewritten for the new table (design log AR-41 to AR-46). § 20.1 now has three areas, told apart by where they sit: shared information along the top, the action pool left of the board and the player's hand along the bottom. Each area shows only tabs whose cards pull up over the board (`PullCard`), and three cards open by themselves. § 20.2 covers tiles on an edge, droplet tokens for the levels a cell has only, see-through proposals with nothing dashed, no ring round a well's cells, and trust blocks in a faint ruled frame. In § 20.3 the move is chosen from tiles in the pool, and the reach of a use lifts its tiles and dims the rest of the board instead of outlining it. § 20.4 describes the hand (the hint, the use cards, Lock in asked on a card). § 3.5, § 4, § 8.4, § 12.1, § 14 and the generated icon table (new `knowledge`, `legend`, `results`) follow.
- **Reason:** In a design review the board and its surroundings were crowded, and the dotted outlines of selections made a mess. Grouping information by kind and place, and keeping it on cards, gives the board most of the screen and makes the game read as a board game.

### 2026-12-02 · `d8724ef` · Printouts in Allo

- **Type:** Feature
- **Change:** § 2 says `code`, `pre` and `samp` take Allo too, and that the printouts (the key sheet and the takedown cards) are set in Allo, black on white, from two static instances of it in `apps/server/assets/fonts/`.
- **Reason:** The printouts were the last place still set in JetBrains Mono, the font of the terminal look that was removed; a PDF cannot carry Allo's variable axes, so the server keeps two fixed cuts of it.

### 2026-12-02 · `d8724ef` · One look for every screen; the play screen as a board game; AESTHETIC-RULES merged in

- **Type:** Feature
- **Change:** The document now covers every screen, the play screen included, and takes in what AESTHETIC-RULES.md held that is still true: the reserved colour meanings and the use patterns (new § 3.5), the generated token and contrast tables (§ 3.6, one palette instead of three themes in two looks), the icon table (§ 6.1, generated), the audio indicators (§ 11.9) and the keyboard (§ 16.1). § 6 says the play screen and the board's own controls show Iconoir line icons inside `<LineIcons>`, everything else Allo's glyphs. New § 20 describes the play screen as a board game: the table (top bar with a stepper, shared health and players at the left, the mat at the right), the board's cells (land, weather, droplets, the ringed ideal level, the player's knowledge, effect badges; no per-power chips, no forecast droplets on every cell, no tooltips on the board), the hand under the board (choose, point, place; a proposal waits to be confirmed), the mat (uses, lock-in asked in place, proposals for you, the start-of-part note, results between rounds) and the board's motion. § 14 adds the board's motions (pointer, press, placing, the round's result) and the rule that motion follows the player; § 12.1 says the play screen has no popups; § 19 describes one stylesheet (`theme.css`), `map/map.css` and `player/game/game.css`, without cascade layers or `data-ui`, and warns against `font: inherit` (it resets the roundness axis). Principle 10 (only what is needed, where it is used) is new.
- **Reason:** The game now uses the same look, rules and shared components as the rest of the app, so one rule book replaces two that described two looks; the board-game rules record the new interaction, which makes it clear how a player acts, what their power does to the board, and keeps popups and details out of the way of play.

### 2026-12-01 · `31c3a43` · One fixed display; facilitator title page; setup steps stand apart; wayfinder; Database order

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
