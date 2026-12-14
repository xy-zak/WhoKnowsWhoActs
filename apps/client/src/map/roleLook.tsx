import {
  blockOf,
  type GameNumbers,
  type GroundType,
  type LayerId,
  type LayerView,
  LET_IN,
  MAX_LEVEL,
  type PLabel,
  PROVINCES,
  type Province,
  type ProvinceRule,
  roleOfUse,
  type Skin,
  targetOfUse,
  type Use,
  WEATHER_ROUNDS_TEXT,
} from "@wkwa/shared";
import type { ReactNode } from "react";
import { kColour, kOnColour } from "../ui";
import type { IconName } from "../ui/icons";
import { skinOr } from "./names";

/* ═══════════════════════════════════════════════════════════════════════════
 * HOW EACH ROLE LOOKS ON THE PLAY SCREEN — the client's side of the roles.
 *
 * What a power does and what a layer holds is defined once, in
 * packages/shared/src/game/roles/ (one file per role). This file holds only
 * how they look: the icon of each power, the tiles of each option in the
 * action pool (docs/UI-RULES.md § 20.3), the mark on a use's chip, the marks
 * of what a use shields this round (its guards), each knowledge layer's mark
 * inside its round badge on a tile and in the key, how a use tags a reached cell
 * it leaves as it was, and how each power scores (AR-72). A new role, or a new option, gets its look here; every name still
 * comes from the skin.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** The icon of each power (its role badge and the pieces of its uses). */
export const ROLE_ICON: Record<PLabel, IconName> = {
  Pa: "rolePa",
  Pb: "rolePb",
  Pc: "rolePc",
  Pd: "rolePd",
};

/**
 * Every use on the board is told by two things only: its power's COLOUR and the DIRECTION it
 * moves the water on a cell: up (▲, it raises), down (▼, it lowers), or hold (a bar: it changes no level,
 * a Shelter keeping the weather off). No icon of its own. `both` is the water board's two moves at
 * once, for a chip that stands for the power rather than one use (its rules, the key).
 */
export type Dir = "up" | "down" | "hold" | "both";

const dirOfChange = (n: number): Dir => (n > 0 ? "up" : n < 0 ? "down" : "hold");

/** The direction of each power's uses (from the numbers, so a changed sign changes the arrow). */
export const DIR_LOOK: Record<PLabel, (use: Use | null, n: GameNumbers) => Dir> = {
  Pa: (u, n) =>
    u?.power === "rule" ? (u.rule === "shelter" ? "hold" : dirOfChange(n.rule[u.rule])) : "both",
  Pb: (_u, n) => dirOfChange(-n.well.pump),
  Pc: (_u, n) => dirOfChange(n.protect),
  Pd: (_u, n) => dirOfChange(n.intensive),
};

/** The direction a use moves the water on the cells it reaches. */
export function dirOf(use: Use, n: GameNumbers = LET_IN): Dir {
  return DIR_LOOK[roleOfUse(use).p](use, n);
}

/** The water board's options, by rule: the direction of each. */
export const RULE_DIR: Record<ProvinceRule, Dir> = { drain: "down", wet: "up", shelter: "hold" };

/** The arrow of each direction, a glyph of Allo's own: ↑ raises, ↓ lowers, = holds, ↕ both. */
export const DIR_GLYPH: Record<Dir, string> = { up: "↑", down: "↓", hold: "=", both: "↕" };

/**
 * A use's piece: a square filled in its power's colour with a black arrow (DIR_GLYPH) for the way it
 * moves the water; (x, y) is its top left. `hollow`: a proposal, the square outlined in the colour;
 * `locked`: an ink outline; `forMe`: a proposal for the viewer, on a tint of the colour with a thick edge.
 */
export function UseSquare({
  dir,
  x,
  y,
  size,
  colour,
  hollow = false,
  locked = false,
  forMe = false,
}: {
  dir: Dir;
  x: number;
  y: number;
  size: number;
  colour: string;
  hollow?: boolean;
  locked?: boolean;
  forMe?: boolean;
}) {
  const sw = hollow ? (forMe ? size / 8 : size / 11) : locked ? size / 10 : 0;
  return (
    <g className={`map-use${hollow ? " hollow" : ""}${locked ? " locked" : ""}`} data-dir={dir}>
      <rect
        x={x + sw / 2}
        y={y + sw / 2}
        width={size - sw}
        height={size - sw}
        rx={size * 0.18}
        style={{
          fill: hollow
            ? forMe
              ? `color-mix(in srgb, ${colour} 22%, var(--panel))`
              : "var(--panel)"
            : colour,
          stroke: hollow ? colour : locked ? "var(--text)" : "none",
          strokeWidth: sw,
        }}
      />
      <text
        className="map-use-arrow"
        x={x + size / 2}
        y={y + size / 2}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontSize: size * 0.78, fill: hollow ? "var(--text)" : "#111" }}
      >
        {DIR_GLYPH[dir]}
      </text>
    </g>
  );
}

