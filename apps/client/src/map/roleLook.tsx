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
  parseCell,
  type Skin,
  targetOfUse,
  type Use,
  WEATHER_ROUNDS_TEXT,
} from "@wkwa/shared";
import type { ReactNode } from "react";
import { Icon, kColour, kOnColour } from "../ui";
import { SvgIcon } from "../ui/Icon";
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
 * A mark on a chip, a strip term or an option tile: a glyph (Allo's own symbols only), or a line icon
 * on a themed skin (`icon`, with the glyph standing in on a plain skin).
 */
export interface Mark {
  glyph: string;
  icon?: IconName;
}

/** The water board's uses, this round only: ▼ drain, ▲ wet, an umbrella for shelter (□ on a plain skin). */
export const RULE_MARK: Record<ProvinceRule, Mark> = {
  drain: { glyph: "▼" },
  wet: { glyph: "▲" },
  shelter: { glyph: "□", icon: "shelter" },
};

/** The drying of untended land: a half droplet (▼ on a plain skin), in grey like the other unknowns. */
export const DRY_MARK: Mark = { glyph: "▼", icon: "drying" };

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");

/** One value of an option, as a tile in the action pool. */
export interface OptionTile extends Mark {
  /** Its name (the tile's accessible name and its card's title). */
  name: string;
  /** What it does, on its card. */
  says: string;
}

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
        ...RULE_MARK[r],
        name: skin.rules[r],
        says:
          r === "shelter"
            ? `The weather skips the province you click at the end of this round. Only in a round with weather: setup rounds ${WEATHER_ROUNDS_TEXT.forecast} (the cloud on the round counter).`
            : `${sign(n.rule[r])} on the 9 cells of the province you click, this round only (not on a cell no use may ${r === "drain" ? "lower" : "raise"}).`,
      };
    },
  },
};

/**
 * The mark on a use's chip on one tile it reaches: its option's (the water board's rule); on a cell
 * beside a well, an arrow to the well (the water goes there); else null, for the power's icon.
 */
export function chipMark(use: Use, cell: string): Mark | null {
  if (use.power === "rule") return RULE_MARK[use.rule];
  if (use.power === "well" && cell !== use.cell) {
    const a = parseCell(cell);
    const b = parseCell(use.cell);
    if (a && b) return { glyph: b.col > a.col ? "→" : b.col < a.col ? "←" : b.row > a.row ? "↓" : "↑" };
  }
  return null;
}

/** A use's own mark, at its target (a rule's ▼ ▲ or umbrella; null for the power's icon): the feed and the key. */
export function markOfUse(use: Use): Mark | null {
  return chipMark(use, targetOfUse(use));
}

/** Where a use acts, in the skin's words: a province's name, else its cell or block (`C3`, `A1:B2`). */
export function targetText(skin: Skin | null, use: Use): string {
  const t = targetOfUse(use);
  return (PROVINCES as readonly string[]).includes(t) ? skinOr(skin).provinces[t as Province] : t;
}

/**
 * A proposal's piece: a speech bubble, a rounded box with a short tail at its bottom left, so a
 * suggestion never looks like a use that will act (a filled chip). `(x, y)` is its top left, `w` × `h`
 * its box; the tail hangs `tail` below it.
 */
export function bubblePath(x: number, y: number, w: number, h: number, r: number, tail: number): string {
  const b = y + h;
  return [
    `M ${x + r} ${y} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${y + r} V ${b - r}`,
    `A ${r} ${r} 0 0 1 ${x + w - r} ${b} H ${x + r + tail * 1.4} L ${x + r - 1} ${b + tail} L ${x + r + 1} ${b}`,
    `A ${r} ${r} 0 0 1 ${x} ${b - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`,
  ].join(" ");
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
    says: (skin) =>
      `each ${skinOr(skin).terms.wellSite} shows 2 squares. Point at a cell: each cell the ${skinOr(skin).terms.well} would pump shows the squares it would earn`,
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
 * shared level) is a square filled that far.
 */
