import {
  blockOf,
  type Crop,
  cropRange,
  type GameNumbers,
  type GroundType,
  type LayerId,
  type LayerView,
  type PLabel,
  type ProvinceRule,
  type Skin,
  type Use,
} from "@wkwa/shared";
import type { ReactNode } from "react";
import type { IconName } from "../ui/icons";
import { skinOr } from "./names";

/* ═══════════════════════════════════════════════════════════════════════════
 * HOW EACH ROLE LOOKS ON THE PLAY SCREEN — the client's side of the roles.
 *
 * What a power does and what a layer holds is defined once, in
 * packages/shared/src/game/roles/ (one file per role). This file holds only
 * how they look: the icon of each power, the tiles of each option in the
 * action pool (docs/UI-RULES.md § 20.3), the glyph on a use's piece, and each
 * knowledge layer's mark on a tile and in the key. A new role, or a new
 * option, gets its look here; every name still comes from the skin.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** The icon of each power (its role badge and the pieces of its uses). */
export const ROLE_ICON: Record<PLabel, IconName> = {
  Pa: "rolePa",
  Pb: "rolePb",
  Pc: "rolePc",
  Pd: "rolePd",
};

/** Glyph of a province rule on the map: ▼ drain, ■ hold, ▲ let in. */
export const RULE_GLYPH: Record<ProvinceRule, string> = { drain: "▼", hold: "■", letin: "▲" };
/** Glyph of a crop: ▲ wet (does well one level higher), ▼ dry (one lower). */
export const CROP_GLYPH: Record<Crop, string> = { wet: "▲", dry: "▼" };

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");

/** One value of an option, as a tile in the action pool. */
export interface OptionTile {
  glyph: string;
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
        glyph: RULE_GLYPH[r],
        name: skin.rules[r],
        says: `${sign(n.rule[r])} for every cell of the province, every round, until changed${r === "drain" ? " (not bought cells)" : ""}.`,
      };
    },
  },
  parcel: {
    label: "Parcel",
    tile: (v) =>
      v === "down"
        ? { glyph: "↕", name: "Down", says: "The cell you click and the one below it." }
        : { glyph: "↔", name: "Across", says: "The cell you click and the one right of it." },
  },
  crop: {
    label: "Crop",
    tile: (v, skin, n) => {
      const c = v as Crop;
      const r = cropRange(n.good.farm, c, n.crop);
      return {
        glyph: CROP_GLYPH[c],
        name: skin.crops[c],
        says: `For this round, the farms of the block you click do well at ${r.min}–${r.max} instead of ${n.good.farm.min}–${n.good.farm.max}. The water stays as it is.`,
      };
    },
  },
};

/** The glyph on a use's piece: its option's (a rule, a crop), or null for the power's icon. */
export function pieceGlyph(use: Use): string | null {
  if (use.power === "rule") return RULE_GLYPH[use.rule];
  if (use.power === "crop") return CROP_GLYPH[use.crop];
  return null;
}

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

type ViewOf<L extends LayerId> = Extract<LayerView, { layer: L }>;

/** Where a layer's mark goes on a tile: its bottom-left corner, marks side by side. */
export interface MarkAt {
  id: string;
  /** Left end of the mark and the baseline of the tile's bottom row. */
  x: number;
  y: number;
  colour: string;
  skin: Skin | null;
  compact: boolean;
  /** The public state of the cell (a crop yield is marked on farms only). */
  land: "farm" | "nature" | null;
}

/** Each knowledge layer's look: its mark on a tile (null: none there) and its swatch in the key. */
export const LAYER_LOOK: {
  [L in LayerId]: {
    mark: (view: ViewOf<L>, at: MarkAt) => { node: ReactNode; width: number } | null;
    key: (view: ViewOf<L>, skin: Skin | null, colour: string) => ReactNode;
    /** A note after the layer's name in the key. */
    note?: string;
  };
} = {
  ground: {
    mark: (v, at) => {
      const g = v.ground[at.id];
      if (!g) return null;
      return {
        width: 18,
        node: (
          <text key="g" className="map-layer" x={at.x} y={at.y + 6} style={{ fill: at.colour }}>
            {groundLetter(at.skin, g)}
          </text>
        ),
      };
    },
    key: (_v, skin, colour) => (
      <>
        {(["peat", "clay", "sand"] as const).map((g) => groundLetter(skin, g)).join(" ")}{" "}
        <Swatch>
          <circle className="map-ideal" cx={10} cy={10} r={7} style={{ stroke: colour }} />
        </Swatch>
      </>
    ),
    note: " (ringed: the ideal level)",
  },
  sites: {
    mark: (v, at) =>
      v.sites.includes(at.id)
        ? { width: 22, node: <SiteMark key="s" x={at.x + 8} y={at.y} colour={at.colour} /> }
        : null,
    key: (_v, _skin, colour) => (
      <Swatch>
        <SiteMark x={10} y={10} colour={colour} />
      </Swatch>
    ),
  },
  habitat: {
    mark: (v, at) => {
      const n = v.habitat[at.id] ?? 0;
      if (!n) return null;
      return {
        width: n * 13,
        node: POINTS.slice(0, n).map((i) => (
          <circle
            key={`h${i}`}
            className="map-habitat"
            cx={at.x + 5 + i * 13}
            cy={at.y + 1}
            r={at.compact ? 6 : 5}
            style={{ fill: at.colour }}
          />
        )),
      };
    },
    key: () => "●●●",
  },
  // crop yield: small squares, one per point a farm that does well earns (on farms only)
  yield: {
    mark: (v, at) => {
      if (at.land !== "farm") return null;
      const n = Number(v.yields[blockOf(at.id)] ?? 0);
      if (!n) return null;
      const side = at.compact ? 11 : 9;
      return {
        width: n * (side + 4),
        node: POINTS.slice(0, n).map((i) => (
          <rect
            key={`y${i}`}
            className="map-yield"
            x={at.x + i * (side + 4)}
            y={at.y + 1 - side / 2}
            width={side}
            height={side}
            rx={2}
            style={{ fill: at.colour }}
          />
        )),
      };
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

/** A layer's mark on a tile, through its look (one call for any layer). */
export function layerMark(view: LayerView, at: MarkAt): { node: ReactNode; width: number } | null {
  const look = LAYER_LOOK[view.layer] as { mark: (v: LayerView, a: MarkAt) => ReturnType<typeof layerMark> };
  return look.mark(view, at);
}

/** A layer's swatch in the key. */
export function layerKey(view: LayerView, skin: Skin | null, colour: string): ReactNode {
  const look = LAYER_LOOK[view.layer] as { key: (v: LayerView, s: Skin | null, c: string) => ReactNode };
  return look.key(view, skin, colour);
}