/** One value of an option, as a tile in the action pool. */
export interface OptionTile {
  /** The direction it moves the water (its tile and its pieces on the board). */
  dir: Dir;
  /** Its name (the tile's accessible name and its card's title). */
  name: string;
  /** What it does, on its card. */
  says: string;
  /** What it does in one short line (the role panel). */
  short: string;
}

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");

/** Each option of a role (roles/*.ts `options`), by key: its group's label and its tiles. */
export const OPTION_LOOK: Record<
  string,
  { label: string; tile: (value: string, skin: Skin, numbers: GameNumbers) => OptionTile }
> = {
  rule: {
    label: "Rule",
    tile: (v, skin, n) => {
      const r = v as ProvinceRule;
      return {
        dir: RULE_DIR[r],
        name: skin.rules[r],
        short:
          r === "shelter"
            ? "the weather skips a province (weather rounds only)"
            : `${sign(n.rule[r])} on the 9 cells of a province`,
        says:
          r === "shelter"
            ? `The weather skips the province you click at the end of this round. Only in a round with weather: setup rounds ${WEATHER_ROUNDS_TEXT.forecast}.`
            : `${sign(n.rule[r])} on the 9 cells of the province you click, this round only (not on a cell no use may ${r === "drain" ? "lower" : "raise"}).`,
      };
    },
  },
};

/** Where a use acts, in the skin's words: a province's name, else its cell or block (`C3`, `A1:B2`). */
export function targetText(skin: Skin | null, use: Use): string {
  const t = targetOfUse(use);
  return (PROVINCES as readonly string[]).includes(t) ? skinOr(skin).provinces[t as Province] : t;
}

/**
 * What a use shields this round (its role's `guards`), as a round badge in its power's colour with
 * the move it forbids struck through: ▼ struck, no use may lower the cell (protected); ▲ struck, no
 * use may raise it (farmed intensely). A Shelter's guard strikes through the weather instead.
 */
export const GUARD_LOOK = {
  noLower: { glyph: "▼", says: "no use may lower it this round" },
  noRaise: { glyph: "▲", says: "no use may raise it this round" },
} as const;
export type GuardKind = keyof typeof GUARD_LOOK;

/** A well site: a ring round a dot, in the layer's colour. */
export function SiteMark({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g className="map-site" style={{ stroke: colour }}>
      <circle cx={x} cy={y} r={8} />
      <circle cx={x} cy={y} r={3} style={{ fill: colour }} />
    </g>
  );
}

/**
 * Letter of a ground type on the map: the first letter of the last word of its name in the skin,
 * so "Peat" gives P and "Type P" gives P (the letters stay distinct in both skins).
 */
export const groundLetter = (skin: Skin | null | undefined, ground: GroundType): string =>
  (skinOr(skin).ground[ground].trim().split(/\s+/).pop() ?? "").charAt(0).toUpperCase();

/** Mark positions 0, 1, 2 (habitat and yield go up to 3). */
const POINTS = [0, 1, 2] as const;
/** x offsets of n small marks centred in a round badge. */
const spread = (n: number, step: number) => POINTS.slice(0, n).map((i) => (i - (n - 1) / 2) * step);

type ViewOf<L extends LayerId> = Extract<LayerView, { layer: L }>;

/** Where a layer's mark goes on a tile: the centre of its round badge (MapView draws the ring, in the layer's colour). */
export interface MarkAt {
  id: string;
  cx: number;
  cy: number;
  colour: string;
  skin: Skin | null;
  /** The public state of the cell (a crop yield is marked on farms only). */
  land: "farm" | "nature" | null;
}

