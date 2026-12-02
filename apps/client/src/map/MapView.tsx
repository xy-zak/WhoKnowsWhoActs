import {
  type Board,
  type CellForecast,
  type CellState,
  type Crop,
  cellAt,
  cellsOfProvince,
  cellsOfUse,
  columnLetter,
  goodRange,
  keyOfUse,
  type LayerView,
  type PLabel,
  PROVINCES,
  type Province,
  type ProvinceRule,
  parseCell,
  provinceOf,
  roleOfLayer,
  type Skin,
  type Use,
} from "@wkwa/shared";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, kColour, kOnColour, seatColour } from "../ui/components";
import { LineIcons, SvgIcon } from "../ui/Icon";
import type { IconName } from "../ui/icons";
import { landLetter, layerName, levelName, provinceName, ruleName, skinOr } from "./names";
import { CROP_GLYPH, chipGlyph, LAYER_LOOK, layerKey, layerMark, ROLE_ICON, RULE_GLYPH } from "./roleLook";
import "./map.css";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE BOARD — the shared 6 × 6 map of the water game, drawn as a board game
 * (docs/UI-RULES.md § 20). Every cell is a rounded tile with an edge under it,
 * in its land's tint (no land icon), and every tile has the same slots; all a
 * tile says is inside it. Two shapes only: ROUND BADGES for what the map says
 * about the cell, ROUNDED-SQUARE CHIPS for what the players do to it.
 *   top      its state at the left, in round badges filled in their power's
 *            colour: ◆ bought, ▲ / ▼ the crop advised for it this round; at
 *            the right the weather forecast (rain +1 / sun −1), which acts at
 *            the start of the next round
 *   middle   its water: one droplet per level it has (0–5), and nothing else
 *   chips    every use that acts on the tile, one chip each, in its power's
 *            colour: the province's standing rule (tinted, no border; Hold
 *            does nothing and has none), then proposals (outlined,
 *            see-through), planned uses (filled) and locked-in ones (filled,
 *            ink ring). A use has a chip on every tile it reaches: a rule on
 *            its province's cells, a well on its cell (pump) and the cells
 *            beside it (an arrow to the well), a parcel on both cells, a crop
 *            on the farms of its block. A chip carries its option's glyph
 *            (roleLook.tsx) and its label (a slot, a proposer)
 *   bottom   the viewer's knowledge at the left, one round badge per layer in
 *            its colour (ground letter and ideal level, well site, habitat
 *            dots, crop-yield squares; roleLook.tsx); at the right a chip with
 *            what the viewer's own uses do here, or between rounds what changed
 * A dead cell fades under a red hatching. Provinces are framed and named;
 * nothing else is drawn between or round the tiles. Nothing is dashed. The
 * use under the pointer shows its reach before it is placed: the tiles it
 * would change lift off the board (chips and all) and the rest of the board
 * dims (red where it cannot go). Land is told by its tint (farms lighter).
 * ═══════════════════════════════════════════════════════════════════════════ */

interface ViewChange {
  x: number;
  y: number;
  w: number;
  h: number;
  zoom: number;
}

/** A use drawn on the map. */
export interface MapUse {
  use: Use;
  /** The power of the use (its colour). */
  power: PLabel;
  /** proposal: see-through piece · plan: solid · locked: solid and thick. */
  style: "proposal" | "plan" | "locked";
  /** Short label next to the piece, e.g. "2" (a slot) or "S3" (a proposer). */
  label?: string;
  seat?: number | null;
}

/** What the viewer's own uses do to a cell this round (its badge, bottom right). */
export interface CellEffect {
  power: PLabel;
  /** Change of the water level (after clamping to 1–5). */
  delta: number;
  /** The use buys this cell (the nature fund). */
  bought?: boolean;
  /** The crop the use puts the farm on (the farm advisory), and whether it does well on it. */
  crop?: Crop | null;
  good?: boolean;
  /** The use under the pointer, not placed yet. */
  preview?: boolean;
}

/** What the strip of a play tile shows for a cell: the terms the viewer can know and where they lead. */
export type CellProjection = Pick<
  CellForecast,
  "rule" | "ruleMine" | "weather" | "acted" | "next" | "lost" | "touched"
>;

/** One term in a play tile's strip: a standing rule, the viewer's use, the others (?), shown in order. */
interface Term {
  key: string;
  kind: "standing" | "plan" | "locked" | "preview" | "others";
  power: PLabel | null;
  /** Its glyph, or null for the power's icon. */
  glyph: string | null;
  text?: string;
}

/** The cells the use under the pointer would reach: they lift, on an edge in its power's colour. */
export interface MapReach {
  cells: readonly string[];
  power: PLabel;
  /** A proposal (see-through, like its piece). */
  proposal: boolean;
  /** The use cannot be placed here: the tiles stay down, washed in the danger colour. */
  blocked: boolean;
}

