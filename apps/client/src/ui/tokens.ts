/* ═══════════════════════════════════════════════════════════════════════════
 * DESIGN TOKENS — the single source of truth for colour (docs/UI-RULES.md § 3).
 *
 * One palette, the design log's (design-log/assets/changelog.css): a white
 * page, near-black ink, hairlines, warm paper for bars and highlights, and its
 * flat colours, each keeping one meaning. Components use ONLY these tokens, as
 * CSS variables (`var(--text)`), never a hex value. The token tables in
 * docs/UI-RULES.md are generated from TOKEN_DOCS and CONTRAST_PAIRS, and
 * apps/client/test/tokens.test.ts checks WCAG contrast for every pair.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Mix two colours (t = share of b). */
export function mix(a: string, b: string, t: number): string {
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(
        Number.parseInt(a.slice(i, i + 2), 16) * (1 - t) + Number.parseInt(b.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** The design log's flat colours (made for lines on white; as text most are below WCAG AA). */
export const PALETTE = {
  violet: "#8a3ffc",
  green: "#2fb800",
  cyan: "#00a3d6",
  orange: "#ff6a00",
  add: "#00a67e",
  del: "#e0242b",
} as const;
type Hue = keyof typeof PALETTE;

/** The page: white, near-black ink, warm paper (design log --bg, --ink, --ink-2, --faint, --fill). */
const PAGE = {
  bg: "#ffffff",
  panel: "#ffffff",
  sunken: "#f8f7f4",
  hover: "#f1efea",
  frame: mix("#ffffff", "#171717", 0.09),
  control: "#858585",
  text: "#171717",
  muted: "#4d4d4d",
  faint: "#858585",
  "on-accent": "#ffffff",
};

/**
 * KNOWLEDGE-TYPE COLOURS (Ka–Kd; power types Pa–Pd share the colour of the same letter). A
 * categorical palette validated on the panel with the dataviz checks: all four pairs (they can
 * meet on one cell) stay apart under protanopia and deuteranopia (ΔE ≥ 7 OKLab ×100; position and
 * labels are the secondary encoding) and under normal vision (ΔE ≥ 15), and each reaches ≥ 3:1 on
 * the panel. On the land tints the orange falls to about 2:1, so a mark in these colours on a tile
 * (a point square) is drawn with a black outline (≥ 3.3:1 for each).
 */
export const KNOWLEDGE_COLOURS = {
  a: { hue: "blue", value: "#1d61e9" },
  b: { hue: "red", value: "#c20a0a" },
  c: { hue: "green", value: "#246b53" },
  d: { hue: "orange", value: "#e07000" },
} as const;
const KNOWLEDGE_LETTERS = ["a", "b", "c", "d"] as const;

/**
 * The board: land tints (wheat and green, also apart in lightness, since a tile carries no land icon),
 * the water's droplets, the tiles' outline and the weather forecast's badges (rain dark, sun light).
 */
const BOARD = {
  "land-farm": "#efdcb4",
  "land-nature": "#bfd8af",
  "water-drop": "#0373a0",
  "map-stroke": "#a7a296",
  "weather-wet": "#0373a0",
  "weather-wet-on": "#ffffff",
  "weather-dry": "#f2c94c",
  "weather-dry-ring": "#8f6b00",
};

/** `hex` darkened by the smallest step of 0.05 that reaches `min` on every background. */
function reach(hex: string, backgrounds: string[], min: number): string {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const c = mix(hex, "#000000", t);
    if (backgrounds.every((b) => contrast(c, b) >= min)) return c;
  }
  return "#000000";
}

/** The darker or lighter ink, whichever contrasts more with `fill`. */
function inkOn(fill: string): string {
  return contrast(PAGE.text, fill) >= contrast(PAGE["on-accent"], fill) ? PAGE.text : PAGE["on-accent"];
}

const reviewBg = mix(PAGE.panel, PALETTE.violet, 0.06);
const role = (hue: Hue, min: number, extra: string[] = []) =>
  reach(PALETTE[hue], [PAGE.panel, PAGE.sunken, ...extra], min);

/** Every token, by name (without the leading --). */
export const TOKENS: Record<string, string> = {
  ...PAGE,
  primary: PAGE.text,
  focus: PAGE.text,
  live: role("green", 4.5),
  warn: role("orange", 4.5),
  danger: role("del", 4.5),
  add: role("add", 4.5),
  review: role("violet", 4.5, [reviewBg]),
  "review-bg": reviewBg,
  "seat-1": role("orange", 3),
  "seat-2": role("cyan", 3),
  "seat-3": role("green", 3),
  "seat-4": role("violet", 3),
  ...BOARD,
  ...Object.fromEntries(
    KNOWLEDGE_LETTERS.flatMap((l) => [
      [`k-${l}`, KNOWLEDGE_COLOURS[l].value],
      [`k-${l}-on`, inkOn(KNOWLEDGE_COLOURS[l].value)],
    ]),
  ),
};

/** What each token is for, and where its value comes from (docs/UI-RULES.md § 3). */
const ROLE: Record<string, [role: string, source: string]> = {
  bg: ["Page background", "white"],
  panel: ["Popups, menus and the page itself", "white"],
  sunken: ["Paper: bars, callouts, table hover, the board's tray", "design log --fill"],
  hover: ["Hovered item on paper", "paper, one step darker"],
  frame: ["Hairlines: section rules, row dividers", "ink at 9 %"],
  control: ["Field underlines, checkbox and input outlines (≥ 3:1)", "grey"],
  text: ["Ink: body text, action boxes, the primary action", "design log --ink"],
  muted: ["Secondary text", "design log --ink-2"],
  faint: ["Labels, brackets of quiet controls, placeholders", "design log --faint"],
  "on-accent": ["Text on a filled box", "white"],
  primary: ["The one filled action box of a view; the current step", "= ink"],
  focus: ["Keyboard focus outline, the selected cell", "= ink"],
  live: ["Live, running, OK, connected, recording, locked in", "green"],
  warn: ["Needs attention: paused, waiting, no signal", "orange"],
  danger: ["Destructive actions (−) and errors; on the board a loss", "design log --del"],
  add: ["Actions that add something (+)", "design log --add"],
  review: ["The two setup commit points (07, 11)", "violet"],
  "review-bg": ["Tinted background of the commit points", "panel + 6 % violet"],
  "seat-1": ["Seat 1 identity colour", "orange"],
  "seat-2": ["Seat 2 identity colour", "cyan"],
  "seat-3": ["Seat 3 identity colour", "green"],
  "seat-4": ["Seat 4 identity colour", "violet"],
  "land-farm": ["Board: a farm cell (its tint alone; lighter than nature)", "wheat"],
  "land-nature": ["Board: a nature cell (its tint alone; darker than a farm)", "green"],
  "water-drop": ["Board: a filled water droplet, one per level", "sky, darkened"],
  "map-stroke": ["Board: outline and edge of each tile", "warm grey"],
  "weather-wet": ["Board: the rain forecast's round badge (+1)", "the droplets' blue"],
  "weather-wet-on": ["Board: the rain icon on its badge", "white"],
  "weather-dry": ["Board: the sun forecast's round badge (−1)", "sun yellow"],
  "weather-dry-ring": ["Board: the ring of the sun's badge", "sun yellow, darkened"],
};

export interface TokenDoc {
  token: string;
  role: string;
  value: string;
}

export const TOKEN_DOCS: TokenDoc[] = Object.keys(TOKENS)
  .filter((k) => !k.startsWith("k-"))
  .map((k) => ({
    token: `--${k}`,
    role: ROLE[k]?.[0] ?? k,
    value: `${TOKENS[k]} (${ROLE[k]?.[1] ?? ""})`,
  }));

export function themeCss(): string {
  return `:root{${Object.entries(TOKENS)
    .map(([k, v]) => `--${k}:${v};`)
    .join("")}color-scheme:light;}`;
}

/** Inject the token stylesheet once (called by each app's main.tsx). */
export function installThemeStyles() {
  if (typeof document === "undefined" || document.getElementById("wkwa-tokens")) return;
  const el = document.createElement("style");
  el.id = "wkwa-tokens";
  el.textContent = themeCss();
  document.head.prepend(el);
}

/* ─────────────────────────── contrast helpers (tests + docs) ─────────────────────────── */

export function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** Pairs that must meet WCAG AA: [foreground, background, minimum ratio]. */
export const CONTRAST_PAIRS: Array<[string, string, number]> = [
  ["text", "panel", 4.5],
  ["text", "sunken", 4.5],
  ["muted", "panel", 4.5],
  ["muted", "sunken", 4.5],
  ["live", "panel", 4.5],
  ["live", "sunken", 4.5],
  ["warn", "panel", 4.5],
  ["warn", "sunken", 4.5],
  ["danger", "panel", 4.5],
  ["danger", "sunken", 4.5],
  ["add", "panel", 4.5],
  ["add", "sunken", 4.5],
  // empty meter and progress cells, placeholders: graphics that show the scale (≥ 3:1)
  ["faint", "panel", 3],
  ["faint", "sunken", 3],
  ["control", "panel", 3],
  ["control", "sunken", 3],
  ["review", "panel", 4.5],
  ["review", "review-bg", 4.5],
  ["text", "review-bg", 4.5],
  ["muted", "review-bg", 4.5],
  ["on-accent", "primary", 4.5],
  ["on-accent", "live", 4.5],
  ["on-accent", "danger", 4.5],
  ["on-accent", "add", 4.5],
  ["on-accent", "review", 4.5],
  ["seat-1", "panel", 3],
  ["seat-2", "panel", 3],
  ["seat-3", "panel", 3],
  ["seat-4", "panel", 3],
  // the board: words and figures on the land, droplets and the tile's outline as graphics (≥ 3:1).
  // Every other mark sits on its own badge or chip (panel or a filled colour), not on the land.
  ["text", "land-farm", 4.5],
  ["text", "land-nature", 4.5],
  ["muted", "land-farm", 4.5],
  ["muted", "land-nature", 4.5],
  ["water-drop", "land-farm", 3],
  ["water-drop", "land-nature", 3],
  ["weather-wet", "land-farm", 3],
  ["weather-wet", "land-nature", 3],
  ["weather-dry-ring", "land-farm", 3],
  ["weather-dry-ring", "land-nature", 3],
  ["weather-wet-on", "weather-wet", 3],
  ["text", "weather-dry", 4.5],
  ...KNOWLEDGE_LETTERS.flatMap(
    (l): Array<[string, string, number]> => [
      [`k-${l}`, "panel", 3],
      [`k-${l}-on`, `k-${l}`, 4.5],
    ],
  ),
];