/** Each knowledge layer's look: what is inside its round badge on a tile (null: no badge there) and its swatch in the key. */
export const LAYER_LOOK: {
  [L in LayerId]: {
    mark: (view: ViewOf<L>, at: MarkAt) => ReactNode | null;
    key: (view: ViewOf<L>, skin: Skin | null, colour: string) => ReactNode;
    /** A note after the layer's name in the key. */
    note?: string;
    /** Where a player who knows it sees it on the board, in words (a role's rules, Rules.tsx). */
    says: (skin: Skin | null, n: GameNumbers) => string;
    /**
     * The play tile's gauge: the levels at which the cell earns the power this layer fits its points
     * (bracketed in the layer's colour), or null: none to aim for (a well pumps any level).
     */
    target: (
      view: ViewOf<L>,
      at: Pick<MarkAt, "id" | "land">,
      n: GameNumbers,
    ) => { min: number; max: number } | null;
    /**
     * The play tile's point squares at rest: what the cell is worth to that power, one square per
     * point (0: none). A use under the pointer shows what it earns on each cell instead (cellPointsWith).
     */
    worth: (view: ViewOf<L>, at: Pick<MarkAt, "id" | "land">, n: GameNumbers) => number;
  };
} = {
  // ground type: its letter and its ideal level (P4: peat, ideal 4)
  ground: {
    mark: (v, at) => {
      const g = v.ground[at.id];
      if (!g) return null;
      return (
        <text
          className="map-layer pair"
          x={at.cx}
          y={at.cy + 4}
          textAnchor="middle"
          style={{ fill: at.colour }}
        >
          {groundLetter(at.skin, g)}
          {v.ideals[g]}
        </text>
      );
    },
    key: (v, skin) =>
      (["peat", "clay", "sand"] as const).map((g) => `${groundLetter(skin, g)}${v.ideals[g]}`).join(" "),
    note: " (the letter and its ideal level)",
    target: (v, at) => {
      const g = v.ground[at.id];
      return g ? { min: v.ideals[g], max: v.ideals[g] } : null;
    },
    // what a province earns depends on the rule: shown only while one is under the pointer
    worth: () => 0,
    says: (skin, n) => {
      const g = skinOr(skin).ground.peat;
      return `the bracket on each tile's level gauge marks its ground type's ideal level (${g}: ${n.groundIdeal.peat}, ${skinOr(skin).ground.clay}: ${n.groundIdeal.clay}, ${skinOr(skin).ground.sand}: ${n.groundIdeal.sand}). Point at a province: each of its cells shows the squares it would earn`;
    },
  },
  // a well site: a dot in the ring
  sites: {
    mark: (v, at) =>
      v.sites.includes(at.id) ? <circle cx={at.cx} cy={at.cy} r={4} style={{ fill: at.colour }} /> : null,
    key: (_v, _skin, colour) => (
      <Swatch>
        <SiteMark x={10} y={10} colour={colour} />
      </Swatch>
    ),
    says: (skin, n) =>
      `each ${skinOr(skin).terms.wellSite} shows ${n.well.yieldAtSite} squares: a ${skinOr(skin).terms.well} there pumps only its own cell. Point at a cell: each cell the ${skinOr(skin).terms.well} would pump shows the squares it would earn`,
    target: () => null,
    // a well site: a well there delivers this much per level pumped (elsewhere the usual 1: no squares)
    worth: (v, at, n) => (v.sites.includes(at.id) ? n.well.yieldAtSite : 0),
  },
  // habitat value: one dot per point
  habitat: {
    mark: (v, at) => {
      const n = v.habitat[at.id] ?? 0;
      if (!n) return null;
      return spread(n, 6).map((dx) => (
        <circle
          key={`h${dx}`}
          className="map-habitat"
          cx={at.cx + dx}
          cy={at.cy}
          r={2.6}
          style={{ fill: at.colour }}
        />
      ));
    },
    key: () => "●●●",
    says: (skin, n) =>
      `the squares on each ${skinOr(skin).land.nature.toLowerCase()} tile are its habitat value (none to 3); the bracket marks its good levels (${n.good.nature.min}–${n.good.nature.max})`,
    target: (_v, at, n) => (at.land === "nature" ? n.good.nature : null),
    worth: (v, at) => (at.land === "nature" ? (v.habitat[at.id] ?? 0) : 0),
  },
  // crop yield: one small square per point a farm that does well earns (on farms only)
  yield: {
    mark: (v, at) => {
      if (at.land !== "farm") return null;
      const n = Number(v.yields[blockOf(at.id)] ?? 0);
      if (!n) return null;
      return spread(n, 6).map((dx) => (
        <rect
          key={`y${dx}`}
          className="map-yield"
          x={at.cx + dx - 2.4}
          y={at.cy - 2.4}
          width={4.8}
          height={4.8}
          rx={1}
          style={{ fill: at.colour }}
        />
      ));
    },
    key: () => "■■■",
    says: (skin, n) =>
      `the squares on each ${skinOr(skin).land.farm.toLowerCase()} tile are its ${skinOr(skin).terms.block}'s yield (1 to 3); the bracket marks its good levels (${n.good.farm.min}–${n.good.farm.max})`,
    target: (_v, at, n) => (at.land === "farm" ? n.good.farm : null),
    worth: (v, at) => (at.land === "farm" ? Number(v.yields[blockOf(at.id)] ?? 0) : 0),
  },
};

/** A key swatch in a 20 × 20 box. */
function Swatch({ children }: { children: ReactNode }) {
  return (
    <svg width="1.1em" height="1.1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
      {children}
    </svg>
  );
}

/** What is inside a layer's round badge on a tile, through its look (one call for any layer). */
export function layerMark(view: LayerView, at: MarkAt): ReactNode | null {
  const look = LAYER_LOOK[view.layer] as { mark: (v: LayerView, a: MarkAt) => ReactNode | null };
  return look.mark(view, at);
}

type TileLook = {
  target: (
    v: LayerView,
    at: Pick<MarkAt, "id" | "land">,
    n: GameNumbers,
  ) => { min: number; max: number } | null;
  worth: (v: LayerView, at: Pick<MarkAt, "id" | "land">, n: GameNumbers) => number;
};
/** The levels a layer's holder aims for on a cell (the gauge's bracket), through its look. */
export const layerTarget = (view: LayerView, at: Pick<MarkAt, "id" | "land">, n: GameNumbers) =>
  (LAYER_LOOK[view.layer] as unknown as TileLook).target(view, at, n);