export interface MapViewProps {
  board: Board;
  skin: Skin | null;
  /** The public map (null before a stage starts: an empty grid). */
  cells: Readonly<Record<string, CellState>> | null;
  rules?: Readonly<Record<Province, ProvinceRule>> | null;
  weather?: Readonly<{ wetter: readonly string[]; drier: readonly string[] }> | null;
  /** Knowledge layers drawn on the map (a player: their own; the facilitator: the ones chosen). */
  layers?: readonly LayerView[];
  uses?: readonly MapUse[];
  /** The reach of the use under the pointer (the play screen). */
  reach?: MapReach | null;
  /** What the viewer's own uses do, by cell (the play screen). */
  effects?: Readonly<Record<string, CellEffect>> | null;
  /** Cells to point out (e.g. the cells of a proposal the pointer is on): they lift, on an ink edge. */
  highlight?: readonly string[] | null;
  selectedCell?: string | null;
  /** Between rounds: the net change of the cells that changed (before → after). */
  changes?: Readonly<Record<string, { from: CellState; to: CellState }>> | null;
  /** Live "who is hovering where" markers (facilitator mirrors and composite), by cell. */
  hoverMarkers?: Array<{ seat: number; regionId: string }>;
  /** Column letters and row numbers around the grid. */
  showAxes?: boolean;
  /**
   * The play screen's tile (option A, AR-68): the cell NOW above (state, knowledge, water and its good
   * levels), the NEXT round in a strip below (what will act, in order, and where the cell ends up).
   * Without it a tile shows every use as a chip (the facilitator's maps).
   */
  play?: boolean;
  /** Play: the forecast of every cell (the standing rule, the viewer's own uses, the weather). */
  projection?: Readonly<Record<string, CellProjection>> | null;
  /** Play: the viewer's power (their own rules are the rule term itself). */
  viewer?: PLabel | null;
  /** Small maps (mirrors): no province names, no labels, no badges. */
  compact?: boolean;
  interactive?: boolean;
  /** The pointer can place nothing here right now (a not-allowed cursor). */
  blocked?: boolean;
  zoomable?: boolean;
  onCellClick?: (cell: string) => void;
  onCellEnter?: (cell: string) => void;
  onCellLeave?: (cell: string) => void;
  /** Debounced (500 ms) after pan/zoom settles. */
  onViewChange?: (v: ViewChange) => void;
  /** Extra hover text per cell. */
  tip?: (cell: string) => string | undefined;
  /** Hover text on the cells (the play screen shows it under the board instead, out of the way). */
  cellTips?: boolean;
}

/* Geometry in SVG user units. */
const S = 120; // cell side
const GAP = 8; // gap between cells
const PGAP = 10; // extra gap between provinces (a little more than between cells)
const AXIS = 34; // room for column letters / row numbers
const BAND = 30; // room above the grid for the northern provinces' names, and below it for the southern ones
const DROP_STEP = 21; // droplets: one per level, side by side
const DROP_SIZE = 19;
const EDGE = 5; // a tile's edge (its thickness, under it), and how far a tile lifts
/* The slots of a tile, from its top edge. */
const DROP_TOP = 40; // the droplets
const CHIP_TOP = 65; // the row of chips
const CHIP_H = 22;
const CHIP_GAP = 3;
const PAD = 8; // inside a tile's edge
const TILE_R = 10; // a tile's rounded corners
const BADGE_R = 11;
const STRIP_H = 32; // a play tile's strip: the next round
const TERM_H = 20; // a round badge (what the map says: state, weather, knowledge); chips are rounded squares

export { ROLE_ICON } from "./roleLook";

/** One chip in a tile's row: a use that acts on the tile, or its province's standing rule. */
interface Chip {
  key: string;
  power: PLabel;
  style: "standing" | MapUse["style"];
  /** Its option's glyph, or null for the power's icon. */
  glyph: string | null;
  label?: string;
  seat?: number | null;
}

function layout(board: Pick<Board, "cols" | "rows">, axes: boolean) {
  const left = axes ? AXIS : 6;
  const top = (axes ? AXIS : 6) + BAND;
  const halfC = board.cols / 2;
  const halfR = board.rows / 2;
  const x = (col: number) => left + col * (S + GAP) + (col >= halfC ? PGAP : 0);
  const y = (row: number) => top + row * (S + GAP) + (row >= halfR ? PGAP : 0);
  const width = x(board.cols - 1) + S + 8;
  const height = y(board.rows - 1) + S + BAND + 6;
  return { x, y, width, height };
}

function boardBox(board: Pick<Board, "cols" | "rows">, axes: boolean): [number, number, number, number] {
  const l = layout(board, axes);
  return [0, 0, l.width, l.height];
}

/** Description of a cell for its hover text: id, land, level, state. */
function cellSummary(skin: Skin | null, id: string, c: CellState | undefined): string {
  if (!c) return id;
  const sk = skinOr(skin);
  const parts = [id, sk.land[c.land], `${sk.terms.water} ${c.water} (${levelName(skin, c.water)})`];
  if (c.lost) parts.push(sk.terms.lost);
  if (c.bought) parts.push(sk.terms.bought);
  if (c.crop) parts.push(sk.crops[c.crop]);
  return parts.join(" · ");
}

/** What is on a cell, in words: id, land, level, state, weather, the change this round, the layers. */
export function describeCell(
  skin: Skin | null,
  id: string,
  m: Pick<MapViewProps, "board" | "cells" | "weather" | "layers" | "changes" | "rules">,
): string {
  const sk = skinOr(skin);
  const parts = [cellSummary(skin, id, m.cells?.[id])];
  // the standing rule of its province (it acts on the cell every round)
  if (m.rules && parseCell(id)) {
    const p = provinceOf(m.board, id);
    parts.push(`${provinceName(skin, p)}: ${ruleName(skin, m.rules[p])}`);
  }
  if (m.weather?.wetter.includes(id)) parts.push(`weather: ${sk.terms.wetter} (+1)`);
  if (m.weather?.drier.includes(id)) parts.push(`weather: ${sk.terms.drier} (−1)`);
  const ch = m.changes?.[id];
  if (ch) parts.push(`this round: ${ch.from.water} → ${ch.to.water}`);
  for (const l of m.layers ?? []) {
    const text = roleOfLayer(l.k).layer.textAt(sk, l, id);
    if (text) parts.push(l.layer === "sites" ? text : `${layerName(skin, l.k)}: ${text}`);
  }
  return parts.join(" · ");
}

/** A signed change, "+1" / "−1" / "−0.5" / "0". */
export function signed(n: number): string {
  const v = Math.round(n * 10) / 10;
  return v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0";
}

/** The text of an effect badge: "−1", "◆" (bought), "▲✓" / "▲✗" (a crop: the farm does well on it or not). */
function effectText(e: CellEffect): string {
  if (e.bought) return "◆";
  if (e.crop) return `${CROP_GLYPH[e.crop]}${e.good ? "✓" : "✗"}`;
  return signed(e.delta);
}

