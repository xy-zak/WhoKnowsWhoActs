# UI rules: the harness look

*Change log: [UI-RULES-CHANGELOG.md](changelog/UI-RULES-CHANGELOG.md)*

These are the rules for the **research harness**: every screen of *Who Knows, Who Acts?* except the play screen. That covers the welcome page, the participant's waiting, consent, about-you, briefing, mic check, calibration, ready and end screens, and the whole facilitator manager. The harness takes its look from the [design log](../design-log/) (`design-log/assets/changelog.css`), the project's working example of this style. When a case is not covered here, do what the design log does.

The **play screen** (the participant's in-round screen) keeps its own terminal look. Its rules, the colour tokens of both looks, the reserved colour meanings, the icon table, the audio indicators and the keyboard map are all in [AESTHETIC-RULES.md](AESTHETIC-RULES.md). This document and that one never disagree. When a rule exists in both, AESTHETIC-RULES.md keeps the summary and this document holds the detail.

**Implementation.** The look is set by `<html data-ui="log">`, which every HTML page starts with. The player app switches to `game` while the play screen shows. The look's styles are in `apps/client/src/ui/log.css`; every rule there sits inside one `:root[data-ui="log"]` block, so it never reaches the play screen. Components are the same in both looks (`ui/components.tsx`, `ui/Popup.tsx` and the rest of `ui/`), and a component never knows which look it is in. **Write components with the shared components, tokens, classes and `<Icon>`; never hard-code a colour, a font, a pixel size or a glyph.** How the style code is organised, and where a new rule goes, is in [§ 19](#19-how-the-style-code-is-organised).

## Contents

1. [Principles](#1-principles)
2. [Type: Allo](#2-type-allo)
3. [Colour](#3-colour)
4. [Layout, spacing and shape](#4-layout-spacing-and-shape)
5. [Hierarchy of information](#5-hierarchy-of-information)
6. [Glyphs instead of icons](#6-glyphs-instead-of-icons)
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
17. [Where the harness differs from the design log](#17-where-the-harness-differs-from-the-design-log)
18. [Checklist for new UI](#18-checklist-for-new-ui)
19. [How the style code is organised](#19-how-the-style-code-is-organised)

## 1. Principles

1. **Ink on paper.** A white page, near-black ink and hairlines. Structure comes from type and thin rules, not from boxes, fills or shadows.
2. **Big type is light, small type is firm.** Titles are large and regular (400). Labels and buttons are small, uppercase and a little heavier (450). Emphasis at reading size is 600. Only the welcome title, the facilitator's title page and the client number are heavy (900).
3. **Colour means something, or it isn't there.** The page itself is black, white and grey. A colour appears only where it carries one of its reserved meanings ([AESTHETIC-RULES § 2.2](AESTHETIC-RULES.md#22-reserved-meanings)), and always with a word or a sign beside it.
4. **A control looks like what it does.** `[ Brackets ]` only move, show or close. A ruled box changes something. A teal `+` box puts something in, a red `−` box takes something out, and the one filled box is the next step.
5. **One primary action per view.** At most one filled box per screen, section footer or popup.
6. **Roundness is the motion.** Hovered and current things round off (Allo's `ROND` axis). Things that appear fade in. Nothing else moves (the facilitator's title page is the one exception, § 4.4), and nothing moves under reduced motion.
7. **Words before icons.** Allo's own glyphs (`✓ ✕ ⚠ → ← ↻`) stand in for icons where one fits. Everywhere else the word carries the meaning alone.
8. **Where am I, what is next?** Every flow shows the steps done, the current one and the ones to come (§ 10).
9. **Research data is never styled away.** Scores are always written as numbers. The map is drawn exactly as on the play screen (§ 11.8).

## 2. Type: Allo

**Allo** (SIL Open Font License 1.1, `ui/fonts/AlloVariable.woff2`, self-hosted so it works offline on the session LAN) is the only typeface in the harness. It is a variable font with three axes:

| Axis | Range | How the harness uses it |
| --- | --- | --- |
| Weight `wght` | 100–900 | Only these weights: 400, 450, 500, 600, 900 (below); the facilitator's title page thins from 900 to 100 (§ 4.4) |
| Roundness `ROND` | 0–100 | 30 at rest; 100 when hovered or current (§ 14); 100 always for the display sizes |
| Optical size `opsz` | auto | Set by the browser from the size, except 32 on the display sizes |

- **Components never name a font.** They inherit `--font`. A hover or current state must also change the colour, the rule or the fill, never the roundness alone.
- **No second typeface.** Codes, ids and numbers are set in Allo, with the `mono` class for tabular figures and a slashed zero. Never use a monospace font. The only exception is the map, whose figures stay in the play screen's font (§ 11.8).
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

Reading text (`.markdown`: consent, briefing) adds the design log's note sizes: `##` at 1.25 rem / 450 and `###` at 1.0625 rem / 600.

### 2.2 Weight, case and figures

- **Weights:** 400 for text and titles; 450 for small uppercase labels and buttons; 500 for status tags and inline code; 600 for emphasis (`strong`, `.strong`, `b`), key values, `h3` sub-headings and the current step; 900 only for the display sizes. Never use 700 or `bold`. In CSS they are `--fw-regular`, `--fw-label`, `--fw-medium`, `--fw-strong` and `--fw-display`.
- **Emphasis is weight, not size or colour.** Make a word 600 at the size around it. Never colour a word to stress it, and never underline anything that is not a link.
- **Sentence case everywhere**: titles, tabs, steps, buttons in the source, messages. **UPPERCASE only for small labels** (micro and meta: field labels, table heads, status tags, buttons, nested section labels), always set by CSS (`text-transform`) and tracked +0.02em, never typed in capitals. Acronyms keep their capitals (`REC`, `ID`, `LAN`).
- **Tracking:** −0.01em at title size and up (except the display sizes, 0); +0.02em on uppercase labels; 0 everywhere else (`--ls-title`, `--ls-label`).
- **Figures are tabular** on every harness page (`font-variant-numeric: tabular-nums` on `body`), so numbers in tables, timers, quotas and dB values line up. Codes and ids (`WK-…`, `S-…`) use `mono`, which adds a slashed zero.
- **Measure:** running text is at most 70 characters wide (`max-width: 70ch`), introductions 62ch.

## 3. Colour

The colours are tokens (CSS variables) from `ui/tokens.ts` (`LOG_THEMES`), in three themes: Light (the design log), Dark (the same page inverted) and High contrast. Only Light is used: there are no display settings, and the Dark and High contrast values are kept (and contrast-tested) but no screen offers them ([AESTHETIC-RULES § 2.1](AESTHETIC-RULES.md#21-themes-and-tokens)). The values, their contrast and the reserved meanings are in [AESTHETIC-RULES § 2](AESTHETIC-RULES.md#2-colour). **A component uses only tokens, never a hex value, a named colour or `rgb()`.**

### 3.1 Surfaces

| Surface | Token | Where |
| --- | --- | --- |
| Page | `--bg`, `--panel` (both white) | Everything by default, including sections, popups and menus |
| Paper | `--sunken` (warm off-white) | Bars (top bar, wayfinder, status bar), callouts and banners, inline code, hovered table rows, an active toggle |
| Paper, hovered | `--hover` | A hovered item on paper (status bar segments) |
| Commit point | `--review-bg` (white with 6 % violet) | Only the open step of setup 07 and 11 |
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
- the map and its legends, in the knowledge-type colours.

An accent is **never** used for titles, running text, links, section rules, backgrounds (other than § 3.1) or decoration. One element has at most one accent. A coloured element always has a word or a sign as well, so its meaning never depends on colour alone.

Selections are ink with white text (`::selection`). The page under a popup is veiled with the page colour (`--bg` at 72 %), never grey or black, so the veil follows the theme.

## 4. Layout, spacing and shape

### 4.1 The page

- **Facilitator:** a sticky paper **top bar** (3.5 rem: the name at the left, the tabs at the right), the page, and a fixed paper **status bar** (2 rem) at the bottom. Setup adds a sticky **wayfinder** under the top bar, and the **title page** above the setup (§ 4.4). Nothing else is fixed.
- **Participant screens:** one centred column on the white page (`.screen-center`, 35–47.5 rem wide; consent, about-you and briefing: 48 rem), with the recording line on top when it applies.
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

- **Full bleed, on paper.** It fills the first screen under the top bar, on `--sunken`, and runs into the gutter at both sides (`.title-page` in `log.css`).
- **The title** *Who Knows, / Who Acts?* is set in Allo on two lines, heavy (900) and round (`ROND` 100), larger than the display size (up to 8.5 rem). Under it come the subtitle *Facilitator*, a one-line introduction (muted) and a quiet `[ → Go to session setup ]`.
- **It thins as the page scrolls.** Each letter thins from 900 to 100, a little after the one before, so a wave runs left to right; heavy letters get room, thin ones close up. It moves only with the scroll and stays still when motion is not allowed (reduced motion). This is the harness's one scroll-linked effect (§ 13).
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

## 6. Glyphs instead of icons

The harness has no line icons. `<Icon name="…">` renders the concept's **Allo glyph** where Allo has a fitting one (`GLYPHS` in `ui/icons.ts`), and nothing where it has not: the word alone then carries the meaning. The full table, with each concept's play-screen icon, is in [AESTHETIC-RULES § 5](AESTHETIC-RULES.md#5-icons).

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
- **Only through `<Icon>`** (and the stepper and toast helpers, which add `✓ ▶ · ■ –` and `✓ ⚠ ✗ →`) when a glyph stands for a concept on a control, tag or title row. A glyph that is part of a value or a sentence is typed (`printed ✓`, `↻ 2` reconnects, `✗` failed). Never type a glyph next to an `<Icon>` of the same concept: the harness would show it twice. A unit test checks that every `GLYPHS` entry is in Allo.
- **Never in titles.** Section titles, tabs, accordion heads and popup titles are words alone (the CSS hides their icon).
- **State glyphs are not actions.** `●` and `○` mark a state in a status tag and are never shown on a button.
- **Add and delete carry their sign.** An add button without a glyph gets `+` from the CSS, a delete button gets `−`, so their meaning never depends on colour alone.
- **Icon-only buttons** exist only where space is tight and the glyph is unambiguous: `✕` to close, `←` `→` in the replay, and the map's own zoom controls (which keep their line icons in both looks, § 11.8). They need a `title`, which becomes the label and the tooltip.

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
- `live` (a filled green box) exists for the play screen; the harness does not use it, so green stays a status colour.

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

A choice between two to four options (in the audio popup) is a row of words, set like tabs (§ 9): each option faint, the chosen one in ink and underlined, at body size, under a small label. They are radios underneath, so the arrow keys move between them.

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
- **Filled-in steps** of the setup, once closed, sit on a light green fill (`--live` at 9 % on the page) that bleeds into the gutter, so the part of the setup already done reads at a glance. The step's place in the wayfinder strip (§ 10.3) has the same fill. Skipped steps stay unfilled, and the consent accordion has no fill. The fill is `--done-fill` in `log.css`.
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
- **Health bars** (`HealthBars`, facilitator Live and setup): the same dots, with the collapse line `┃` between them and the percentage written after; a value below the line in `--danger`.
- **Level meters** (`LevelMeter`): thin cells, instant, never red ([AESTHETIC-RULES § 8.1](AESTHETIC-RULES.md#81-audio-indicators)).

### 11.6 Callouts and banners

A **callout** (`Callout`) is paper with a 2 px rule at its left: ink for information, `--warn`, `--danger` or `--live` for its tone, `--review` inside a commit point. It is small size, starts with a glyph where one fits (`⚠`), and says what to do. The **recording banner** has the same shape, with the rule in the recording state's tone. A **sentence to read aloud** (mic check, calibration: `blockquote.read-aloud`, `.live` while it is the participant's turn) has the same shape at title size and 600.

### 11.7 Reading text

Consent, the briefing and other long texts (`.markdown`) are set like the design log's notes: body size, line height 1.55, at most 70ch wide; `#` 1.625 rem / 450, `##` 1.25 rem / 450, `###` 1.0625 rem / 600; quotes with a 1 px ink rule at the left in muted; list markers faint.

### 11.8 The map

The map is the research instrument, and it is **drawn exactly as on the play screen** wherever it appears in the harness (the composite map, player views, the replay): the same shapes, land and water tints (`--land-farm`, `--land-nature`, `--water`, `--water-drop` are the game's values in both looks), power and layer colours, the marks of proposals, planned and locked-in uses, its figures in JetBrains Mono, and its own zoom buttons with their line icons. Only its frame follows the page: a 1 px hairline, square. Never restyle anything inside `.map-wrap`.

## 12. Popups, toasts and tooltips

### 12.1 When to use a popup

Use a popup (`Popup`) for: short multi-step flows that interrupt the work (wrap-up), confirming a destructive or irreversible action (`useConfirm`), and help (`?`). **Everything that should stay visible while working is a section, not a popup. Long flows are an accordion (§ 10).**

### 12.2 Anatomy

- A **white card with a 1 px ink frame and the soft shadow**, centred over the page veiled in white (72 %) with a slight blur. The frame is red in a destructive popup.
- **Title row:** the title (title size, 600, sentence case), in a multi-step popup the counter (`STEP 02/04`) and the stepper under it, and a quiet `✕` at the right.
- **Body:** 1.375 rem padding at the sides; it scrolls inside the card when it is taller than the screen.
- **Footer:** a hairline, then secondary actions at the left (quiet *Cancel*, *Back*) and the primary at the right, each with its key (`Esc`, `Enter`). A popup that only informs has a quiet *Done*.
- **Width:** from its content (`width`, in px at a 16 px root): about 480–560 for a confirmation or a short form, 760 for a flow, up to 980 for a table, set in `rem` so it grows with the text, 15 % wider in the harness, never wider than the screen.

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

- **The page scrolls, not its parts.** Each screen has one scroll: the page's. Only the top bar, the setup wayfinder and the status bar stay put; everything else scrolls with the page.
- **Inner scroll areas** are allowed only for: a popup body taller than the screen, a long table with a maximum height, the composite event list and a table wider than its section (`.scroll-x`). They stop the scroll at their ends (`overscroll-behavior: contain`), so the page does not move on when they reach the end, and their height is set in `rem`, never pixels.
- **Nothing hides under the sticky bars.** The page reserves the bars' height when it scrolls something into view (`scroll-padding-top`), and accordion steps stop below the wayfinder (`scroll-margin-top`), for keyboard focus as well as for scripts.
- **Scroll only for the user.** A script scrolls only to bring into view what the user just opened (the next accordion step, a reopened consent section), and only as far as needed (`block: "nearest"`). The setup does not scroll to its first step when the page loads. Live updates (a new event, a seat that connects) never move the page.
- **Smooth only with motion.** Scripted scrolls are smooth unless reduced motion is asked for; then they jump.
- **No scroll tricks:** no scroll snapping and no scroll-linked effects, and the wheel always scrolls the thing under the pointer. The one exception is the facilitator's title page (§ 4.4): its title thins with the scroll, and a scroll down from it goes straight to the setup.
- **Scrollbars** are thin, in faint ink on a clear track, in every scroll area. The page reserves room for its scrollbar (`scrollbar-gutter: stable`), so nothing shifts when it appears, or when a popup stops the page from scrolling.
- **Sideways:** never the page. Wide tables scroll in their own box; the map pans itself.

## 14. Motion and animation

The harness moves in two ways only: **things round off**, and **things that appear fade in**.

| Motion | Where | Duration and easing |
| --- | --- | --- |
| Roundness (`ROND` 30 → 100) | Hovered or current buttons, tabs, steps, options and the status bar's buttons | 350 ms, `--ease` |
| Colour, fill and rule colour | Hover and focus of every control | 200–250 ms |
| Brackets open | Hovering a quiet `[ control ]` | 250 ms, `--ease` |
| Underline draws in | The current tab or segmented option | 500 ms, `--ease` |
| Thinning wave | The title on the facilitator's title page, letter by letter, following the scroll (§ 4.4) | follows the scroll, about 90 ms behind |
| Fade and rise (0.375 rem) | Changing tabs or screens; the connection coming back | 300 ms (260 ms), `--ease` |
| Fade, rise and grow | A popup opening; it fades out in 130 ms when it closes | 250 ms, `--ease` |
| Fade and rise | An accordion step's body as it opens | 250 ms, `--ease` |
| Grey out | The whole screen when the connection drops; it stays grey, without a flicker | instant |

`--ease` is `cubic-bezier(.2, .8, .2, 1)`: quick out, soft landing. The harness has no spring or bounce and none of the play screen's CRT effects.

**Rules:**

- **Only opacity, transform, colour, the box's fill and rule, and roundness animate.** Never animate size or position in the layout, and never shift text: roundness and the brackets are the only changes on hover, and neither moves the words around them.
- **Never animate data.** Tables, quotas, timers, meters, the map and the event log update instantly.
- **Nothing loops, blinks or pulses**, including recording dots and waiting texts. There is no blinking cursor in the harness.
- **Reduced motion** (`prefers-reduced-motion: reduce`) stops all motion in the harness: no fades and no transitions, so states change at once (the roundness and the title page too). Animations are otherwise always on; there is no setting to turn them off.
- **Roundness is never the only signal.** Every hovered or current state also changes colour, rule or fill, so it still shows under reduced motion.

## 15. Writing

- **Sentence case** for everything written in the source, including buttons, tabs, titles and tags. The CSS uppercases the small labels; never type capitals for style.
- **Names:** *Who Knows, Who Acts?*; the tabs *Setup*, *Live*, *Replay*, *Database*; *Seat 2*; *Round 3*; session codes as `S-4F2A`, participant codes as `WK-…`.
- **Buttons** say what they do (verb + object). **Titles** say what the section is (a noun). **Hints** say what to do next.
- **Messages** say what happened and what to do: *Microphone permission denied. Allow the microphone in the browser bar, then press Try again.* No exclamation marks, no blame, no jargon on participant screens.
- **Numbers** in figures, with units; times as `12:04`, durations as `3 min 20 s`; unknown as `—`.
- British spelling (*colour*, *anonymise*), as in the rest of the project.

## 16. Accessibility

- **Contrast** is checked by a unit test in every theme (`apps/client/test/tokens.test.ts`): text ≥ 4.5:1, lines and dots that carry meaning ≥ 3:1, High contrast ≥ 7:1. A new pair of colours is added to `LOG_CONTRAST_PAIRS`.
- **Focus** is always visible: a 1.5 px ink outline 3 px outside the element (`--focus`), or, on fields, the ink underline. Never remove it without a replacement.
- **Targets** are at least 24 × 24 px including their padding; `sm` buttons keep 0.5 rem of space around them.
- **Keyboard:** everything works without a mouse; single-key shortcuts as in [AESTHETIC-RULES § 10](AESTHETIC-RULES.md#10-keyboard).
- **Meaning never depends on colour or roundness alone:** a word, a glyph, a sign, a fill or a rule always goes with them.
- **Screen readers:** icon-only buttons have a `title`; glyphs that only decorate are hidden (`aria-hidden`); tags and meters expose their meaning (`aria-description`, `role="meter"`).
- **One fixed display.** Every harness screen is Light, in Allo, at Small text, with animations on; there are no display settings ([AESTHETIC-RULES § 2.1](AESTHETIC-RULES.md#21-themes-and-tokens)). The OS's reduced-motion setting is still respected.
- **Forced colours** (Windows high contrast): the browser's own checkboxes, radios and selects come back.

## 17. Where the harness differs from the design log

| The design log | The harness | Why |
| --- | --- | --- |
| Its own dropdown menus that filter as you type | Native `select`, underlined, with a chevron | The browser's list keeps standard keyboard and screen-reader behaviour, for participants too |
| The palette as drawn (e.g. green `#2fb800`) | Each colour darkened by the smallest step that reaches its contrast minimum | Text and dots must reach WCAG AA (High contrast: AAA) |
| Sections that unfold as you scroll, stacking their bars | Ordinary sections; setup is an accordion with one open step | The facilitator works step by step and must see where they are |
| No status bar | A paper status bar at the bottom of the facilitator | Connection, session and recording stay visible during a session |
| Toast at the bottom left | Toast at the bottom left, above the status bar | The status bar must stay readable |
| A heavy title that thins as the page scrolls | The same on the facilitator's title page, without the research variables; a static heavy title on the welcome page | The title page is the facilitator's way in; elsewhere there are no scroll-linked effects (§ 13) |
| A blinking caret in its filter field | No blinking anywhere | Nothing loops (§ 14) |

## 18. Checklist for new UI

- [ ] Built from the shared components (`Panel`, `Button`, `Field`, `Check`, `StatusTag`, `Callout`, `GridTable`, `Popup`, `Stepper`), with no new look of its own.
- [ ] Only tokens: no hex values, no named fonts, no pixel sizes for type or spacing, no inline colours.
- [ ] Type from the scale (§ 2.1) and its weights (400, 450, 500, 600; 900 only for display). Sentence case in the source; uppercase only for small labels, by CSS.
- [ ] Each piece of text at one level of the hierarchy (§ 5); emphasis by weight 600; titles in ink.
- [ ] Colour only with its reserved meaning and in its allowed places (§ 3.4), always with a word or sign.
- [ ] Each button of the right kind (§ 7.1): quiet if it only moves, shows or closes; add for `+`; delete last in its row and asking first; one primary at most, at the right of its footer.
- [ ] Glyphs only through `<Icon>`, never in titles; new concepts added to `ICON_TABLE`, `ICONS` and, if Allo has a fitting glyph, `GLYPHS`.
- [ ] Choices: two to four options → segmented; more → a dropdown with a label above; rarely needed parts in a disclosure.
- [ ] Long flows as an accordion, short interrupting ones as a popup with a stepper; destructive actions through `useConfirm({ danger: true })`.
- [ ] Scrolls with the page; any inner scroll area contains its scroll and is sized in `rem`.
- [ ] Motion only as § 14; nothing animates data; nothing loops; tested with reduced motion.
- [ ] Tooltips with `tip` or `data-tip`, not `title` alone; empty states say what to do.
- [ ] Checked in the fixed display (Light, Allo, Small) and at phone width.

## 19. How the style code is organised

Every value and every look is written once. A change to the look is made in one place and reaches every screen.

| What | Where | Rule |
| --- | --- | --- |
| Colours | `ui/tokens.ts` (`LOG_THEMES` for the harness, `THEMES` for the play screen), injected as CSS variables | The only place a colour value is written. `tokens.test.ts` checks the contrast of every pair. Components use `var(--token)`, or `seatColour()` and `kColour()` for seats and knowledge types. |
| Type, weights, tracking, spacing, strokes, timings | The tokens at the top of `log.css` (`--fs-*`, `--fw-*`, `--ls-*`, `--s1`–`--s5`, `--stroke`, `--target`, `--t-*`, `--round-off`) | Never write a raw size, weight or duration in a rule: use a token, or add one. |
| What several components share | The **recipes** in `log.css`: title type, label type, display type, tones, roundness on hover, choices set like tabs, ink boxes, floating cards, paper bars, ruled notes | A component that looks like a recipe joins its selector list; its own rule then says only what is its own. |
| One component's look | Its section of `log.css` (harness) and of `theme.css` (play screen; also the base both looks build on) | `log.css` is unlayered and `theme.css` is in the `game` layer, so a harness rule wins without extra specificity. |
| Tones | `--tone`, set by a status class (`.live`, `.warn`, `.danger`) or a button kind (`btn-add`, `btn-danger`, `btn-primary`); not inherited | A toned component draws its text, rule or box in `var(--tone)` and sets its own default tone. |
| Layout utilities | The end of `theme.css`: `row`, `col`, `gap-0`–`gap-4`, `grow`, `m-0`, `items-start`, `items-center`, `clickable`, `scroll-area`, `break-any`, `rule-top`, `rule-bottom`, `list`; in tables `num` (right-aligned) and `mid` (centred) | Layout only; text utilities (`small`, `micro`, `muted`, `faint`, `strong`, `upper`, `t-*`) are near the top. A label is always `.label`, never `small upper muted`. |
| Components | `ui/components.tsx`, `ui/Popup.tsx`, `ui/Icon.tsx`, `ui/audio.tsx` | `Button` maps each kind to its classes (`ghost` is drawn as `quiet` here). `rem(px)` turns a width given in px into rem. |
| Motion | The motion section of `log.css`; `motionAllowed()` in `ui/prefs.ts` for scripted motion | Scripted motion (a smooth scroll, a closing popup, the title page) asks `motionAllowed()`, never `matchMedia` directly. |

**Inline styles** are only for values the component computes (a position, a width in %, a seat's colour, a popup's width) and for one-off sizes of a single element (a column width). Anything that repeats becomes a class.