/** What a cell is worth to a layer's holder at rest (its point squares), through its look. */
export const layerWorth = (view: LayerView, at: Pick<MarkAt, "id" | "land">, n: GameNumbers) =>
  (LAYER_LOOK[view.layer] as unknown as TileLook).worth(view, at, n);

/**
 * Point squares on a tile: one square per point, in the layer's colour with a black outline (so every
 * colour stands out on both land tints), in a row centred on (cx, cy). A fraction of a point (a
 * shared level) is a square filled that far. A row wider than `width` (the 10 of a well site, rule set
 * 15) shrinks its squares to fit.
 */
export function PointSquares({
  n,
  cx,
  cy,
  colour,
  size: most = 10,
  width = 104,
  hollow = false,
}: {
  n: number;
  cx: number;
  cy: number;
  colour: string;
  size?: number;
  width?: number;
  /** Points that go to another role (the one the player advises): outlines in its colour, unfilled. */
  hollow?: boolean;
}) {
  const whole = Math.floor(n + 1e-9);
  const part = n - whole > 0.05 ? n - whole : 0;
  const count = whole + (part ? 1 : 0);
  const gap = count > 8 ? 2 : 3;
  const size = Math.min(most, (width - (count - 1) * gap) / Math.max(1, count));
  const x0 = cx - (count * size + (count - 1) * gap) / 2;
  return (
    <g
      className={`map-points${hollow ? " hollow" : ""}`}
      data-points={Math.round(n * 100) / 100}
      data-hollow={hollow || undefined}
    >
      {Array.from({ length: count }, (_, i) => {
        const x = x0 + i * (size + gap);
        const fill = i < whole ? 1 : part;
        if (hollow)
          return (
            <rect
              key={`sq${x}`}
              className="map-point-hollow"
              x={x}
              y={cy - size / 2}
              width={size * fill}
              height={size}
              rx={1.5}
              style={{ stroke: colour }}
            />
          );
        return (
          <g key={`sq${x}`}>
            <rect className="map-point-bg" x={x} y={cy - size / 2} width={size} height={size} rx={1.5} />
            <rect
              x={x}
              y={cy - size / 2}
              width={size * fill}
              height={size}
              rx={1.5}
              style={{ fill: colour }}
            />
            <rect className="map-point-edge" x={x} y={cy - size / 2} width={size} height={size} rx={1.5} />
          </g>
        );
      })}
    </g>
  );
}

/**
 * A small play tile, laid out like the board's (MapView's playTile): the level as five steps across
 * the top, a target bracketed on them in `colour`, the steps a use would add or take away greyed
 * (`end`: the level it leaves), a use's square in the middle (`use`), point squares at the bottom.
 * For the key and a role's rules. `land` tints it.
 */
export function TileSample({
  level,
  target = null,
  squares = 0,
  colour = "var(--text)",
  end = null,
  land = null,
  use = null,
  hollow = false,
  label,
}: {
  level: number;
  target?: { min: number; max: number } | null;
  squares?: number;
  colour?: string;
  end?: number | null;
  land?: "farm" | "nature" | null;
  /** A use's square in the middle: its power's colour and direction. */
  use?: { colour: string; dir: Dir } | null;
  /** The squares are another role's points: outlines in the colour. */
  hollow?: boolean;
  label?: string;
}) {
  const w = 7;
  const h = 5;
  const gap = 1.5;
  const x0 = (54 - (5 * w + 4 * gap)) / 2;
  const stepX = (l: number) => x0 + (l - 1) * (w + gap);
  return (
    <svg
      width="3.6em"
      height="2.4em"
      viewBox="0 0 54 36"
      className="legend-icon tile-sample"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={!label}
    >
      <rect
        x={0.75}
        y={0.75}
        width={52.5}
        height={34.5}
        rx={5}
        style={{ fill: land ? `var(--land-${land})` : "var(--panel)" }}
        className="tile-sample-edge"
      />
      {[1, 2, 3, 4, 5].map((l) => (
        <rect
          key={l}
          className={`map-step${stepClass(l, level, end)}`}
          x={stepX(l)}
          y={4}
          width={w}
          height={h}
          rx={1.2}
        />
      ))}
      {target && (
        <g className="map-target" style={{ stroke: colour }}>
          <rect
            x={stepX(target.min) - 1.5}
            y={2.5}
            width={stepX(target.max) + w - stepX(target.min) + 3}
            height={h + 3}
            rx={2}
            style={{ strokeWidth: 1.5 }}
          />
        </g>
      )}
      {use && <UseSquare dir={use.dir} x={20} y={11.5} size={13} colour={use.colour} />}
      {squares > 0 &&
        [0, 1, 2, 3]
          .slice(0, squares)
          .map((i) => (
            <rect
              key={`q${i}`}
              className={hollow ? "map-point-hollow" : "map-point-edge"}
              x={27 - (squares * 6 + (squares - 1) * 2) / 2 + i * 8}
              y={27}
              width={6}
              height={6}
              rx={1}
              style={hollow ? { stroke: colour, strokeWidth: 1.5 } : { fill: colour, strokeWidth: 1 }}
            />
          ))}
    </svg>
  );
}

