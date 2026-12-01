# Aesthetic rules

*Change log: [AESTHETIC-RULES-CHANGELOG.md](changelog/AESTHETIC-RULES-CHANGELOG.md)*

The rules every screen of *Who Knows, Who Acts?* follows. They keep the interface **intentional and consistent**. When you add UI, follow these rules and go through the [checklist](#11-checklist-for-new-ui).

**Two looks.** The research harness has one look, and the game another:

| Look | Where | What it is |
| --- | --- | --- |
| **Harness** (`data-ui="log"`) | Every screen except the play screen: the welcome page, the participant's waiting, consent, about-you, briefing, mic check, calibration, ready and end screens, and the whole facilitator manager | The look of the [design log](../design-log/) (`design-log/assets/changelog.css`): a white page with near-black ink and hairlines, warm paper for bars, the Allo font, `[ quiet ]` controls and ruled action boxes, and Allo's own glyphs as icons. Light, dark and high contrast. |
| **Play screen** (`data-ui="game"`) | The participant's in-round screen: the map, status line, tools and side panels, and the pause and round-break overlays on it | A calm terminal (TUI) look: Catppuccin colours (plus a high-contrast theme), JetBrains Mono, Iconoir icons, `[ LABEL ]` buttons, box-drawn panels and CRT-style animations. Unchanged, because the play screen is the research instrument. |

**The harness look in detail** (type, colour, layout, hierarchy, glyphs, buttons, dropdowns, tabs, accordions, popups, scrolling and motion) is in **[UI-RULES.md](UI-RULES.md)**. This document holds what both looks share (tokens, reserved meanings, the icon table, audio indicators, keyboard), the play screen's rules, and a summary of the harness's.

**The map is drawn the same in both looks**, wherever it appears (the play screen, and the facilitator's composite map, player views and replay): the same shapes, the knowledge-type colours, the hatched and filled marks, its figures in the same font, and its own zoom controls. Only its frame follows the page.

Implementation: `apps/client/src/ui/`. The look is the `data-ui` attribute on `<html>`: every page starts as `log` (its HTML), and the player app switches to `game` while the play screen shows (`setUiLook` in `ui/prefs.ts`). `theme.css` and `crt.css` hold the play screen's look in the `game` cascade layer; `log.css` holds the harness look, unlayered, so its rules win wherever `data-ui="log"` lets them apply (`ui/styles.css`). Both looks use the **same components and class names**, so a component never knows which look it is in. Components must use the semantic tokens, components and icons defined there, **never raw colours, ad-hoc fonts or direct icon imports**.

## Contents

1. [Principles](#1-principles)
2. [Colour](#2-colour)
3. [Typography](#3-typography)
4. [Spacing and shape](#4-spacing-and-shape)
5. [Icons](#5-icons)
6. [Sections, panels and controls](#6-sections-panels-and-controls)
7. [Popups, confirmations and toasts](#7-popups-confirmations-and-toasts)
8. [Order of events and wayfinding](#8-order-of-events-and-wayfinding)
   - [8.1 Audio indicators](#81-audio-indicators)
9. [Motion and animations](#9-motion-and-animations)
10. [Keyboard](#10-keyboard)
11. [Checklist for new UI](#11-checklist-for-new-ui)
12. [The game screen: a table](#12-the-game-screen-a-table)

## 1. Principles

1. **Quiet by default.** The harness is ink on a white page: hairlines instead of boxes, words instead of icons, colour only where it means something. The play screen is a terminal: one monospace font, square corners, box-drawn panels, `[ LABEL ]` buttons and `▰▰▱▱▱ 2/5` progress; the player's game screen is a game table inside it (§ 12).
2. **The order of events is always visible.** Every multi-step flow shows where you are, what is done and what comes next (§ 8). The facilitator never has to wonder "what now?".
3. **One primary action per view.** Exactly one filled button per screen or popup: the thing you most likely do next. In the harness it is the action box filled in ink, on the play screen the filled blue `--primary`. Everything else is secondary.
4. **Colour carries meaning, never decoration.** Each colour has a reserved meaning (§ 2.2). If something is green, it is live or OK. In the harness, teal `+` adds something and red `−` takes something out.
5. **A control looks like what it does.** In the harness, `[ brackets ]` only move, show or close; a ruled box changes something (§ 6.1).
6. **Calm motion.** Effects are subtle, never block reading, and switch off completely for reduced-motion users (§ 9). In the harness, the only motion is roundness: hovered and current things round off.
7. **Research data is never styled away.** Bars, health and scores are always written as numbers; on the board a water level is drawn as droplets (one per level) and also written as a small number. Nothing on the map is shown by colour alone: every colour comes with a letter, a glyph, a number or a line style (§ 2.2). The power colours and the patterns of uses (hatched, dashed, solid) mean the same in every look, theme, screen and legend.

## 2. Colour

### 2.1 Themes and tokens

Three themes in each look, chosen per screen in the display settings (below). Components use **only** semantic tokens, as CSS variables, e.g. `var(--primary)`. Both looks define the same token names (the harness adds `--add`), so a component reads the same token in either look.

**Harness: the design log's palette.** A white page (`--bg`, `--panel`), near-black ink (`--text`), warm paper (`--sunken`) for bars, and the design log's six flat colours (violet, green, pink, cyan, orange, blue) plus its teal `+` and red `−`. The palette was made for lines on white; as text most of it is below WCAG AA. So each role takes the palette colour **darkened (light theme) or lightened (dark theme) by the smallest step of 0.05 that reaches its minimum** on both the panel and the paper (`LOG_THEMES` in `ui/tokens.ts`); the colours in the harness are a little deeper than in the design log. **Dark** inverts the page: light ink on near-black. **High contrast** is the play screen's high-contrast palette, with white ink as the primary action and a bright teal `+`.

<!-- BEGIN GENERATED: aesthetic-log-tokens -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Token | Role | Light | Dark | High contrast |
| --- | --- | --- | --- | --- |
| `--bg` | Page background | `#ffffff (white · near-black)` | `#121212` | `#000000` |
| `--panel` | Popups, menus and the page itself | `#ffffff (white · near-black)` | `#121212` | `#000000` |
| `--sunken` | Paper: top bar, status bar, wayfinder, callouts, table hover | `#f8f7f4 (design log --fill)` | `#1b1b1a` | `#141414` |
| `--hover` | Hovered row or option on paper | `#f1efea (paper, one step darker)` | `#262624` | `#2a2a2a` |
| `--frame` | Hairlines: section rules, row dividers | `#eaeaea (ink at 9 % (13 % dark))` | `#2e2e2e` | `#bfbfbf` |
| `--control` | Field underlines, checkbox and input outlines (≥ 3:1) | `#858585 (grey)` | `#8a8a8a` | `#ffffff` |
| `--text` | Ink: body text, action boxes, the primary action | `#171717 (design log --ink)` | `#ececec` | `#ffffff` |
| `--muted` | Secondary text | `#4d4d4d (design log --ink-2)` | `#b3b3b3` | `#e6e6e6` |
| `--faint` | Labels, brackets of quiet controls, placeholders | `#858585 (design log --faint)` | `#8a8a8a` | `#b3b3b3` |
| `--on-accent` | Text on a filled box (ink, green, red, violet, teal) | `#ffffff (white · near-black)` | `#121212` | `#000000` |
| `--map-stroke` | Map: outline of each cell and province | `#8f8f8f (grey)` | `#6e6e6e` | `#ffffff` |
| `--primary` | The one filled action box of a view; links; the current step | `#171717 (= ink)` | `#ececec` | `#ffffff` |
| `--live` | Live, running, OK, connected, recording | `#218100 (green)` | `#2fb800` | `#4cf08a` |
| `--warn` | Needs attention: paused, waiting, no signal | `#b34a00 (orange)` | `#ff6a00` | `#ffb84d` |
| `--danger` | Destructive actions (− ×) and errors | `#d52229 (design log --del)` | `#e65055` | `#ff7070` |
| `--focus` | Keyboard focus outline | `#171717 (= ink)` | `#ececec` | `#ff5cff` |
| `--review` | The two setup commit points (07, 11) | `#8a3ffc (violet)` | `#a165fd` | `#d2b4ff` |
| `--review-bg` | Tinted background of the commit points | `#f8f3ff (panel + 6 % violet (10 % dark))` | `#1e1729` | `#1a1028` |
| `--add` | Actions that add something (+): create, bind, add a note or tag | `#007d5f (design log --add)` | `#00a67e` | `#3cf0c8` |
| `--seat-1` | Seat 1 identity colour | `#e65f00 (orange)` | `#ff6a00` | `#ffa64d` |
| `--seat-2` | Seat 2 identity colour | `#0093c1 (cyan)` | `#00a3d6` | `#5cc8ff` |
| `--seat-3` | Seat 3 identity colour | `#289c00 (green)` | `#2fb800` | `#4cf08a` |
| `--seat-4` | Seat 4 identity colour | `#8a3ffc (violet)` | `#8a3ffc` | `#e09cff` |
| `--land-farm` | Map: background of a farm cell (always with its icon or letter F) | `#ebdbc5 (= the game's)` | `#433f44` | `#2a2410` |
| `--land-nature` | Map: background of a nature cell (always with its icon or letter N) | `#d0e2d1 (= the game's)` | `#353f42` | `#0e2622` |
| `--water` | Map: background of water swatches | `#85cfee (= the game's)` | `#3e5767` | `#0b2c45` |
| `--water-drop` | Map: a filled water droplet, one per level | `#0373a0 (= the game's)` | `#89dceb` | `#5cc8ff` |

<!-- END GENERATED: aesthetic-log-tokens -->

The knowledge-type colours `--k-a…d` and `--k-a-on…d-on` are the play screen's values in both looks (table below: Light = Latte, Dark = Mocha), so the map looks the same everywhere.

**Play screen: Catppuccin.** The Catppuccin flavours **Latte** (light) and **Mocha** (dark), and **High contrast**.

- In **Mocha**, the accents are Catppuccin's own.
- In **Latte**, the accents are darkened by the smallest step that reaches WCAG AA, because Latte's pastels are too light to read as text on a light background.
- **High contrast** is not a Catppuccin flavour: black background, white text and controls, saturated accents. Text and accent colours reach WCAG **AAA (≥ 7:1)**, a test checks this. Use it for participants or facilitators with low vision, bright rooms or poor projectors.

The table below is generated from `apps/client/src/ui/tokens.ts`.

<!-- BEGIN GENERATED: aesthetic-tokens -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Token | Role | Latte (light) | Mocha (dark) | High contrast |
| --- | --- | --- | --- | --- |
| `--bg` | Page background (behind panels) | `#dce0e8 (crust)` | `#11111b (crust)` | `#000000` |
| `--panel` | Panel / popup surface | `#eff1f5 (base)` | `#1e1e2e (base)` | `#000000` |
| `--sunken` | Inputs, table headers, status bar | `#e6e9ef (mantle)` | `#181825 (mantle)` | `#141414` |
| `--hover` | Hover / selected row | `#ccd0da (surface0)` | `#313244 (surface0)` | `#2a2a2a` |
| `--frame` | Decorative panel frames, dividers | `#acb0be (surface2)` | `#585b70 (surface2)` | `#bfbfbf` |
| `--control` | Borders of inputs and buttons (≥ 3:1) | `#7c7f93 (overlay2)` | `#6c7086 (overlay0)` | `#ffffff` |
| `--text` | Body text | `#4c4f69 (text)` | `#cdd6f4 (text)` | `#ffffff` |
| `--muted` | Secondary text, labels, metadata | `#5c5f77 (subtext1)` | `#a6adc8 (subtext0)` | `#e6e6e6` |
| `--faint` | Placeholders, disabled text, brackets | `#7c7f93 (overlay2)` | `#7f849c (overlay1)` | `#b3b3b3` |
| `--primary` | The primary action of a view; links; current step | `#1b5cdd (blue −10%)` | `#89b4fa (blue)` | `#5cc8ff` |
| `--live` | LIVE indicator, success, connected, microphone recording — nothing else | `#307820 (green −25%)` | `#a6e3a1 (green)` | `#4cf08a` |
| `--warn` | Warnings, attention needed (paused, idle, waiting, no mic signal) | `#b24608 (peach −30%)` | `#fab387 (peach)` | `#ffb84d` |
| `--danger` | Destructive actions and errors (always with an icon); in the game a loss: lost nature (✕), a bar below the collapse line | `#c80e36 (red −5%)` | `#f38ba8 (red)` | `#ff7070` |
| `--focus` | Keyboard focus ring, selection outline | `#8136e3 (mauve −5%)` | `#cba6f7 (mauve)` | `#ff5cff` |
| `--review` | The two setup commit points: 07 create session, 11 start onboarding — nothing else | `#505fb1 (lavender −30%)` | `#b4befe (lavender)` | `#d2b4ff` |
| `--review-bg` | Tinted background of the commit steps (07, 11) | `#e3e6f6 (base + 10% lavender)` | `#2a2b3f (base + 8% lavender)` | `#1a1028` |
| `--on-accent` | Text on a filled accent (primary/live/danger buttons, LIVE badge) | `#eff1f5 (base)` | `#11111b (crust)` | `#000000` |
| `--seat-1` | Seat 1 identity colour | `#b24608 (peach −30%)` | `#fab387 (peach)` | `#ffa64d` |
| `--seat-2` | Seat 2 identity colour | `#166f7f (sapphire −30%)` | `#74c7ec (sapphire)` | `#5cc8ff` |
| `--seat-3` | Seat 3 identity colour | `#307820 (green −25%)` | `#a6e3a1 (green)` | `#4cf08a` |
| `--seat-4` | Seat 4 identity colour | `#8136e3 (mauve −5%)` | `#cba6f7 (mauve)` | `#e09cff` |
| `--map-stroke` | Map: outline of each cell and province of the grid | `#8c8fa1 (overlay1)` | `#6c7086 (overlay0)` | `#ffffff` |
| `--land-farm` | Map: background of a farm cell (always with its farm icon or letter F; only on the map, its legend and the cell card) | `#ebdbc5 (base + 22% yellow)` | `#433f44 (base + 17% yellow)` | `#2a2410` |
| `--land-nature` | Map: background of a nature cell (always with its tree icon or letter N; only on the map, its legend and the cell card) | `#d0e2d1 (base + 18% green)` | `#353f42 (base + 17% green)` | `#0e2622` |
| `--water` | Map: background of water swatches (legend, the facilitator's small maps) | `#85cfee (base + 45% sky)` | `#3e5767 (base + 30% sky)` | `#0b2c45` |
| `--water-drop` | Map: a filled water droplet, one per level (the level is always written as a small number too) | `#0373a0 (sky −30%)` | `#89dceb (sky)` | `#5cc8ff` |
| `--k-a` | Power Pa and its layer Ka: proposals (hatched), planned and locked-in uses (outlined) and the layer's marks on the map, timeline marks, label swatches | `#1d61e9 (blue, validated categorical)` | `#5b86f0 (blue, validated categorical)` | `#4d8dff` |
| `--k-a-on` | Text on a filled Pa / Ka colour (e.g. the slot tag of a planned or locked-in use on the map) | `#eff1f5 (base (latte))` | `#11111b (crust (mocha))` | `#000000` |
| `--k-b` | Power Pb and its layer Kb: proposals (hatched), planned and locked-in uses (outlined) and the layer's marks on the map, timeline marks, label swatches | `#be7919 (amber, validated categorical)` | `#c2871f (amber, validated categorical)` | `#ffb000` |
| `--k-b-on` | Text on a filled Pb / Kb colour (e.g. the slot tag of a planned or locked-in use on the map) | `#11111b (crust (mocha))` | `#11111b (crust (mocha))` | `#000000` |
| `--k-c` | Power Pc and its layer Kc: proposals (hatched), planned and locked-in uses (outlined) and the layer's marks on the map, timeline marks, label swatches | `#c43b47 (red, validated categorical)` | `#e05a6c (red, validated categorical)` | `#ff5c7a` |
| `--k-c-on` | Text on a filled Pc / Kc colour (e.g. the slot tag of a planned or locked-in use on the map) | `#eff1f5 (base (latte))` | `#11111b (crust (mocha))` | `#000000` |
| `--k-d` | Power Pd and its layer Kd: proposals (hatched), planned and locked-in uses (outlined) and the layer's marks on the map, timeline marks, label swatches | `#008f8a (teal, validated categorical)` | `#13a3a6 (teal, validated categorical)` | `#00d6c8` |
| `--k-d-on` | Text on a filled Pd / Kd colour (e.g. the slot tag of a planned or locked-in use on the map) | `#11111b (crust (mocha))` | `#11111b (crust (mocha))` | `#000000` |

<!-- END GENERATED: aesthetic-tokens -->

**Who picks the display settings:**

**Every screen picks its own display settings: colours, font, text size and animations. They are accessibility settings, never session settings.** One set of settings serves both looks on a player PC; each look shows it in its own way.

| Setting | Options (default first) |
| --- | --- |
| Colours | Light · Dark · High contrast (default: what the OS asks for). On the play screen, Light is Catppuccin Latte and Dark is Mocha. |
| Font | The look's own (Allo in the harness, JetBrains Mono on the play screen) · OpenDyslexic · System font |
| Text size | Small · Large (harness: the whole page 25 % bigger; play screen: all `--fs-*` tokens, icons and map labels about 25 % bigger) |
| Animations | On · Off |

- **Facilitator:** the *Display* segment in the status bar (or `D`) opens the settings popup. Single keys cycle each setting: `T` colours, `F` font, `S` text size, `A` animations.
- **Players:** a **`[ Display ]`** button in the bottom-right corner of every player screen opens a small panel with the same four settings. It stays reachable above popups, and `Esc` closes it.
- **Storage:** remembered per browser (`localStorage`). **Never sent to the server or logged**: a choice like High contrast or OpenDyslexic could hint at a visual impairment or dyslexia.
- **Default colours:** whatever the OS asks for. *More contrast* or forced colours → High contrast; otherwise dark → Dark and light → Light.
- Implementation: `ui/prefs.ts` (stores) and `ui/DisplaySettings.tsx` (the shared controls) set `data-theme`, `data-font`, `data-scale` and `data-crt` on `<html>`; `ui/tokens.ts`, `theme.css` and `log.css` map them to tokens. The stored values keep their first names (`latte`, `mocha`, `jetbrains`) so earlier choices survive.

### 2.2 Reserved meanings

| Colour token | Means | Never use it for |
| --- | --- | --- |
| `--primary` | The primary action of a view, the current step, links. Harness: ink (the filled action box). Play screen: blue. | Status, decoration |
| `--live` (green) | LIVE indicator, success, connected, step done, a seat that has locked in, microphone recording (`● REC`, § 8.1) | Anything that is not "running / OK" |
| `--warn` (orange / peach) | Needs attention: paused, idle, waiting, still planning, unfocused, no mic signal, a level too quiet or clipping | Errors |
| `--danger` (red) | Destructive actions and errors, **always with a sign**: `−` or `⚠` in the harness, an icon on the play screen. In the game also a loss: the ✕ across nature lost for good, and a bar or system health below the collapse line (always with its number and the `┃` line) | Emphasis |
| `--add` (teal, harness only) | An action that puts something in: a session, a fake player, a note. Always with `+`. | Status. Teal `+` is not "OK"; that is green. |
| `--focus` | Keyboard focus. Harness: an ink outline. Play screen: mauve; on the map also the selected cell (solid outline), the cells a drafted use would change (dashed) and the cells that can be picked next, such as the second cell of a parcel (dotted) | Anything else |
| `--review` / `--review-bg` (violet / lavender) | The two **commit points** of setup: 07 create session (everything is checked before the irreversible *Create session*) and 11 start onboarding (locks the seats and goes live) | Anything else |
| `--k-a…d` (blue, amber, red, teal) | **Powers and layers.** Each power and the layer that fits it share the colour of their letter (Pa and Ka are blue, Pb and Kb amber, Pc and Kc red, Pd and Kd teal). On the map: the pieces of uses (dashed when proposed, solid when planned, thick when locked in) and the power chips of each cell in the colour of their power, the marks of a layer in its colour, a province's Drain or Let in banner in Pa's colour, and bought cells (◆, dashed frame) in Pc's colour. On the player's game screen also the **role badge** of each seat (the power's icon or letter on its colour): players are told apart by their power, not by a seat colour. Elsewhere: timeline marks and the swatch next to every K or P label. Same values in both looks. | Status, chrome, emphasis. Kc's red is the nature fund and habitat value, not danger: it never appears without its `Kc` / `Pc` label, or a glyph or tag on the map. Likewise Kd's teal is not the harness's `+`. |
| `--k-a-on…d-on` | Text written on a filled power colour, such as the slot tag of a planned or locked-in use on the map | Anything else |
| `--land-farm` / `--land-nature` | The land use of a map cell, **always with its icon** (farm, tree) **or letter** (a `plain` skin: F or N). Off the map only as the swatch in the map legend, with the icon or letter | Anything else |
| `--water-drop` | A filled droplet on the map, one per level, **always with the level written as a small number**; the forecast's droplets (gaining: light fill; losing: hollowed, dashed) and the legend | Anything else |
| `--water` | The legend's water swatch | Anything else |
| `--seat-1…4` | Identity of a seat, **always next to the seat number**: the facilitator's screens, a seat's live hover position on the facilitator's maps, and the `S3` tag of a proposal's piece. Harness: orange, cyan, green, violet; play screen: peach, sapphire, green, mauve (the same hue order). The player's game screen names seats by their role badge instead (power colour and icon). | Status. Seat 3's green is an identity colour, not "OK". |

**Pattern = what kind of use, colour = which power.** On the map a use is a **piece**: a pump token on a well's cell (with a ring round the cells it pumps from), a fence round a parcel, an arrow along a campaign's row or column (its token by the row number or column letter, ▲ irrigate / ▼ drain ditches), and a pill in the province's banner for a rule. A piece is:

- **dashed** with a white token when it is a **proposal**, with the proposer on a tag (`S3`, in the seat colour; `you` for the player's own);
- **solid** with a filled token when it is a **planned use**, with its slot number on the tag (`1`, `2`; the facilitator sees `‹seat›·‹slot›`);
- **solid and thick** when it is **locked in**, with the same tag.

On the player's board every cell also carries **four power chips** (Pa–Pd, bottom row). The player's own chip is filled in their colour with what their plan does there (`−1`, `+1`, `◆` for a purchase, `−1?` for a campaign whose following they cannot know) and dashed when their plan does not reach the cell. The other three are grey `?`: unknown until the round ends. A grey chip is **hatched** in a power's colour when someone proposed a use of that power there. A chip only appears where its power can still change the cell (campaigns only move farms; bought land cannot be bought again or pumped).

In the timeline and in the `ActSwatch`, a proposal is **hatched** and a locked-in use **filled**. In a label, a power's swatch is **filled** and a layer's swatch is an **outline** (`LabelTag` with and without `filled`). Label text stays in text ink; the swatch (`LabelTag`, `ActSwatch` in `ui/components.tsx`) carries the colour, so a label is still readable for colour-blind users and in High contrast.

**How the map is never read by colour alone** (`map/MapView.tsx`):

| On the map | Colour | Also shown by |
| --- | --- | --- |
| Land use | `--land-farm`, `--land-nature` | the farm or tree icon in the top-left corner (a `plain` skin: the letter F, N) |
| Water level | `--water-drop` | one droplet per level (1–5, empty slots dashed) and the level as a small number under them; the hover text names it (Parched … Flooded) |
| Where the level is heading (player) | `--water-drop` | droplets it gains this round drawn lightly filled, droplets it loses hollowed and dashed, and `3→2` next to the level. Only the weather, the standing rule and the player's own plan count; the others' uses are unknown |
| Change over the last round (between rounds) | text ink | droplets gained or lost outlined, and `3→2` next to the level |
| Nature lost for good | `--danger` | ✕ across the cell |
| Bought land | Pc's colour, dashed frame | ◆ |
| This round's weather | text ink | a badge in the top-right corner: rain `+1` or sun `−1` (a `plain` skin: ▲ / ▼) |
| Province rule | Pa's colour (Hold: muted) | a banner after the province's name: `▼ DRAIN −1`, `■ HOLD ±0`, `▲ LET IN +1` |
| Ground types (Ka) | Ka's colour | the ground's letter (the first letter of the last word of its name, so P, C, S in both skins) and ▲ under the droplet of its ideal level |
| Well sites (Kb) | Kb's colour | ◎ |
| Habitat value (Kc) | Kc's colour | one ● per point (0–3) |
| Trust (Kd) | Kd's colour, dashed outline of each 2 × 2 block | the level's first letter at the block's centre (H, M, L) |
| Proposal / planned use / locked-in use | the power's colour | dashed / solid / thick piece, the token's icon or letter, the tag (`S3`, `1`), and the cards beside the board, which name the power and the use |
| Power chips (player) | the power's colour (own) or grey | the value written on the own chip, `?` on the others, hatching for a proposal |
| Selected cell, preview, cells to pick | `--focus` | solid / dashed / dotted outline |

On the maps you can click (the player's and the composite map), every cell's hover text repeats it in words: id, land, level, lost or bought, the weather, where it is heading and what the viewer's layers say there. On the player's board, clicking a cell opens its **card**, which writes the next-round sum out term by term (§ 12).

The power and layer colours come from a validated categorical palette: every pair was checked to stay apart for the common colour-vision deficiencies when the palette was chosen, and a test checks that every colour reaches 3:1 against the panel and that text on a fill (`--k-x-on`) reaches 4.5:1, in both looks. The map tokens are checked too: text and muted text on both land tints, and text on the water swatch, reach 4.5:1, and a filled droplet reaches 3:1 on both land tints, in both looks. The seat colours follow the hue structure of the Okabe–Ito colour-blind-safe palette (orange, sky blue, bluish green, purple), and seat badges always show the seat number as well.

### 2.3 Contrast

Every pair that carries text or UI meaning is checked automatically, in every theme of both looks (`apps/client/test/tokens.test.ts`): text needs ≥ 4.5:1, and UI components (borders, focus, seat dots) need ≥ 3:1. High contrast needs ≥ 7:1 for text and accents.

**Harness:**

<!-- BEGIN GENERATED: aesthetic-log-contrast -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Foreground | Background | Minimum | Light | Dark | High contrast |
| --- | --- | --- | --- | --- | --- |
| `--text` | `--panel` | 4.5:1 | 17.93:1 | 15.86:1 | 21.00:1 |
| `--text` | `--bg` | 4.5:1 | 17.93:1 | 15.86:1 | 21.00:1 |
| `--text` | `--sunken` | 4.5:1 | 16.73:1 | 14.59:1 | 18.42:1 |
| `--muted` | `--panel` | 4.5:1 | 8.45:1 | 8.93:1 | 16.83:1 |
| `--muted` | `--bg` | 4.5:1 | 8.45:1 | 8.93:1 | 16.83:1 |
| `--muted` | `--sunken` | 4.5:1 | 7.89:1 | 8.22:1 | 14.76:1 |
| `--primary` | `--panel` | 4.5:1 | 17.93:1 | 15.86:1 | 21.00:1 |
| `--live` | `--panel` | 4.5:1 | 4.99:1 | 7.12:1 | 14.14:1 |
| `--warn` | `--panel` | 4.5:1 | 5.39:1 | 6.52:1 | 12.22:1 |
| `--warn` | `--sunken` | 4.5:1 | 5.03:1 | 6.00:1 | 10.72:1 |
| `--danger` | `--panel` | 4.5:1 | 5.13:1 | 5.03:1 | 7.80:1 |
| `--faint` | `--panel` | 3:1 | 3.69:1 | 5.43:1 | 10.02:1 |
| `--faint` | `--sunken` | 3:1 | 3.44:1 | 4.99:1 | 8.79:1 |
| `--focus` | `--panel` | 3:1 | 17.93:1 | 15.86:1 | 8.23:1 |
| `--review` | `--panel` | 4.5:1 | 5.00:1 | 5.17:1 | 11.71:1 |
| `--review` | `--review-bg` | 4.5:1 | 4.59:1 | 4.79:1 | 10.20:1 |
| `--text` | `--review-bg` | 4.5:1 | 16.44:1 | 14.69:1 | 18.28:1 |
| `--muted` | `--review-bg` | 4.5:1 | 7.75:1 | 8.28:1 | 14.65:1 |
| `--on-accent` | `--review` | 4.5:1 | 5.00:1 | 5.17:1 | 11.71:1 |
| `--on-accent` | `--primary` | 4.5:1 | 17.93:1 | 15.86:1 | 21.00:1 |
| `--on-accent` | `--live` | 4.5:1 | 4.99:1 | 7.12:1 | 14.14:1 |
| `--on-accent` | `--danger` | 4.5:1 | 5.13:1 | 5.03:1 | 7.80:1 |
| `--control` | `--panel` | 3:1 | 3.69:1 | 5.43:1 | 21.00:1 |
| `--control` | `--sunken` | 3:1 | 3.44:1 | 4.99:1 | 18.42:1 |
| `--seat-1` | `--panel` | 3:1 | 3.50:1 | 6.52:1 | 10.81:1 |
| `--seat-2` | `--panel` | 3:1 | 3.53:1 | 6.43:1 | 11.16:1 |
| `--seat-3` | `--panel` | 3:1 | 3.59:1 | 7.12:1 | 14.14:1 |
| `--seat-4` | `--panel` | 3:1 | 5.00:1 | 3.74:1 | 10.37:1 |
| `--text` | `--land-farm` | 4.5:1 | 13.21:1 | 8.74:1 | 15.46:1 |
| `--text` | `--land-nature` | 4.5:1 | 13.22:1 | 9.16:1 | 15.92:1 |
| `--text` | `--water` | 4.5:1 | 10.38:1 | 6.43:1 | 14.38:1 |
| `--muted` | `--land-farm` | 4.5:1 | 6.23:1 | 4.93:1 | 12.39:1 |
| `--muted` | `--land-nature` | 4.5:1 | 6.23:1 | 5.16:1 | 12.76:1 |
| `--water-drop` | `--land-farm` | 3:1 | 3.90:1 | 6.64:1 | 8.22:1 |
| `--water-drop` | `--land-nature` | 3:1 | 3.91:1 | 6.96:1 | 8.46:1 |
| `--add` | `--panel` | 4.5:1 | 5.12:1 | 6.03:1 | 14.49:1 |
| `--add` | `--sunken` | 4.5:1 | 4.78:1 | 5.55:1 | 12.71:1 |
| `--on-accent` | `--add` | 4.5:1 | 5.12:1 | 6.03:1 | 14.49:1 |
| `--danger` | `--sunken` | 4.5:1 | 4.79:1 | 4.63:1 | 6.85:1 |
| `--live` | `--sunken` | 4.5:1 | 4.66:1 | 6.55:1 | 12.40:1 |

<!-- END GENERATED: aesthetic-log-contrast -->

**Play screen:**

<!-- BEGIN GENERATED: aesthetic-contrast -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Foreground | Background | Minimum | Latte | Mocha | High contrast |
| --- | --- | --- | --- | --- | --- |
| `--text` | `--panel` | 4.5:1 | 7.06:1 | 11.34:1 | 21.00:1 |
| `--text` | `--bg` | 4.5:1 | 6.04:1 | 12.97:1 | 21.00:1 |
| `--text` | `--sunken` | 4.5:1 | 6.57:1 | 12.14:1 | 18.42:1 |
| `--muted` | `--panel` | 4.5:1 | 5.53:1 | 7.37:1 | 16.83:1 |
| `--muted` | `--bg` | 4.5:1 | 4.73:1 | 8.42:1 | 16.83:1 |
| `--muted` | `--sunken` | 4.5:1 | 5.14:1 | 7.89:1 | 14.76:1 |
| `--primary` | `--panel` | 4.5:1 | 5.13:1 | 7.79:1 | 11.16:1 |
| `--live` | `--panel` | 4.5:1 | 4.84:1 | 11.03:1 | 14.14:1 |
| `--warn` | `--panel` | 4.5:1 | 4.92:1 | 9.27:1 | 12.22:1 |
| `--warn` | `--sunken` | 4.5:1 | 4.58:1 | 9.92:1 | 10.72:1 |
| `--danger` | `--panel` | 4.5:1 | 5.20:1 | 7.08:1 | 7.80:1 |
| `--faint` | `--panel` | 3:1 | 3.49:1 | 4.44:1 | 10.02:1 |
| `--faint` | `--sunken` | 3:1 | 3.25:1 | 4.75:1 | 8.79:1 |
| `--focus` | `--panel` | 3:1 | 5.20:1 | 8.07:1 | 8.23:1 |
| `--review` | `--panel` | 4.5:1 | 5.14:1 | 9.17:1 | 11.71:1 |
| `--review` | `--review-bg` | 4.5:1 | 4.68:1 | 7.74:1 | 10.20:1 |
| `--text` | `--review-bg` | 4.5:1 | 6.43:1 | 9.58:1 | 18.28:1 |
| `--muted` | `--review-bg` | 4.5:1 | 5.04:1 | 6.22:1 | 14.65:1 |
| `--on-accent` | `--review` | 4.5:1 | 5.14:1 | 10.48:1 | 11.71:1 |
| `--on-accent` | `--primary` | 4.5:1 | 5.13:1 | 8.91:1 | 11.16:1 |
| `--on-accent` | `--live` | 4.5:1 | 4.84:1 | 12.61:1 | 14.14:1 |
| `--on-accent` | `--danger` | 4.5:1 | 5.20:1 | 8.10:1 | 7.80:1 |
| `--control` | `--panel` | 3:1 | 3.49:1 | 3.36:1 | 21.00:1 |
| `--control` | `--sunken` | 3:1 | 3.25:1 | 3.59:1 | 18.42:1 |
| `--seat-1` | `--panel` | 3:1 | 4.92:1 | 9.27:1 | 10.81:1 |
| `--seat-2` | `--panel` | 3:1 | 5.14:1 | 8.69:1 | 11.16:1 |
| `--seat-3` | `--panel` | 3:1 | 4.84:1 | 11.03:1 | 14.14:1 |
| `--seat-4` | `--panel` | 3:1 | 5.20:1 | 8.07:1 | 10.37:1 |
| `--text` | `--land-farm` | 4.5:1 | 5.88:1 | 7.14:1 | 15.46:1 |
| `--text` | `--land-nature` | 4.5:1 | 5.89:1 | 7.48:1 | 15.92:1 |
| `--text` | `--water` | 4.5:1 | 4.62:1 | 5.25:1 | 14.38:1 |
| `--muted` | `--land-farm` | 4.5:1 | 4.61:1 | 4.64:1 | 12.39:1 |
| `--muted` | `--land-nature` | 4.5:1 | 4.61:1 | 4.86:1 | 12.76:1 |
| `--water-drop` | `--land-farm` | 3:1 | 3.90:1 | 6.64:1 | 8.22:1 |
| `--water-drop` | `--land-nature` | 3:1 | 3.91:1 | 6.96:1 | 8.46:1 |
| `--k-a` | `--panel` | 3:1 | 4.71:1 | 4.77:1 | 6.57:1 |
| `--k-a-on` | `--k-a` | 4.5:1 | 4.71:1 | 5.46:1 | 6.57:1 |
| `--k-b` | `--panel` | 3:1 | 3.13:1 | 5.29:1 | 11.46:1 |
| `--k-b-on` | `--k-b` | 4.5:1 | 5.30:1 | 6.05:1 | 11.46:1 |
| `--k-c` | `--panel` | 3:1 | 4.57:1 | 4.57:1 | 7.06:1 |
| `--k-c-on` | `--k-c` | 4.5:1 | 4.57:1 | 5.22:1 | 7.06:1 |
| `--k-d` | `--panel` | 3:1 | 3.51:1 | 5.32:1 | 11.45:1 |
| `--k-d-on` | `--k-d` | 4.5:1 | 4.73:1 | 6.09:1 | 11.45:1 |

<!-- END GENERATED: aesthetic-contrast -->

## 3. Typography

**Harness: Allo** (in detail: [UI-RULES § 2](UI-RULES.md#2-type-allo)), the design log's font (SIL Open Font License 1.1, `ui/fonts/`, self-hosted so it works offline on the session LAN). It is a variable font: weight (100–900), **roundness** (`ROND` 0–100) and optical size. Roundness is the harness's only motion (§ 9). Components never name a font; they inherit `--font`, which the Font setting replaces with OpenDyslexic or the system font.

- **Sizes are in `rem`**, on the design log's root size: 16 px, growing with the screen (1920 × 1080: about 18 px; 2560 × 1440: about 22 px). *Large* makes the whole page 25 % bigger. The `--fs-*` tokens still name the steps:

  | Step | Size | Use |
  | --- | --- | --- |
  | micro (`--fs-micro`) | 0.75 rem | Status tags, table heads, tooltips |
  | meta (`--fs-meta`) | 0.8125 rem | Labels, buttons, the status bar |
  | body (`--fs-body`) | 1 rem | Running text, fields |
  | title (`--fs-title`) | 1.1875 rem | Section titles, popup titles, setup steps, the top bar and its tabs |
  | heading (`--fs-heading`) | 1.625 rem | Page headings (`h1`) |
  | display (`.display-title`, `.client-number`) | 2.75–10 rem | The welcome page's title and the client number only: heavy (900) and round |

- **Sentence case everywhere**, at weight 400 for titles. **UPPERCASE** (letter spacing 0.02em) is kept for **small labels only**: field labels, table heads, status tags, buttons. It is never used for titles, running text, consent text or the briefing.
- Weights: 400 for text and titles (page headings 450), 450 for small uppercase labels and buttons, 500 for status tags, 600 for emphasis (`strong`), key values and the current step, 900 only for the display sizes. Large buttons (`lg`) are at body size and so in sentence case.
- **Figures are tabular** on every harness page, so numbers in tables, timers, quotas and dB values line up. Codes and ids (`WK-…`, `S-…`, class `mono`) also get a slashed zero; there is no second font for them.
- The map keeps the play screen's font and figures (JetBrains Mono, or the chosen OpenDyslexic or system font).

**Play screen: JetBrains Mono** (weights 400 and 700 only, no italics), self-hosted via `@fontsource`. Ligatures are off; numbers align naturally in a monospace font. **OpenDyslexic** and the **System font** replace it through `--font`.

The sizes below are the **Small** (default) text size. **Large** steps every token up: 14 / 15 / 16 / 19 / 25 px. Use the `--fs-*` tokens, never fixed pixel sizes, so both sizes work.

- **Charts in SVG** (the timeline) are drawn at the real width of their panel, one SVG unit per pixel, and their text uses the same tokens. Never let a `viewBox` stretch a chart to fit: its text would grow with the screen width (almost twice the body size on a 1920 px screen).
- **Columns keep the board as large as they can.** The player's game screen has a left column of 220–260 px and a right column of 290–330 px; the board takes the rest. Below 1180 px wide the left column moves under the board. With Large text or OpenDyslexic, card titles may wrap, so the values keep their room.

| Step | Size | Use |
| --- | --- | --- |
| micro | 11 px | Status tags, table headers, key hints |
| meta | 12 px | Labels, secondary text, buttons, tables, panel titles |
| body | 13 px | Running text, inputs |
| title | 15 px | Section headings (`h2`), popup titles, UPPERCASE, tracked 0.08–0.1em |
| heading | 20 px | Page headings (`h1`), UPPERCASE |
| display | 64–140 px | Client number on the waiting screen only |

- UPPERCASE plus letter spacing is used for **structure**: titles, tabs, buttons, tags, table headers. It is never used for running text, consent text or the briefing.
- Bold (700) is used for titles, buttons, current step and key values. Nothing else.

**Both looks:** with OpenDyslexic, UPPERCASE and letter spacing are switched off everywhere, as dyslexia style guides advise. Printables (key sheet, takedown cards) always use JetBrains Mono.

## 4. Spacing and shape

**Harness** (in detail: [UI-RULES § 4](UI-RULES.md#4-layout-spacing-and-shape)):

- **Space in `rem`.** The steps `--s1` 0.25 · `--s2` 0.5 · `--s3` 0.75 · `--s4` 1 · `--s5` 1.5 rem, so spacing grows with the screen and with *Large*; the classes `.row`, `.col`, `gap-1`, `gap-3` and `gap-4` use them as on the play screen. The page has a gutter of 1.0625 rem at each side.
- **Square corners** everywhere (`--radius` 0), except seat dots and status dots (round).
- **Lines:** 1 px hairlines (`--frame`) between sections and rows, solid, never dashed. Field underlines and checkbox outlines use `--control` (≥ 3:1).
- **Depth:** the page is white; bars (top bar, wayfinder, status bar) and callouts sit on paper (`--sunken`). Only things that float (popups, the Display panel, toasts) have a shadow and an ink frame.

**Play screen:**

- **8 px grid:** `--s1` 4 · `--s2` 8 · `--s3` 12 · `--s4` 16 · `--s5` 24. No other gaps. `.row` and `.col` space their children by `--s2`; the classes `gap-1`, `gap-3` and `gap-4` choose another step (no inline gap styles).
- **Corners:** `--radius` 2 px everywhere, except seat dots (round).
- **Lines:** solid 1 px frames (`--frame`) for panels and popups. Dashed 1 px lines separate rows and sub-sections. Control borders use `--control` (≥ 3:1).
- **Depth:** the page background (`--bg`) sits behind panels (`--panel`). Inputs, table headers and the status bar are sunken (`--sunken`). Only popups and toasts have a shadow.

## 5. Icons

**One concept, one icon**, always through `<Icon name="…"/>` (`apps/client/src/ui/Icon.tsx`). It renders both forms and the look shows one; a unit test checks that the table and the implementation match.

- **Harness: Allo's own glyphs** ([UI-RULES § 6](UI-RULES.md#6-glyphs-instead-of-icons)), set like the text around them (`GLYPHS` in `ui/icons.ts`). Allo has a glyph for only some concepts (the table's middle column); every other icon is left out there, and its word carries the meaning, as in the design log. Section titles and setup steps are words alone. **State glyphs** (`●` `○`) mark a state in a status tag and are never shown on a button. The map's own zoom controls keep their line icons in both looks.
- **Play screen: Iconoir**, stroke 1.5, colour `currentColor`, so icons take the colour of their text. **Sizes:** 16 px inline and in normal buttons, 20 px in large buttons and popup titles, 24 px for display use. No other sizes.
- **Icon plus text** by default. Icon-only buttons are allowed only in tight toolbars (map zoom, close ✕, replay ← →). They must have a `title`, which becomes both the `aria-label` and the styled tooltip.
- Destructive and warning actions always show a sign, so meaning never depends on colour alone: `−` (added by the style to every red button without a glyph) or `⚠` in the harness, their icon (`warning`, `erase`, `stop`, `withdraw`) on the play screen.

<!-- BEGIN GENERATED: aesthetic-icons -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Name (`<Icon name>`) | Glyph (harness) | Iconoir icon (play screen) | Used for |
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
| `labels` | — | `Label` | K/P labels; which seat holds which power (setup step 09, Edit powers) |
| `randomise` | — | `DiceFive` | Random draw (a pairing drawn with a logged seed) |
| `connected` | `●` | `Wifi` | Connected |
| `disconnected` | `○` | `WifiOff` | Disconnected |
| `idle` | `○` | `Hourglass` | Idle / waiting |
| `hidden` | `○` | `EyeClosed` | Tab hidden / not visible |
| `propose` | — | `MapPin` | Propose a use (shown to everyone, changes nothing) |
| `decide` | — | `DoubleCheck` | Plan a use of your own power (Plan here, Change, Plan this; your uses this round) |
| `revoke` | `↺` | `Undo` | Withdraw a proposal |
| `farm` | — | `Farm` | Farm land on the map |
| `nature` | — | `PineTree` | Nature on the map |
| `water` | — | `Droplet` | Water: one droplet per level on the map |
| `wetter` | — | `Rain` | Weather: wetter this round (+1) |
| `drier` | — | `SunLight` | Weather: drier this round (−1) |
| `rolePa` | — | `SeaWaves` | Power Pa (water board): province rules |
| `rolePb` | — | `OilIndustry` | Power Pb (water company): wells (a pump) |
| `rolePc` | — | `Leaf` | Power Pc (nature fund): buying parcels |
| `rolePd` | — | `Megaphone` | Power Pd (farm advisory): campaigns |
| `unknown` | — | `QuestionMark` | Not known yet: what another player will do |
| `health` | — | `Heart` | System health: the shared score |
| `score` | — | `Trophy` | A private score |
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
| `themeLight` | — | `SunLight` | Switch to the light theme |
| `themeDark` | — | `HalfMoon` | Switch to the dark theme |
| `themeContrast` | — | `Brightness` | Switch to the high-contrast theme |
| `display` | — | `Accessibility` | Display settings: colours, font, text size, animations |
| `font` | — | `Text` | Font choice |
| `textSize` | — | `TextArrowsUpDown` | Text size |
| `animations` | — | `Sparks` | Toggle animations (screen switches, popups, connect/disconnect) |

<!-- END GENERATED: aesthetic-icons -->

## 6. Sections, panels and controls

**Harness: sections.** Every content block is still a `Panel`, drawn as a section: a **sentence-case title over a hairline** (no box), optional actions at the right of the title, then its content.

- **One level of nesting at most.** A panel inside a popup or a section uses `nested`: a small UPPERCASE label over a hairline.
- Sections are arranged in a grid with wide gaps. On LIVE a main section and its companion sit side by side in `split-3-2` (three fifths and two fifths of the width). Order them by **importance and order of use**: the next action first, then state (seats), then monitoring (maps), then logs.
- Participant screens are a centred column on the white page; the waiting screen's client number is the heavy, round display size.
- Empty sections say why they are empty and what to do (e.g. "No clients yet. Open the player URL on each PC.").

**Play screen: panels.** Every content block is a `Panel`: a 1 px frame with an **UPPERCASE title inset into the top border** (`─ SEATS`), an optional icon, and optional actions inset at the top right; one level of nesting at most (`nested`).

### 6.1 Controls

**Harness: one look per kind of control** (the design log's), set by `Button`'s `variant` (in detail, with sizes, states, order and dropdowns: [UI-RULES § 7–8](UI-RULES.md#7-buttons)):

| Kind | Looks like | Does | `variant` |
| --- | --- | --- | --- |
| **Quiet** | `[ Label ]`: the brackets open up on hover | Moves, shows or closes; **never changes data**: Back, Cancel, Close, Done, Refresh, Replay, Key sheet, Cards, Display | `quiet` (`ghost` looks the same) |
| **Action** | a ruled ink box that fills on hover | Changes something: Pause, End round now, Export, Broadcast, Edit labels | `secondary` (the default) |
| **Add** | a teal ruled box with `+` | Puts something in: Fake player, Add note | `add` |
| **Delete** | a red ruled box with `−`, **last in its row, asks first** | Takes something out or ends it: Withdraw, Delete, Erase, End game early, Discard session | `danger` (`danger-solid` filled, in destructive confirmations) |
| **Primary** | the action box, filled in ink | The view's one most likely next action: Next, Create session, Start round, I agree | `primary` (`live`: filled green) |

- **Dropdowns** read `VALUE ⌄`: a `select` with a line under it. The browser's own list stays, so keyboard and screen-reader behaviour are standard.
- **Fields** are typed in place: a line under each (`--control`), ink and thicker while focused. Multi-line fields are a hairline box.
- **Checkboxes** are `□` → `■ ✓` and **radios** `○` → `●`, drawn like the design tree's open and closed points. Forced-colours mode gets the browser's own boxes back.
- **Segmented choices** (the display settings) read like tabs: the chosen one in ink and underlined.
- **Keys** show in a small hairline box (`kbd`), on the button they trigger or in its tooltip.

**Play screen:** buttons read `[ LABEL ]`, statuses read `[ONLINE]`, and progress shows as `▰▰▱▱▱ 2/5`. `primary` is filled blue, `danger` red, `quiet` and `add` look like a normal button.

## 7. Popups, confirmations and toasts

**Use a popup for:**

1. short multi-step flows that interrupt the work (wrap-up)
2. confirming destructive or irreversible actions
3. state changes that block the screen for players (paused, round break, end)
4. help

Use a panel, not a popup, for anything that should stay visible while working. **Long step-by-step flows (session setup) are an accordion of collapsible sections, not popups** (§ 8).

**Structure** (`Popup`):

- **Title bar:** icon, title (sentence case in the harness, UPPERCASE on the play screen), `STEP nn/NN` in multi-step flows, and ✕.
- **Stepper strip** in multi-step flows.
- **Body**, which scrolls.
- **Footer:** secondary actions on the **left** (Back, Cancel: quiet in the harness), the primary action on the **right**. Key hints go on the buttons (`Enter`, `Esc`).
- **Harness:** a white card framed in ink, with a soft shadow, over the page veiled in white. **Play screen:** a boxed panel with a sunken title bar and footer.

**Behaviour:**

- **Only one popup at a time.** Never stack popups. A confirmation replaces any open popup for its duration.
- Focus moves into the popup and is trapped there. It returns to where it was afterwards.
- **Enter** runs the primary action, except in destructive popups.
- **Esc** closes the popup. Esc never confirms anything; use **Back** to go to the previous step.
- Global single-key shortcuts are paused while a popup is open.

**Confirmations** (`useConfirm()`):

- Needed for: end round, end game, abort, withdraw a seat, close session, withdraw a proposal, unlock a seat, disabling consent. On the player's screen, **Lock in** asks first too: a popup lists the uses, because locking in is final for the round.
- **Irreversible** actions (erasure) also require **typing** the participant code.
- Destructive confirmations use the danger tone and a `danger-solid` confirm button. Enter does nothing there, so the user must click or tab to the button.

**Hover helpers** (`<Button tip="…">`, one global tooltip layer in `ui/Tooltip.tsx`):

- They say what a button does and what it touches (e.g. "Write a pseudonymised export … with participant codes"). Every button whose effect is not obvious from its label has one; so do map cells (id, land, level, lost or bought, weather, the viewer's layers), health bars, timeline marks and label swatches.
- On a `Button`, `tip` falls back to `title`. Raw elements use `data-tip`; avoid the native `title` attribute, which shows a second, unstyled tooltip.
- They appear on hover after 350 ms and immediately on keyboard focus. Screen readers get the same text as the button's description.
- They are never the only place for information that is needed to act safely; confirmations say it again.
- **Harness:** a small ink box with white text. **Play screen:** a sunken box.

**Toasts:**

- One at a time, for the result of an action. Never use them for information the user must act on; that goes in a panel or popup.
- They auto-dismiss after 3 s (errors after 6 s).
- **Harness:** bottom left, a small ink box led by a glyph: `✓` ok, `⚠` warning, `✗` failed (on red), `→` information. **Play screen:** bottom right, prefixed `[ OK ]`, `[WARN]`, `[FAIL]` or `[INFO]`.

## 8. Order of events and wayfinding

- **Facilitator tabs, in order of use:** `Setup | Live`, `Replay`, `Database` (keys `1`–`3`, named in each tab's tooltip).
  - The first tab is **one tab with two faces**. It reads **Setup** until "Start onboarding", then flips to **Live**.
  - A green **`● LIVE S-…`** indicator in the top bar shows that a session is running; clicking it always leads back to it.
  - **Harness top bar:** a paper strip, *Who Knows, Who Acts? Facilitator* at the left and the tabs at the right, in title size; the current tab is in ink and underlined.
- **Setup:** eleven steps as a **vertical accordion** of collapsible sections (`01 Scenario`, `02 Rounds`, `03 Who plays`, … `11 Start`). Exactly one step, the current one, is expanded, with Back and Next/Create/Start in its footer. *Next* collapses it into a one-line summary and expands the next step below.
  - The heads are the stepper: glyph, number, title and the step's own one-line summary, so the whole setup can be read at a glance. There is no separate review table: the create step relies on these summaries.
  - Finished steps can be reopened by clicking their head. Steps 01–07 lock (■) once the session is created.
  - A **wayfinder**, a paper strip under the top bar, stays pinned while you scroll. It shows `▶ Step nn/11 · Title`, the hint `01–07 configure · 08–11 prepare the room`, the keys, and a strip of all eleven steps (`✓ 01 Scenario`, `▶ 03 Who plays`, `· 04 Seats`, …), each over a rule: done steps over a grey rule, the current one in ink, upcoming ones over a hairline. Click a finished step to reopen it. Steps scrolled into view stop below the wayfinder.
  - The two commit points, **07 Create session** and **11 Start onboarding**, have their own colour (`--review`, § 2.2).
  - `Enter` in a step moves to the next one; `N` jumps to the current step. The draft survives reloads.
- **Live:** a lifecycle stepper with one step per round, `Onboarding → Practice → S1 R1 → … → S2 R3 → Wrap-up`, plus a **Next** section with the single next action and its key (`N`).
- **Players:** a stepper `Consent → About you → Briefing → Ready` during onboarding (`… → Briefing → Mic check & calibration → Ready` in audio sessions), and the round track during the game (§ 12): the stage and round with a pip per round, the steps of the round with the current one highlighted, and the timer. A popup at the start of each stage names the new map, the player's role and their new layer; between rounds a round summary popup says what happened and that the facilitator starts the next round, and the board shows each cell's change.
  - The **consent** screen uses the same accordion pattern (and the same `acc-step` styles) as the setup, under the study and contact details: one numbered sub-section per `## ` section of the information letter, exactly one open, each with the one statement that confirms it in its footer. Glyphs `▶` open · `✓` confirmed · `·` not reached; an optional section has an `OPTIONAL` tag and a **Continue without** button. Ticking the statement collapses the section and opens the next; finished sections can be reopened by their head. The primary button (**I agree — continue**) is enabled only when every section was gone through and every required box is ticked.
- **Stepper glyphs:** `✓` done · `▶` current · `·` upcoming · `■` locked · `–` skipped (a step a simulated session does not need: 05 onboarding and 10 key sheet; shown muted, not green, with a dotted rule in the wayfinder). In the harness, steps are joined by a hairline, and the current one is in ink and underlined.
- **Simulated sessions** are marked, never coloured: a neutral **Simulation** tag in the top bar, the setup wayfinder and the Live session section, and an *agent* tag wherever a seat is played by an agent. No accent colour is reserved for them (§ 2.2), so green still only means "running / OK".
- **Fake players** (test clients in a real session) are marked the same way: a neutral **Fake** tag on their seat, in the mirrors and the bind step, **Fake players ×N** in the top bar, and `fake ×N` on the session in Database.
- **Sub-tabs** inside a page (Database: *Participants* | *Simulations*) use the same `tab` style as the top bar, in a `subtabs` row under it.

### 8.1 Audio indicators

When a session records audio, each participant's microphone is recorded from the mic check until the game is complete. Players have **no mute**: the facilitator can pause recording for everyone. So the recording state must always be visible, to the player and to the facilitator, and must never look like an error. Components: `RecTag`, `LevelMeter` and `RecordingBanner` in `ui/audio.tsx`; their states and maths are in `ui/audioMeta.ts` (unit-tested).

**Recording states** (`RecTag`, `compact` for table cells; its hover helper always gives the full meaning). In the harness the tag is its glyph and a small label (`● REC`, `○ PAUSED`, `⚠ NO SIGNAL`); on the play screen it is the icon and a bracketed label (`[REC]`):

| State | Tag (compact) | Tone | Icon (glyph in the harness) |
| --- | --- | --- | --- |
| Recording | `REC` | `--live` | `microphone` (`●`) |
| Paused by the facilitator (for everyone) | `PAUSED` | `--warn` | `microphoneOff` (`○`) |
| No signal: silent for a long time, or the device disappeared | `NO SIGNAL` (`NO SIG`) | `--warn` | `microphoneWarning` (`⚠`) |
| Asking for permission | `ASKING…` | `--warn` | `idle` (`○`) |
| Permission denied | `MIC DENIED` (`DENIED`) | `--danger` | `microphoneWarning` (`⚠`) |
| Error (microphone or recorder failed) | `MIC ERROR` (`ERROR`) | `--danger` | `microphoneWarning` (`⚠`) |
| Not recording: audio off, fake or simulated player | `NOT RECORDING` (`OFF`) | neutral | `microphoneOff` (`○`) |
| Mic skipped by the facilitator | `MIC SKIPPED` (`SKIPPED`) | neutral | `microphoneOff` (`○`) |

- **Recording is not red.** `--danger` means destructive actions and errors (§ 2.2), and recording is neither: it is the normal, running state, so it uses `--live`. A red REC dot would tell participants that something is wrong, and would make real errors (`MIC DENIED`, `MIC ERROR`) harder to spot.
- Only *recording* uses the `microphone` icon (the filled `●`); every other state uses a crossed-out or warning microphone (`○`, `⚠`, or the hourglass while asking), so the state never depends on colour alone.
- **Static.** No pulsing or blinking REC dot, and no flicker when the state changes (§ 9).

**Level meter** (`LevelMeter`): `▮▮▮▮▮▮▮▯▯▯▯▯ −24 dB`, 12 cells over −60…0 dBFS (8 cells when `compact`), filled and hollow like `AsciiProgress` (thin cells in the harness). The cells are drawn in CSS in the shape of ▮ / ▯, sized in `em`: none of the bundled fonts has these glyphs, and the fallback glyphs differ by system and font (they are tiny in OpenDyslexic), so the meter looks and measures the same in every font and text size.

- Neutral (text ink) normally. **Warn** when too quiet (below −50 dBFS), with `TOO QUIET`, or clipping (a peak at or above −1 dBFS), with `CLIPPING`. Compact meters show no hint tag; their hover helper says what the warn colour means. **Never red**: a level is not an error.
- Where silence is normal (the facilitator's seats, while others talk), switch the quiet warning off (`quietDb={null}`); a seat that stays silent for a long time is shown by `NO SIGNAL` instead.
- A bright hollow cell above the level is the recent peak. No level yet reads `— dB`.
- **Instant.** The meter redraws on every level update, with no CSS transition, easing or animation (§ 9). The dB number has a fixed width and the hint tag has its room reserved, so nothing shifts while the level changes.
- It is a `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and an `aria-label`; the hint is in `aria-valuetext`.

**Where they appear:**

| Where | What |
| --- | --- |
| Player onboarding after the mic check (calibration, ready) | `RecordingBanner`: a slim, non-dismissable line on top, e.g. `● REC Your microphone is being recorded` or `○ PAUSED Recording paused by the facilitator` |
| Player game | A `RecTag` in the round track, always visible, and a `RecordingBanner` **only when the microphone needs the participant** (permission denied, error, a browser that waits for a click, or no signal), with fix steps and a **Try again** or **Resume recording** button. There is no permanent banner in the game: a green tag is enough while all is well, and the map keeps its room. |
| Player mic check | The mic check screen shows its own state: a `RecTag` once the mic is open, a `LevelMeter`, the phrase and the progress. Part 2 (*I'm ready for the calibration*) and the calibration screen show a `LevelMeter`, the latter during the player's own turn |
| Facilitator Live seats | `RecTag compact` and `LevelMeter compact quietDb={null}` per seat in the Mic column; `upload` (`↑` in the harness) for an upload backlog; `voice` for calibration turns |
| Facilitator status bar, calibration card and wrap-up | `mics 3/4` with a warning microphone when fewer seats record, `Recording paused` in the warn tone, the calibration card's verdicts as neutral or warn tags (never red), and the wrap-up audio check as callouts |
| Facilitator Database | The audio column and the per-seat audio popup: the same tags and icons (e.g. `MIC SKIPPED` for a seat with no audio), never a red tone for audio that was simply not recorded |

## 9. Motion and animations

**Harness: roundness, and things that fade in** (`log.css`; in detail: [UI-RULES § 14](UI-RULES.md#14-motion-and-animation), scrolling in [§ 13](UI-RULES.md#13-scrolling)). There are no CRT effects in the harness look.

| Motion | Where | Duration |
| --- | --- | --- |
| Roundness: the letters round off (`ROND` 30 → 100) | Hovered or current buttons, tabs, steps and options; never shifts the layout | 350 ms |
| Brackets open up | Hovering a quiet `[ control ]` | 250 ms |
| Fade and rise (6 px) | Changing tabs or screens; a popup opening (fade out when it closes); an accordion step opening; the connection coming back | 300 / 250 / 130 / 250 ms |
| Underline draws in | The current tab or display option | 500 ms |
| Connection lost | The whole screen greys out and stays so, without a flicker | instant |

**Play screen: CRT animations.** There are **no static CRT effects** (no scanlines, no glow or bloom). The CRT character lives only in **animations**, all in `apps/client/src/ui/crt.css` and gated by the *Animations* switch (`data-crt="on"` on `<html>`).

| Animation | Where | Duration |
| --- | --- | --- |
| Screen switch (short vertical roll + brightness blip) | Changing to the play screen and back | 200 ms |
| Power-on / power-off (picture opens from / collapses into a line) | Popups opening / closing | 180 / 130 ms |
| Typed-in title | Popup titles | 320 ms |
| Signal lost (flicker, then dimmed) | Whole screen when the server connection drops | 420 ms, then stays dimmed |
| Signal back (power-on) | Whole screen when the connection returns | 260 ms |
| Status flicker | `[ONLINE]` / `[OFFLINE]` tags whenever a connection state changes | 320 ms |

Ordinary UI motion on the play screen: an accordion step fades in when it expands (160 ms).

**Rules:**

- **Never animate data.** Maps, highlights, health bars, quotas, tables, timers and microphone level meters update instantly, especially during a round. Only chrome animates.
- Nothing loops: no blinking cursors, pulsing dots (including a REC dot) or flicker except the one-off state changes above. The play screen's block cursor `█` is static; the harness has none.
- **`prefers-reduced-motion: reduce` switches off every animation and transition**, in both looks.
- Otherwise animations are a display setting of each screen (§ 2.1): the facilitator toggles them with `A` or the Display popup, each player in their Display panel. With animations off, nothing moves in the harness, not even the roundness. They are not recorded.
- Roundness exists only in Allo. With OpenDyslexic or the system font, hover still changes the colour (or fills the box), so no state depends on roundness alone.

## 10. Keyboard

TUI-style single keys, in both looks. They are ignored while typing in a field, while a popup is open, and when a modifier key is held. `?` shows the full list in the facilitator.

| Key | Facilitator | Player |
| --- | --- | --- |
| `1` `2` `3` | Setup/Live, Replay, Database | — |
| `N` | Do the Next action (setup: jump to the current step) | — |
| `P` | Pause / resume the round | **Propose for …** in an open cell card |
| `D` | Display settings popup | **Plan here** in an open cell card |
| `T` / `F` / `S` / `A` | Next colour theme / next font / text size Small ↔ Large / animations on/off | — (Display button) |
| `?` | Shortcut help | — |
| `Enter` / `Esc` | Primary action (setup: next step) / close a popup | Confirm the drafted use / go back from it (`Esc` again closes the cell card; it also closes a popup) |

## 11. Checklist for new UI

- [ ] Uses only semantic tokens (`var(--…)`): no hex values or Catppuccin names in components.
- [ ] Every colour use matches its reserved meaning (§ 2.2). New pairs are added to `CONTRAST_PAIRS` (or `LOG_CONTRAST_PAIRS`), and the tests pass.
- [ ] Text uses the type-scale tokens (§ 3), no fixed pixel sizes and no named fonts. In the harness: sentence case, UPPERCASE only for small labels; on the play screen: UPPERCASE only for structure.
- [ ] Spacing on the look's steps (`--s1…5`); the look's corners.
- [ ] Icons only via `<Icon name>`. Any new concept is added to `ICON_TABLE` **and** `ICONS`, and to `GLYPHS` if Allo has a fitting glyph.
- [ ] The content sits in a `Panel` with a title; one primary action per view.
- [ ] Each button has the right kind (§ 6.1): `quiet` if it only moves, shows or closes, `add` if it puts something in, `danger` if it takes something out (and asks first).
- [ ] Long step-by-step flow → accordion (§ 8); short interrupting flow → `Popup` with stepper and `STEP nn/NN`. Destructive → `useConfirm({ danger: true })`. Irreversible → `requireText`.
- [ ] Order of events visible: where am I, what is next?
- [ ] Works in both looks where the component appears, in all three themes; in the standard font, OpenDyslexic **and** the system font; at Small **and** Large text; with animations on **and** off, and with reduced motion.
- [ ] Keyboard reachable; focus visible (`--focus`); icon-only buttons have a `title`.
- [ ] Buttons whose effect isn't obvious from the label (exports, printables, deletions, game actions) get a hover/focus helper: `<Button tip="…">`.
- [ ] Anything about a power or a layer uses its colour through `LabelTag` / `ActSwatch` / `kColour` (proposal = hatched; on the map planned = dashed and locked in = solid outline; in swatches and the timeline locked in = filled), never a new colour.
- [ ] Anything new on the map carries a letter, glyph, number or line style as well as its colour, and its hover text says it in words (§ 2.2). Land and water tokens stay on the map, its legend and the **Cell** panel.
- [ ] Anything about microphone recording uses `RecTag` / `LevelMeter` / `RecordingBanner` (§ 8.1): recording is live, never red; meters are instant, nothing pulses.
- [ ] Harness screens also follow the checklist in [UI-RULES § 18](UI-RULES.md#18-checklist-for-new-ui).
- [ ] Run `npm run docs:generate` if tokens or icons changed.
- [ ] On the player's game screen: follows § 12 (cards, the next-round sum, role badges), and still reads in a `plain` skin.

## 12. The game screen: a table

The player's game screen (`player/Game.tsx`, `player/game/`) is the one place that looks like a board game instead of a terminal: the map is the table top, and it should be possible to see what is going on for every player just by looking at it. Everything else (onboarding, the facilitator, popups outside the game) keeps the terminal look.

```mermaid
flowchart TB
  T["Round track: part · round pips · steps of the round · timer"]
  subgraph M[" "]
    direction LR
    L["Left: shared health (3 bars, the lowest marked) · around the table (the other roles, their status and proposals)"]
    B["Board: the map; a clicked cell's card opens on it"]
    R["Right: role card (power, what you know, whom it helps) · your uses · Lock in · proposed for you"]
  end
  T --> M
```

- **Look.** Rounded cards (14 px corners) with a soft shadow, sentence-case titles, rounded buttons without brackets, big numbers for what matters most (system health, the timer, the cell id). Colours still come only from the tokens, and font and text size still follow the participant's display settings (the dyslexia font drops capitals as everywhere else).
- **Round track.** The part and round (with one pip per round), the steps of a round as pills (*Weather* → *Talk & propose* → *Plan your uses n/2* → *Lock in* → *Results*; the current one filled in `--primary`, the ongoing one outlined, done ones ticked), and the time left, large, in `--danger` under a minute.
- **Shared health first.** System health written large with what it means right now ("below the collapse line: if a setup ends like this, everyone loses it"), then the three bars as real bars with the collapse line drawn across them and the lowest one flagged. The player's private score sits under it, marked as theirs.
- **Role badges.** Each role is shown as its power's colour with its icon (themed skins: waves, pump, leaf, megaphone) or letter (`plain` skin). Every player, proposal and use on the screen carries the badge of its role.
- **The cell card.** Clicking a cell opens a card on the board, on the half away from the cell. It writes the sum a player makes for next round as badges: `level now + weather + rule (standing, or your new one) + your plan ± others (the roles that could still change it) = heading for`, then what the player's layer says about the cell, then the two actions: **Plan here** (a use of their power) and **Propose for …** (a use of the role their layer fits). Choosing one shows the use's options (which use, rule, line, advice, the second cell of a parcel) as toggles, and the board's forecast already includes the draft. Uses are only ever started from the board; a planned use's **Change** reopens its card.
- **Skins.** A skin with `mapIcons: "plain"` (the abstract skin) draws letters and shapes instead of the farm, tree, droplet, rain, sun and role icons, so the reference version carries no theme.

