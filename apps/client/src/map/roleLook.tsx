import {
  blockOf,
  type GameNumbers,
  type GroundType,
  type LayerId,
  type LayerView,
  LET_IN,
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

/** A mark in a layer's colour, typed like the layer's key (● habitat, ■ yield). */
function LayerDots({ p, glyph }: { p: PLabel; glyph: string }) {
  return <span style={{ color: kColour(p) }}>{glyph}</span>;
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
 * How each power scores, as a tiny worked example in the board's own look (AR-72): what has to
 * stand on the board (`earns`, pieces of a tile) and the points it brings are drawn by ScoreSum
 * (parts.tsx) as `earns → +1` (`pts` when it is not 1, `also`: a second example). Each power scores
 * only on what its own use reached this round, so the example starts with the use's chip. It never
 * shows a layer's values: only the kind of thing that counts. `tip` says it in words, in the skin's
 * names, with the numbers of the rules (LET_IN).
 */
export interface ScoreExample {
  earns: (skin: Skin | null) => ReactNode;
  /** The points it brings, e.g. "+2". */
  pts: string;
}
export const SCORE_LOOK: Record<
  PLabel,
  ScoreExample & { also?: ScoreExample; tip: (skin: Skin | null) => string }
> = {
  // each live cell of the province it acted on: at its ground's ideal level 2, moved closer to it 1
  Pa: {
    earns: (skin) => (
      <>
        <PowerChip p="Pa" skin={skin} />
        <span className="map-sw">✓</span>
      </>
    ),
    pts: `+${LET_IN.score.atIdeal}`,
    also: {
      earns: (skin) => (
        <>
          <PowerChip p="Pa" skin={skin} />
          <span className="map-sw">→✓</span>
        </>
      ),
      pts: `+${LET_IN.score.toward}`,
    },
    tip: (skin) =>
      `For every live cell of the province you acted on, after all the uses of the round: ${LET_IN.score.atIdeal} points if it is at the ideal ${skinOr(skin).terms.water} level of its ground type (✓), ${LET_IN.score.toward} point if your use moved it closer to that ideal but it is not there yet (→✓), else 0`,
  },
  // water delivered: the well's chip, a droplet; at a well site every level counts for more
  Pb: {
    earns: (skin) => (
      <>
        <PowerChip p="Pb" skin={skin} />
        <Icon name="water" size={16} />
        <Swatch>
          <SiteMark x={10} y={10} colour={kColour("Kb")} />
        </Swatch>
      </>
    ),
    pts: `+${LET_IN.well.yieldAtSite}`,
    also: {
      earns: (skin) => (
        <>
          <PowerChip p="Pb" skin={skin} />
          <Icon name="water" size={16} />
        </>
      ),
      pts: `+${LET_IN.well.yieldElsewhere}`,
    },
    tip: (skin) => {
      const sk = skinOr(skin);
      return `Your ${sk.terms.well} pumps ${LET_IN.well.pump} level from its own cell and from each side neighbour that is alive, above 0 and not protected this round. Points: the ${sk.terms.water} it delivers, ${LET_IN.well.yieldAtSite} for every level pumped at a ${sk.terms.wellSite}, ${LET_IN.well.yieldElsewhere} elsewhere`;
    },
  },
  // habitat value of the block's live nature at a good level: the use's chip, one dot per point
  Pc: {
    earns: (skin) => (
      <>
        <PowerChip p="Pc" skin={skin} />
        <span className="strong">✓</span>
        <LayerDots p="Pc" glyph="●" />
      </>
    ),
    pts: "+1",
    tip: (skin) => {
      const sk = skinOr(skin);
      return `One point for every point of habitat value of a live ${sk.land.nature.toLowerCase()} cell at a good level, in the ${sk.terms.block} you ${sk.terms.protect} this round`;
    },
  },
  // yield of the block's live farms at a good level: the use's chip, a tick, one square per point
  Pd: {
    earns: (skin) => (
      <>
        <PowerChip p="Pd" skin={skin} />
        <span className="strong">✓</span>
        <LayerDots p="Pd" glyph="■" />
      </>
    ),
    pts: "+1",
    tip: (skin) => {
      const sk = skinOr(skin);
      return `For every live ${sk.land.farm.toLowerCase()} at a good level, in the ${sk.terms.block} you ${sk.terms.intensive} this round: the ${sk.terms.block}'s yield. Your ${sk.terms.intensive} does not lower a ${sk.land.farm.toLowerCase()} already at ${LET_IN.good.farm.min}, but it does lower ${sk.land.nature.toLowerCase()}`;
    },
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