/**
 * A gauge step's look: full up to the level; with a predicted level (`to`), the steps it would add are
 * greyed in ("ghost up") and the steps it would take away greyed out ("ghost down").
 */
export function stepClass(l: number, level: number, to: number | null = null): string {
  if (to !== null && to > level && l > level && l <= to) return " ghost up";
  if (to !== null && to < level && l > to && l <= level) return " ghost down";
  return l <= level ? " full" : "";
}

/** One point square set in text (the score, a use's value, the rules): in a colour, with its black outline. */
export function PointSquare({
  colour = "var(--text)",
  hollow = false,
}: {
  colour?: string;
  hollow?: boolean;
}) {
  return (
    <span
      className={`point-square${hollow ? " hollow" : ""}`}
      style={hollow ? { boxShadow: `0 0 0 2px ${colour}` } : { background: colour }}
      aria-hidden="true"
    />
  );
}

/** A layer's swatch in the key. */
export function layerKey(view: LayerView, skin: Skin | null, colour: string): ReactNode {
  const look = LAYER_LOOK[view.layer] as { key: (v: LayerView, s: Skin | null, c: string) => ReactNode };
  return look.key(view, skin, colour);
}

/** A swatch in the key and the score examples: a 24 × 24 drawing set like the text. */
function Svg24({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <svg
      width="1.5em"
      height="1.5em"
      viewBox="0 0 24 24"
      aria-hidden={!label}
      aria-label={label}
      className="legend-icon"
    >
      {children}
    </svg>
  );
}

/**
 * A use's piece as the key, the feed and the rules draw it: a square in its power's colour with the
 * arrow of its direction (UseSquare), filled for a use, hollow for a proposal. Without a direction, the power's own (DIR_LOOK).
 */
export function PowerChip({
  p,
  dir,
  proposal = false,
}: {
  p: PLabel;
  dir?: Dir;
  /** A proposal: hollow. */
  proposal?: boolean;
}) {
  return (
    <Svg24>
      <UseSquare
        dir={dir ?? DIR_LOOK[p](null, LET_IN)}
        x={2}
        y={2}
        size={20}
        colour={kColour(p)}
        hollow={proposal}
      />
    </Svg24>
  );
}

/** A guard's round badge (GUARD_LOOK), drawn at (cx, cy) on a tile or in the key: the forbidden move, struck through. */
export function GuardBadge({
  guard,
  p,
  cx,
  cy,
  r,
}: {
  guard: GuardKind;
  p: PLabel;
  cx: number;
  cy: number;
  r: number;
}) {
  const on = kOnColour(p);
  const d = r * 0.62;
  return (
    <g className="map-guard" data-guard={guard} data-power={p}>
      <circle
        className="map-round filled"
        cx={cx}
        cy={cy}
        r={r}
        style={{ fill: kColour(p), stroke: kColour(p) }}
      />
      <text className="map-round-glyph" x={cx} y={cy + r * 0.4} textAnchor="middle" style={{ fill: on }}>
        {GUARD_LOOK[guard].glyph}
      </text>
      <line className="map-strike" x1={cx - d} y1={cy - d} x2={cx + d} y2={cy + d} style={{ stroke: on }} />
    </g>
  );
}

/** A guard's badge in the key. */
export function GuardSwatch({ guard, p }: { guard: GuardKind; p: PLabel }) {
  return (
    <Svg24>
      <GuardBadge guard={guard} p={p} cx={12} cy={12} r={10.5} />
    </Svg24>
  );
}

/**
 * How each power says that its use leaves a reached cell as it was (reachNotes, tool.ts): the tile's tag
 * from the reason's short form ("at 0"; null: no reason but the cell staying at its level), and the end
 * of the readout's sentence.
 */
export const SKIP_LOOK: Record<
  PLabel,
  { tag: (reason: string | null) => string; why: (skin: Skin | null, n: GameNumbers, use: Use) => string }
> = {
  Pa: {
    tag: noEffect,
    why: (_skin, n, u) =>
      `the ${u.power === "rule" && u.rule !== "shelter" ? sign(n.rule[u.rule]) : "use"} has no effect there`,
  },
  Pb: {
    tag: (r) => (r ? `can't pump: ${r}` : "pumps nothing here"),
    why: (skin) => `a ${skinOr(skin).terms.well} cannot pump it`,
  },
  Pc: {
    tag: noEffect,
    why: (skin, n) =>
      `the ${sign(n.protect)} has no effect there (it is still ${skinOr(skin).terms.protect}ed)`,
  },
  Pd: { tag: noEffect, why: (_skin, n) => `the ${sign(n.intensive)} has no effect there` },
};

function noEffect(reason: string | null): string {
  return reason ? `${reason}: no effect` : "no effect";
}