/** A droplet in a 20 × 20 box. */
const DROP = "M10 1.5 C10 1.5 3.2 9.6 3.2 13.4 a6.8 6.8 0 0 0 13.6 0 C16.8 9.6 10 1.5 10 1.5 Z";

export function MapView(props: MapViewProps) {
  const {
    board,
    skin,
    cells,
    rules = null,
    weather = null,
    layers = [],
    uses = [],
    reach = null,
    effects = null,
    highlight = null,
    selectedCell = null,
    changes = null,
    hoverMarkers = [],
    showAxes = true,
    compact = false,
    interactive = false,
    blocked = false,
    zoomable = false,
    cellTips = true,
    play = false,
    projection = null,
    viewer = null,
  } = props;
  const { cols, rows } = board;
  const geo = useMemo(() => layout({ cols, rows }, showAxes), [cols, rows, showAxes]);
  const base = useMemo(() => boardBox({ cols, rows }, showAxes), [cols, rows, showAxes]);
  const [vb, setVb] = useState(base);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vb: typeof vb; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onViewChange = props.onViewChange;

  useEffect(() => setVb(base), [base]);

  const emitView = useCallback(
    (next: typeof vb) => {
      if (!onViewChange) return;
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(() => {
        onViewChange({
          x: Math.round(next[0]),
          y: Math.round(next[1]),
          w: Math.round(next[2]),
          h: Math.round(next[3]),
          zoom: Math.round((base[2] / next[2]) * 100) / 100,
        });
      }, 500);
    },
    [onViewChange, base],
  );

  const clamp = useCallback(
    (v: typeof vb): typeof vb => {
      const minW = base[2] / 4;
      const w = Math.min(base[2], Math.max(minW, v[2]));
      const h = (w / base[2]) * base[3];
      const x = Math.min(base[0] + base[2] - w, Math.max(base[0], v[0]));
      const y = Math.min(base[1] + base[3] - h, Math.max(base[1], v[1]));
      return [x, y, w, h];
    },
    [base],
  );

  const toSvg = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return [0, 0];
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  };

  const zoomBy = (factor: number, cx?: number, cy?: number) => {
    setVb((cur) => {
      const [px, py] = cx === undefined ? [cur[0] + cur[2] / 2, cur[1] + cur[3] / 2] : [cx, cy!];
      const w = cur[2] / factor;
      const h = cur[3] / factor;
      const next = clamp([px - ((px - cur[0]) / cur[2]) * w, py - ((py - cur[1]) / cur[3]) * h, w, h]);
      emitView(next);
      return next;
    });
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !zoomable) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [x, y] = toSvg(e.clientX, e.clientY);
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });

  const onPointerDown = (e: PointerEvent) => {
    if (!zoomable || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, vb, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) (e.currentTarget as Element).setPointerCapture(e.pointerId);
    d.moved = true;
    const svg = svgRef.current!;
    const scale = d.vb[2] / svg.clientWidth;
    setVb(clamp([d.vb[0] - dx * scale, d.vb[1] - dy * scale, d.vb[2], d.vb[3]]));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      emitView(vb);
    }
  };

  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";

  const all: string[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) all.push(cellAt(col, row));
  const xy = (id: string): [number, number] | null => {
    const c = parseCell(id);
    return c && c.col < cols && c.row < rows ? [geo.x(c.col), geo.y(c.row)] : null;
  };

  const wetter = new Set(weather?.wetter ?? []);
  const drier = new Set(weather?.drier ?? []);

  const tipText = (id: string): string =>
    [describeCell(skin, id, { board, cells, weather, layers, changes, rules }), props.tip?.(id)]
      .filter(Boolean)
      .join(" · ");

  const provinceBox = (p: Province) => {
    const pts = cellsOfProvince(board, p)
      .map((id) => xy(id))
      .filter((q): q is [number, number] => q !== null);
    const x0 = Math.min(...pts.map((q) => q[0]));
    const y0 = Math.min(...pts.map((q) => q[1]));
    return { x0, y0, x1: Math.max(...pts.map((q) => q[0])) + S, y1: Math.max(...pts.map((q) => q[1])) + S };
  };

  /* ── chips: every use, and every standing rule that acts, on each tile it reaches ── */
  const chipsAt = new Map<string, Chip[]>();
  const addChip = (cell: string, chip: Chip) => chipsAt.set(cell, [...(chipsAt.get(cell) ?? []), chip]);
  for (const p of PROVINCES) {
    const r = rules?.[p];
    if (!r || r === "hold") continue;
    for (const id of cellsOfProvince(board, p))
      addChip(id, { key: `standing-${p}`, power: "Pa", style: "standing", glyph: RULE_GLYPH[r] });
  }
  for (const u of uses) {
    const key = `${u.style}-${keyOfUse(u.use)}-${u.label ?? ""}`;
    for (const cell of cellsOfUse(board, u.use, cells))
      addChip(cell, {
        key,
        power: u.power,
        style: u.style,
        glyph: chipGlyph(u.use, cell),
        label: u.label,
        seat: u.seat,
      });
  }
  const chipWidth = (ch: Chip) => (ch.label && !compact ? 24 + 7.5 * ch.label.length : 24);
  /** One chip, its left end at x: tinted (standing), outlined (proposal) or filled (planned; locked: ink ring). */
  const chip = (ch: Chip, x: number, y: number) => {
    const k = kColour(ch.power);
    const solid = ch.style === "plan" || ch.style === "locked";
    const ink = solid ? kOnColour(ch.power) : ch.style === "standing" ? "var(--text)" : k;
    const w = chipWidth(ch);
    return (
      <g
        key={ch.key}
        className={`map-chip ${ch.style}`}
        data-power={ch.power}
        data-glyph={ch.glyph ?? "icon"}
      >
        <rect
          x={x}
          y={y}
          width={w}
          height={CHIP_H}
          rx={5}
          style={{
            fill: solid
              ? k
              : ch.style === "standing"
                ? `color-mix(in oklab, ${k} 32%, var(--panel))`
                : "var(--panel)",
            stroke: ch.style === "locked" ? "var(--text)" : ch.style === "standing" ? "none" : k,
          }}
        />
        {ch.glyph ? (
          <text x={x + 12} y={y + 16} textAnchor="middle" className="map-chip-glyph" style={{ fill: ink }}>
            {ch.glyph}
          </text>
        ) : themed ? (
          <SvgIcon name={ROLE_ICON[ch.power]} x={x + 4} y={y + 3} size={16} color={ink} strokeWidth={1.9} />
        ) : (
          <text x={x + 12} y={y + 16} textAnchor="middle" className="map-chip-glyph" style={{ fill: ink }}>
            {ch.power.charAt(1)}
          </text>
        )}
        {ch.label && !compact && (
          <text
            x={x + 23}
            y={y + 15}
            className="map-chip-label"
            style={{ fill: ch.style === "proposal" && ch.seat ? seatColour(ch.seat) : ink }}
          >
            {ch.label}
          </text>
        )}
      </g>
    );
  };
  /** A tile's row of chips, side by side from the left; overlapping when there are more than fit. */
  const chipRow = (id: string, x: number, y: number): ReactNode[] => {
    const list = chipsAt.get(id) ?? [];
    if (!list.length) return [];
    const widths = list.map(chipWidth);
    const room = S - 2 * PAD;
    const total = widths.reduce((sum, w) => sum + w, 0) + CHIP_GAP * (list.length - 1);
    const last = widths[widths.length - 1]!;
    const squeeze = total > room && list.length > 1 ? (room - last) / (total - last) : 1;
    let at = 0;
    return list.map((ch, i) => {
      const node = chip(ch, x + PAD + at * squeeze, y + CHIP_TOP);
      at += widths[i]! + CHIP_GAP;
      return node;
    });
  };

  /* ── the strip of a play tile: the terms of the next round, in the order they act, and the result ── */
  const termWidth = (t: Term) =>
    8 + (t.glyph === null ? 13 : [...t.glyph].length * 8) + (t.text ? t.text.length * 6.5 + 1 : 0);
  const term = (t: Term, x: number, y: number) => {
    const k = t.power ? kColour(t.power) : "var(--faint)";
    const solid = t.kind === "plan" || t.kind === "locked";
    const ink =
      t.kind === "others"
        ? "var(--muted)"
        : solid
          ? kOnColour(t.power)
          : t.kind === "standing"
            ? "var(--text)"
            : k;
    const w = termWidth(t);
    const fill =
      t.kind === "others"
        ? "var(--term-others)"
        : solid
          ? k
          : t.kind === "standing"
            ? `color-mix(in oklab, ${k} 32%, var(--panel))`
            : "var(--panel)";
    const stroke = t.kind === "locked" ? "var(--text)" : t.kind === "standing" ? "none" : k;
    return (
      <g key={t.key} className={`map-term ${t.kind}`} data-term={t.kind} data-power={t.power ?? undefined}>
        <rect x={x} y={y} width={w} height={TERM_H} rx={5} style={{ fill, stroke }} />
        {t.glyph === null && t.power ? (
          themed ? (
            <SvgIcon
              name={ROLE_ICON[t.power]}
              x={x + 3.5}
              y={y + 3.5}
              size={13}
              color={ink}
              strokeWidth={2}
            />
          ) : (
            <text x={x + 10} y={y + 14} textAnchor="middle" className="map-term-text" style={{ fill: ink }}>
              {t.power.charAt(1)}
            </text>
          )
        ) : (
          <text x={x + 4} y={y + 14} className="map-term-text" style={{ fill: ink }}>
            {t.glyph}
          </text>
        )}
        {t.text && (
          <text x={x + w - 4} y={y + 14} textAnchor="end" className="map-term-text" style={{ fill: ink }}>
            {t.text}
          </text>
        )}
      </g>
    );
  };
  /** A small round weather badge in a strip (the forecast, or the weather that acted). */
  const weatherTerm = (kind: "wetter" | "drier", cx: number, cy: number) => (
    <g key="weather" className={`map-weather ${kind}`} data-weather={kind}>
      <circle className="map-round" cx={cx} cy={cy} r={TERM_H / 2} />
      {themed ? (
        <SvgIcon name={kind} x={cx - 6.5} y={cy - 6.5} size={13} color="var(--weather-ink)" strokeWidth={2} />
      ) : (
        <text className="map-round-glyph" x={cx} y={cy + 4} textAnchor="middle">
          {kind === "wetter" ? "▲" : "▼"}
        </text>
      )}
    </g>
  );
  /** The strip: its terms left to right (overlapping when they do not fit), then → and the result. */
  const strip = (
    id: string,
    x: number,
    y: number,
    o: {
      label: string;
      last: boolean;
      terms: Term[];
      weather: "wetter" | "drier" | null;
      from?: number;
      result: number;
      tone: "ok" | "warn" | "dead";
    },
  ) => {
    const top = y + S - STRIP_H;
    const r = TILE_R - 1;
    const resW = 22;
    const resX = x + S - PAD + 2 - resW;
    const arrowW = o.from !== undefined ? 20 : 11;
    const room = resX - arrowW - (x + 5);
    const widths = [...o.terms.map(termWidth), ...(o.weather ? [TERM_H] : [])];
    const total = widths.reduce((a, b) => a + b, 0) + 3 * Math.max(0, widths.length - 1);
    const lastW = widths[widths.length - 1] ?? 0;
    const squeeze = total > room && widths.length > 1 ? (room - lastW) / (total - lastW) : 1;
    const ty = top + (STRIP_H - TERM_H) / 2 + 1;
    let at = 0;
    const nodes = o.terms.map((t, i) => {
      const node = term(t, x + 5 + at * squeeze, ty);
      at += widths[i]! + 3;
      return node;
    });
    if (o.weather) nodes.push(weatherTerm(o.weather, x + 5 + at * squeeze + TERM_H / 2, ty + TERM_H / 2));
    return (
      <g
        className={`map-strip${o.last ? " last" : ""}`}
        data-strip={o.last ? "last" : "next"}
        data-result={o.result}
      >
        <path
          className="map-strip-paper"
          d={`M ${x + 1} ${top} H ${x + S - 1} V ${y + S - 1 - r} A ${r} ${r} 0 0 1 ${x + S - 1 - r} ${y + S - 1} H ${x + 1 + r} A ${r} ${r} 0 0 1 ${x + 1} ${y + S - 1 - r} Z`}
        />
        <line className="map-strip-rule" x1={x + 1} y1={top} x2={x + S - 1} y2={top} />
        {!compact && (
          <g className="map-strip-label">
            <rect x={x + 7} y={top - 5} width={o.label.length * 5.6 + 6} height={10} rx={2} />
            <text x={x + 10} y={top + 3}>
              {o.label}
            </text>
          </g>
        )}
        {nodes}
        <text className="map-strip-arrow" x={resX - 3} y={ty + 14.5} textAnchor="end">
          {o.from !== undefined ? `${o.from}→` : "→"}
        </text>
        <g className={`map-result ${o.tone}`} data-tone={o.tone}>
          <rect x={resX} y={ty - 1} width={resW} height={TERM_H + 2} rx={6} />
          <text x={resX + resW / 2} y={ty + 15} textAnchor="middle">
            {o.result}
          </text>
        </g>
      </g>
    );
  };

  /* ── the tiles that lift: the reach of the use under the pointer (on an edge in its power's colour,
     or washed red and left down where it cannot go), else the cells pointed out (on an ink edge) ── */
  const lit = new Map<string, { edge: string; blocked: boolean }>();
  for (const id of highlight ?? []) lit.set(id, { edge: "var(--text)", blocked: false });
  for (const id of reach?.cells ?? [])
    lit.set(id, { edge: reach!.blocked ? "var(--danger)" : kColour(reach!.power), blocked: reach!.blocked });
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `map-dim-${uid}`;
  const hatchId = `map-dead-${uid}`;

  /* ── one cell ── */
  const drawCell = (id: string) => {
    const [x, y] = xy(id)!;
    const c = cells?.[id];
    const ch = changes?.[id];
    const fx = effects?.[id];
    const dropY = y + DROP_TOP + (compact ? 2 : 0);
    const x0 = x + (S - 5 * DROP_STEP) / 2 + (DROP_STEP - DROP_SIZE) / 2;
    // its water: one droplet per level it has in five fixed slots (a faint dot where it has none), on a
    // pale band at the land's good levels (a farm: its crop's); between rounds the droplets gained fall in
    const drops = c
      ? [1, 2, 3, 4, 5].map((i) => {
          if (i > c.water)
            return (
              <circle
                key={`d${i}`}
                className="map-slot"
                cx={x0 + (i - 1) * DROP_STEP + DROP_SIZE / 2}
                cy={dropY + DROP_SIZE * 0.68}
                r={2}
              />
            );
          const gotNow = ch !== undefined && i > ch.from.water;
          const cls = `map-drop full${gotNow ? " new" : ""}`;
          return (
            <g
              key={`d${i}`}
              transform={`translate(${x0 + (i - 1) * DROP_STEP} ${dropY}) scale(${DROP_SIZE / 20})`}
            >
              {themed ? <path className={cls} d={DROP} /> : <circle className={cls} cx={10} cy={11} r={8} />}
            </g>
          );
        })
      : null;
    const band = c && !c.lost ? goodRange(c) : null;
    const zone = band ? (
      <rect
        className="map-zone"
        data-good={`${band.min}-${band.max}`}
        x={x0 + (band.min - 1) * DROP_STEP - 3}
        y={dropY - 3}
        width={(band.max - band.min) * DROP_STEP + DROP_SIZE + 6}
        height={DROP_SIZE + 6}
        rx={7}
      />
    ) : null;
    const changed = ch
      ? ch.to.water !== ch.from.water
        ? signed(ch.to.water - ch.from.water)
        : ch.to.bought && !ch.from.bought
          ? "◆"
          : null
      : null;
    const badge = !compact && c ? (fx ? effectText(fx) : changed) : null;
    // the viewer's knowledge: one round badge per layer, side by side from the bottom left (roleLook.tsx)
    const knowledge: ReactNode[] = [];
    if (c)
      for (const l of layers) {
        // play: at the top right, leftwards (the top row is what the cell is); else at the bottom left
        const cx = play
          ? x + S - PAD - BADGE_R - knowledge.length * (2 * BADGE_R + 4)
          : x + PAD + BADGE_R + knowledge.length * (2 * BADGE_R + 4);
        const cy = play ? y + PAD + BADGE_R : y + S - PAD - BADGE_R;
        const m = layerMark(l, { id, cx, cy, colour: kColour(l.k), skin, land: c.land });
        if (!m) continue;
        knowledge.push(
          <g key={l.k} className="map-knowledge" data-layer={l.layer}>
            <circle className="map-round ring" cx={cx} cy={cy} r={BADGE_R} style={{ stroke: kColour(l.k) }} />
            {m}
          </g>,
        );
      }
    // its state, in round badges at the top left: bought, the crop advised for it
    const state = c
      ? [
          c.bought ? { k: "bought", glyph: "◆", power: "Pc" as const } : null,
          c.crop ? { k: `crop-${c.crop}`, glyph: CROP_GLYPH[c.crop], power: "Pd" as const } : null,
        ].filter((m) => m !== null)
      : [];
    const weatherHere = wetter.has(id) ? "wetter" : drier.has(id) ? "drier" : null;
    const up = lit.get(id);

    /* play: the next round in the strip (or, between rounds, what the last one did) */
    const here = chipsAt.get(id) ?? [];
    const proposals = here.filter((k) => k.style === "proposal");
    let next: ReactNode = null;
    if (play && c && !c.lost && ch) {
      if (ch.to.water !== ch.from.water || weatherHere)
        next = strip(id, x, y, {
          label: "last round",
          last: true,
          terms: [],
          weather: weatherHere,
          from: ch.from.water,
          result: ch.to.water,
          tone: ch.to.water === 0 ? "warn" : "ok",
        });
    } else if (play && c && !c.lost && projection?.[id]) {
      const f = projection[id]!;
      const terms: Term[] = [];
      // 1. the province's rule: the viewer's own new rule (the water board), or the standing one where it acts
      const ownRule =
        viewer === "Pa"
          ? here.find((k) => k.power === "Pa" && (k.style === "plan" || k.style === "locked"))
          : undefined;
      if (f.ruleMine)
        terms.push({
          key: "rule",
          kind: ownRule ? (ownRule.style as "plan" | "locked") : "preview",
          power: "Pa",
          glyph:
            ownRule?.glyph ??
            (f.rule < 0 ? RULE_GLYPH.drain : f.rule > 0 ? RULE_GLYPH.letin : RULE_GLYPH.hold),
        });
      else if (f.rule !== 0 && rules)
        terms.push({
          key: "rule",
          kind: "standing",
          power: "Pa",
          glyph: RULE_GLYPH[rules[provinceOf(board, id)]],
        });
      // 2. the viewer's own uses here (and the use under the pointer), with what they do
      const fx = effects?.[id];
      const fxHere = fx && !(fx.power === "Pa" && viewer === "Pa") ? fx : null;
      const mine = here.filter(
        (k) => k.power === viewer && viewer !== "Pa" && (k.style === "plan" || k.style === "locked"),
      );
      if (mine.length || fxHere)
        terms.push({
          key: "mine",
          kind: mine.some((k) => k.style === "locked") ? "locked" : mine.length ? "plan" : "preview",
          power: fxHere?.power ?? viewer,
          glyph: fxHere?.crop ? CROP_GLYPH[fxHere.crop] : fxHere?.bought ? "◆" : (mine[0]?.glyph ?? null),
          text: fxHere?.crop
            ? fxHere.good
              ? "✓"
              : "✗"
            : fxHere?.bought
              ? undefined
              : signed(fxHere?.delta ?? 0),
        });
      // 3. what the other players do: not known until the round resolves
      terms.push({ key: "others", kind: "others", power: null, glyph: "?" });
      next = strip(id, x, y, {
        label: "next",
        last: false,
        terms,
        // 4. the weather forecast acts last, after the deaths: not shown where the cell dies anyway
        weather: f.lost ? null : weatherHere,
        result: f.lost ? f.acted : f.next,
        tone: f.lost ? "dead" : f.next === 0 ? "warn" : "ok",
      });
    }
    // play: proposals are dots at the top until the tile is lifted, then chips above the strip
    const proposalNodes: ReactNode[] =
      play && proposals.length
        ? up
          ? (() => {
              let at = 0;
              return proposals.map((k) => {
                const node = chip(k, x + PAD + at, y + CHIP_TOP - 2);
                at += chipWidth(k) + CHIP_GAP;
                return node;
              });
            })()
          : proposals
              .slice(0, 4)
              .map((k, i, all) => (
                <circle
                  key={`p-${k.key}`}
                  className="map-proposal-dot"
                  data-proposal={k.power}
                  cx={x + S / 2 + (i - (all.length - 1) / 2) * 11}
                  cy={y + PAD + BADGE_R}
                  r={4}
                  style={{ stroke: kColour(k.power) }}
                />
              ))
        : [];
    return (
      <g
        key={id}
        data-cell={id}
        data-tip={interactive && cellTips ? tipText(id) : undefined}
        className={`map-cell-hit${interactive ? " interactive" : ""}${up ? (up.blocked ? " lit blocked" : " lit") : ""}`}
        style={up ? ({ "--edge": up.edge } as CSSProperties) : undefined}
        onClick={() => {
          if (suppressClick.current || !interactive) return;
          props.onCellClick?.(id);
        }}
        onPointerEnter={() => props.onCellEnter?.(id)}
        onPointerLeave={() => props.onCellLeave?.(id)}
      >
        <rect className="map-cell-edge" x={x} y={y + EDGE} width={S} height={S} rx={TILE_R} />
        <g className="map-tile">
          <rect
            className="map-cell"
            x={x}
            y={y}
            width={S}
            height={S}
            rx={TILE_R}
            style={{ fill: c ? `var(--land-${c.land})` : "var(--panel)" }}
          />
          {/* dead: the tile fades under a red hatching */}
          {c?.lost && (
            <rect
              className="map-dead"
              data-dead="true"
              x={x}
              y={y}
              width={S}
              height={S}
              rx={TILE_R}
              style={{ fill: `url(#${hatchId})` }}
              pointerEvents="none"
            />
          )}
          {up?.blocked && (
            <rect
              className="map-blocked-wash"
              x={x}
              y={y}
              width={S}
              height={S}
              rx={TILE_R}
              pointerEvents="none"
            />
          )}
          {c && (
            <g pointerEvents="none" className={c.lost ? "map-faded" : undefined}>
              {/* top left: its state; top right: the weather forecast (it acts at the start of the next round) */}
              {state.map((m, i) => (
                <g key={m.k} className="map-state" data-state={m.k}>
                  <circle
                    className="map-round filled"
                    cx={x + PAD + BADGE_R + i * (2 * BADGE_R + 4)}
                    cy={y + PAD + BADGE_R}
                    r={BADGE_R}
                    style={{ fill: kColour(m.power), stroke: kColour(m.power) }}
                  />
                  <text
                    className="map-round-glyph"
                    x={x + PAD + BADGE_R + i * (2 * BADGE_R + 4)}
                    y={y + PAD + BADGE_R + 4.5}
                    textAnchor="middle"
                    style={{ fill: kOnColour(m.power) }}
                  >
                    {m.glyph}
                  </text>
                </g>
              ))}
              {weatherHere && !play && (
                <g className={`map-weather ${weatherHere}`} data-weather={weatherHere}>
                  <circle
                    className="map-round"
                    cx={x + S - PAD - BADGE_R}
                    cy={y + PAD + BADGE_R}
                    r={BADGE_R}
                  />
                  {themed ? (
                    <SvgIcon
                      name={weatherHere}
                      x={x + S - PAD - BADGE_R - 7.5}
                      y={y + PAD + BADGE_R - 7.5}
                      size={15}
                      color="var(--weather-ink)"
                      strokeWidth={2}
                    />
                  ) : (
                    <text
                      className="map-round-glyph"
                      x={x + S - PAD - BADGE_R}
                      y={y + PAD + BADGE_R + 4.5}
                      textAnchor="middle"
                    >
                      {weatherHere === "wetter" ? "▲" : "▼"}
                    </text>
                  )}
                </g>
              )}
              {/* middle: its water, on its good levels */}
              {zone}
              {drops}
              {/* the uses that act on it: every one as a chip; play: proposals only (the rest is in the strip) */}
              {play ? proposalNodes : chipRow(id, x, y)}
              {/* bottom left: the viewer's knowledge */}
              {knowledge}
              {/* bottom right: what the viewer's uses do here, or what changed this round */}
              {next}
              {badge !== null && !play && (
                <g
                  key={`${badge}-${fx?.preview ? "p" : "f"}`}
                  className={`map-badge${fx ? (fx.preview ? " preview" : " mine") : " change"}`}
                  style={
                    fx
                      ? { ["--k" as string]: kColour(fx.power), ["--k-on" as string]: kOnColour(fx.power) }
                      : undefined
                  }
                >
                  <rect x={x + S - PAD - 36} y={y + S - PAD - CHIP_H} width={36} height={CHIP_H} rx={5} />
                  <text x={x + S - PAD - 18} y={y + S - PAD - 6} textAnchor="middle">
                    {badge}
                  </text>
                </g>
              )}
            </g>
          )}
        </g>
      </g>
    );
  };

  return (
    <div className={`map-wrap${blocked ? " blocked" : ""}`}>
      <svg
        ref={svgRef}
        viewBox={vb.join(" ")}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="img"
        aria-label={`Map: ${cols} × ${rows} cells in four provinces`}
      >
        <defs>
          {/* a dead cell's hatching: red strokes on a pale wash */}
          <pattern
            id={hatchId}
            width={9}
            height={9}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect className="map-dead-wash" width={9} height={9} />
            <line className="map-dead-line" x1={2} y1={0} x2={2} y2={9} />
          </pattern>
        </defs>
        {showAxes && (
          <g className="map-axis">
            {Array.from({ length: cols }, (_, col) => columnLetter(col)).map((letter, col) => (
              <text key={letter} x={geo.x(col) + S / 2} y={AXIS - 10} textAnchor="middle">
                {letter}
              </text>
            ))}
            {Array.from({ length: rows }, (_, row) => row + 1).map((n) => (
              <text key={`row-${n}`} x={AXIS - 10} y={geo.y(n - 1) + S / 2 + 7} textAnchor="end">
                {n}
              </text>
            ))}
          </g>
        )}

        {/* provinces: a frame (behind the cells) */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            return (
              <rect
                key={p}
                className="map-province-frame"
                x={b.x0 - 6}
                y={b.y0 - 6}
                width={b.x1 - b.x0 + 12}
                height={b.y1 - b.y0 + 12 + EDGE}
                rx={TILE_R + 5}
              />
            );
          })}
        </g>

        {all.map(drawCell)}

        {/* provinces: their names (northern ones above the map, southern ones below); their rules are on their tiles */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            return (
              <text
                key={p}
                x={b.x0 - 4}
                y={p.startsWith("N") ? b.y0 - 14 : b.y1 + 27}
                className="map-province-name"
              >
                {compact ? p : provinceName(skin, p)}
              </text>
            );
          })}
        </g>

        {/* the rest of the board dims while tiles are lifted (a veil with holes where they are) */}
        {lit.size > 0 && (
          <g pointerEvents="none">
            <mask id={maskId}>
              <rect x={0} y={0} width={geo.width} height={geo.height} fill="white" />
              {[...lit.keys()].map((id) => {
                const p = xy(id);
                return p ? (
                  <rect
                    key={id}
                    x={p[0] - GAP / 2}
                    y={p[1] - EDGE - GAP / 2}
                    width={S + GAP}
                    height={S + 2 * EDGE + GAP}
                    rx={TILE_R}
                    fill="black"
                  />
                ) : null;
              })}
            </mask>
            <rect
              className="map-dim"
              x={0}
              y={0}
              width={geo.width}
              height={geo.height}
              mask={`url(#${maskId})`}
            />
          </g>
        )}

        <g pointerEvents="none">
          {hoverMarkers.map((h) => {
            const p = xy(h.regionId);
            if (!p) return null;
            return (
              <rect
                key={`hover-${h.seat}`}
                className="map-presence"
                x={p[0] - 3}
                y={p[1] - 3}
                width={S + 6}
                height={S + 6}
                rx={TILE_R + 3}
                style={{ stroke: seatColour(h.seat) }}
              />
            );
          })}
          {selectedCell &&
            (() => {
              const p = xy(selectedCell);
              return p ? (
                <rect
                  className="map-selected"
                  x={p[0] - 5}
                  y={p[1] - 5}
                  width={S + 10}
                  height={S + 10}
                  rx={TILE_R + 5}
                />
              ) : null;
            })()}
        </g>
      </svg>
      {zoomable && (
        <LineIcons>
          <div className="map-controls">
            <Button
              iconOnly
              icon="zoomIn"
              title="Zoom in"
              tip="Zoom in (or scroll on the map)"
              onClick={() => zoomBy(1.4)}
            />
            <Button iconOnly icon="zoomOut" title="Zoom out" tip="Zoom out" onClick={() => zoomBy(1 / 1.4)} />
            <Button
              iconOnly
              icon="zoomReset"
              title="Reset view"
              tip="Show the whole map again"
              onClick={() => {
                setVb(base);
                emitView(base);
              }}
            />
          </div>
        </LineIcons>
      )}
    </div>
  );
}