export function PointSquares({
  n,
  cx,
  cy,
  colour,
  size = 10,
}: {
  n: number;
  cx: number;
  cy: number;
  colour: string;
  size?: number;
}) {
  const whole = Math.floor(n + 1e-9);
  const part = n - whole > 0.05 ? n - whole : 0;
  const count = whole + (part ? 1 : 0);
  const gap = 3;
  const x0 = cx - (count * size + (count - 1) * gap) / 2;
  return (
    <g className="map-points" data-points={Math.round(n * 100) / 100}>
      {Array.from({ length: count }, (_, i) => {
        const x = x0 + i * (size + gap);
        const fill = i < whole ? 1 : part;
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
 * A small play tile, drawn like the board's (MapView's gauge): the level as five steps, a target
 * bracketed in `colour` with its ◀, ▶ where a use leaves the cell, and point squares beside it. For the
 * key and a role's rules. `land` tints it.
 */
export function TileSample({
  level,
  target = null,
  squares = 0,
  colour = "var(--text)",
  end = null,
  land = null,
  label,
}: {
  level: number;
  target?: { min: number; max: number } | null;
  squares?: number;
  colour?: string;
  end?: number | null;
  land?: "farm" | "nature" | null;
  label?: string;
}) {
  const h = 5;
  const gap = 1.5;
  const top = 3;
  const stepY = (l: number) => top + (5 - l) * (h + gap);
  const sqY = target ? (stepY(target.max) + stepY(target.min) + h) / 2 : 17;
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
          className={`map-step${l <= level ? " full" : ""}`}
          x={9}
          y={stepY(l)}
          width={9}
          height={h}
          rx={1.2}
        />
      ))}
      {target && (
        <g className="map-target" style={{ stroke: colour }}>
          <rect
            x={7}
            y={stepY(target.max) - 1.5}
            width={13}
            height={stepY(target.min) + h - stepY(target.max) + 3}
            rx={2}
            style={{ strokeWidth: 1.5 }}
          />
          <path d={`M 22 ${sqY} l 4 -3 v 6 z`} style={{ fill: colour, stroke: "none" }} />
        </g>
      )}
      {end !== null && (
        <path
          className={`map-end${end === 0 ? " dies" : ""}`}
          d={`M 2 ${(end > 0 ? stepY(end) + h / 2 : stepY(1) + h + 2) - 3} l 4 3 l -4 3 z`}
        />
      )}
      {squares > 0 &&
        [0, 1, 2]
          .slice(0, squares)
          .map((i) => (
            <rect
              key={`q${i}`}
              className="map-point-edge"
              x={39 - (squares * 6 + (squares - 1) * 2) / 2 + i * 8}
              y={sqY - 3}
              width={6}
              height={6}
              rx={1}
              style={{ fill: colour, strokeWidth: 1 }}
            />
          ))}
    </svg>
  );
}