/**
 * How each power scores, as tiny worked examples in the board's own look (AR-72): what has to stand
 * on the board (`earns`, pieces of a tile) and the points it brings (`pts`), drawn by ScoreSum
 * (parts.tsx) as `earns → +1` and, with `says` beside each, in the role's rules (Rules.tsx). Each
 * power scores only on what its own use reached this round, so an example starts with the use's chip.
 * It never shows a layer's values: only the kind of thing that counts. `tip` says it all in words, in
 * the skin's names, with the numbers of the rules.
 */
/** "1 point", "2 points". */
const pts = (k: number) => `${k} point${k === 1 ? "" : "s"}`;

export interface ScoreExample {
  earns: (skin: Skin | null) => ReactNode;
  /** The points it brings, e.g. "+2". */
  pts: string;
  /** What earns them, in words ("each live cell …"). */
  says: (skin: Skin | null, n: GameNumbers) => string;
}
export const SCORE_LOOK: Record<
  PLabel,
  { examples: ScoreExample[]; tip: (skin: Skin | null, n: GameNumbers) => string }
> = {
  // each live cell of the province it acted on at its ground's ideal level (rule set 7 also paid for moved closer)
  Pa: {
    examples: (
      [
        {
          earns: (_skin) => (
            <>
              <PowerChip p="Pa" />
              <TileSample
                level={4}
                target={{ min: 4, max: 4 }}
                squares={LET_IN.score.atIdeal}
                colour={kColour("Ka")}
              />
            </>
          ),
          pts: `+${LET_IN.score.atIdeal}`,
          says: () => "each live cell of the province left at its ground type's ideal level (in the bracket)",
        },
        {
          earns: (_skin) => (
            <>
              <PowerChip p="Pa" />
              <TileSample
                level={2}
                end={3}
                target={{ min: 4, max: 4 }}
                squares={LET_IN.score.toward}
                colour={kColour("Ka")}
              />
            </>
          ),
          pts: `+${LET_IN.score.toward}`,
          says: () => "each live cell your use moved closer to its ideal level, but not into the bracket",
        },
      ] satisfies ScoreExample[]
    ).filter((_, i) => i === 0 || LET_IN.score.toward > 0),
    tip: (skin, n) =>
      `For every live cell of the province you acted on, after all the uses of the round: ${pts(n.score.atIdeal)} if it is at the ideal ${skinOr(skin).terms.water} level of its ground type, ${n.score.toward ? `${pts(n.score.toward)} if your use moved it closer to that ideal but it is not there yet, ` : ""}else 0`,
  },
  // water delivered: every level the well pumps; at a well site (its own cell only) it counts yieldAtSite; less the running cost
  Pb: {
    examples: [
      {
        earns: (_skin) => (
          <>
            <PowerChip p="Pb" />
            <TileSample level={3} squares={LET_IN.well.yieldAtSite} colour={kColour("Kb")} />
          </>
        ),
        pts: `+${LET_IN.well.yieldAtSite}`,
        says: (skin) =>
          `the one level pumped, when the ${skinOr(skin).terms.well} stands on a ${skinOr(skin).terms.wellSite} (it pumps only its own cell there)`,
      },
      {
        earns: (_skin) => (
          <>
            <PowerChip p="Pb" />
            <TileSample level={3} squares={LET_IN.well.yieldElsewhere} colour={kColour("Kb")} />
          </>
        ),
        pts: `+${LET_IN.well.yieldElsewhere}`,
        says: (skin) =>
          `each level pumped from each cell, when the ${skinOr(skin).terms.well} stands anywhere else`,
      },
      {
        earns: (_skin) => <PowerChip p="Pb" />,
        pts: `−${LET_IN.well.cost}`,
        says: (skin) => `for each ${skinOr(skin).terms.well} you drill: its running cost`,
      },
    ],
    tip: (skin, n) => {
      const sk = skinOr(skin);
      return `Your ${sk.terms.well} pumps ${n.well.pump} level from its own cell and from each side neighbour that is alive, above 0 and not protected this round; on a ${sk.terms.wellSite} it pumps only its own cell. Points: the ${sk.terms.water} it delivers, ${n.well.yieldAtSite} for the level pumped on a ${sk.terms.wellSite}, ${n.well.yieldElsewhere} for every level pumped elsewhere${n.well.cost ? `, less ${n.well.cost} for running the ${sk.terms.well} (a ${sk.terms.well} that delivers less loses points)` : ""}`;
    },
  },
  // 1 plus the habitat value of each live nature cell of the block at a good level
  Pc: {
    examples: [
      {
        earns: (_skin) => (
          <>
            <PowerChip p="Pc" />
            <TileSample
              level={4}
              land="nature"
              target={LET_IN.good.nature}
              squares={LET_IN.perNature + 3}
              colour={kColour("Kc")}
            />
          </>
        ),
        pts: `+${LET_IN.perNature + 3}`,
        says: (skin, n) =>
          `each live ${skinOr(skin).land.nature.toLowerCase()} cell in the ${skinOr(skin).terms.block} at a good level (${n.good.nature.min}–${n.good.nature.max}, the bracket): one point per square, ${n.perNature} plus its habitat value (none to 3)`,
      },
    ],
    tip: (skin, n) => {
      const sk = skinOr(skin);
      return `For every live ${sk.land.nature.toLowerCase()} cell at a good level, in the ${sk.terms.block} you ${sk.terms.protect} this round: ${n.perNature} plus its habitat value`;
    },
  },
  // 1 plus the yield of each live farm of the block at a good level
  Pd: {
    examples: [
      {
        earns: (_skin) => (
          <>
            <PowerChip p="Pd" />
            <TileSample
              level={2}
              land="farm"
              target={LET_IN.good.farm}
              squares={LET_IN.perFarm + 3}
              colour={kColour("Kd")}
            />
          </>
        ),
        pts: `+${LET_IN.perFarm + 3}`,
        says: (skin, n) =>
          `each live ${skinOr(skin).land.farm.toLowerCase()} in the ${skinOr(skin).terms.block} at a good level (${n.good.farm.min}–${n.good.farm.max}, the bracket): one point per square, ${n.perFarm} plus the ${skinOr(skin).terms.block}'s yield (3 on a few ${skinOr(skin).terms.block}s, 1 on the rest)`,
      },
      {
        earns: (_skin) => (
          <>
            <PowerChip p="Pd" />
            <TileSample
              level={2}
              land="farm"
              target={LET_IN.good.farm}
              squares={LET_IN.perFarm + 1}
              colour={kColour("Kd")}
            />
          </>
        ),
        pts: `+${LET_IN.perFarm + 1}`,
        says: (skin, n) =>
          `the same ${skinOr(skin).land.farm.toLowerCase()} on a ${skinOr(skin).terms.block} with yield 1 scores ${n.perFarm + 1}: only your layer says which ${skinOr(skin).terms.block}s yield 3`,
      },
    ],
    tip: (skin, n) => {
      const sk = skinOr(skin);
      return `For every live ${sk.land.farm.toLowerCase()} at a good level, in the ${sk.terms.block} you ${sk.terms.intensive} this round: ${n.perFarm} plus the ${sk.terms.block}'s yield. Your ${sk.terms.intensive} does not lower a ${sk.land.farm.toLowerCase()} already at ${n.good.farm.min}, but it does lower ${sk.land.nature.toLowerCase()}`;
    },
  },
};

