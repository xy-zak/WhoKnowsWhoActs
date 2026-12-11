# UI rules

*Change log: [UI-RULES-CHANGELOG.md](changelog/UI-RULES-CHANGELOG.md)*

The rules for **every screen** of *Who Knows, Who Acts?*: the welcome page, the participant's waiting, consent, about-you, briefing, mic check, calibration, ready, **play** and end screens, and the whole facilitator manager. They all share one look, taken from the [design log](../design-log/) (`design-log/assets/changelog.css`), the project's working example of this style. When a case is not covered here, do what the design log does.

**The play screen** is the same page as the rest: the same type, colours, controls and motion. It differs in two ways only: it shows **line icons** (Iconoir) where the rest shows Allo's glyphs, because a game needs more pictures than Allo has (§ 6), and it is laid out as a **board game** on the page (§ 20). The board itself (`map/MapView.tsx`) is drawn the same wherever it appears: the play screen, and the facilitator's composite map, player views, setup preview and replay.

**Implementation.** One stylesheet, `apps/client/src/ui/theme.css`, with the board's in `map/map.css` and the play screen's layout in `player/game/game.css`, all built on the tokens of `ui/tokens.ts`. Components are in `ui/components.tsx`, `ui/Popup.tsx` and the rest of `ui/`. **Write components with the shared components, tokens, classes and `<Icon>`; never hard-code a colour, a font, a pixel size or a glyph.** How the style code is organised, and where a new rule goes, is in [§ 19](#19-how-the-style-code-is-organised).

## Contents

1. [Principles](#1-principles)
2. [Type: Allo](#2-type-allo)
3. [Colour](#3-colour)
4. [Layout, spacing and shape](#4-layout-spacing-and-shape)
5. [Hierarchy of information](#5-hierarchy-of-information)
6. [Icons: glyphs, and line icons in the game](#6-icons-glyphs-and-line-icons-in-the-game)
7. [Buttons](#7-buttons)
8. [Dropdowns, fields, choices and disclosures](#8-dropdowns-fields-choices-and-disclosures)
9. [Tabs](#9-tabs)
10. [Accordions, steppers and the wayfinder](#10-accordions-steppers-and-the-wayfinder)
11. [Sections, tables and status](#11-sections-tables-and-status)
12. [Popups, toasts and tooltips](#12-popups-toasts-and-tooltips)
13. [Scrolling](#13-scrolling)
14. [Motion and animation](#14-motion-and-animation)
15. [Writing](#15-writing)
16. [Accessibility](#16-accessibility)
17. [Where the app differs from the design log](#17-where-the-app-differs-from-the-design-log)
18. [Checklist for new UI](#18-checklist-for-new-ui)
19. [How the style code is organised](#19-how-the-style-code-is-organised)
20. [The play screen: a board game](#20-the-play-screen-a-board-game)

## 1. Principles

1. **Ink on paper.** A white page, near-black ink and hairlines. Structure comes from type and thin rules, not from boxes, fills or shadows.
2. **Big type is light, small type is firm.** Titles are large and regular (400). Labels and buttons are small, uppercase and a little heavier (450). Emphasis at reading size is 600. Only the welcome title, the facilitator's title page and the client number are heavy (900).
3. **Colour means something, or it isn't there.** The page itself is black, white and grey. A colour appears only where it carries one of its reserved meanings (§ 3.5), and always with a word or a sign beside it.
4. **A control looks like what it does.** `[ Brackets ]` only move, show or close. A ruled box changes something. A teal `+` box puts something in, a red `−` box takes something out, and the one filled box is the next step.
5. **One primary action per view.** At most one filled box per screen, section footer or popup.
6. **Roundness is the motion.** Hovered and current things round off (Allo's `ROND` axis). Things that appear fade in. On the board, cells answer the pointer and the press, and pieces pop in where they are placed (§ 20.5). Nothing else moves (the facilitator's title page is the one exception, § 4.4), and nothing moves under reduced motion.
7. **Words before icons.** Allo's own glyphs (`✓ ✕ ⚠ → ← ↻`) stand in for icons where one fits; elsewhere the word carries the meaning alone. Only the play screen and the board's controls show line icons (§ 6).
8. **Where am I, what is next?** Every flow shows the steps done, the current one and the ones to come (§ 10).
9. **Research data is never styled away.** Scores are always written as numbers. The board is drawn the same wherever it appears, and nothing on it is shown by colour alone (§ 20.2).
10. **Only what is needed, where it is used.** The play screen shows what a player needs to act now, and says the rest when it is asked for: what is under the pointer is written under the board, not over it (§ 20).

## 2. Type: Allo

**Allo** (SIL Open Font License 1.1, `ui/fonts/AlloVariable.woff2`, self-hosted so it works offline on the session LAN) is the only typeface. It is a variable font with three axes:

| Axis | Range | How it is used |
| --- | --- | --- |
| Weight `wght` | 100–900 | Only these weights: 400, 450, 500, 600, 900 (below); the facilitator's title page thins from 900 to 100 (§ 4.4) |
| Roundness `ROND` | 0–100 | 30 at rest; 100 when hovered or current (§ 14); 100 always for the display sizes |
| Optical size `opsz` | auto | Set by the browser from the size, except 32 on the display sizes |

- **Components never name a font.** They inherit `--font`. A hover or current state must also change the colour, the rule or the fill, never the roundness alone.
- **No second typeface.** Codes, ids and numbers are set in Allo, with the `mono` class for tabular figures and a slashed zero, on the board too. Never use a monospace font: `code`, `pre` and `samp` take Allo too.
- **Printouts too.** The key sheet and the takedown cards (`apps/server/src/gdpr/print.ts`) are set in Allo, black on white: two static instances of it (400 and 600, roundness 30) in `apps/server/assets/fonts/`, because a PDF cannot carry the variable font's axes.
- **No italics.** Allo has no italic. Interface text never uses italics for emphasis; use weight 600. Reading text (consent, briefing) keeps its authors' *emphasis*, and the browser slants Allo for it.

### 2.1 Sizes

All sizes are in `rem` on the design log's root size. The root is 16 px and grows with the screen: about 18 px at 1920 × 1080 and 22 px at 2560 × 1440. **Never use pixel sizes for type**: they would not grow with the screen.

| Step | Token | Size | Weight | Case and tracking | Line height | Use |
| --- | --- | --- | --- | --- | --- | --- |
| Key | `--fs-key` | 0.6875 rem | 450 | as typed | 1.35 | Key caps (`kbd`) |
| Micro | `--fs-micro` | 0.75 rem | 450 (status tags 500) | UPPERCASE, +0.02em | 1.4 | Status tags, table heads, popup step counters, tooltips (sentence case), small buttons |
| Meta | `--fs-meta` | 0.8125 rem | 450 | UPPERCASE, +0.02em for labels and buttons | 1.4 | Buttons, field labels, nested section labels, the status bar, the wayfinder strip, step numbers |
| Small | `--fs-small` | 0.875 rem | 400 | sentence case | 1.45 | Table cells, callouts, banners, accordion summaries, dense lists |
| Body | `--fs-body` | 1 rem | 400 | sentence case | 1.5 (reading text 1.55) | Running text, fields, sub-tabs, segmented options, toasts |
| Title | `--fs-title` | 1.1875 rem | 400 (popup titles 600) | sentence case, −0.01em | 1.3 | The top bar and its tabs, section titles, accordion heads, popup titles, the *Next* prompt |
| Heading | `--fs-heading` | 1.625 rem | 450 | sentence case, −0.01em | 1.25 | One page heading (`h1`) on a participant screen, and `#` in reading text |
| Display | `.display-title`, `.client-number` | 2.75–6 rem, 5–10 rem | 900, `ROND` 100, `opsz` 32 | sentence case, 0 | 0.9 | The welcome page's title and the waiting screen's client number. Nothing else (the facilitator's title page has its own, larger size, § 4.4) |

The board's text (cell letters, rules, tags) is sized in the drawing's own units, so it scales with the board (§ 20.2).

Reading text (`.markdown`: consent, briefing) adds the design log's note sizes: `##` at 1.25 rem / 450 and `###` at 1.0625 rem / 600.

### 2.2 Weight, case and figures

- **Weights:** 400 for text and titles; 450 for small uppercase labels and buttons; 500 for status tags and inline code; 600 for emphasis (`strong`, `.strong`, `b`), key values, `h3` sub-headings and the current step; 900 only for the display sizes. Never use 700 or `bold`. In CSS they are `--fw-regular`, `--fw-label`, `--fw-medium`, `--fw-strong` and `--fw-display`.
- **Emphasis is weight, not size or colour.** Make a word 600 at the size around it. Never colour a word to stress it, and never underline anything that is not a link.
- **Sentence case everywhere**: titles, tabs, steps, buttons in the source, messages. **UPPERCASE only for small labels** (micro and meta: field labels, table heads, status tags, buttons, nested section labels), always set by CSS (`text-transform`) and tracked +0.02em, never typed in capitals. Acronyms keep their capitals (`REC`, `ID`, `LAN`).
- **Tracking:** −0.01em at title size and up (except the display sizes, 0); +0.02em on uppercase labels; 0 everywhere else (`--ls-title`, `--ls-label`).
- **Figures are tabular** on every page (`font-variant-numeric: tabular-nums` on `body`), so numbers in tables, timers, quotas and dB values line up. Codes and ids (`WK-…`, `S-…`) use `mono`, which adds a slashed zero.
- **Measure:** running text is at most 70 characters wide (`max-width: 70ch`), introductions 62ch.

## 3. Colour

The colours are tokens (CSS variables) from `ui/tokens.ts` (`TOKENS`), injected once as `:root` by each page (`installThemeStyles()`). There is one palette, the design log's light page; there are no themes and no display settings. Their values and contrast are in § 3.6, their meanings in § 3.5. **A component uses only tokens, never a hex value, a named colour or `rgb()`.**

### 3.1 Surfaces

| Surface | Token | Where |
| --- | --- | --- |
| Page | `--bg`, `--panel` (both white) | Everything by default, including sections, popups and menus |
| Paper | `--sunken` (warm off-white) | Bars (top bar, wayfinder, status bar), callouts and banners, inline code, hovered table rows, an active toggle |
| Paper, hovered | `--hover` | A hovered item on paper (status bar segments) |
| Commit point | `--review-bg` (white with 6 % violet) | Only the open step of setup 07 and 11 |
| Board | `--land-farm`, `--land-nature` (paper, a step warmer or greener) | Only the cells of the board and their swatches in its legend (§ 20.2) |
| Filled-in step (`--done-fill`) | `--live` at 9 % on `--panel` (light green) | Only a closed setup step that is done or locked (not skipped), full bleed into the gutter, and its place in the wayfinder strip |

There are no other backgrounds: no other tinted sections, no gradients, no coloured panels. A filled box (the primary button, a hovered action box, the solid live tag, the error toast) is the only place a coloured fill sits under text, and its text is `--on-accent`.

### 3.2 Ink

Three greys, and only these: **`--text`** (ink) for content, controls and the current thing; **`--muted`** for secondary text, done steps and hints; **`--faint`** for labels, placeholders, brackets of quiet controls, upcoming steps and disabled controls. Never make a grey with `opacity` or `color-mix`; pick the token.

### 3.3 Lines

| Line | Token | Where |
| --- | --- | --- |
| Hairline | `--frame` | Section rules, table rows, footers, steppers, a disabled control's box |
| Control line | `--control` (≥ 3:1) | Field underlines, textarea boxes, the map's zoom buttons |
| Ink rule | `--text` | A hovered or focused field, the current step's rule, the current tab's underline, popup and menu frames, action boxes |
| Accent rule | `--live`, `--warn`, `--danger`, `--review` | The 2 px left rule of a callout or banner; the frame of a destructive popup; the top rule of a commit point |

### 3.4 Accent colours

The accents are the design log's palette (violet, green, orange, cyan and its teal `+` and red `−`), each darkened just enough to reach its contrast minimum as text. **An accent may appear only in these places:**

- status tags and their dots or glyphs (§ 11.4);
- the done `✓` of a stepper or accordion step, and the light green fill of a closed, filled-in setup step (§ 10.1);
- the box and sign of an add (teal) or delete (red) button (§ 7);
- the left rule of a callout or banner, and the frame of a destructive popup;
- seat dots, always next to the seat number;
- the commit points of setup (violet);
- the board and its legend, and on the play screen the role badges, in the power and knowledge-type colours (§ 3.5).

An accent is **never** used for titles, running text, links, section rules, backgrounds (other than § 3.1) or decoration. One element has at most one accent. A coloured element always has a word or a sign as well, so its meaning never depends on colour alone.

Selections are ink with white text (`::selection`). The page under a popup is veiled with the page colour (`--bg` at 72 %), never grey or black, so the veil follows the theme.

### 3.5 Reserved meanings

| Colour token | Means | Never use it for |
| --- | --- | --- |
| `--primary`, `--focus` (both ink) | The one filled action box of a view, the current step; the keyboard focus outline | Status, decoration |
| `--live` (green) | Live, running, OK, connected, a step done (and the light fill of a filled-in setup step), a seat that has locked in, microphone recording (`● REC`, § 11.9) | Anything that is not "running / OK" |
| `--warn` (orange) | Needs attention: paused, waiting, still planning, no mic signal, a level too quiet or clipping | Errors |
| `--danger` (red) | Destructive actions and errors, **always with a sign** (`−`, `⚠`, `✗`). On the board also a loss: the red hatching over a dead cell, a bar or health below the collapse line (always with its number and the `┃` line), and the reach of a use that cannot go where the pointer is | Emphasis |
| `--add` (teal) | An action that puts something in: a session, a fake player, a note. Always with `+` | Status. Teal `+` is not "OK"; that is green |
| `--review` / `--review-bg` (violet) | The two **commit points** of setup: 07 create session and 11 start onboarding | Anything else |
| `--k-a…d` (blue, amber, red, teal) | **Powers and layers.** Each power and the layer that fits it share the colour of their letter (Pa and Ka blue, Pb and Kb amber, Pc and Kc red, Pd and Kd teal). On the board: the pieces of uses, the reach and the effect badges of the use under the pointer, the marks of a layer, the water board's Drain, Wet and Shelter (Pa's colour), and what a use shields a cell from (a struck `▼` or `▲` badge in its power's colour). On the play screen also the **role badge** of each player: players are told apart by their power, not by a seat colour. Elsewhere: timeline marks and the swatch next to every K or P label | Status, chrome, emphasis. Kc's red is the nature fund and habitat value, not danger: it never appears without its label, piece or mark. Kd's teal is not the `+` of add |
| `--k-a-on…d-on` | Text on a filled power colour (an effect badge, a filled piece, a role badge) | Anything else |
| `--land-farm`, `--land-nature` | The land of a board cell, by its tint alone (AR-62): wheat and lighter for a farm, green and darker for nature, so they also differ in lightness; the hand names the land of the pointed cell | Anything else |
| `--water-drop` | A filled droplet on the board, one per level | Anything else |
| `--map-stroke` | The outline (1.75) and edge of each board tile | Anything else |
| `--weather-wet`, `--weather-dry` (with `-on`, `-ring`) | The weather forecast's round badge: rain dark blue with a white icon, sun yellow with an ink icon and a darker ring | Anything else |
| `--seat-1…4` (orange, cyan, green, violet) | A seat's identity, **always next to the seat number**: the facilitator's screens, a seat's live pointer on the facilitator's maps, and the `S3` tag of a proposal's piece | Status. Seat 3's green is an identity, not "OK" |

The power and layer colours come from a validated categorical palette: every pair stays apart for the common colour-vision deficiencies, each reaches 3:1 on the panel, and text on each fill reaches 4.5:1 (§ 3.6). On the board no power colour sits on the land itself: every mark is on its own badge or chip. The seat colours follow the hue order of the Okabe–Ito colour-blind-safe palette.

**Pattern = what kind of use, colour = which power.** On the board a use is a **chip** in its power's colour on every tile it acts on: a **hollow speech bubble** (white inside, see-through at 60 % on the facilitator's maps), never dashed, when it is a **proposal** (its proposer on it: `S3` on the facilitator's maps, the proposer's small badge on the play screen, where the player's own proposal and one for them are drawn in full, the latter with a bright edge); **filled** when it is **planned** (its slot in the chip: `1`, `2`); **filled with an ink ring** when it is **locked in**. The **drying** of a province no use tends (no one use reaches 2 of its cells) is a **grey chip** (`−1`, the half droplet) on each of its tiles: nobody's use, so no power's colour. In the timeline a proposal is **hatched** and a locked-in use **filled** (`ActSwatch`). In a label, a power's swatch is **filled** and a layer's an **outline** (`LabelTag`); the label's text stays in ink.

### 3.6 Tokens and contrast

Generated from `ui/tokens.ts` (`npm run docs:generate`). The power and layer colours (`--k-a` … `--k-d`, with `-on`) are left out of the first table; their values are in `KNOWLEDGE_COLOURS`.

<!-- BEGIN GENERATED: ui-tokens -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Token | Role | Value (source) |
| --- | --- | --- |
| `--bg` | Page background | `#ffffff (white)` |
| `--panel` | Popups, menus and the page itself | `#ffffff (white)` |
| `--sunken` | Paper: bars, callouts, table hover, the board's tray | `#f8f7f4 (design log --fill)` |
| `--hover` | Hovered item on paper | `#f1efea (paper, one step darker)` |
| `--frame` | Hairlines: section rules, row dividers | `#eaeaea (ink at 9 %)` |
| `--control` | Field underlines, checkbox and input outlines (≥ 3:1) | `#858585 (grey)` |
| `--text` | Ink: body text, action boxes, the primary action | `#171717 (design log --ink)` |
| `--muted` | Secondary text | `#4d4d4d (design log --ink-2)` |
| `--faint` | Labels, brackets of quiet controls, placeholders | `#858585 (design log --faint)` |
| `--on-accent` | Text on a filled box | `#ffffff (white)` |
| `--primary` | The one filled action box of a view; the current step | `#171717 (= ink)` |
| `--focus` | Keyboard focus outline, the selected cell | `#171717 (= ink)` |
| `--live` | Live, running, OK, connected, recording, locked in | `#218100 (green)` |
| `--warn` | Needs attention: paused, waiting, no signal | `#b34a00 (orange)` |
| `--danger` | Destructive actions (−) and errors; on the board a loss | `#d52229 (design log --del)` |
| `--add` | Actions that add something (+) | `#007d5f (design log --add)` |
| `--review` | The two setup commit points (07, 11) | `#8a3ffc (violet)` |
| `--review-bg` | Tinted background of the commit points | `#f8f3ff (panel + 6 % violet)` |
| `--seat-1` | Seat 1 identity colour | `#e65f00 (orange)` |
| `--seat-2` | Seat 2 identity colour | `#0093c1 (cyan)` |
| `--seat-3` | Seat 3 identity colour | `#289c00 (green)` |
| `--seat-4` | Seat 4 identity colour | `#8a3ffc (violet)` |
| `--land-farm` | Board: a farm cell (its tint alone; lighter than nature) | `#efdcb4 (wheat)` |
| `--land-nature` | Board: a nature cell (its tint alone; darker than a farm) | `#bfd8af (green)` |
| `--water-drop` | Board: a filled water droplet, one per level | `#0373a0 (sky, darkened)` |
| `--map-stroke` | Board: outline and edge of each tile | `#a7a296 (warm grey)` |
| `--weather-wet` | Board: the rain forecast's round badge (+1) | `#0373a0 (the droplets' blue)` |
| `--weather-wet-on` | Board: the rain icon on its badge | `#ffffff (white)` |
| `--weather-dry` | Board: the sun forecast's round badge (−1) | `#f2c94c (sun yellow)` |
| `--weather-dry-ring` | Board: the ring of the sun's badge | `#8f6b00 (sun yellow, darkened)` |

<!-- END GENERATED: ui-tokens -->

Every pair that carries text or meaning is checked by a unit test (`apps/client/test/tokens.test.ts`): text needs 4.5:1, lines, dots and marks 3:1. A new pair of colours is added to `CONTRAST_PAIRS`.

<!-- BEGIN GENERATED: ui-contrast -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Foreground | Background | Minimum | Ratio |
| --- | --- | --- | --- |
| `--text` | `--panel` | 4.5:1 | 17.93:1 |
| `--text` | `--sunken` | 4.5:1 | 16.73:1 |
| `--muted` | `--panel` | 4.5:1 | 8.45:1 |
| `--muted` | `--sunken` | 4.5:1 | 7.89:1 |
| `--live` | `--panel` | 4.5:1 | 4.99:1 |
| `--live` | `--sunken` | 4.5:1 | 4.66:1 |
| `--warn` | `--panel` | 4.5:1 | 5.39:1 |
| `--warn` | `--sunken` | 4.5:1 | 5.03:1 |
| `--danger` | `--panel` | 4.5:1 | 5.13:1 |
| `--danger` | `--sunken` | 4.5:1 | 4.79:1 |
| `--add` | `--panel` | 4.5:1 | 5.12:1 |
| `--add` | `--sunken` | 4.5:1 | 4.78:1 |
| `--faint` | `--panel` | 3:1 | 3.69:1 |
| `--faint` | `--sunken` | 3:1 | 3.44:1 |
| `--control` | `--panel` | 3:1 | 3.69:1 |
| `--control` | `--sunken` | 3:1 | 3.44:1 |
| `--review` | `--panel` | 4.5:1 | 5.00:1 |
| `--review` | `--review-bg` | 4.5:1 | 4.59:1 |
| `--text` | `--review-bg` | 4.5:1 | 16.44:1 |
| `--muted` | `--review-bg` | 4.5:1 | 7.75:1 |
| `--on-accent` | `--primary` | 4.5:1 | 17.93:1 |
| `--on-accent` | `--live` | 4.5:1 | 4.99:1 |
| `--on-accent` | `--danger` | 4.5:1 | 5.13:1 |
| `--on-accent` | `--add` | 4.5:1 | 5.12:1 |
| `--on-accent` | `--review` | 4.5:1 | 5.00:1 |
| `--seat-1` | `--panel` | 3:1 | 3.50:1 |
| `--seat-2` | `--panel` | 3:1 | 3.53:1 |
| `--seat-3` | `--panel` | 3:1 | 3.59:1 |
| `--seat-4` | `--panel` | 3:1 | 5.00:1 |
| `--text` | `--land-farm` | 4.5:1 | 13.29:1 |
| `--text` | `--land-nature` | 4.5:1 | 11.66:1 |
| `--muted` | `--land-farm` | 4.5:1 | 6.27:1 |
| `--muted` | `--land-nature` | 4.5:1 | 5.50:1 |
| `--water-drop` | `--land-farm` | 3:1 | 3.93:1 |
| `--water-drop` | `--land-nature` | 3:1 | 3.45:1 |
| `--weather-wet` | `--land-farm` | 3:1 | 3.93:1 |
| `--weather-wet` | `--land-nature` | 3:1 | 3.45:1 |
| `--weather-dry-ring` | `--land-farm` | 3:1 | 3.64:1 |
| `--weather-dry-ring` | `--land-nature` | 3:1 | 3.20:1 |
| `--weather-wet-on` | `--weather-wet` | 3:1 | 5.30:1 |
| `--text` | `--weather-dry` | 4.5:1 | 11.30:1 |
| `--k-a` | `--panel` | 3:1 | 5.33:1 |
| `--k-a-on` | `--k-a` | 4.5:1 | 5.33:1 |
| `--k-b` | `--panel` | 3:1 | 6.28:1 |
| `--k-b-on` | `--k-b` | 4.5:1 | 6.28:1 |
| `--k-c` | `--panel` | 3:1 | 6.36:1 |
| `--k-c-on` | `--k-c` | 4.5:1 | 6.36:1 |
| `--k-d` | `--panel` | 3:1 | 3.24:1 |
| `--k-d-on` | `--k-d` | 4.5:1 | 5.54:1 |

<!-- END GENERATED: ui-contrast -->

## 4. Layout, spacing and shape

### 4.1 The page

- **Facilitator:** a sticky paper **top bar** (3.5 rem: the name at the left, the tabs at the right), the page, and a fixed paper **status bar** (2 rem) at the bottom. Setup adds a sticky **wayfinder** under the top bar, and the **title page** above the setup (§ 4.4). Nothing else is fixed.
- **Participant screens:** one centred column on the white page (`.screen-center`, 35–47.5 rem wide; consent, about-you and briefing: 48 rem), with the recording line on top when it applies.
- **The play screen:** the whole window, a table: a paper band along the top (shared), a rail left of the board (the action pool) and a paper band along the bottom (the hand), the board taking the rest (§ 20.1). It is the one screen that does not scroll as a page: what does not fit round the board is on cards that pull up over it. Below 900 px wide the pool runs along the top of the board and the page scrolls.
- **Gutter:** 1.0625 rem (`--gutter`) at each side of the page. Bars run full width (they bleed into the gutter), and their content lines up with the page's gutter.
- **No horizontal page scroll** at any width. Wide tables scroll inside their own box (`.scroll-x`, § 13). At phone widths, columns stack and tabs shorten.

### 4.2 Spacing

Space is in `rem`, so it grows with the screen. Use the steps; never a pixel gap.

| Step | Size | Use |
| --- | --- | --- |
| `--s1` | 0.25 rem | Between a glyph and its word, a label and its field |
| `--s2` | 0.5 rem | Inside a row of chips or tags (`.row`, `.col` default) |
| `--s3` | 0.75 rem | Between buttons in a row (`gap-3`), the fields of a form |
| `--s4` | 1 rem | Between blocks inside a section (`gap-4`) |
| `--s5` | 1.5 rem | Between groups inside a step or popup body; between tabs |

**Section rhythm:** a section starts 1.25 rem below the one before it and its title row is 3 rem tall (nested: 2.25 rem). Columns are 2 rem apart (`grid-2`) or 2.5 rem (`split-3-2`). Popups pad their content by 1.375 rem at the sides.

Spacing classes (`row`, `col`, `gap-1`, `gap-3`, `gap-4`, `spacer`) are the same as on the play screen. No inline `gap`, `margin` or `padding` in pixels.

### 4.3 Shape

- **Square corners** everywhere (`--radius: 0`). Only dots are round: status dots, seat dots, quota dots and radio buttons.
- **Lines are 1 px and solid.** 2 px only for the left rule of a callout or banner and the rules of the wayfinder strip. Never dashed. Dotted only for a skipped step in the wayfinder.
- **Flat.** Only things that float over the page (popups, toasts) have the soft shadow (`--shadow`), and they also have a 1 px ink frame. Nothing else has a shadow, a glow or a blur, except the blur behind the sticky bars and the veil.

### 4.4 The facilitator's title page

The Setup tab opens on a **title page**, above the session setup: the design log's title page without its research variables. It does not show during a live session.

- **Full bleed, on paper.** It fills the first screen under the top bar, on `--sunken`, and runs into the gutter at both sides (`.title-page` in `theme.css`).
- **The title** *Who Knows, / Who Acts?* is set in Allo on two lines, heavy (900) and round (`ROND` 100), larger than the display size (up to 8.5 rem). Under it come the subtitle *Facilitator*, a one-line introduction (muted) and a quiet `[ → Go to session setup ]`.
- **It thins as the page scrolls.** Each letter thins from 900 to 100, a little after the one before, so a wave runs left to right; heavy letters get room, thin ones close up. It moves only with the scroll and stays still when motion is not allowed (reduced motion). This is the app's one scroll-linked effect (§ 13).
- **Any scroll down goes to the setup.** While the title page shows, the wheel, a swipe or `PageDown`, `↓` or `Space` scrolls straight to the setup, as the button does, so no one stops halfway. Keys typed in a field are left alone.
- `TitlePage.tsx` in `facilitator/`.

## 5. Hierarchy of information

A screen reads top to bottom, left to right, in the order the user needs it. Every piece of text sits at one of these levels:

| Level | What | Looks like |
| --- | --- | --- |
| 0 | Where you are in the app: the name and the tabs | Top bar, title size, 400; the current tab in ink and underlined, the others faint |
| 1 | Where you are in a flow: the wayfinder or stepper | Meta size; done steps muted with a green `✓`, the current one ink and 600, upcoming faint |
| 2 | A section of the page | Title size, 400, ink, over a hairline (`Panel`) |
| 3 | A part of a section | Meta size, UPPERCASE, faint, over a hairline (`Panel nested`), or an `h3` at body size and 600 inside a step |
| 4 | Content | Body size, ink |
| 5 | Secondary content: explanations, done things, hints | Body or small size, muted |
| 6 | Labels, metadata, counts, placeholders | Meta or micro, faint (labels UPPERCASE) |

- **One step at a time.** Moving down a level changes the size, the weight or the ink, never all three. Emphasis inside a level is weight 600 at the same size.
- **Three sizes per section at most:** its title, its content and its labels.
- **Never skip a level, and nest once at most:** a section may hold parts (level 3) but a part holds no further parts.
- **Titles are ink, never coloured.** The only exception is the violet of the two commit points.
- **Order of sections:** the next action first, then state (seats, connections), then monitoring (maps, telemetry), then logs. On Live, the main section and its companion sit side by side (`split-3-2`). On Database, the numbered sections are stacked top to bottom in their number order.
- **Order inside a section:** title (with its few actions at the right of the title row), status, content, then the section's own footer (quiet *Back* at the left, the primary at the right).
- **Label above value.** A property shows its label above in the uppercase faint meta style and its value below in ink (`Field`). In one-line places (the status bar, summaries) the label comes first in muted and the value after it in 600: `Session S-4F2A`.
- **Numbers are always written**, with their unit (`−24 dB`, `3/5`, `12 s`). Unknown values read `—`, never a blank.
- **Empty states say why and what to do:** "No clients yet. Open the player URL on each PC."

## 6. Icons: glyphs, and line icons in the game

`<Icon name="…">` (`ui/Icon.tsx`) draws a concept's icon from one table (`ICON_TABLE` and `GLYPHS` in `ui/icons.ts`, § 6.1):

- **Everywhere but the play screen: Allo's glyphs.** The concept's Allo glyph where Allo has a fitting one, and nothing where it has not: the word alone then carries the meaning.
- **On the play screen, and on the board's own controls: line icons.** Inside `<LineIcons>` (which `Game.tsx` and the board's zoom controls wrap themselves in), `<Icon>` draws the concept's **Iconoir** icon instead: a game needs pictures for its roles, land and weather that Allo does not have. They are 16, 20 or 24 px at a 16 px root, set in `rem` so they grow with the text, stroked 1.5, in the colour of the text they lead.
- An **icon-only button** outside the play screen whose concept has no glyph falls back to the line icon (`fallback`), so it never shows nothing.

| Glyph | Means | Glyph | Means |
| --- | --- | --- | --- |
| `→` | next | `←` | back |
| `✕` | close, cancel | `+` | create, add, zoom in |
| `−` | delete, zoom out | `▸` | start, resume |
| `⇥` | end the round | `↩` | resume a session |
| `↺` | revoke | `↻` | refresh |
| `↓` | export | `↑` | upload backlog |
| `⌕` | search | `#` | tag |
| `✓` | done, OK | `⚠` | warning, a problem |
| `✗` | error, failed | `■` | locked |
| `●` | connected, recording | `○` | disconnected, idle, hidden, not recording |

- **Glyphs are type.** They take the size, weight and colour of the text they lead, sit 0.4 em before their word, and are never drawn larger, boxed or circled.
- **Only through `<Icon>`** (and the stepper and toast helpers, which add `✓ ▶ · ■ –` and `✓ ⚠ ✗ →`) when a glyph stands for a concept on a control, tag or title row. A glyph that is part of a value or a sentence is typed (`printed ✓`, `↻ 2` reconnects, `✗` failed). Never type a glyph next to an `<Icon>` of the same concept: it would show twice. A unit test checks that every `GLYPHS` entry is in Allo.
- **Never in titles.** Section titles, tabs, accordion heads and popup titles are words alone (the CSS hides their icon).
- **State glyphs are not actions.** `●` and `○` mark a state in a status tag and are never shown on a button.
- **Add and delete carry their sign.** An add button without a glyph gets `+` from the CSS, a delete button gets `−`, so their meaning never depends on colour alone.
- **Icon-only buttons** exist only where space is tight and the glyph is unambiguous: `✕` to close or clear, `←` `→` in the replay, and the board's own zoom controls (line icons, § 20.2). They need a `title`, which becomes the label and the tooltip.
- **Line icons follow the same rules** on the play screen: they lead a word or stand for a role, land or weather on the board, and are never the only sign of a meaning.

### 6.1 The icon table

Generated from `ui/icons.ts` (`npm run docs:generate`). A unit test checks that every glyph is in Allo and that every line icon is the Iconoir icon named here.

<!-- BEGIN GENERATED: ui-icons -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Name (`<Icon name>`) | Glyph | Line icon (Iconoir: play screen, board controls) | Used for |
| --- | --- | --- | --- |
| `setup` | — | `Settings` | Setup tab, configuration |
| `live` | — | `AntennaSignal` | Live tab and indicator, running session |
| `replay` | — | `ClockRotateRight` | Replay tab |
| `database` | — | `Database` | Database tab, stored sessions |
| `next` | `→` | `NavArrowRight` | Next step |
| `back` | `←` | `NavArrowLeft` | Previous step |
| `close` | `✕` | `Xmark` | Close a popup or panel, cancel |
| `help` | — | `HelpCircle` | Help / keyboard shortcuts |
| `info` | — | `InfoCircle` | Information callout |
| `scenario` | — | `Map` | Scenario, map |
| `rounds` | — | `Repeat` | Rounds, round rules |
| `visibility` | — | `Eye` | Visibility, what players see, player mirrors |
| `onboarding` | — | `Journal` | Onboarding, briefing |
| `consent` | — | `ShieldCheck` | Consent |
| `demographics` | — | `TextBox` | Demographics questionnaire |
| `tag` | `#` | `Hashtag` | Session tags |
| `notes` | — | `EditPencil` | Notes, facilitator annotations |
| `review` | — | `List` | Review / summary, event log |
| `create` | `+` | `Plus` | Create a new session |
| `start` | `▸` | `Play` | Start / resume (onboarding, round, replay playback) |
| `pause` | — | `Pause` | Pause |
| `endRound` | `⇥` | `SkipNext` | End the current round |
| `stop` | — | `Prohibition` | End game early, abort session |
| `archive` | — | `Archive` | Close (archive) a session |
| `resumeSession` | `↩` | `SystemRestart` | Re-attach an unfinished session |
| `seat` | — | `User` | A seat / player |
| `seats` | — | `Group` | All seats |
| `client` | — | `Computer` | A client: a connected player browser / PC |
| `bind` | — | `UserPlus` | Bind a client to a seat |
| `withdraw` | — | `UserXmark` | Withdraw a participant / unbind a seat |
| `agent` | — | `Cpu` | A simulated player (agent) in a seat |
| `simulation` | — | `Flask` | Simulated session, simulation database |
| `fake` | — | `TestTube` | A fake player: a test client the server created, not a participant |
| `labels` | — | `Label` | K/P labels; which seat holds which power (setup step 07, Edit powers) |
| `randomise` | — | `DiceFive` | Random draw (a pairing drawn with a logged seed) |
| `connected` | `●` | `Wifi` | Connected |
| `disconnected` | `○` | `WifiOff` | Disconnected |
| `idle` | `○` | `Hourglass` | Idle / waiting |
| `hidden` | `○` | `EyeClosed` | Tab hidden / not visible |
| `propose` | — | `ChatBubbleEmpty` | Propose a use: a suggestion, shown to everyone, that changes nothing (Part A; the feed; a proposal on the board) |
| `decide` | — | `DoubleCheck` | Plan a use of your own power (Plan here, Change, Plan this; your uses this round) |
| `revoke` | `↺` | `Undo` | Withdraw a proposal |
| `farm` | — | `Farm` | Farm land on the map |
| `nature` | — | `PineTree` | Nature on the map |
| `water` | — | `Droplet` | Water: one droplet per level on the map |
| `wetter` | — | `Rain` | Weather: wetter this round (+1) |
| `drier` | — | `SunLight` | Weather: drier this round (−1) |
| `weather` | — | `CloudSunny` | A round with weather (setup rounds 2 to 5, so it hits the start of rounds 3 to 6); only the ground-types holder sees where it hits |
| `shelter` | — | `Umbrella` | The water board's Shelter: the weather skips a province this round |
| `drying` | — | `DropletHalf` | Untended land dries out: −1 on a province in which no one use reaches at least 2 cells |
| `rolePa` | — | `SeaWaves` | Power Pa (water board): drain, wet or shelter a province |
| `rolePb` | — | `OilIndustry` | Power Pb (water company): wells (a pump) |
| `rolePc` | — | `Leaf` | Power Pc (nature fund): protecting a block |
| `rolePd` | — | `Megaphone` | Power Pd (farm advisory): farming a block intensely |
| `unknown` | — | `QuestionMark` | Not known yet: what another player will do |
| `health` | — | `Heart` | System health: the shared score |
| `score` | — | `Trophy` | A private score |
| `knowledge` | — | `LightBulb` | A player's knowledge layer (their card in the hand) |
| `legend` | — | `Book` | The key to the board's symbols |
| `results` | — | `StatsReport` | A round's results |
| `zoomIn` | `+` | `Plus` | Zoom in |
| `zoomOut` | `−` | `Minus` | Zoom out |
| `zoomReset` | — | `Expand` | Reset map view |
| `broadcast` | — | `Megaphone` | Broadcast a message to players |
| `timeline` | — | `Timer` | Timeline, round timer |
| `telemetry` | — | `Activity` | Live telemetry |
| `clock` | — | `Clock` | Session clock |
| `microphone` | `●` | `Microphone` | Microphone being recorded (REC), mic OK |
| `microphoneOff` | `○` | `MicrophoneMute` | Not recording: recording paused, audio off, mic skipped |
| `microphoneWarning` | `⚠` | `MicrophoneWarning` | Microphone problem: no signal, permission denied, error |
| `voice` | — | `Voice` | Mic calibration, a seat's speaking turn |
| `upload` | `↑` | `CloudUpload` | Audio upload backlog (recorded chunks not yet on the server) |
| `export` | `↓` | `DatabaseExport` | Export a session |
| `anonymise` | — | `Fingerprint` | Anonymised export |
| `print` | — | `Printer` | Print a page |
| `keysheet` | — | `Key` | Key sheet (code ↔ handwritten name) |
| `cards` | — | `MultiplePages` | Takedown cards |
| `erase` | — | `Trash` | Erase participant data (irreversible) |
| `search` | `⌕` | `Search` | Look up |
| `refresh` | `↻` | `Refresh` | Reload a list |
| `register` | — | `Reports` | Erasure / export register |
| `ok` | `✓` | `Check` | Done, valid |
| `done` | `✓` | `CheckCircle` | Step complete |
| `warning` | `⚠` | `WarningTriangle` | Warning, destructive confirmation |
| `error` | `✗` | `XmarkCircle` | Error |
| `lock` | `■` | `Lock` | Locked: a setup step that can no longer change; uses locked in for the round (Lock in, Unlock) |
| `display` | — | `Accessibility` | How the player screens look (one fixed display) |

<!-- END GENERATED: ui-icons -->

## 7. Buttons

Always `Button` (`ui/components.tsx`), with the `variant` for its kind. Never style a `<button>` by hand to look like one.

### 7.1 Kinds

| Kind | `variant` | Looks like | Use it for | Examples |
| --- | --- | --- | --- | --- |
| **Quiet** | `quiet` (`ghost` looks the same) | `[ Label ]`, faint brackets that open up on hover | Moving, showing or closing. **Never changes data** | Back, Cancel, Close, Done, Refresh, Replay, Key sheet, Cards, Help, Go to session setup |
| **Action** | `secondary` (the default) | A 1 px ink box that fills with ink on hover | A change that is not the next step | Pause, End round now, Export, Broadcast, Edit labels |
| **Add** | `add` | A teal box with `+` | Putting something in | Fake player, Add note |
| **Delete** | `danger` | A red box with `−`; **last in its row; asks first** | Taking something out of the record, or ending the game or session early (it cannot be undone) | Withdraw, Delete, Erase, End game early, Abort, Discard session |
| **Delete, confirmed** | `danger-solid` | The red box, filled | Only the confirm button of a destructive popup | Erase participant, End round |
| **Primary** | `primary` | The ink box, filled | The view's one most likely next action | Next, Create session, Start onboarding, Start round, I agree — continue |

- If a button changes data, it is not quiet. If it puts something in, it is add.
- Ending a round early (*End round now*) and revoking an action (*Revoke*) are actions, not deletes: both are routine, logged, and leave the record whole. They still ask first.

### 7.2 Anatomy and sizes

- Meta size, 450, UPPERCASE (by CSS), +0.02em, line height 1.4; padding 0.1875 rem × 0.5 rem; a 1 px box. Glyph first, then the label, then the key (`kbd`) where it has one.
- Every button is at least 1.5 rem tall, and an icon-only one at least 1.5 rem wide, so it is a comfortable target (§ 16).
- **`size="sm"`** (micro size) only inside table rows, dense lists and the bars (wayfinder, recording line), with at least 0.5 rem around it.
- **`size="lg"`** (body size, **sentence case**: it is above label size, § 2.2) only for *the* next action: the primary of a participant screen, and the action of the Live *Next* section (filled when it moves the session on, such as *Start round 1 of 3*; an action box when it does not, such as *Pause*).
- A button is as wide as its label. Never stretch a button to fill a row, except the primary of a participant screen on a phone.

### 7.3 States

| State | Quiet | Action, add, delete | Primary |
| --- | --- | --- | --- |
| Rest | Label in ink, brackets faint | Label and box in ink (teal, red) | Ink fill, white label |
| Hover, focus | Brackets open and turn ink; roundness 100 | Fills in its colour, label white; roundness 100 | Fill lightens a little; roundness 100 |
| Focus (keyboard) | as hover, plus the ink focus outline (§ 16) | | |
| Disabled | Label and brackets in the hairline colour | Label faint, box hairline, no fill | Hairline fill, faint label |
| On (a toggle, `active`) | — | Paper fill, ink box, label 600 | — |

A disabled button says why in its tooltip, or the text next to it does (e.g. "Bind every seat to continue.").

### 7.4 Order and placement

- **In a row:** buttons are grouped by what they act on (in a Database row: *Resume*, *Replay*; *Export*, *Anonymised*; *Key sheet*, *Cards*), and **delete is always last**. A `spacer` separates a left group from a right one.
- **In a footer** (a popup, a setup step, a consent section): secondary actions at the **left**, the primary at the **right**.
- **In a section's title row:** at most three actions, right-aligned, quiet or action (never primary).
- **Labels:** a verb and its object, in sentence case in the source, three words at most: *Create session*, *Add note*, *End round now*. No trailing full stop, no exclamation mark. An ellipsis (`…`) only when the button opens a popup that needs more input before anything happens (*Erase…* asks for the participant code); a plain confirmation does not count.

### 7.5 Keys

Keys show in a small hairline box (`kbd`, key size, the button's own colour at 35 %). They go on the buttons of popups and step footers (`Enter`, `Esc`) and the action of the Live *Next* section (`N`, `P`). Elsewhere the key is named in the tooltip (*Pause round (P)*). Tabs never show their key (`1` `2` `3` are in their tooltips and in the `?` list).

### 7.6 Links

Links are ink with a hairline underline that turns ink on hover. They are never coloured and never look like buttons. Use a link only to go to another page or document; anything that happens on this page is a button.

## 8. Dropdowns, fields, choices and disclosures

### 8.1 Dropdowns

- A **dropdown** reads `VALUE ⌄`: a native `select` with a line under it (`--control`) and a faint chevron at the right; the value is in ink at body size. The browser's own list stays, so keyboard and screen-reader behaviour are standard (§ 17).
- It has a label above it (§ 8.2), never a first "Choose…" option instead of a label.
- It is as wide as its longest option, not as wide as the row.
- **Two to four options that are worth seeing at once → segmented options** (§ 8.4), not a dropdown. Five or more, or options that need no comparison → a dropdown.

### 8.2 Fields

- **Typed in place:** text, number and password fields have only a line under them (`--control`), which turns ink on hover and ink and 2 px while focused. Multi-line fields (`textarea`) are a hairline box that turns ink.
- **Label above** (`Field`): uppercase, meta size, faint. **Hint below**, in muted. **Error below**, in danger with `⚠` (`ErrorText`), saying what to do. The placeholder (faint) is an example, never the label.
- A field is as wide as the value it expects (a code, a number, a sentence), never the full page.
- **Submit in place:** a field with one action (*Add note*) puts its button at its right (`TextSubmit`), and `Enter` runs it.

### 8.3 Checkboxes and radios

- A **checkbox** is a 1 em square with a 1.5 px ink line that fills with ink and holds a white `✓` when ticked; a **radio** is the same as a circle with a white dot. They are drawn like the design tree's open and closed points.
- The label sits 0.625 rem to the right at body size (`Check`), and clicking the label toggles it.
- In forced-colours mode, the browser's own boxes come back.

### 8.4 Segmented options

A choice between two to four options (the audio popup) is a row of words, set like tabs (§ 9): each option faint, the chosen one in ink and underlined, at body size, under a small label (`Segmented` in `ui/components.tsx`). They are radios underneath, so the arrow keys move between them.

### 8.5 Disclosures

A part that most people never need (*Per-round overrides*, *Abort session…*) hides in a disclosure (`details`): its `summary` is a small uppercase label (`.label`), faint, that turns ink and rounds off on hover, with 0.25 rem above and below it so it is easy to click. Never hide something a facilitator needs during a session in a disclosure.

## 9. Tabs

- **The top tabs** sit at the right of the top bar: *Setup* (which reads *Live* once a session runs), *Replay*, *Database*. They are words at title size, 400, faint; hovered or current, they turn ink and round off, and the current one is underlined. The underline draws in from the left (500 ms). **The current tab is never bold**, so the row never shifts.
- They are `role="tab"` with `aria-selected`, 1.5 rem apart, and their keys (`1`–`3`) are in their tooltips only.
- **Sub-tabs** (Database: *Participants* | *Simulations*) are the same at body size, in a row 3 rem tall over a hairline, directly under the section they switch.
- **Use tabs only for views that exist side by side.** The steps of a flow are an accordion or a stepper (§ 10). Never nest tabs more than one level (tabs, then sub-tabs).
- At phone widths, tab labels shorten to one word, and the name in the top bar shortens.

## 10. Accordions, steppers and the wayfinder

### 10.1 Accordions

A long step-by-step flow (session setup, the consent sections) is an **accordion**: a column of steps, **exactly one open**, the current one.

- **Head:** glyph, number (meta, faint), title (title size, 400) and, once done, a one-line summary at the right (small, faint). The head is a button: a done step reopens when you click it.
- **Rules:** a hairline over each step and under the last. The open step sits between two 2 px ink rules of the same weight, over and under it (violet for the commit points), and leaves 1.5 rem (`--s5`) before the next, closed step, so it stands apart from the steps after it.
- **Glyphs and colours:** `▶` current (ink) · `✓` done (green) · `·` upcoming (faint, title faint) · `■` locked (muted) · `–` skipped (muted). Never colour a whole head.
- **Filled-in steps** of the setup, once closed, sit on a light green fill (`--live` at 9 % on the page) that bleeds into the gutter, so the part of the setup already done reads at a glance. The step's place in the wayfinder strip (§ 10.3) has the same fill. Skipped steps stay unfilled, and the consent accordion has no fill. The fill is `--done-fill` in `theme.css`.
- **Body:** fields and choices with 1 rem between blocks. **Footer:** a hairline, then quiet *Back* at the left and the step's primary at the right (*Next*, *Create session*, *Start onboarding*).
- **Commit points** (setup 07 *Create session* and 11 *Start onboarding*) are violet (`--review`): their number, title and glyph, their top rule, and, while open, the violet paper (`--review-bg`), which bleeds into the gutter.
- *Next* collapses the step into its summary line and opens the next one; the next step is scrolled into view below the sticky bars (§ 13). `Enter` in a step means *Next*.
- **The heads are the review.** There is no separate summary table: read the heads to see the whole setup.

### 10.2 Steppers

A short flow (the participant's onboarding, a multi-step popup, the Live lifecycle) shows a **stepper**: the step names in a row, joined by a 1.25 rem hairline. Done steps are muted with a green `✓`; the current one is ink, 600 and underlined, with `▶`; upcoming ones are faint with `·`. Done steps can be clicked to go back where the flow allows it. A popup's stepper sits under its title, and the title row shows the counter (`STEP 02/04`, micro, faint).

### 10.3 The wayfinder

Setup pins a **wayfinder** under the top bar: a paper strip that stays while you scroll. Its first line holds only the *simulated players* tag (in a simulation), then, at the right, the hint `01–07 configure · 08–11 prepare the room · Enter next · N current step` and, once the session is created, *Discard session*. It does not repeat the current step's number and title: the strip below and the open step already show them. Under it is a strip with every step in its own column (`✓ 01 Scenario`, `▶ 03 Who plays`, `· 04 Seats` …), each over a 2 px rule: grey when done or locked, ink for the current one, a hairline for upcoming ones, dotted when skipped. A done or locked step (not skipped) also has the light green fill of its closed section (§ 10.1). A done step is a button that reopens it.

## 11. Sections, tables and status

### 11.1 Sections

Every block of content is a `Panel`, drawn as a section: a **sentence-case title over a hairline**, no box, with up to three actions at the right of the title row. A part of a section is a `Panel nested`: a small uppercase faint label over a hairline. `flush` drops the section's bottom padding. A section always has a title.

### 11.2 Tables

`GridTable`, or `table.grid`: small-size cells over hairlines, no vertical lines, no zebra stripes. Heads are micro, uppercase and faint. Numbers are right-aligned and tabular. A hovered row turns paper; a selected row is paper with a 2 px ink line at its left. Actions in a row are `sm` buttons in the last column. A table wider than its section scrolls sideways in its own box; a long table may have a maximum height and scroll inside it (§ 13).

### 11.3 Key and value

A short list of properties is a row of `Field`s: the label above, the value below (§ 5). In a sentence or a status line: label muted, value 600.

### 11.4 Status tags

`StatusTag`: a **dot or a glyph, then a small label** (micro, 500, uppercase, +0.02em), in the colour of its tone. **No brackets and no box**: brackets belong to quiet controls only.

| Tone | Dot | Colour | Means |
| --- | --- | --- | --- |
| `live`, `ok` | filled | `--live` | Running, connected, recording, done |
| `warn` | outlined | `--warn` | Needs attention: paused, waiting, no signal |
| `danger` | filled | `--danger` | An error, or a permission refused |
| `primary` | filled | ink | The current thing |
| neutral | outlined | muted | A plain fact: *Simulation*, *Fake*, *agent* |

A tag with a glyph (`● REC`, `⚠ NO SIGNAL`) shows the glyph instead of the dot. `solid` (the green *LIVE* badge) is the only filled tag. Its tooltip gives the full meaning.

### 11.5 Chips, seats and quotas

- **Chips** (`Chip`): a value in a hairline box, meta size, muted, for short lists of things (labels, tags).
- **Seat dots** (`SeatDot`): a small round dot in the seat's colour, **always next to the seat number** (`● Seat 2`).
- **Quotas and progress** (`AsciiProgress`): a row of dots, filled for used and outlined for free, followed by the numbers (`●●●○○ 3/5`); green when full. The numbers are always written.
- **Health bars** (`HealthBars`, the facilitator's Live and setup, the play screen): the same dots, with the collapse line `┃` between them and the percentage written after; a value below the line in `--danger`. In a row for the facilitator; `stacked` on the play screen, with system health written at heading size and what it means (`⚠ below the collapse line (50 %)`).
- **Level meters** (`LevelMeter`): thin cells, instant, never red (§ 11.9).

### 11.6 Callouts and banners

A **callout** (`Callout`) is paper with a 2 px rule at its left: ink for information, `--warn`, `--danger` or `--live` for its tone, `--review` inside a commit point. It is small size, starts with a glyph where one fits (`⚠`), and says what to do. The **recording banner** has the same shape, with the rule in the recording state's tone. A **sentence to read aloud** (mic check, calibration: `blockquote.read-aloud`, `.live` while it is the participant's turn) has the same shape at title size and 600.

### 11.7 Reading text

Consent, the briefing and other long texts (`.markdown`) are set like the design log's notes: body size, line height 1.55, at most 70ch wide; `#` 1.625 rem / 450, `##` 1.25 rem / 450, `###` 1.0625 rem / 600; quotes with a 1 px ink rule at the left in muted; list markers faint.

### 11.8 The map

The board (`MapView`) is the same component wherever it appears: the play screen, and the facilitator's composite map, player views, setup preview and replay. Its frame is a 1 px hairline on paper; inside, it follows § 20.2. Small maps (`compact`: the facilitator's player views) leave out province names, tags and badges.

### 11.9 Audio indicators

When a session records audio, each participant's microphone is recorded from the mic check until the game is complete. Players have **no mute**: the facilitator can pause recording for everyone. So the recording state must always be visible, to the player and to the facilitator, and must never look like an error. Components: `RecTag`, `LevelMeter` and `RecordingBanner` in `ui/audio.tsx`; their states and maths are in `ui/audioMeta.ts` (unit-tested).

**Recording states** (`RecTag`, `compact` for table cells; its tooltip gives the full meaning): its glyph (a line icon on the play screen) and a small label.

| State | Tag (compact) | Tone | Icon (glyph) |
| --- | --- | --- | --- |
| Recording | `REC` | `--live` | `microphone` (`●`) |
| Paused by the facilitator (for everyone) | `PAUSED` | `--warn` | `microphoneOff` (`○`) |
| No signal: silent for a long time, or the device disappeared | `NO SIGNAL` (`NO SIG`) | `--warn` | `microphoneWarning` (`⚠`) |
| Asking for permission | `ASKING…` | `--warn` | `idle` (`○`) |
| Permission denied | `MIC DENIED` (`DENIED`) | `--danger` | `microphoneWarning` (`⚠`) |
| Error (microphone or recorder failed) | `MIC ERROR` (`ERROR`) | `--danger` | `microphoneWarning` (`⚠`) |
| Not recording: audio off, fake or simulated player | `NOT RECORDING` (`OFF`) | neutral | `microphoneOff` (`○`) |
| Mic skipped by the facilitator | `MIC SKIPPED` (`SKIPPED`) | neutral | `microphoneOff` (`○`) |

- **Recording is not red.** `--danger` means destructive actions and errors, and recording is neither: it is the normal, running state, so it uses `--live`. A red REC dot would tell participants something is wrong, and would make real errors harder to spot.
- Only *recording* uses the `microphone` icon (`●`); every other state a crossed-out or warning microphone (`○`, `⚠`), so the state never depends on colour alone.
- **Static.** No pulsing or blinking REC dot, and no flicker when the state changes (§ 14).

**Level meter** (`LevelMeter`): `▮▮▮▮▮▮▮▯▯▯▯▯ −24 dB`, 12 cells over −60…0 dBFS (8 when `compact`), thin cells drawn in CSS and sized in `em`, so the meter looks and measures the same at every size.

- Ink normally. **Warn** when too quiet (below −50 dBFS), with `TOO QUIET`, or clipping (a peak at or above −1 dBFS), with `CLIPPING`; compact meters say so in their tooltip. **Never red**: a level is not an error. Where silence is normal (the facilitator's seats), the quiet warning is off (`quietDb={null}`); a seat silent for long shows `NO SIGNAL` instead.
- A hollow cell above the level is the recent peak. No level yet reads `— dB`.
- **Instant.** The meter redraws on every level update, with no transition (§ 14). The dB number has a fixed width and the hint its room reserved, so nothing shifts.
- It is a `role="meter"` with its values, `aria-label` and the hint in `aria-valuetext`.

**Where they appear:**

| Where | What |
| --- | --- |
| Player onboarding after the mic check (calibration, ready) | `RecordingBanner`: a slim line on top, e.g. `● REC Your microphone is being recorded` |
| Player mic check | Its own state: a `RecTag` once the mic is open, a `LevelMeter`, the phrase and the progress; the calibration shows a `LevelMeter` during the player's own turn |
| Play screen | A `RecTag` in the top bar, always, and a `RecordingBanner` above the board **only when the microphone needs the participant** (permission denied, error, a browser that waits for a click, no signal), with fix steps and **Try again** or **Resume recording** |
| Facilitator Live seats | `RecTag compact` and `LevelMeter compact quietDb={null}` per seat; `↑` for an upload backlog |
| Facilitator status bar, calibration card, wrap-up | `mics 3/4` with a warning when fewer seats record, `Recording paused` in warn, the calibration verdicts as neutral or warn tags (never red), the wrap-up audio check as callouts |
| Facilitator Database | The audio column and the per-seat audio popup: the same tags, never red for audio that was simply not recorded |

## 12. Popups, toasts and tooltips

### 12.1 When to use a popup

Use a popup (`Popup`) for: short multi-step flows that interrupt the work (wrap-up), confirming a destructive or irreversible action (`useConfirm`), and help (`?`). **Everything that should stay visible while working is a section, not a popup. Long flows are an accordion (§ 10).** The play screen has **no popups** (only the connection-lost notice, which is the app's, not the game's): what would interrupt play there is said in place, on a card pulled up over the board or in the hand (§ 20).

### 12.2 Anatomy

- A **white card with a 1 px ink frame and the soft shadow**, centred over the page veiled in white (72 %) with a slight blur. The frame is red in a destructive popup.
- **Title row:** the title (title size, 600, sentence case), in a multi-step popup the counter (`STEP 02/04`) and the stepper under it, and a quiet `✕` at the right.
- **Body:** 1.375 rem padding at the sides; it scrolls inside the card when it is taller than the screen.
- **Footer:** a hairline, then secondary actions at the left (quiet *Cancel*, *Back*) and the primary at the right, each with its key (`Esc`, `Enter`). A popup that only informs has a quiet *Done*.
- **Width:** from its content (`width`, in px at a 16 px root): about 480–560 for a confirmation or a short form, 760 for a flow, up to 980 for a table, set in `rem` so it grows with the text, 15 % wider, never wider than the screen.

### 12.3 Behaviour

- **One popup at a time.** A confirmation replaces any open popup while it is shown.
- Focus moves into the popup and is trapped there; it returns afterwards.
- **`Enter`** runs the primary action, except in destructive popups, where the user must click or tab to the button. **`Esc`** closes; it never confirms.
- Global single-key shortcuts pause while a popup is open.
- The page under it stays still: it does not scroll while a popup is open.
- **Destructive confirmations** use the danger tone and a `danger-solid` confirm button; irreversible ones (erasure) also ask for the participant code to be typed.

### 12.4 Floating panels

There are none at present. A floating panel would use the popup's card (ink frame, shadow), over the page without a veil, and `Esc` would close it. (The participant's *Display* panel was one; it was removed with the display settings.)

### 12.5 Toasts

One at a time, for the **result of an action**. They sit at the bottom left above the status bar: a small ink box with white text at body size, led by its glyph (`✓` done, `⚠` warning, `→` information) or, for an error, on red with `✗`. They leave after 3 s (errors after 6 s). Never put something the user must act on in a toast: that goes in a section or a popup.

### 12.6 Tooltips

`<Button tip="…">`, or `data-tip` on any other element; never the native `title` attribute alone, which shows a second, unstyled tooltip. A tooltip is a small ink box with white text, micro size, sentence case, at most 22.5 rem wide. It shows after 350 ms of hover and at once on keyboard focus, and screen readers get the same text. It says what the control does and what it touches. It is never the only place for something needed to act safely.

## 13. Scrolling

- **The page scrolls, not its parts.** Each screen has one scroll: the page's. Only the top bar, the setup wayfinder and the status bar stay put; everything else scrolls with the page. The play screen is the exception: it fills the window, and only its side columns scroll (§ 4.1).
- **Inner scroll areas** are allowed only for: a popup body taller than the screen, a long table with a maximum height, the composite event list and a table wider than its section (`.scroll-x`). They stop the scroll at their ends (`overscroll-behavior: contain`), so the page does not move on when they reach the end, and their height is set in `rem`, never pixels.
- **Nothing hides under the sticky bars.** The page reserves the bars' height when it scrolls something into view (`scroll-padding-top`), and accordion steps stop below the wayfinder (`scroll-margin-top`), for keyboard focus as well as for scripts.
- **Scroll only for the user.** A script scrolls only to bring into view what the user just opened (the next accordion step, a reopened consent section), and only as far as needed (`block: "nearest"`). The setup does not scroll to its first step when the page loads. Live updates (a new event, a seat that connects) never move the page.
- **Smooth only with motion.** Scripted scrolls are smooth unless reduced motion is asked for; then they jump.
- **No scroll tricks:** no scroll snapping and no scroll-linked effects, and the wheel always scrolls the thing under the pointer. The one exception is the facilitator's title page (§ 4.4): its title thins with the scroll, and a scroll down from it goes straight to the setup.
- **Scrollbars** are thin, in faint ink on a clear track, in every scroll area. The page reserves room for its scrollbar (`scrollbar-gutter: stable`), so nothing shifts when it appears, or when a popup stops the page from scrolling.
- **Sideways:** never the page. Wide tables scroll in their own box; the board pans and zooms itself (drag, wheel, its own buttons).

## 14. Motion and animation

Everything moves in two ways: **things round off**, and **things that appear fade in**. The board adds a few motions of its own, all of them answers to what the player does (§ 20.5).

| Motion | Where | Duration and easing |
| --- | --- | --- |
| Roundness (`ROND` 30 → 100) | Hovered or current buttons, tabs, steps, options and the status bar's buttons | 350 ms, `--ease` |
| Colour, fill and rule colour | Hover and focus of every control | 200–250 ms |
| Brackets open | Hovering a quiet `[ control ]` | 250 ms, `--ease` |
| Underline draws in | The current tab or segmented option | 500 ms, `--ease` |
| Thinning wave | The title on the facilitator's title page, letter by letter, following the scroll (§ 4.4) | follows the scroll, about 90 ms behind |
| Fade and rise (0.375 rem) | Changing tabs or screens; the connection coming back; a note or confirmation appearing in place (the play screen's hand) | 300 ms (250, 260 ms), `--ease` |
| Fade, rise and grow | A popup opening; it fades out in 130 ms when it closes | 250 ms, `--ease` |
| Fade and rise | An accordion step's body as it opens | 250 ms, `--ease` |
| Grey out | The whole screen when the connection drops; it stays grey, without a flicker | instant |
| The board answers the pointer | The tiles the use there would reach lift and the rest of the board dims; its effect badges pop in. A cell where nothing can be placed: an ink outline | 250 ms, `--ease`; 200 ms |
| A card is pulled up | It slides 0.75 rem out of its tab towards the board and fades in; it goes back the same way | 250 ms, `--ease` |
| The board answers the press | The pressed cell sinks a little (96 %) and comes back | 120 ms, `--ease` |
| A piece is placed | It pops in where it lands (from 125 %, fading in) | 300 ms, `--ease` |
| The round's result | Between rounds, the droplets a cell gained fall into place, once; the change badge pops in | 500 ms, `--ease` |
| The round moves to Part B | Once, when every seat has proposed (or the facilitator moves it on): a pale green wash (`--done-fill`) over the top bar fades out, the round's steps rise in with *B Act* current, and the piece in hand comes in anew in the player's own colour | 1.6 s wash; 250 ms rise, `--ease` |
| A proposal for the player arrives | Its entry in the feed comes in once from a stronger tint of the player's colour to its own (a one-off, never repeated: § 14 allows no pulse that loops) | 900 ms, `--ease` |

`--ease` is `cubic-bezier(.2, .8, .2, 1)`: quick out, soft landing. There is no spring or bounce, no glow and no CRT effect.

**Rules:**

- **Only opacity, transform, colour, the box's fill and rule, and roundness animate.** Never animate size or position in the layout, and never shift text: roundness and the brackets are the only changes on hover, and neither moves the words around them.
- **Never animate data while it is read.** Tables, quotas, bars, timers, meters and the event log update instantly, and a board's levels change at once. The one exception is the round's result on the board: the new levels are drawn at once, with their change written as a badge, and the droplets gained fall in once, when the results arrive.
- **Motion follows the player.** On the board, things move only because the player pointed, pressed or placed something, or because a round ended. Nothing moves by itself during a round.
- **Nothing loops, blinks or pulses**, including recording dots and waiting texts. There is no blinking cursor.
- **Reduced motion** (`prefers-reduced-motion: reduce`) stops all motion: no fades, no transitions, no press, so states change at once (the roundness and the title page too). Animations are otherwise always on; there is no setting to turn them off. Scripted motion asks `motionAllowed()` in `ui/prefs.ts`.
- **Motion is never the only signal.** Every hovered, current or previewed state also changes colour, rule or fill, so it still shows under reduced motion.

## 15. Writing

- **Sentence case** for everything written in the source, including buttons, tabs, titles and tags. The CSS uppercases the small labels; never type capitals for style.
- **Names:** *Who Knows, Who Acts?*; the tabs *Setup*, *Live*, *Replay*, *Database*; *Seat 2*; *Round 3*; session codes as `S-4F2A`, participant codes as `WK-…`.
- **Buttons** say what they do (verb + object). **Titles** say what the section is (a noun). **Hints** say what to do next.
- **Messages** say what happened and what to do: *Microphone permission denied. Allow the microphone in the browser bar, then press Try again.* No exclamation marks, no blame, no jargon on participant screens.
- **Numbers** in figures, with units; times as `12:04`, durations as `3 min 20 s`; unknown as `—`.
- British spelling (*colour*, *anonymise*), as in the rest of the project.

## 16. Accessibility

- **Contrast** is checked by a unit test (`apps/client/test/tokens.test.ts`): text ≥ 4.5:1, lines, dots and marks that carry meaning ≥ 3:1 (§ 3.6). A new pair of colours is added to `CONTRAST_PAIRS`.
- **Focus** is always visible: a 1.5 px ink outline 3 px outside the element (`--focus`), or, on fields, the ink underline. Never remove it without a replacement.
- **Targets** are at least 24 × 24 px including their padding; `sm` buttons keep 0.5 rem of space around them.
- **Keyboard:** every control works without a mouse; the single-key shortcuts are in § 16.1. Placing a use on the board needs the pointer (the board's cells are not focusable); its options, the lock-in and the feed's entries (focus points a proposal out on the board) work from the keyboard.
- **Meaning never depends on colour, roundness or motion alone:** a word, a glyph, a sign, a fill or a rule always goes with them.
- **Screen readers:** icon-only buttons have a `title`; glyphs and icons that only decorate are hidden (`aria-hidden`); role badges are named images; tags and meters expose their meaning (`aria-description`, `role="meter"`); the line under the board writes out what the pointer is on.
- **One look.** Every screen is the light page, in Allo; there are no display settings. The OS's reduced-motion setting is respected, and the browser's zoom enlarges everything (every size is in `rem`).
- **Forced colours** (Windows high contrast): the browser's own checkboxes, radios and selects come back.

### 16.1 Keyboard

Single keys. They are ignored while typing in a field, while a popup is open, and when a modifier key is held. `?` shows the full list in the facilitator.

| Key | Facilitator | Player (play screen) |
| --- | --- | --- |
| `1` `2` `3` | Setup/Live, Replay, Database | — |
| `N` | Do the Next action (setup: jump to the current step) | — |
| `P` | Pause / resume the round | — (the part of the round decides what a click does, § 20.3) |
| `?` | Shortcut help | — |
| `Enter` / `Esc` | Primary action (setup: next step) / close a popup | Confirm the lock-in / go back |
| arrow keys | Move between segmented options | Move between the hand's options |

## 17. Where the app differs from the design log

| The design log | The app | Why |
| --- | --- | --- |
| Its own dropdown menus that filter as you type | Native `select`, underlined, with a chevron | The browser's list keeps standard keyboard and screen-reader behaviour, for participants too |
| The palette as drawn (e.g. green `#2fb800`) | Each colour darkened by the smallest step that reaches its contrast minimum | Text and dots must reach WCAG AA |
| Allo's glyphs only | Line icons (Iconoir) on the play screen and the board's controls | A game needs pictures for its roles, land and weather that Allo does not have |
| Sections that unfold as you scroll, stacking their bars | Ordinary sections; setup is an accordion with one open step | The facilitator works step by step and must see where they are |
| No status bar | A paper status bar at the bottom of the facilitator | Connection, session and recording stay visible during a session |
| Toast at the bottom left | Toast at the bottom left, above the status bar | The status bar must stay readable |
| A heavy title that thins as the page scrolls | The same on the facilitator's title page, without the research variables; a static heavy title on the welcome page | The title page is the facilitator's way in; elsewhere there are no scroll-linked effects (§ 13) |
| A blinking caret in its filter field | No blinking anywhere | Nothing loops (§ 14) |

## 18. Checklist for new UI

- [ ] Built from the shared components (`Panel`, `Button`, `Field`, `Check`, `Segmented`, `StatusTag`, `Callout`, `GridTable`, `Popup`, `Stepper`, `HealthBars`), with no new look of its own.
- [ ] Only tokens: no hex values, no named fonts, no pixel sizes for type or spacing, no inline colours.
- [ ] Type from the scale (§ 2.1) and its weights (400, 450, 500, 600; 900 only for display). Sentence case in the source; uppercase only for small labels, by CSS.
- [ ] Each piece of text at one level of the hierarchy (§ 5); emphasis by weight 600; titles in ink.
- [ ] Colour only with its reserved meaning and in its allowed places (§ 3.4, § 3.5), always with a word or sign.
- [ ] Each button of the right kind (§ 7.1): quiet if it only moves, shows or closes; add for `+`; delete last in its row and asking first; one primary at most, at the right of its footer.
- [ ] Icons only through `<Icon>`, never in titles; new concepts added to `ICON_TABLE`, `ICONS` and, if Allo has a fitting glyph, `GLYPHS`. Line icons only inside `<LineIcons>`.
- [ ] Choices: two to four options → segmented; more → a dropdown with a label above; rarely needed parts in a disclosure.
- [ ] Long flows as an accordion, short interrupting ones as a popup with a stepper; destructive actions through `useConfirm({ danger: true })`. Nothing on the play screen interrupts play (§ 20).
- [ ] Scrolls with the page; any inner scroll area contains its scroll and is sized in `rem`.
- [ ] Motion only as § 14; nothing animates data while it is read; nothing loops; tested with reduced motion.
- [ ] Tooltips with `tip` or `data-tip`, not `title` alone; empty states say what to do.
- [ ] Checked at laptop and phone width.

## 19. How the style code is organised

Every value and every look is written once. A change to the look is made in one place and reaches every screen.

| What | Where | Rule |
| --- | --- | --- |
| Colours | `ui/tokens.ts` (`TOKENS`), injected as CSS variables on `:root` | The only place a colour value is written. `tokens.test.ts` checks the contrast of every pair. Components use `var(--token)`, or `seatColour()` and `kColour()` / `kOnColour()` for seats and powers. |
| Type, weights, tracking, spacing, strokes, timings | The tokens at the top of `ui/theme.css` (`--fs-*`, `--fw-*`, `--ls-*`, `--s1`–`--s5`, `--stroke`, `--target`, `--t-*`, `--round-off`) | Never write a raw size, weight or duration in a rule: use a token, or add one. |
| What several components share | The **recipes** in `theme.css`: title type, label type, display type, tones, roundness on hover, choices set like tabs, ink boxes, paper bars, ruled notes | A component that looks like a recipe joins its selector list; its own rule then says only what is its own. |
| One component's look | Its section of `theme.css` | Controls take the font's parts one by one (`font-family: inherit` …), never `font: inherit`, which would reset the roundness axis. |
| The board | `map/map.css`, imported by `map/MapView.tsx` | Sizes in the drawing's units; strokes do not scale (`vector-effect`); colours from the tokens, powers through `--k` set inline. |
| The play screen | `player/game/game.css`, imported by `player/Game.tsx` | Its layout and its few pieces (role badges, slots, the hand); everything else is the shared components. |
| Tones | `--tone`, set by a status class (`.live`, `.warn`, `.danger`) or a button kind (`btn-add`, `btn-danger`, `btn-primary`); not inherited | A toned component draws its text, rule or box in `var(--tone)` and sets its own default tone. |
| Layout utilities | The end of `theme.css`: `row`, `col`, `gap-0`–`gap-4`, `grow`, `m-0`, `items-start`, `items-center`, `clickable`, `scroll-area`, `break-any`, `rule-top`, `list`; in tables `num` (right-aligned) | Layout only; text utilities (`small`, `micro`, `muted`, `faint`, `strong`, `upper`, `t-*`) are near the top. A label is always `.label`, never `small upper muted`. |
| Components | `ui/components.tsx`, `ui/Popup.tsx`, `ui/Icon.tsx` (`Icon`, `LineIcons`, `SvgIcon`), `ui/audio.tsx` | `Button` maps each kind to its classes. `rem(px)` turns a width given in px into rem. |
| Motion | The motion section of `theme.css` and the keyframes of `map.css`; `motionAllowed()` in `ui/prefs.ts` for scripted motion | Scripted motion asks `motionAllowed()`, never `matchMedia` directly. |

**Inline styles** are only for values the component computes (a position, a width in %, a seat's or power's colour, a popup's width) and for one-off sizes of a single element (a column width). Anything that repeats becomes a class.

## 20. The play screen: a board game

The player's in-round screen (`player/Game.tsx`, `player/game/`) is a board game on a table. Where a thing sits says what kind of thing it is, without a title: **what everyone shares** along the top (the far side of the table), **the action pool** in a rail left of the board, **the proposals** in a feed right of it, **the player's own hand** along the bottom (the side nearest them). Round the board only tabs show (an icon, a number where one helps); pointing at a tab **pulls its card up over the board**, as if picking up an information card, so the board takes the screen.

**A round has two parts, in both conditions** (rule set 14, AR-130; up to rule set 13 aligned rounds had only the second): **Part A, propose**: every seat proposes one use of the power its knowledge fits (it can replace it while Part A lasts; there is no pass). Separated, that is another player's power; aligned, it is the player's own, so the proposal **announces the use they plan** (the hand says *Part A: announce the use you plan. Everyone sees it and it binds nobody*; *Click to announce: …*); the round moves on by itself once every seat has proposed, or when the facilitator moves it on. **Part B, act**: each seat plans its own use and locks in; proposals are closed. One clock (120 s) runs over both; if it runs out in Part A nobody acts. **The part decides what a click on the board does**, so there is no Plan/Propose switch: in Part A a click proposes, in Part B it plans (`partOf`, `kindOf` in `player/game/tool.ts`, from `PlayerView.roundPart`).

**Solid is what will act, hollow is a suggestion** (AR-45: nothing is dashed). A use the player planned is a filled chip, a use under the pointer in Part B lifts its tiles on a solid edge; a proposal is a hollow speech bubble, and one under the pointer in Part A lifts its tiles on a hollow edge with a speech bubble on each.

**Nothing round the board changes size.** The pool and the feed are columns of a fixed width (`--pool-w`, `--feed-w`), the hand a fixed height (`--hand-h`), and the screen a single column the window's width (`minmax(0, 1fr)`): the hint and the cell readout are one line each, cut short with their full text in their tip. So the board keeps its size and its place whatever the player points at, plans or proposes, in both setups.

### 20.1 The table

```mermaid
flowchart TB
  T["Top, shared (paper): part · round dots ●☁☁☁☁● (weather rounds) · A Propose → B Act → Results (aligned: Act → Results) · tabs: health % · the other players · results · messages · key · REC · time left"]
  subgraph M[" "]
    direction LR
    P["Left rail, the action pool (fixed width): the piece in hand · the power's option tiles"]
    B["The board, the rest of the screen"]
    F["Right column, the feed (fixed width): who has proposed (Part A) · the proposal for you · the others'"]
  end
  H["Bottom, your hand (paper, fixed height): tabs: you · what you know · your score · what a click does (one line) · your use · Lock in"]
  T --> M --> H
```

| Area | Holds | Its tabs and cards |
| --- | --- | --- |
| **Top: shared** | The part and the round, with the round dots (`RoundTrack`: a dot per round, filled up to this one; the **weather icon** on the rounds that have weather, a setup's rounds 2 to 5 (it hits at their end, the start of rounds 3 to 6), so everyone knows when a Shelter can be used; a grey `?` beside it for every player who does not see the forecast; in a weather round, `→` and the water board's badge for a forecast holder whose layer fits another power: it is theirs to pass on; the words are the tip), the round's steps as a `Stepper` (*A Propose → B Act → Results* in a separated round, *A Announce → B Act → Results* in an aligned one, with the player's own badge on A (*Act → Results* in an aligned round of rule set 13 or before), the current part marked; § 14 for the move to Part B), *waiting for 2 players* once locked in, the recording tag, the time left (`--warn` under a minute) | **Health** (the heart icon and `44.4 %`, in `--danger` below the collapse line; card: `HealthBars stacked`); **the other players** (their role badges, faded while planning, full once locked in; card: each seat with its state tag); **Round n results** (between rounds); **messages** (with their count); **the key** (`MapLegend`, in a column) |
| **Left: the action pool** | What a click on the board does (§ 20.3) | The piece in hand, then one tile per option; each card says what it does |
| **Right: the feed** | The proposals on the table, always open (`Feed`, `player/game/Feed.tsx`) | No tabs. Its head: the speech-bubble icon and, in Part A, every seat's role badge, **filled once it has proposed, hollow until then** (your own underlined) and `2/4`; in Part B the number of proposals. Then the **proposal for you**, pinned at the top on a tint of your colour with a rule in it (in Part B with **Plan this**, AR-36: one click plans it as your use; aligned, that is your own announced plan), then **yours**, then the others' by seat. Proposals are public in both conditions. Each entry: the proposer's badge `→` the badge of the power it is for (outlined; an announced plan, of the proposer's own power, has only the proposer's badge), the use as its piece (a hollow bubble with its mark: `▼`, `▲`, the umbrella, or the power's icon) and where it acts (`North-west`, `C3`, `A1:B2`); on yours, what it is worth to you (AR-75). The words are the entry's tip. Pointing at an entry, or focusing it, lifts its tiles (hollow edge) **and shows its piece on the board**: the feed is where proposals live, so the board stays clear of them (AR-130). In an aligned round of rule set 13 or before there are none: the column stays, quiet (a faint icon), so the board keeps its size |
| **Bottom: your hand** | What a click does now, and the cell under the pointer in words (§ 20.4); your use (one per round by default); **Lock in** | **You** (role badge; card: the role, what one use does, its description); **what you know** (the bulb icon and the layer's tag, and the weather icon for the player who sees the forecast; card: the layer and whom it helps, and for the forecast's holder the weather icon, `→` and the badge of the seat to tell when that is someone else); **your score** (the trophy icon and the number; card: only you see it) |

- **Tabs** (`PullCard` in `player/game/Card.tsx`) are small ruled boxes, 2.75 rem square at least, ink-ruled on hover or while open. Pointing at a tab or focusing it slides its card out towards the board (0.75 rem, `--t-fade`); leaving it puts the card back after 140 ms, so the pointer can cross onto the card. A click **pins** a card open (the tab fills in ink, the card gets a quiet `✕`); a second click, `✕` or `Esc` puts it back.
- **Cards** are paper with a 1 px ink rule and `--shadow`, at most 28 rem wide and 70 % of the window high, with a small uppercase label for a title. They lie over the board and never push it.
- **Cards that come by themselves**, pinned until put back: *What you know* at the start of a part (with the start-of-part note and *Got it*), *Round n results* when a round resolves, and the messages when a new one arrives (with a green dot on the tab).
- **How a power scores** (`ScoreSum`, AR-72): the trophy, then the use's chip (each power scores only on what its own use reached this round) and what counts there, drawn in the board's own look, then `→` and the points (the water board's chip and `✓` `→ +2`, then its chip and `→✓` `→ +1`, a cell moved closer to its ideal; the well's chip and a tile with ten well-site squares `→ +10` (the one level a well pumps on a site, its own cell only, rule set 15), then its chip and a tile with one square `→ +1`, and its chip `→ −2` (the running cost); the fund's chip, `✓` and a habitat dot `→ +1`; the advisory's chip, `✓` and a yield square `→ +1`). The water board and the well have this second, smaller example (`also` in `SCORE_LOOK`, AR-102). It is on the *You* card and on each seat's line in *The other players*, never with a layer's values; the words are its tip. **Who holds your layer** (`LayerHolderPair`, AR-76): the knowledge icon and that seat's role badge, on the *You* card and the seat's line, and a small knowledge icon on the seat's badge in the tab row. Looks per power: `SCORE_LOOK` in `roleLook.tsx`.
- **Role badges** (`RoleBadge`): a square in the power's colour with its line icon (waves, pump, leaf, megaphone; a `plain` skin: the letter). Every player, proposal and use carries the badge of its role; an outlined badge is a proposal's (the power it is for), or a seat that has not proposed yet in the feed's head.
- The rails are on `--sunken` paper with a hairline towards the board. Below 900 px wide the pool runs along the top of the board, the feed below it, the hand may wrap, its cards drop down, and the page scrolls.

### 20.2 The board

Every cell is a **rounded tile** (corner 10 units) on the board's paper, in its land's tint, with a firm outline (1.75, `--map-stroke`, as firm as its chips') and an **edge** under it (5 units), so it reads as a tile lying on the board. A tile has **no land icon**: its tint says farm or nature (AR-62). Every icon on a tile has one of **two shapes** (AR-61): a **round badge** for what the map says about the cell (what it is shielded from this round, the weather forecast, the player's knowledge), a **rounded-square chip** for what the players do to it (uses, the drying, the result). **Every use acts in the round it is used and no other**, so nothing a player did stands on the board in a later round: only the water and the dead cells carry over.

On the **play screen** a tile reads **now over next** (AR-68): its top two thirds are the cell as it is, a strip at its foot is the next round. What is now and what is projected never share a slot.

| Where on the cell | What | Never by colour alone |
| --- | --- | --- |
| Top left | **This round:** what a use shields the cell from, in round badges filled in its power's colour with the forbidden move **struck through**: `▼` struck, protected (no use may lower it); `▲` struck, farmed intensely (no use may raise it). On the play screen from the player's own plan and the use under the pointer; on the facilitator's maps from every planned and locked-in use. The looks are `GUARD_LOOK` / `GuardBadge` in `roleLook.tsx` | the glyph, the stroke |
| Top centre | A proposal on the board only while its feed entry is pointed at (AR-130: proposals live in the feed, so the board stays clear; before, every proposal showed as a small ring here). A proposal under the pointer in Part A: a speech bubble here, in the proposed power's colour | the bubble |
| Above the strip | The player's own pieces, from the left: a **filled chip with the power's icon** for each use they planned (ringed in ink once locked in; what it does is in the strip), a **hollow speech bubble** in the proposed power's colour for their proposal while they place it in Part A, and, while its feed entry is pointed at, the bubble of that proposal (one for them **with a bright edge**, thick, on a tint of their colour). Each bubble carries its proposer's small badge at its right (a grey `?` when proposers are hidden). Nothing proposed is decided, so a bubble never joins the strip | filled vs hollow; the bubble's tail; the badge |
| Top right | **Now:** what the player knows there, one round badge per layer, ringed in its colour: the ground's letter and its ideal level (`P4`, `C3`, `S2`), a well site (a dot), habitat value (one dot per point), crop yield (one small square per point, on the block's farms). Each layer's mark is its look in `apps/client/src/map/roleLook.tsx` | letter, number, shape, count |
| Middle | **Now:** its water, one droplet per level in five fixed slots (a faint dot where it has none), on a pale band at the land's **good levels** (farms 1–3, nature 3–5). A **live cell at 0** has no droplets and no band: a red-ruled pill on a pale `--danger` tint reads `✕ dies unless raised` (AR-100; not on the small mirror maps), and its readout ends *dies this round unless raised* | the count, the place; the words |
| Strip (foot) | **Next round**, on `--sunken` paper under a hairline, labelled `next`: what will act, in the order it acts, then `→` and where the cell ends up: the player's own use here (filled, ringed once locked in, outlined while only under the pointer; its mark and what it does: `▼−1`, `▲+1`, the umbrella of a Shelter with no number, the leaf `+1`, the pump `−1`), then a grey **`?`** for **what the other players do** (it is unknown until the round resolves, and the result leaves it out). On a province **none of the player's own uses tends** (no one use reaches 2 of its cells), the grey term is the drying instead, a half droplet and **`−1?`**: it dries out unless someone acts there (the `?` of AR-69; the result counts the −1). Last the **weather forecast**, as a small round badge, only for the player who sees it, **struck through** where their own Shelter keeps it off. The **result**: ink when it is fine; **orange** when it is 0 next round (the cell dies unless it is saved then); **solid red** when it is 0 once the uses have acted (it dies; the weather after it is left out) | the order, the `?`, the number |
| Strip, between rounds | White, labelled `last round`: the drying (`−1`, grey) if no use tended the province, the weather that acted (struck through where a Shelter kept it off) and the change, `4→3`. Only on cells that changed | the numbers |
| Across | A **dead** cell (at 0 once a round's uses have acted, farm or nature): the tile and all on it fade, under a hatching of `--danger` strokes (AR-60). It has no band and no strip | the hatching |

On the **facilitator's maps** (the composite, the mirrors, the setup preview, the replay) a tile shows every seat's uses instead of one player's next round: the weather forecast at the top right (struck through on a sheltered province), what the planned and locked-in uses shield it from at the top left, a row of chips below the water with **every use that acts on the tile** (the proposals as hollow speech bubbles, planned and locked-in uses, § 3.5; each with its option's mark: `▼` Drain, `▲` Wet, the umbrella of a Shelter; on a cell beside a well an arrow to the well; and its label `1`, `S3`; overlapping when more than fit), a **grey `−1` chip with the half droplet** on every tile of a province in which no planned use reaches 2 cells (it dries out unless someone plans a use that does), the knowledge badges at the bottom left and, between rounds, the change in an ink chip at the bottom right. The droplets, the good band, the guard badges and the hatching are the same.

- Between rounds the droplets gained fall in.
- **Provinces** sit only a little further apart than the tiles inside them (18 units instead of 8; AR-64), each on a rounded panel with its name above or below it.
- **A tile holds all it says.** Every tile has the same slots, and everything about a cell, and every use acting on it, is inside its tile: nothing is drawn in the gaps between tiles or round the board, except the provinces' frames and names and the column letters and row numbers. A water board's use and the drying of a province are a term or a chip on each of its tiles, not a banner; the pointed cell's province is also written in the hand.
- **Reach** (§ 3.5): a use acts on, and shows on, every tile it reaches: Drain, Wet or Shelter on its province's nine cells, a well on its cell (the pump) and on the cells beside it (an arrow to the well), protection and intensive farming on their block's four cells. **A well on a well site reaches only its own cell** (rule set 15), and only a screen that knows the sites draws it so: the player holding the well sites, and the facilitator's maps (the whole board). Everyone else sees every well reach its cell and the cells beside it, so the reach never gives a site away (`knownOf` in `player/game/tool.ts`, `known` in `MapView`). A chip lifts with its tile. **Nothing on the board is dashed or dotted** (one exception below: a reach note that is only possible).
- **Reach notes** (AR-101): among the tiles the use under the pointer lifts, a cell it would **leave as it was** is washed grey (`--muted` at 30 %) and carries a small ruled tag in the chip row saying why: `dead: no effect`, `at 0: no effect`, `already at 5: no effect`, `protected: no effect`, `farmed intensely: no effect`, or just `no effect` (an intense farming that spares a farm at 1); a well's tags read `can't pump: dead`, `can't pump: at 0`, `can't pump: protected` or `pumps nothing here`. The reason is read from the forecast with the use against the forecast without it (`reachNotes` in `player/game/tool.ts`; the tags per power are `SKIP_LOOK` in `roleLook.tsx`), so it is exact for what the player knows. A cell the use does move but that a **proposal** on the table would shield gets a **dashed** tag (`protected in a proposal`, `farmed intensely in a proposal`) and no wash: it may happen, it is not decided. The readout of the pointed cell in the hand ends with the same reason in a sentence.
- **The weather is knowledge.** Only the seat holding the ground types sees the forecast (`view.map.weather`, null for everyone else): the board draws it only from there, and everyone else learns which rounds have weather from the round dots (§ 20.1) and what it did from the last-round strip.
- **The health forecast** (AR-74): on the health card each bar shows the dots it is about to gain (ringed in `--live`) or lose (ringed in `--danger`) and a `▲ 3` / `▼ 3` after its number; the health has the same cue, with `⚠` when it ends below the collapse line, and so has the health tab. It is `forecastBars` with the player's own plan and the use under the pointer, and only while a round is open: every province the plan does not tend dries out in it, so it is gloomy on purpose. The tip says it leaves out the other players. The numbers start from **the server's real bars** and show the forecast as a change on them (rule set 15): the change is worked out with only the layer the player holds (crop yield weighs the Farms bar, habitat value the Nature bar; every cell counts 1 in a bar the player's layer does not weigh), so the card never shows a weight the player does not know.
- **The bar tips** on the health card say what each bar counts. In a session of rule set 15 or later the Farms tip adds that each farm counts by its block's crop yield (a high-yield farm counts more) and the Nature tip that each cell counts by its habitat value (a cell worth nothing does not count): the same words for every player, never how much a cell counts (`Side.tsx`).
- **The forecast is the strip.** It is `forecastRound` with the player's own plan (and the use under the pointer): level + their use − the drying of every province they do not tend, whether it then dies, then the weather (if they see it); the `?` stands for the other players, whose uses it leaves out. The hand writes the same for the cell under the pointer, in words.
- **No tooltips on the board.** What the pointer is on is written in the hand instead (`describeCell`), so nothing covers the cells next to it. The facilitator's maps keep their tooltips (`cellTips`).
- The board's own zoom buttons (top right: `+`, `−`, fit) are small ruled boxes with line icons; drag pans, the wheel zooms.

### 20.3 The action pool: choose, point, place

Placing is **choose, point, place**, like picking up a piece and putting it down. **The part of the round decides the piece**; there is nothing to switch.

1. **Choose** in the pool, top to bottom: the **piece in hand**, the badge of the power a click uses: in Part A the power your knowledge fits, **outlined** (a proposal); in Part B your own, **filled** (a use). Its card says what a click does now (in Part A also that a proposal is always a use: there is no pass to propose). It comes in anew when the part changes. Then that power's **options** as tiles: the water board's ▼ Drain, ▲ Wet and Shelter (an umbrella; `□` on a plain skin). An option that cannot be used this round is **disabled, with the reason as its tip and on its card** (Shelter outside a weather round: the role's own check, `optionProblem` in `player/game/tool.ts`; the card adds that weather comes only in setup rounds 2 to 5, so a Shelter works only then), and a chosen option that becomes unusable gives way to the first usable one. Wells, protection and intensive farming have no options. The options are each role's (`options` in its role file, `packages/shared/src/game/roles/`); their tiles are drawn from `OPTION_LOOK` (`apps/client/src/map/roleLook.tsx`), so a new option needs no change to the pool. Each group is a radio group (the arrow keys move the choice); the chosen tile is ruled in ink and stands a little out from the rail. A tile's card (its name and what it does) slides out after 0.35 s, and lets the pointer pass through it to the board.
2. **Point.** The cell under the pointer turns into the use there: the **tiles it would reach lift** (5 units) and **the rest of the board dims** (`--sunken` at 60 % over it). In Part B they lift on a **solid edge** in your power's colour and the **effect badges** pop in on the cells it changes; in Part A on a **hollow edge** in the proposed power's colour, with a **speech bubble** at the top of each tile. The hand says what a click does (*Click to plan use 1: Drain North-west*, *Click to propose: Wet South-east*, *Click to propose this instead: …*), or, in `--danger` with `⚠`, why it can't (*Your use is planned: clear it (✕) to place another*; *Your power acted on NW last round: choose another target this round*, the repeat rule, from last round's uses in the round summary); the tiles then stay down, washed red on a red edge, and the pointer shows *not allowed*. A **well** is written with the cells it would pump and the water: *well at C3 pumps C3, B3, C2: 3 levels × 1, less 2 running cost (on a well site only C3: 1 level × 10)*, the same words on every cell, so they never tell a site; the holder of the well sites gets the true pumping and the exact sum (on a site *well at C3 pumps C3: 1 levels × 10 (a well site) = 10 water − 2 = 8 points at most*, elsewhere *… 5 levels × 1 (not a well site) = 5 water − 2 = 3 points at most*; at most, since a cell several wells reach is shared). Pointing at a proposal in the feed lifts its tiles on a hollow edge; pointing at one of your uses in the hand, on a solid one.
3. **Place.** A click places at once, and the piece pops in. A click where the use cannot go sends nothing and shows the reason as a toast (the repeat rule's above, for one). In Part B the use goes into the next empty slot. In Part A the proposal is sent and **replaces your earlier one** (a proposal can be changed until Part A ends, so nothing asks first); it shows to everyone at once.

A planned use is changed by clearing it (`✕` on its card in the hand) and placing another; nothing is sent until the player locks in.

### 20.4 The hand

- **What a click does** fills the middle of the hand: the hint (§ 20.3), and under it, faint, the cell under the pointer in words (its land, level and province, its weather if the player sees it, what the player's layer says, where it is heading: their use, the drying unless someone acts there, whether it dies, the weather; on a lifted cell the use leaves as it was, why, as in its reach note). Each is **one line, cut short with `…`, its full text in its tip**, so the hand keeps its height (`--hand-h`). In Part A, once proposed, the hint says what you propose and how many are still to propose.
- **A use's value** (AR-75): the score icon and its points in a ruled chip (`+6`), from the player's own layer, only for a use of the power the layer fits: after the hint while a use is under the pointer (ringed in muted), on your own proposal in the feed, and on a slot of a planned use (aligned only). The tip says what it is; nothing is sent to the others.
- **Your use:** one card per slot (one per round by default; setup step 02 can give more), 13 rem wide: its number in a box (filled once planned, green once locked in), the use, and a quiet `✕` to clear it. An empty slot is a dashed card reading *Empty*. Pointing at a use lifts its cells on the board.
- **Lock in** (the screen's one primary). It asks on a card over the button, never in a popup: *Final for this round …* with quiet *Back* (`Esc`) and *Lock in now* (`Enter`). Then the slots show ■ and the line *Locked in. Waiting for 2 players*. In Part A it is disabled (its tip: plan your use in Part B, then lock it in), and the empty slot reads *Empty*.
- **The start of a part** (a new map, the layer the player now holds) pins the *What you know* card open, with a green note and a quiet *Got it*. For the player who sees the weather forecast the card ends with the weather icon and, when their layer fits another seat's power, `→` and that seat's badge (`ForecastPair`): the forecast is theirs to pass on.
- **Between rounds** the hint says what comes next, and the **Round n results** card comes down from the top: the end of the part when it is over (the collapse check and every player's score), system health before → after, the provinces that dried out as the server resolved them (`summary.untended`, so a site well that tended nothing shows right for every player; the half droplet, `untended −1:` and their names; the tip: no single use reached 2 of their cells), the player's points, and every use of the round with its effect where the player may see it (AR-73); a well's line names the cells it reached. The board shows each cell's change.
- **Paused:** the board is veiled in white with *Game paused* and why; nothing else changes.

### 20.5 Motion on the board

Only answers to the player (§ 14): the cell under the pointer gets an ink outline when nothing can be placed there; the tiles of the reach lift and the rest of the board dims, and the badges pop in; a pressed cell sinks to 96 % and comes back; a placed piece pops in; a card slides out of its tab; when the round moves to Part B the top bar's wash fades once and the piece in hand comes in anew; a proposal for the player comes into the feed once in their colour; between rounds the droplets gained fall into place once. Everything stops under reduced motion, and every one of these states also shows as an edge, a tint, a badge or a word.

### 20.6 Skins

A skin with `mapIcons: "plain"` (the abstract skin) draws letters and shapes instead of the farm, tree, droplet, rain, sun and role icons, so the reference version carries no theme.

### 20.7 The guide

The practice rounds teach the screen, so the briefing stays short (`config/briefing.md`: the roles, the round in three steps, the scores). The practice rounds have no time limit (`game.practiceUntimed`, on by default), so each player reads at their own pace. The facilitator can still end the round.

- **A note at a time** (`Guide.tsx`). Each note points at one part of the table: a 2 px ink ring round it, with the rest of the screen dimmed a little and still usable, so the player can try things while reading. The note card sits beside the ring, or over the feed for the board. It has a title, *n / m*, and one piece of the game (a play tile, a role badge, a point square, ▶, ☁, an icon) with one or two short lines beside it. Its controls are quiet *Hide*, *Back* (`←`) and the primary *Next* or *Done* (`→`). Notes with no part to point at (the welcome, what comes next) sit in the middle of a dimmed screen.
- **Notes explain, they never direct.** They say what a thing is and what it means ("This line says what a click would do"), never "click here now".
- **The notes follow the round**, from the top of the table down, **at most seven per part**:
  - **Part B, or an aligned round:** practice round, the round (the bar), the board (a tile and drying), shared (health, the other players, the key), your hand (your role or roles, what you know), point then click (with the water board's moves), your use.
  - **Part A:** the same, with the two parts in place of the round, then proposing and the proposals in place of point then click and your use.
  - **Part B after Part A:** one note at the feed: plan your own use, and the proposal for you (*Plan this*).
  - **Results:** the results card, and what comes next (a setup: the clock and the weather rounds).
- **Each note shows by itself once.** In a practice round, the notes of the current part that the player has not seen open by themselves. Seen notes are kept in the browser per session and seat. The second practice therefore shows only what is new: Part A, your hand with the new knowledge (a note per layer), and Part B's proposal for you. The start-of-part note on *What you know* (§ 20.4) waits until the guide closes.
- **The Guide button** (quiet, `?` icon, in the top bar before the timer) opens every note of the current part, in any round.
- **Telemetry:** `guide_step` records each note opened, left (*Next*, *Back*) or closed (*Done*, *Hide*), and how long it was shown.