/** Legend of the map's symbols, in the skin's words (and the viewer's layer). */
export function MapLegend({
  skin,
  layers = [],
  effects = null,
}: {
  skin: Skin | null;
  layers?: readonly LayerView[];
  /** Explain the effect badge (the play screen: the viewer's power). */
  effects?: PLabel | null;
}) {
  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";
  const icon = (name: IconName, letter: string) =>
    themed ? (
      <svg width="1.2em" height="1.2em" viewBox="0 0 24 24" aria-hidden className="legend-icon">
        <SvgIcon name={name} x={0} y={0} size={24} />
      </svg>
    ) : (
      <span className="strong">{letter}</span>
    );
  return (
    <div className="legend">
      <span>
        <span className="map-sw" style={{ background: "var(--land-farm)" }} />
        {sk.land.farm}
      </span>
      <span>
        <span className="map-sw" style={{ background: "var(--land-nature)" }} />
        {sk.land.nature}
      </span>
      <span data-tip="One droplet per level, 0 to 5">
        <svg width="1em" height="1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
          {themed ? (
            <path className="map-drop full" d={DROP} />
          ) : (
            <circle className="map-drop full" cx={10} cy={11} r={8} />
          )}
        </svg>
        1 {sk.terms.water.toLowerCase()} level
      </span>
      <span data-tip="The weather forecast: it acts at the start of the next round, after everyone's uses (none in the last round)">
        <span className="legend-round wetter">{icon("wetter", "▲")}</span>
        {sk.terms.wetter} +1
      </span>
      <span data-tip="The weather forecast: it acts at the start of the next round, after everyone's uses (none in the last round)">
        <span className="legend-round drier">{icon("drier", "▼")}</span>
        {sk.terms.drier} −1
      </span>
      <span>
        <span
          className="legend-round filled"
          style={{ ["--k" as string]: kColour("Pc"), ["--k-on" as string]: kOnColour("Pc") }}
        >
          ◆
        </span>
        {sk.terms.bought}
      </span>
      <span data-tip="A cell at 0 once everyone's uses have acted dies for good, farm or nature">
        <span className="map-sw dead" />
        {sk.terms.lost}
      </span>
      <span data-tip="A farm on a crop the farm advisory advised for this round">
        <span
          className="legend-round filled"
          style={{ ["--k" as string]: kColour("Pd"), ["--k-on" as string]: kOnColour("Pd") }}
        >
          {CROP_GLYPH.wet}
        </span>
        <span
          className="legend-round filled"
          style={{ ["--k" as string]: kColour("Pd"), ["--k-on" as string]: kOnColour("Pd") }}
        >
          {CROP_GLYPH.dry}
        </span>
        {sk.crops.wet}, {sk.crops.dry}
      </span>
      <span data-tip="A province's standing rule, on each of its tiles (Hold does nothing and has no chip)">
        <span className="legend-chip standing" style={{ ["--k" as string]: kColour("Pa") }}>
          {RULE_GLYPH.drain}
        </span>
        <span className="legend-chip standing" style={{ ["--k" as string]: kColour("Pa") }}>
          {RULE_GLYPH.letin}
        </span>
        {ruleName(skin, "drain")} −1, {ruleName(skin, "letin")} +1
      </span>
      <span data-tip="A use has a chip on every tile it acts on, in its power's colour">
        <span className="legend-chip proposal">·</span>
        <span className="legend-chip plan">·</span>
        <span className="legend-chip locked">·</span>
        proposed, planned, locked in
      </span>
      <span data-tip="The good water levels of the cell's land (a farm on a crop: the crop's)">
        <span className="legend-zone" />
        good levels
      </span>
      {effects && (
        <>
          <span data-tip="The strip at the foot of a tile: what acts on it next, in order (the standing rule, your uses, the others, the weather), and where it ends up">
            <span className="legend-strip">
              <span
                className="legend-badge"
                style={{ background: kColour(effects), color: kOnColour(effects) }}
              >
                −1
              </span>
              → <span className="legend-result">2</span>
            </span>
            next round
          </span>
          <span data-tip="What the other players do is not known until the round resolves: count on it">
            <span className="legend-chip others">?</span>
            the others
          </span>
          <span data-tip="Orange: at 0 next round (it dies unless it is saved then). Red: at 0 once the uses have acted, so it dies">
            <span className="legend-result warn">0</span>
            <span className="legend-result dead">0</span>
            at risk, dies
          </span>
        </>
      )}
      {layers.map((l) => (
        <span key={l.k} data-tip={sk.layers[l.k].description}>
          <span className="strong" style={{ color: kColour(l.k) }}>
            {layerKey(l, skin, kColour(l.k))}
          </span>
          {layerName(skin, l.k)}
          {LAYER_LOOK[l.layer].note ?? ""}
        </span>
      ))}
    </div>
  );
}