/**
 * Each power's rules, for its card in the role's rules (Rules.tsx): what one use does (`move`; null
 * when its options' tiles say it, OPTION_LOOK) and what limits it, in the skin's words. `aim`: the level
 * its points ask for, as the board shows it (a ground's ideal, or a land's good levels: the pale band).
 */
export const RULES_LOOK: Record<
  PLabel,
  (
    skin: Skin | null,
    n: GameNumbers,
  ) => { move: string | null; limits: string[]; aim?: "ideal" | "farm" | "nature" }
> = {
  Pa: (skin) => {
    const sk = skinOr(skin);
    return {
      move: null,
      limits: [
        "One rule per province per round.",
        "Not the province your use acted on last round.",
        `${sk.rules.drain} cannot lower a cell protected this round; ${sk.rules.wet} cannot raise a cell farmed intensely this round.`,
      ],
      aim: "ideal",
    };
  },
  Pb: (skin, n) => {
    const sk = skinOr(skin);
    return {
      move: `Click any cell to drill a ${sk.terms.well} there for this round: it pumps ${n.well.pump} level from that cell and from each cell beside it (up to 5 cells); on a ${sk.terms.wellSite}, from that cell only. Next round it is gone.`,
      limits: [
        `The ${sk.terms.wellSite}s are fixed cells of the map, the same all game; only the player who knows ${sk.terms.wellSite}s sees them. A ${sk.terms.well} is drilled anew each round, on a site or not: on a site it sits on deep water, pumps only its own cell (so it tends no province) and that level counts ${n.well.yieldAtSite}.`,
        "It does not pump a dead cell, a cell at 0 or a cell protected this round.",
        `A cell pumped by two ${sk.terms.well}s shares its water between them.`,
        `Not the cell your ${sk.terms.well} stood on last round.`,
      ],
    };
  },
  Pc: (skin, n) => {
    const sk = skinOr(skin);
    return {
      move: `Point at the board: the 2 × 2 ${sk.terms.block} round the corner nearest the pointer lights up (any 2 × 2 cells). Click it: ${sign(n.protect)} on each (not above ${MAX_LEVEL}), and no use may lower them this round.`,
      limits: [
        `Each ${sk.terms.block} can be protected once per round.`,
        "It does not stop the weather or the drying of untended land.",
        `Farming the same ${sk.terms.block} intensely cancels the ${sign(n.protect)}.`,
        `Not the ${sk.terms.block} you protected last round.`,
      ],
      aim: "nature",
    };
  },
  Pd: (skin, n) => {
    const sk = skinOr(skin);
    return {
      move: `Point at the board: the 2 × 2 ${sk.terms.block} round the corner nearest the pointer lights up (any 2 × 2 cells). Click it: ${sign(n.intensive)} on its ${sk.land.nature.toLowerCase()} cells and on its ${sk.land.farm.toLowerCase()}s above level ${n.good.farm.min}, and no use may raise them this round.`,
      limits: [
        `Each ${sk.terms.block} can be farmed intensely once per round.`,
        `Protecting the same ${sk.terms.block} cancels the ${sign(n.intensive)}.`,
        `Not the ${sk.terms.block} you farmed last round.`,
      ],
      aim: "farm",
    };
  },
};

