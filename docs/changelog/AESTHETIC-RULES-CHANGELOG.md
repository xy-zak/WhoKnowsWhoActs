# Change log: AESTHETIC-RULES.md

History of AESTHETIC-RULES.md (removed 2026-12-02: merged into [UI-RULES.md](../UI-RULES.md)). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-02 · (not yet committed) · Merged into UI-RULES.md; document removed

- **Type:** Risk mitigation
- **Change:** AESTHETIC-RULES.md is deleted. Its rules that still hold (reserved meanings, use patterns, tokens and contrast, the icon table, audio indicators, keyboard) moved into UI-RULES.md (§ 3.5, § 3.6, § 6.1, § 11.9, § 16.1); the terminal look of the play screen (Catppuccin, JetBrains Mono, box-drawn panels, CRT animations), the two-look scheme and the game table (§ 12) are gone with the code. Every link to it now points to UI-RULES.md. This change log is kept as the document's history.
- **Reason:** The play screen now has the harness's look, so a second rule book would only repeat UI-RULES.md or drift from it.

### 2026-12-01 · `31c3a43` · One fixed display, no display settings; setup steps stand apart

- **Type:** Feature
- **Change:** § 2.1 replaces "Who picks the display settings" with "One fixed display" (Light, the look's own font, Small text, animations on) and says the Dark and High contrast token values, and the OpenDyslexic, system-font and Large rules, are kept in the code but no screen offers them. The `D`, `T`, `F`, `S`, `A` display keys leave the keyboard table (§ 10), mentions of the font and size choices leave § 3, § 4, § 6, § 9 and § 12, and the checklist (§ 11) now asks for the fixed display and reduced motion. § 8 drops the wayfinder's step line and adds the open step's heavy rules (over and under, same weight) and gap and the light green fill of filled-in setup steps, in the accordion and the wayfinder strip (also added to the meaning of `--live`, § 2.2).
- **Reason:** The display settings were removed from the code: every page now applies one display at start and stores nothing in the browser, so the rules must not promise choices that no longer exist. The setup changes make the open step and the part already done easier to see.

### 2026-12-01 · `124caac` · Harness restyle merged with the water game

- **Type:** Risk mitigation
- **Change:** The two looks and the water game in one document: principles 1 and 7 keep the game table (§ 12) and the droplets and power colours; § 2.2's table has the harness's ink, `--add` and sign rules beside the game's map uses of `--danger`, `--focus`, `--k-a…d`, `--land-*` and `--water*`, and the seat colours of both looks; the map's "never by colour alone" table stays; § 8 names the game's stage rounds (`Onboarding → Practice → S1 R1 → … → Wrap-up`) and round track in sentence case; the keyboard table keeps **Propose for …** and **Plan here**; the generated icon table now lists the game's icons with their harness glyph (none: they show only on the play screen and the map).
- **Reason:** The restyle and the water game were made on separate branches from the same base; merging them would otherwise have left the rules describing the old placeholder game in one half and the old single look in the other.

### 2026-12-01 · `0da7fa5` · Harness restyle in the design log's look; UI rules

- **Type:** Feature
- **Change:** The document now describes two looks: the harness (`data-ui="log"`: the design log's white page, ink and hairlines, Allo, `[ quiet ]` controls and ruled action boxes, Allo's glyphs, Light / Dark / High contrast) and the play screen (the terminal look, unchanged). Every section gains its harness part, with generated token and contrast tables for the harness palette, a *Glyph (harness)* column in the icon table and § 6.1 on the kinds of controls. The harness look in detail moved to the new [UI-RULES.md](../UI-RULES.md), which this document links from each section.
- **Reason:** Every screen except the play screen took on the design log's look, so that the harness has one look and the play screen, the research instrument, stays as it was.
### 2026-11-29 · `c9be1c6` · Game UI as a table: board with droplets, forecast and power chips; cell card; round track; shared health; player mat

- **Type:** Feature
- **Change:** New § 12 describes the player's game screen as a game table: its layout (with a diagram), rounded cards, the round track, shared health first, role badges, the cell card with the next-round sum, and `plain` skins. § 2.2 now describes droplets (new token `--water-drop`), the forecast, power chips and uses drawn as pieces; principle 6, the keyboard table (§ 10), the checklist and the wayfinding text were brought in line.
- **Reason:** Players could not tell what was going on, what their power was or how the numbers would change; the redesign makes the map read like a board game, and the rules record the exceptions it makes to the terminal look.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Feature
- **Change:** § 2.2's reserved meanings now cover the map: one colour per power and its matching layer (`--k-a…d`), the land and water tokens, and the marks for a proposal (hatched), a planned use (dashed) and a locked-in use (solid); a new table shows that every map signal also has a letter, number, glyph or pattern. Text on a filled power colour uses `--k-x-on` (the slot tags on the map were changed to follow it), the commit steps read 07/11 instead of 06/10, and §§ 3 and 7–11 cover the player side panel, cell hover text, the lock-in, unlock and withdraw confirmations and the **Plan use** key.
- **Reason:** The map is the new game's main screen, and colour may never be its only cue (accessibility); the slot tags on amber and teal reached only 3.1–3.5:1 contrast before.

### 2026-11-29 · `db88031` · Docs and briefing for the water game: GAME-RULES rewritten, briefing composed per skin, generated docs

- **Type:** Feature
- **Change:** The generated colour-token table adds three map tokens, `--land-farm`, `--land-nature` (cell backgrounds, always with their letter F / N) and `--water` (the water filled up to a cell's level, always with the number), with their contrast checks; `--map-stroke` now outlines cells and provinces.
- **Reason:** The new map shows land use and water level in every cell; the tokens are contrast-tested so that colour is never the only cue (accessibility).

### 2026-11-20 · `2a6c8a1` · Docs: audit fixes (log redaction, failed-export clean-up, admin token storage, offline facilitator commands, action resend, REST errors, verify warning, reason catalogue, layout classes); change logs

- **Type:** Feature
- **Change:** § 4 says that `.row` and `.col` space by `--s2` and that the classes `gap-1`, `gap-3` and `gap-4` choose another step of the grid, with no inline gaps; § 6 adds the `split-3-2` layout for a main LIVE panel and its companion.
- **Reason:** Inline gap styles were replaced by utility classes on the 8 px grid; the rules must name the classes to use.

### 2026-11-19 · `7f0e859` · Docs: session startup flow (welcome page, eleven setup steps, consent sections, mic check hold until the briefing, calibration readiness); change logs

- **Type:** Feature
- **Change:** § 8 describes the setup accordion with eleven steps (`STEP nn/11`, commit points 07 and 11) and notes that the consent screen uses the same accordion; § 8.1 says the recording banner appears only after the mic check. The generated icon table gives `randomise` its new meaning.
- **Reason:** The setup steps and the consent screen changed; the rules must describe the screens as built.

### 2026-11-19 · `2428109` · Docs: audio design document (AUDIO.md), docs sweep against the built behaviour and change logs (U14) (#14)

- **Type:** Bug fix
- **Change:** § 8.1 "Where they appear" is corrected to the built screens: the game has a `RecTag` in the status line and a banner only while the microphone needs the participant (not a permanent banner), the onboarding screens have the recording line, the mic check and calibration screens have their own meter, and the facilitator status bar and calibration card are listed.
- **Reason:** The rule was written before the screens existed and described a permanent banner in the game, which would take room from the map without helping while all is well.

### 2026-11-18 · `07519c9` · Audio: facilitator LIVE monitoring (mic column, mics n/m, calibration quality, pause recording, wrap-up check) (U12) (#12)

- **Type:** Feature
- **Change:** The generated contrast table gains the `--warn` on `--sunken` pair (the status bar's `mics 3/4`).
- **Reason:** The facilitator status bar now shows microphone counts in the warn tone, which must stay readable in all three themes.

### 2026-11-18 · `9cc3f75` · Audio UI primitives: mic icons, LevelMeter, RecTag, RecordingBanner (#1)

- **Type:** Feature
- **Change:** A new § 8.1 *Audio indicators* defines the recording states (`[REC]`, `[PAUSED]`, `[NO SIGNAL]`, `[MIC DENIED]`, …) with tone and icon, why recording is not red, the level meter rules, and where each indicator appears. § 2.2, § 9 and the checklist get matching lines, and the generated tables add the new icons and the `faint` contrast pairs.
- **Reason:** Players cannot mute themselves, so the recording state must always be visible and must not look like an error. A neutral or green tag, never red, keeps real errors recognisable.

### 2026-11-18 · `db56dfe` · Fix: stretched timeline text, squeezed square panel at large text, outdated briefing

- **Type:** Bug fix
- **Change:** § 3 adds two rules: SVG charts such as the timeline are drawn at their panel's real width with `--fs-*` text, and fixed-width columns grow with the text size. The player's side panel widens at Large, and its type column may wrap with Large text or OpenDyslexic.
- **Reason:** The full-screen screenshots showed the timeline's text stretched to almost twice the body size at 1920 px, and the player's square panel squeezing its *On the map* column to nothing with OpenDyslexic at Large text.

### 2026-11-18 · `fc32ce7` · Grid map with knowledge sub-squares, scores and pluggable game rules

- **Type:** Feature
- **Change:** § 1 principle 6 and § 2.2 replace the yellow propose and red decide colours with one colour per knowledge type (`--k-a…d`, power types share the colour of their letter), with hatched = proposed and filled = decided everywhere. The generated token and contrast tables add these colours; tooltips now cover icon-only buttons through `title`, and the checklist gains a line on label swatches.
- **Reason:** Colour now carries one meaning across the map, timeline and labels. The palette was checked for colour-vision deficiencies, and text stays in text ink so labels remain readable.

### 2026-11-17 · `a4ddecd` · Document simulated and fake players

- **Type:** Feature
- **Change:** § 8 adds the `–` glyph for skipped setup steps, the neutral `[SIMULATION]` and `[FAKE]` markers, and sub-tabs inside a page. The generated icon table adds `agent`, `simulation` and `fake`.
- **Reason:** New interface states must follow the rule that colour carries meaning, so they are marked with neutral tags and icons rather than a new colour.

### 2026-11-16 · `a8c3221` · Rename to "Who Knows, Who Acts?"; per-screen display settings; card PDFs; session deletion

- **Type:** Feature
- **Change:** The theme section becomes **display settings**: every screen picks its own colours, font (including OpenDyslexic, a font made for readers with dyslexia), text size and animations, stored only in that browser. Also added: the setup wayfinder bar pinned to the top, hover helpers on buttons, new icons and keys, and extra checklist items.
- **Reason:** These settings improve accessibility. Keeping them out of the research data avoids recording possible hints of a visual impairment or dyslexia.

### 2026-11-16 · `7998b1f` · UI and labelling update: accordion setup, animations, themes, K–P pairings

- **Type:** Feature
- **Change:** A high-contrast theme (black and white, text contrast at WCAG AAA, the strictest web accessibility level) is added to the colour and contrast tables. "Motion and CRT" becomes "Motion and animations", with no scanlines or glow, only transitions. A lavender colour is reserved for the setup review step, and setup is described as collapsible panels.
- **Reason:** This improves readability for people with low vision and removes visual effects that could distract players during the game.

### 2026-11-16 · `2f11891` · Docs and screenshots for the UI pass

- **Type:** Bug fix
- **Change:** The popup rules are corrected. **Esc** closes a setup popup and keeps the progress, the page offers **RESUME STEP n**, and **Back** goes to the previous step.
- **Reason:** The earlier text said Esc goes back a step, which did not match how the interface behaves.

### 2026-11-16 · `f4c5233` · Add design system: Catppuccin tokens, TUI stylesheet, CRT layer, Iconoir icons

- **Type:** Feature
- **Change:** Document created. It sets the design rules for every screen: principles, colour tokens for the Catppuccin Latte (light) and Mocha (dark) themes with generated contrast tables, typography, spacing, icons, panels, popups, wayfinding, motion, keyboard and a checklist for new UI.
- **Reason:** One rulebook keeps the facilitator and player screens consistent and accessible. Its tables are generated from the code, so they cannot go out of date.