/** One point square set in text (the score, a use's value, the rules): in a colour, with its black outline. */
export function PointSquare({ colour = "var(--text)" }: { colour?: string }) {
  return <span className="point-square" style={{ background: colour }} aria-hidden="true" />;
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

/** A mark drawn at the centre (cx, cy) of a chip or badge: the line icon on a themed skin, else the glyph. */
export function MarkIn({
  mark,
  cx,
  cy,
  size,
  colour,
  themed,
  className = "map-chip-glyph",
}: {
  mark: Mark;
  cx: number;
  cy: number;
  size: number;
  colour: string;
  themed: boolean;
  className?: string;
}) {
  return mark.icon && themed ? (
    <SvgIcon
      name={mark.icon}
      x={cx - size / 2}
      y={cy - size / 2}
      size={size}
      color={colour}
      strokeWidth={2}
    />
  ) : (
    <text x={cx} y={cy + size * 0.33} textAnchor="middle" className={className} style={{ fill: colour }}>
      {mark.glyph}
    </text>
  );
}

/**
 * A use's chip as the key and the score examples draw it: a rounded square filled in the power's
 * colour with its option's mark, or the power's icon (its letter on a plain skin).
 */
export function PowerChip({
  p,
  skin,
  mark = null,
  proposal = false,
}: {
  p: PLabel;
  skin: Skin | null;
  mark?: Mark | null;
  /** A proposal: a hollow speech bubble in the power's colour (bubblePath), not a filled chip. */
  proposal?: boolean;
}) {
  const themed = skinOr(skin).mapIcons !== "plain";
  const on = proposal ? kColour(p) : kOnColour(p);
  const cy = proposal ? 10.5 : 12;
  return (
    <Svg24>
      {proposal ? (
        <path
          d={bubblePath(1.5, 1.5, 21, 18, 5, 3.5)}
          style={{ fill: "var(--panel)", stroke: kColour(p), strokeWidth: 1.75 }}
        />
      ) : (
        <rect x={1.5} y={1.5} width={21} height={21} rx={5} style={{ fill: kColour(p) }} />
      )}
      {mark ? (
        <MarkIn mark={mark} cx={12} cy={cy} size={15} colour={on} themed={themed} />
      ) : themed ? (
        <SvgIcon name={ROLE_ICON[p]} x={4} y={cy - 8} size={16} color={on} strokeWidth={1.9} />
      ) : (
        <MarkIn mark={{ glyph: p.charAt(1) }} cx={12} cy={cy} size={15} colour={on} themed={false} />
      )}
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
          earns: (skin) => (
            <>
              <PowerChip p="Pa" skin={skin} />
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
          earns: (skin) => (
            <>
              <PowerChip p="Pa" skin={skin} />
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
  // water delivered: every level the well pumps; at a well site each counts twice
  Pb: {
    examples: [
      {
        earns: (skin) => (
          <>
            <PowerChip p="Pb" skin={skin} />
            <TileSample level={3} squares={LET_IN.well.yieldAtSite} colour={kColour("Kb")} />
          </>
        ),
        pts: `+${LET_IN.well.yieldAtSite}`,
        says: (skin) =>
          `each level pumped from each cell, when the ${skinOr(skin).terms.well} stands on a ${skinOr(skin).terms.wellSite}`,
      },
      {
        earns: (skin) => (
          <>
            <PowerChip p="Pb" skin={skin} />
            <TileSample level={3} squares={LET_IN.well.yieldElsewhere} colour={kColour("Kb")} />
          </>
        ),
        pts: `+${LET_IN.well.yieldElsewhere}`,
        says: (skin) =>
          `each level pumped from each cell, when the ${skinOr(skin).terms.well} stands anywhere else`,
      },
    ],
    tip: (skin, n) => {
      const sk = skinOr(skin);
      return `Your ${sk.terms.well} pumps ${n.well.pump} level from its own cell and from each side neighbour that is alive, above 0 and not protected this round. Points: the ${sk.terms.water} it delivers, ${n.well.yieldAtSite} for every level pumped when it stands on a ${sk.terms.wellSite}, ${n.well.yieldElsewhere} elsewhere`;
    },
  },
  // habitat value of the block's live nature at a good level
  Pc: {
    examples: [
      {
        earns: (skin) => (
          <>
            <PowerChip p="Pc" skin={skin} />
            <TileSample
              level={4}
              land="nature"
              target={LET_IN.good.nature}
              squares={3}
              colour={kColour("Kc")}
            />
          </>
        ),
        pts: "+3",
        says: (skin, n) =>
          `each live ${skinOr(skin).land.nature.toLowerCase()} cell in the ${skinOr(skin).terms.block} at a good level (${n.good.nature.min}–${n.good.nature.max}, the bracket): one point per square, its habitat value (none to 3)`,
      },
    ],
    tip: (skin) => {
      const sk = skinOr(skin);
      return `One point for every point of habitat value of a live ${sk.land.nature.toLowerCase()} cell at a good level, in the ${sk.terms.block} you ${sk.terms.protect} this round`;
    },
  },
  // yield of the block's live farms at a good level
  Pd: {
    examples: [
      {
        earns: (skin) => (
          <>
            <PowerChip p="Pd" skin={skin} />
            <TileSample level={2} land="farm" target={LET_IN.good.farm} squares={2} colour={kColour("Kd")} />
          </>
        ),
        pts: "+2",
        says: (skin, n) =>
          `each live ${skinOr(skin).land.farm.toLowerCase()} in the ${skinOr(skin).terms.block} at a good level (${n.good.farm.min}–${n.good.farm.max}, the bracket): one point per square, the ${skinOr(skin).terms.block}'s yield (1 to 3)`,
      },
      {
        earns: (skin) => (
          <>
            <PowerChip p="Pd" skin={skin} />
            <TileSample
              level={LET_IN.good.farm.min}
              land="farm"
              target={LET_IN.good.farm}
              squares={2 + LET_IN.lowFarmBonus}
              colour={kColour("Kd")}
            />
          </>
        ),
        pts: `+${2 + LET_IN.lowFarmBonus}`,
        says: (skin, n) =>
          `a ${skinOr(skin).land.farm.toLowerCase()} at ${n.good.farm.min}, the lowest good level, scores ${pts(n.lowFarmBonus)} more: high risk, since one level less and it dies`,
      },
    ],
    tip: (skin, n) => {
      const sk = skinOr(skin);
      return `For every live ${sk.land.farm.toLowerCase()} at a good level, in the ${sk.terms.block} you ${sk.terms.intensive} this round: the ${sk.terms.block}'s yield, and ${pts(n.lowFarmBonus)} more if it is at ${n.good.farm.min}. Your ${sk.terms.intensive} does not lower a ${sk.land.farm.toLowerCase()} already at ${n.good.farm.min}, but it does lower ${sk.land.nature.toLowerCase()}`;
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
        `${sk.rules.drain} cannot lower a cell protected this round (▼ struck through); ${sk.rules.wet} cannot raise a cell farmed intensely this round (▲ struck through).`,
      ],
      aim: "ideal",
    };
  },
  Pb: (skin, n) => {
    const sk = skinOr(skin);
    return {
      move: `Click any cell to drill a ${sk.terms.well} there for this round: it pumps ${n.well.pump} level from that cell and from each cell beside it (up to 5 cells). Next round it is gone.`,
      limits: [
        `The ${sk.terms.wellSite}s are fixed cells of the map, the same all game; only the player who knows ${sk.terms.wellSite}s sees them. A ${sk.terms.well} is drilled anew each round, on a site or not: on a site, every level it pumps counts double.`,
        "It does not pump a dead cell, a cell at 0 or a cell protected this round.",
        `A cell pumped by two ${sk.terms.well}s shares its water between them.`,
        `Not the cell your ${sk.terms.well} stood on last round.`,
      ],
    };
  },
  Pc: (skin, n) => {
    const sk = skinOr(skin);
    return {
      move: `Click a ${sk.terms.block} of 2 × 2 cells: ${sign(n.protect)} on each (not above ${MAX_LEVEL}), and no use may lower them this round (▼ struck through).`,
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
      move: `Click a ${sk.terms.block} of 2 × 2 cells: ${sign(n.intensive)} on its ${sk.land.nature.toLowerCase()} cells and on its ${sk.land.farm.toLowerCase()}s above level ${n.good.farm.min}, and no use may raise them this round (▲ struck through).`,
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

/** Each power's entries in the key to the board: what its uses leave on a tile, this round only. */
export const KEY_LOOK: Record<PLabel, (skin: Skin | null, n: GameNumbers) => KeyEntry[]> = {
  Pa: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "rule",
        swatch: (
          <>
            <PowerChip p="Pa" skin={skin} mark={RULE_MARK.drain} />
            <PowerChip p="Pa" skin={skin} mark={RULE_MARK.wet} />
            <PowerChip p="Pa" skin={skin} mark={RULE_MARK.shelter} />
          </>
        ),
        text: `${sk.rules.drain} ${sign(n.rule.drain)}, ${sk.rules.wet} ${sign(n.rule.wet)}, ${sk.rules.shelter}`,
        tip: `The ${sk.powers.Pa.name.toLowerCase()}'s use, on the 9 cells of a province, this round only. ${sk.rules.shelter}: the weather skips them (the forecast struck through)`,
      },
    ];
  },
  Pb: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "well",
        swatch: (
          <>
            <PowerChip p="Pb" skin={skin} />
            <PowerChip p="Pb" skin={skin} mark={{ glyph: "→" }} />
          </>
        ),
        text: `${cap(sk.terms.well)}, → to the ${sk.terms.well}`,
        tip: `A ${sk.terms.well} pumps ${n.well.pump} level from its cell and from each side neighbour (the arrow points to the ${sk.terms.well}), this round only. Not from a dead cell, a cell at 0 or a cell protected this round. It delivers ${n.well.yieldAtSite} water per level at a ${sk.terms.wellSite}, ${n.well.yieldElsewhere} elsewhere`,
      },
    ];
  },
  Pc: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "protect",
        swatch: (
          <>
            <PowerChip p="Pc" skin={skin} />
            <GuardSwatch guard="noLower" p="Pc" />
          </>
        ),
        text: `${cap(sk.terms.protect)} ${sign(n.protect)}, no lowering`,
        tip: `${cap(sk.terms.protect)} a ${sk.terms.block} of 2 × 2 cells: ${sign(n.protect)} on each (no effect on a cell already at 5), and ${GUARD_LOOK.noLower.says} (▼ struck through)`,
      },
    ];
  },
  Pd: (skin, n) => {
    const sk = skinOr(skin);
    return [
      {
        key: "intensive",
        swatch: (
          <>
            <PowerChip p="Pd" skin={skin} />
            <GuardSwatch guard="noRaise" p="Pd" />
          </>
        ),
        text: `${cap(sk.terms.intensive)} ${sign(n.intensive)}, no raising`,
        tip: `${cap(sk.terms.intensive)} a ${sk.terms.block} of 2 × 2 cells: ${sign(n.intensive)} on each ${sk.land.nature.toLowerCase()} cell and on each ${sk.land.farm.toLowerCase()} cell above level ${n.good.farm.min} (a ${sk.land.farm.toLowerCase()} at ${n.good.farm.min} is not lowered), and ${GUARD_LOOK.noRaise.says} (▲ struck through)`,
      },
    ];
  },
};