/** One entry of the key to the board (MapLegend). */
export interface KeyEntry {
  key: string;
  swatch: ReactNode;
  text: string;
  tip: string;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Each power's entry in the key to the board: its colour and the direction of its uses, this round only. */
export const KEY_LOOK: Record<PLabel, (skin: Skin | null, n: GameNumbers) => KeyEntry[]> = {
  Pa: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "rule",
        swatch: (
          <>
            <PowerChip p="Pa" dir="down" />
            <PowerChip p="Pa" dir="up" />
            <PowerChip p="Pa" dir="hold" />
          </>
        ),
        text: sk.powers.Pa.name,
        tip: `The ${sk.powers.Pa.name.toLowerCase()}'s use, on the 9 cells of a province, this round only: ${sk.rules.drain} ${sign(n.rule.drain)} (▼), ${sk.rules.wet} ${sign(n.rule.wet)} (▲), ${sk.rules.shelter} (a bar: the weather skips them)`,
      },
    ];
  },
  Pb: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "well",
        swatch: <PowerChip p="Pb" />,
        text: sk.powers.Pb.name,
        tip: `A ${sk.terms.well} pumps ${n.well.pump} level (▼) from its cell and from each side neighbour, this round only (on a ${sk.terms.wellSite} from its own cell only). Not from a dead cell, a cell at 0 or a cell protected this round`,
      },
    ];
  },
  Pc: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "protect",
        swatch: <PowerChip p="Pc" />,
        text: sk.powers.Pc.name,
        tip: `${cap(sk.terms.protect)} any 2 × 2 ${sk.terms.block}: ${sign(n.protect)} on each cell (▲), and ${GUARD_LOOK.noLower.says}`,
      },
    ];
  },
  Pd: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "intensive",
        swatch: <PowerChip p="Pd" />,
        text: sk.powers.Pd.name,
        tip: `${cap(sk.terms.intensive)} any 2 × 2 ${sk.terms.block}: ${sign(n.intensive)} on each ${sk.land.nature.toLowerCase()} cell and each ${sk.land.farm.toLowerCase()} above level ${n.good.farm.min} (▼), and ${GUARD_LOOK.noRaise.says}`,
      },
    ];
  },
};

/**
 * Each role in a few words, for the role panel at the left of the board (RolePanel): how it scores
 * (one or two short lines) and, for a role without options, its one action (with options, each
 * option's `short`). The full rules stay in RulesPopup.
 */
export const ROLE_LINES: Record<
  PLabel,
  {
    score: (skin: Skin | null, n: GameNumbers) => string;
    action?: (skin: Skin | null, n: GameNumbers) => string;
  }
> = {
  Pa: {
    score: (_skin, n) =>
      `+${n.score.atIdeal} for each cell of your province left at its ground type's ideal level${n.score.toward ? ` (+${n.score.toward} if moved closer)` : ""}.`,
  },
  Pb: {
    score: (skin, n) =>
      `+${n.well.yieldElsewhere} for each level your ${skinOr(skin).terms.well} pumps; +${n.well.yieldAtSite} on a ${skinOr(skin).terms.wellSite} (its own cell only)${n.well.cost ? `; −${n.well.cost} for each ${skinOr(skin).terms.well}` : ""}.`,
    action: (skin, n) =>
      `click a cell: a ${skinOr(skin).terms.well} pumps ${n.well.pump} from it and each cell beside it (on a ${skinOr(skin).terms.wellSite} only from it)`,
  },
  Pc: {
    score: (skin, n) =>
      `${n.perNature} plus the habitat value of each ${skinOr(skin).land.nature.toLowerCase()} cell in your ${skinOr(skin).terms.block} that ends at ${n.good.nature.min}–${n.good.nature.max}.`,
    action: (skin, n) => `${sign(n.protect)} on any 2 × 2 ${skinOr(skin).terms.block}; no use may lower it`,
  },
  Pd: {
    score: (skin, n) =>
      `${n.perFarm} plus the yield of each ${skinOr(skin).land.farm.toLowerCase()} in your ${skinOr(skin).terms.block} that ends at ${n.good.farm.min}–${n.good.farm.max}.`,
    action: (skin, n) =>
      `${sign(n.intensive)} on any 2 × 2 ${skinOr(skin).terms.block} (not ${skinOr(skin).land.farm.toLowerCase()}s at ${n.good.farm.min}); no use may raise it`,
  },
};
