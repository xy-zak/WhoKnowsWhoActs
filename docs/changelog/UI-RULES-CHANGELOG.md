# Change log: UI-RULES.md

History of [UI-RULES.md](../UI-RULES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### Not yet committed · Health forecast as a change on the server's bars; well reach follows what the player knows (rule set 15)

- **Type:** Feature
- **Change:** § 20.1: the well's score examples (+10 on a site, its own cell only; +1 elsewhere; −2 running cost). § 20.2: a well on a site reaches only its own cell, drawn so only for the holder of the well sites and on the facilitator's maps; the health forecast starts from the server's real bars and shows the change worked out with the player's own layer only; the bar tips say which layer weighs the Farms and Nature bars. § 20.3: the well's line for a non-holder ends with what a site would do, the same on every cell. § 20.4: the results card's dried-out provinces come from the server.
- **Reason:** Since rule set 15 the layers weigh the bars and change what a site well does (game design steps AR-132 to AR-134), so the play screen must work these out without showing a layer the player does not hold (requirement K7).

### 2026-12-15 · `7458f71` · The play screen simplified; advising and acting told apart

- **Type:** Feature
- **Change:** § 20 rewritten for the current play screen, with four rules for it: never say a thing twice, an icon the screen has before a word, text one line at most, every decision logged. It describes the table: the round along the top in words only, the role panel left (A and B cards, how a role scores, its actions, All rules, the proposals at its foot), health with its three bars and every score right, and the hand. It adds the board's hollow and solid frame, uses as colour and direction (a square with an Allo arrow), the tile's fixed slots, land textures, hollow points for the role you advise, the Part B cue, the any 2 × 2 area and the guide's chain of who helps whom. §§ 1, 3.4, 3.5, 4.1, 12.1, 14 and 18 follow (play-screen principles, colours and patterns, layout, the All rules popup, the Part B motion, checklist items).
- **Reason:** The play screen was simplified at the designer's request (AR-111, AR-112), and advising and acting were made easier to tell apart (AR-113 to AR-117); the document still described the action pool, the feed column, the strip and the speech bubbles.

### 2026-12-10 · `87e0e87` · Part A in aligned rounds; proposals live in the feed, off the board

- **Type:** Feature
- **Change:** § 20: the round has two parts in both conditions; aligned, Part A announces your own plan (the stepper's *A Announce*, the hand's *Click to announce*); the feed shows an announced plan with the proposer's badge only. The board no longer shows every proposal as a ring on its tiles: a proposal shows on the board only while its feed entry is pointed at (and your own while you place it in Part A), so the map stays clear.
- **Reason:** So that the aligned and separated conditions differ only in who holds which knowledge: up to rule set 13 a separated round had an extra part (more time, a fixed moment to talk, four public statements), and the proposal measures (deference, topology) existed in one condition only (game design step AR-130).

### 2026-12-07 · `8c47121` · Docs: rule set v7, boards v3, the repeat rule, the play screen's notes, the playtests

- **Type:** Feature
- **Change:** § 20.1: the round dots carry the weather icon on setup rounds 2 to 5 (diagram label updated), and how a power scores gets a second example for the water board (+2 at the ideal, +1 moved closer) and the well (+2 on a site, +1 elsewhere). § 20.2: a live cell at 0 shows `✕ dies unless raised`; new **reach notes** grey a reached cell the use leaves as it was and tag the reason (dashed when only a proposal would cause it); the drying follows the 2-cell tending rule (also § 3.5); §§ 20.3–20.4 add the repeat-rule refusal (hint and toast), the well's hint with its cells and water, the disabled Shelter's weather rounds and "a proposal is always a use" (generated: the `weather` and `drying` icons' meanings).
- **Reason:** LLM players misread when a cell dies, tried to pump dead or protected cells, wasted +1 at 5, tried Shelter without weather and to propose a pass (game design steps AR-100–102), and the rules changed (AR-94, AR-95, AR-97–99).

### 2026-12-06 · `09ffd34` · Docs: one-round powers, propose before act, the proposal feed, the fixed play screen

- **Type:** Feature
- **Change:** § 3.5: a proposal is a hollow speech bubble, never dashed. Icons: `propose`, `weather`, `shelter`, `drying` and the role icons. § 14 adds the motion for the move to Part B and an arriving proposal, § 16 the keys, and § 20 describes the table with a fixed-width feed column and fixed-size pool and hand, the two parts of a round, solid for what will act and hollow for suggestions, how each power scores, who holds your layer, the health forecast and a use's value.
- **Reason:** Game design steps AR-89–93 (propose first, the feed, fixed sizes so the board never rescales) and AR-72–76 (what players are told).

### 2026-12-02 · `64b7615` · Proposals as rings until a tile lifts

- **Type:** Feature
- **Change:** § 20.2: on the play screen a tile's proposals are small rings in their power's colour at the top centre; when the tile lifts they open into outlined chips with their proposer, above the strip.
- **Reason:** Proposals are not decided, so they stay out of the next round's strip and take little room (AR-71).

### 2026-12-02 · `64b7615` · The good levels as a band behind the droplets

- **Type:** Feature
- **Change:** § 20.2: the droplets sit in five fixed slots (a faint dot where a cell has none) on a pale band at the land's good levels (a farm on a crop: the crop's). The key explains the band.
- **Reason:** Whether a cell counts for the farms bar or is doing well could only be worked out from the rules (AR-70).

### 2026-12-02 · `64b7615` · A grey ? for the other players

- **Type:** Feature
- **Change:** § 20.2: every next-round strip has a grey `?` chip before the weather: what the other players do, unknown until the round resolves and left out of the result. The key explains it.
- **Reason:** So players remember to count on the others' uses when they read the result (AR-69).

### 2026-12-02 · `64b7615` · The play screen's tile: now over next

- **Type:** Feature
- **Change:** § 20.2: on the play screen a tile's top is the cell now (state badges top left, knowledge badges top right, droplets in the middle) and a strip at its foot is the next round: the rule, the player's own uses, the others, the weather, `→` and the result (orange at 0 next round, red if it dies). Between rounds the strip shows the last round's change (`4→3`). The chip row, the effect badge and the weather in the corner stay only on the facilitator's maps.
- **Reason:** The tile mixed what is now with what is projected, and showed only the player's own share of the change (AR-68).

### 2026-12-02 · `64b7615` · Droplets show only the water

- **Type:** Feature
- **Change:** § 20.2: a tile's middle shows one droplet per level it has and nothing else: the ideal level's ring is gone (the ground badge now reads `P4`: the letter and its ideal level), and so are the ghost droplets of the player's own uses and of last round's losses; the effect chip at the bottom right says what the uses do.
- **Reason:** In the design review the rings, empty rings and white droplets were hard to read, and the badges already said the same (game design step AR-65).

### 2026-12-02 · `64b7615` · Provinces closer together

- **Type:** Feature
- **Change:** § 20.2: provinces are 18 units apart instead of 42 (8 between tiles), each on a rounded panel; the board is smaller and the tiles larger in the same space.
- **Reason:** The wide valleys between the provinces took space and split the board (AR-64).

### 2026-12-02 · `64b7615` · Rounded tiles with a firmer outline

- **Type:** Feature
- **Change:** § 20.2: tiles have rounded corners (10 units) and a 1.75 outline in a darker `--map-stroke`, as firm as their chips'; the province frames, the lifted reach's hole, the seat pointers and the selection are rounded to match.
- **Reason:** To match the chips and badges on them (AR-63).

### 2026-12-02 · `64b7615` · Land by its tint, no land icon

- **Type:** Feature
- **Change:** § 3.5 and § 20.2: the farm and tree icons (and the `plain` skin's F and N) are gone; `--land-farm` (wheat) and `--land-nature` (green) are stronger and differ in lightness too. The power colours no longer have to reach 3:1 on the land (every mark is on a badge or chip), so those contrast pairs are replaced by the droplets', the weather badges' and their icons'. Generated: the token table.
- **Reason:** The land icon took the top-left slot and repeated what the tint says (AR-62).

### 2026-12-02 · `64b7615` · Two shapes: round badges and rounded-square chips

- **Type:** Feature
- **Change:** § 20.2: every icon on a tile is a round badge (what the map says: the state `◆` and `▲` / `▼` filled in their power's colour at the top left, the weather forecast at the top right in new `--weather-wet` / `--weather-dry` badges, the player's knowledge at the bottom left, ringed in the layer's colour) or a rounded-square chip (what players do: uses, standing rules, the effect chip). The key shows the same badges.
- **Reason:** The weather, the state and the knowledge marks were drawn in three other ways (AR-61).

### 2026-12-02 · `64b7615` · Dead cells hatched, no ✕

- **Type:** Feature
- **Change:** § 3.5 and § 20.2: a dead cell (farm or nature) fades, with everything on it, under a hatching of `--danger` strokes; the ✕ across lost nature is gone. The key shows a hatched swatch.
- **Reason:** The ✕ stood out more than anything else on the board (AR-60); farms can now die too (GAME-RULES § 3).

### 2026-12-02 · `64b7615` · Every tile has the same slots; a cell's state after its land

- **Type:** Feature
- **Change:** § 20.2: the tile's slots are fixed: land and its state at the top left, weather at the top right, water in the middle, a row of chips below it, knowledge at the bottom left, the effect badge at the bottom right. Bought land is a `◆` in Pc's colour after the land (no frame round the tile), next to the crop glyph. A tile holds all it says: nothing is drawn between or round the tiles except the provinces' frames and names and the axes.
- **Reason:** The board showed a cell's information in five different ways and in places outside the tile; one layout per tile makes every tile read the same way (game design step AR-53).

### 2026-12-02 · `64b7615` · Uses are chips on every tile they reach

- **Type:** Feature
- **Change:** § 3.5 and § 20.2: a use is no longer a token at the top of one tile, a fence across two or a pill by the province, but a chip in the row of every tile it acts on: a rule on its province's nine cells, a well on its cell (the pump) and the cells beside it (an arrow to the well), a parcel on both cells, a crop on the block's farms. A proposal is outlined and see-through, a planned use filled, a locked-in one ringed in ink; the label (slot, proposer) is inside the chip. Chips lift with their tiles.
- **Reason:** The tokens sat on top of the weather icon, the fence and the pills were drawn outside the tiles, and a well's neighbours carried nothing of the well that acts on them (AR-54).

### 2026-12-02 · `64b7615` · The standing rule on its tiles, no banners

- **Type:** Feature
- **Change:** § 3.5 and § 20.2: a province's standing rule is a tinted chip with no border (`▼` Drain, `▲` Let in, in Pa's colour) on each of its tiles; Hold does nothing and has no chip. The banners above and below the map are gone, leaving only the provinces' names; the hand writes the pointed cell's province and rule.
- **Reason:** The rule acts on every cell of its province, so each tile shows it where it acts, like every other use (AR-55).

### 2026-12-02 · `f455b71` · Crop advice on the board: tokens on the farms, yield squares, ▲✓ badges

- **Type:** Feature
- **Change:** § 20.2: a farm on an advised crop shows `▲` / `▼` after its land; the crop-yield layer is one small square per point on the block's farms; a crop's effect badge is `▲✓` / `▼✗`; a crop's piece is a token on each farm of the block. The trust frames and the campaign lines between the tiles are gone: every piece and mark now sits on the tiles it is about. § 20.3: the pool's options are the rule, the crop and the parcel's direction; a crop lifts only the block's farms. Generated: the `rolePd` icon now means crop advice.
- **Reason:** The farm advisory's power and layer changed (game design steps AR-47, AR-48), and the board must show them; it also removes the only marks drawn outside the tiles.

### 2026-12-02 · `f455b71` · Where the look of each role is defined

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
