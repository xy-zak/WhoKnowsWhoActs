import {
  type Board,
  type CellForecast,
  type CellState,
  cellAt,
  cellsOfProvince,
  cellsOfUse,
  columnLetter,
  type DeepReadonly,
  goodRange,
  type KnownBoard,
  keyOfUse,
  knownOfLayer,
  type LayerView,
  LET_IN,
  P_LABELS,
  type PLabel,
  PROVINCES,
  type Province,
  parseCell,
  provinceOf,
  roleOfLayer,
  roleOfUse,
  type Skin,
  type Use,
  WEATHER_ROUNDS_TEXT,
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
import { Button, kColour, seatColour } from "../ui/components";
import { LineIcons } from "../ui/Icon";
import { layerName, levelName, provinceName, skinOr } from "./names";
import {
  DIR_GLYPH,
  type Dir,
  dirOf,
  GUARD_LOOK,
  GuardBadge,
  type GuardKind,
  KEY_LOOK,
  LAYER_LOOK,
  layerKey,
  layerMark,
  layerTarget,
  layerWorth,
  PointSquares,
  PowerChip,
  stepClass,
  TileSample,
  UseSquare,
} from "./roleLook";
import "./map.css";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE BOARD — the shared 6 × 6 map of the water game, drawn as a board game
 * (docs/UI-RULES.md § 20). Every cell is a rounded tile with an edge under it,
 * in its land's tint (no land icon), and every tile has the same slots; all a
 * tile says is inside it. Two shapes only: ROUND BADGES for what the map says
 * about the cell, ROUNDED-SQUARE CHIPS for what the players do to it.
 *   top      at the left what this round's uses shield the cell from, in round
 *            badges filled in their power's colour with the forbidden move
 *            struck through (▼ struck: protected, no use may lower it; ▲
 *            struck: farmed intensely, no use may raise it); at the right the
 *            weather forecast (rain +1 / sun −1), struck through on a
 *            sheltered province
 *   middle   its water: one droplet per level it has (0–5), and nothing else
 *   chips    every use that acts on the tile, one chip each, in its power's
 *            colour: proposals (a hollow speech bubble, with the proposer's
 *            badge where it is known), planned uses (filled) and locked-in
 *            ones (filled, ink ring). Every use acts in its
 *            round only. A use has a chip on every tile it reaches: the water
 *            board's Drain ▼, Wet ▲ or Shelter (umbrella) on its province's
 *            cells, a well on its cell (pump) and the cells beside it (an
 *            arrow to the well), protection and intensive farming on their
 *            block's 4 cells. A grey chip marks a province no use tends
 *            (reaches 2 of its cells): it dries out (−1). A chip carries its
 *            option's mark (roleLook.tsx) and its label (a slot, a proposer)
 *   bottom   the viewer's knowledge at the left, one round badge per layer in
 *            its colour (ground letter and ideal level, well site, habitat
 *            dots, crop-yield squares; roleLook.tsx); between rounds what changed
 * The play screen's tile reads NOW over NEXT (AR-68): the strip at its foot
 * holds what acts next, in order (the player's own use, the others as a grey
 * ?, or the drying −1? where none of the player's uses reaches, the weather)
 * and where the cell ends up. Above the strip, the player's own pieces: a
 * filled chip (the power's icon) for each use they planned, a hollow speech
 * bubble for their proposal, and one with a bright edge in their colour for
 * a proposal for them; the others' proposals wait as rings at the top until
 * the tile lifts. Solid is what will act, hollow a suggestion: a use under
 * the pointer lifts its tiles on a solid edge, a proposal on a hollow one.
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
  /**
   * A proposal: the power of the seat that made it, drawn as a small badge on its bubble (null: hidden
   * or unknown, a grey ?). Undefined: no badge (the facilitator's maps write the proposer instead).
   */
  from?: PLabel | null;
  /** The play screen: the viewer's own proposal, or one for the viewer; both always show as pieces. */
  standing?: "mine" | "forViewer";
}

/** What a play tile knows of where a cell is heading: from the viewer's own uses, the drying and the weather. */
export type CellProjection = Pick<
  CellForecast,
  | "weather"
  | "dry"
  | "acted"
  | "next"
  | "lost"
  | "touched"
  | "untended"
  | "protected"
  | "intensive"
  | "sheltered"
>;

/** A reached cell the use does nothing to: a short tag on its tile (`maybe`: not sure, from a proposal). */
export interface ReachNote {
  tag: string;
  /** Only possibly (a proposal on the table): marked but not greyed. */
  maybe?: boolean;
}

/** The cells the use under the pointer would reach: they lift, on an edge in its power's colour. */
export interface MapReach {
  cells: readonly string[];
  power: PLabel;
  /** A proposal: the tiles lift on a hollow edge, with a speech bubble (a use: on a solid edge). */
  proposal: boolean;
  /** The use cannot be placed here: the tiles stay down, washed in the danger colour. */
  blocked: boolean;
  /**
   * Reached cells the use does nothing to (a well on a dead cell, a +1 on a cell at 5): they are greyed
   * and say why in a short tag.
   */
  notes?: Readonly<Record<string, ReachNote>>;
}

export interface MapViewProps {
  board: Board;
  skin: Skin | null;
  /** The public map (null before a stage starts: an empty grid). */
  cells: Readonly<Record<string, CellState>> | null;
  weather?: Readonly<{ wetter: readonly string[]; drier: readonly string[] }> | null;
  /** Knowledge layers drawn on the map (a player: their own; the facilitator: the ones chosen). */
  layers?: readonly LayerView[];
  /**
   * What is known of the board's layers, for the cells a use reaches (a well on a well site reaches only
   * its own cell, rule set 15): the facilitator's maps pass the whole board. Left out, the layers drawn
   * (a player: only their own, so a well never shows a site the player does not know).
   */
  known?: DeepReadonly<KnownBoard> | null;
  uses?: readonly MapUse[];
  /**
   * Provinces that dry out (−1 on every cell): on the facilitator's maps those no planned use tends;
   * between rounds those no use tended (reached 2 of their cells). The play screen's strip takes it
   * from `projection` instead.
   */
  untended?: readonly Province[] | null;
  /** The reach of the use under the pointer (the play screen). */
  reach?: MapReach | null;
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
  /** Play: the forecast of every cell (the viewer's own uses, the drying, the weather, what they shield). */
  projection?: Readonly<Record<string, CellProjection>> | null;
  /** Play: the viewer's power (the colour of what their own uses shield). */
  viewer?: PLabel | null;
  /**
   * Play: what the use under the pointer earns, cell by cell, from the viewer's knowledge (null: they
   * cannot count it); its cells show these point squares instead of their worth at rest.
   */
  points?: Readonly<Record<string, number>> | null;
  /**
   * Play: the viewer's knowledge scores for another role (a separated round: the one they advise), so
   * its point squares are hollow, never read as their own.
   */
  pointsTheirs?: boolean;
  /**
   * Play: the change of water the viewer's own uses would make, cell by cell (their plan, or the use
   * under the pointer): the gauge greys in the steps it adds and greys out the steps it takes away.
   */
  ghost?: Readonly<Record<string, number>> | null;
  /** Small maps (mirrors): no province names, no labels, no badges. */
  compact?: boolean;
  interactive?: boolean;
  /** The pointer can place nothing here right now (a not-allowed cursor). */
  blocked?: boolean;
  zoomable?: boolean;
  onCellClick?: (cell: string) => void;
  onCellEnter?: (cell: string) => void;
  onCellLeave?: (cell: string) => void;
  /**
   * Where in the cell the pointer is, by quarter (x, y: 0.25 or 0.75 from its top-left), when it moves
   * into another quarter: a 2 × 2 area is picked round the corner nearest the pointer.
   */
  onCellPoint?: (cell: string, within: { x: number; y: number }) => void;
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
const NOTE_H = 20; // the height of a message on a tile (dies unless raised, no effect)
/**
 * The play tile's fixed places, from its top left (playTile): the water level across the top, a row
 * of three slots in the middle (weather left; pieces middle and right), the point squares at the
 * bottom. Every tile uses the same places, whatever it holds.
 */
const PT = {
  stepW: 17,
  stepH: 13,
  stepGap: 3,
  gaugeX: (S - (5 * 17 + 4 * 3)) / 2,
  gaugeY: 11,
  /** a use's square (and the weather badge's diameter) */
  piece: 28,
  midY: 58,
  leftX: 24,
  middleX: 60,
  rightX: 96,
  /** under the gauge: the tag of a reached cell the use leaves as it was */
  noteY: 31,
  bottomY: 97,
} as const;

export { ROLE_ICON } from "./roleLook";

/** One chip in a tile's row: a use that acts on the tile, or the drying of an untended province (grey). */
interface Chip {
  key: string;
  /** Null for the drying: nobody's use. */
  power: PLabel | null;
  style: MapUse["style"] | "dry";
  /** The direction it moves the water (the drying: down). */
  dir: Dir;
  label?: string;
  seat?: number | null;
  from?: PLabel | null;
  standing?: MapUse["standing"];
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
  else if (c.water <= 0) parts.push("dies this round unless raised");
  return parts.join(" · ");
}

/** What is on a cell, in words: id, land, level, state, weather, the change this round, the layers. */
export function describeCell(
  skin: Skin | null,
  id: string,
  m: Pick<MapViewProps, "board" | "cells" | "weather" | "layers" | "changes">,
): string {
  const sk = skinOr(skin);
  const parts = [cellSummary(skin, id, m.cells?.[id])];
  if (parseCell(id)) parts.push(provinceName(skin, provinceOf(m.board, id)));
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

/** The text of an effect badge: the change of the water level, "−1". */

/** A droplet in a 20 × 20 box. */
const DROP = "M10 1.5 C10 1.5 3.2 9.6 3.2 13.4 a6.8 6.8 0 0 0 13.6 0 C16.8 9.6 10 1.5 10 1.5 Z";

export function MapView(props: MapViewProps) {
  const {
    board,
    skin,
    cells,
    weather = null,
    layers = [],
    known: knownProp = null,
    uses = [],
    untended = null,
    reach = null,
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
    points = null,
    pointsTheirs = false,
    ghost = null,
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
    [describeCell(skin, id, { board, cells, weather, layers, changes }), props.tip?.(id)]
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

  /* ── chips: every use on each tile it reaches; on the facilitator's maps the drying of untended land ── */
  const chipsAt = new Map<string, Chip[]>();
  const addChip = (cell: string, chip: Chip) => chipsAt.set(cell, [...(chipsAt.get(cell) ?? []), chip]);
  const known = knownProp ?? Object.assign({}, ...layers.map((l) => knownOfLayer(l)));
  for (const u of uses) {
    const key = `${u.style}-${keyOfUse(u.use)}-${u.label ?? ""}`;
    for (const cell of cellsOfUse(board, u.use, known))
      addChip(cell, {
        key,
        power: u.power,
        style: u.style,
        dir: dirOf(u.use),
        // play: the viewer's own use is a filled chip with its mark alone (the slot is in the hand)
        label: play && u.style !== "proposal" ? undefined : u.label,
        seat: u.seat,
        from: u.from,
        standing: u.standing,
      });
  }
  if (!play)
    for (const p of untended ?? [])
      for (const id of cellsOfProvince(board, p))
        addChip(id, { key: `dry-${p}`, power: null, style: "dry", dir: "down", label: "−1" });

  /* ── what the round's planned and locked-in uses shield, by cell (their roles' guards) ── */
  const guardsAt = new Map<string, Array<{ guard: GuardKind; power: PLabel }>>();
  const shelteredAt = new Set<string>();
  for (const u of uses) {
    if (u.style === "proposal") continue;
    const g = roleOfUse(u.use).guards?.(board, u.use) ?? {};
    for (const guard of Object.keys(GUARD_LOOK) as GuardKind[])
      for (const id of g[guard] ?? [])
        guardsAt.set(id, [...(guardsAt.get(id) ?? []), { guard, power: u.power }]);
    for (const id of g.noWeather ?? []) shelteredAt.add(id);
  }

  const chipWidth = (ch: Chip) => (ch.label && !compact ? CHIP_H + 5 + 7.5 * ch.label.length : CHIP_H);
  /**
   * One piece, its top left at (x, y): a square in its power's colour with the black arrow of the way
   * it moves the water (UseSquare), and nothing else. A use is filled (locked in: an ink outline), a
   * proposal hollow (one for the viewer on a tint of its colour), the drying grey. The facilitator's
   * maps add its label. `size`: the square's side (the play tile's are larger).
   */
  const chip = (ch: Chip, x: number, y: number, size = CHIP_H) => {
    const k = ch.power ? kColour(ch.power) : "var(--term-others)";
    const proposal = ch.style === "proposal";
    return (
      <g
        key={ch.key}
        className={`map-chip ${ch.style}${ch.standing === "mine" ? " mine" : ch.standing === "forViewer" ? " for-me" : ""}`}
        data-power={ch.power ?? undefined}
        data-dir={ch.dir}
        data-standing={ch.standing}
        style={{ "--k": k } as CSSProperties}
      >
        <UseSquare
          dir={ch.dir}
          x={x}
          y={y}
          size={size}
          colour={k}
          hollow={proposal}
          locked={ch.style === "locked"}
          forMe={ch.standing === "forViewer"}
        />
        {ch.label && !compact && (
          <text
            x={x + size + 4}
            y={y + size / 2 + 4}
            className="map-chip-label"
            style={{ fill: proposal && ch.seat ? seatColour(ch.seat) : "var(--text)" }}
          >
            {ch.label}
          </text>
        )}
      </g>
    );
  };
  /** Chips side by side from the left of a tile, at row y; overlapping when there are more than fit. */
  const chipLine = (list: readonly Chip[], x: number, y: number, room = S - 2 * PAD): ReactNode[] => {
    if (!list.length) return [];
    const widths = list.map(chipWidth);
    const total = widths.reduce((sum, w) => sum + w, 0) + CHIP_GAP * (list.length - 1);
    const last = widths[widths.length - 1]!;
    const squeeze = total > room && list.length > 1 ? (room - last) / (total - last) : 1;
    let at = 0;
    return list.map((ch, i) => {
      const node = chip(ch, x + PAD + at * squeeze, y);
      at += widths[i]! + CHIP_GAP;
      return node;
    });
  };
  /** A tile's row of chips (the facilitator's maps): every use that acts on it. */
  const chipRow = (id: string, x: number, y: number): ReactNode[] =>
    chipLine(chipsAt.get(id) ?? [], x, y + CHIP_TOP);

  /* ── the tiles that lift: the reach of the use under the pointer (on an edge in its power's colour,
     or washed red and left down where it cannot go), else the cells pointed out (on an ink edge) ── */
  const lit = new Map<string, { edge: string; blocked: boolean; suggest: boolean; note?: ReachNote }>();
  for (const id of highlight ?? []) lit.set(id, { edge: "var(--text)", blocked: false, suggest: false });
  for (const id of reach?.cells ?? [])
    lit.set(id, {
      edge: reach!.blocked ? "var(--danger)" : kColour(reach!.power),
      blocked: reach!.blocked,
      suggest: reach!.proposal && !reach!.blocked,
      note: reach!.blocked ? undefined : reach!.notes?.[id],
    });
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `map-dim-${uid}`;
  const hatchId = `map-dead-${uid}`;
  const texId = `map-tex-${uid}`;

  /** The quarter of a cell the pointer is in: reported when it changes (a 2 × 2 area follows the nearest corner). */
  const quarter = useRef<string | null>(null);
  const pointQuarter = (id: string, x: number, y: number, e: PointerEvent) => {
    const [px, py] = toSvg(e.clientX, e.clientY);
    const within = { x: px - x < S / 2 ? 0.25 : 0.75, y: py - y < S / 2 ? 0.25 : 0.75 };
    const key = `${id}:${within.x}:${within.y}`;
    if (quarter.current === key) return;
    quarter.current = key;
    props.onCellPoint?.(id, within);
  };

  /**
   * A round weather badge at (cx, cy): the forecast as the way it moves the water, an Allo arrow (rain,
   * wetter: ↑; sun, drier: ↓), round so it never reads as a player's use; struck through where it is kept off.
   */
  const weatherBadge = (kind: "wetter" | "drier", cx: number, cy: number, kept: boolean, r = BADGE_R) => (
    <g
      key="weather"
      className={`map-weather ${kind}${kept ? " kept" : ""}`}
      data-weather={kind}
      data-sheltered={kept || undefined}
    >
      <circle className="map-round" cx={cx} cy={cy} r={r} />
      <text
        className="map-weather-arrow"
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontSize: r * 1.45 }}
      >
        {kind === "wetter" ? DIR_GLYPH.up : DIR_GLYPH.down}
      </text>
      {kept && (
        <line
          className="map-strike"
          x1={cx - r * 0.65}
          y1={cy - r * 0.65}
          x2={cx + r * 0.65}
          y2={cy + r * 0.65}
        />
      )}
    </g>
  );

  /**
   * The play screen's tile. Every kind of information has one place, the same on every tile (PT):
   *   top            the water level, five steps across, filled from the left; the viewer's target (their
   *                  knowledge's: a ground's ideal, a land's good levels) bracketed on it in that
   *                  knowledge's colour; the change the viewer's own uses would make there (their plan,
   *                  or the use under the pointer) greyed in (raised) or greyed out (lowered)
   *   under it       a short tag when the use under the pointer would do nothing here
   *   left-middle    the weather forecast (its holder only, in a round): ↑ rain, ↓ sun
   *   middle-middle, right-middle
   *                  the pieces: the viewer's uses and proposals (and the others' proposals while the
   *                  tile is lifted), each a square in its power's colour with its arrow
   *   bottom-middle  the point squares: what the cell is worth to the viewer's knowledge, or what the use
   *                  under the pointer earns there (none between rounds); or "dies unless raised"
   *   bottom corners the others' proposals as small rings (left); between rounds the change (right)
   * A dead cell shows none of this.
   */
  const playTile = (
    id: string,
    x: number,
    y: number,
    c: CellState,
    o: {
      up: { blocked: boolean; suggest: boolean; edge: string } | undefined;
      here: readonly Chip[];
      proposals: readonly Chip[];
      weatherHere: "wetter" | "drier" | null;
      sheltered: boolean;
      between: boolean;
      gained: number | null;
    },
  ): ReactNode => {
    if (c.lost) return null;
    const stepX = (l: number) => x + PT.gaugeX + (l - 1) * (PT.stepW + PT.stepGap);
    const gy = y + PT.gaugeY;
    const layer = layers[0] ?? null;
    const at = { id, land: c.land };
    const target = layer ? layerTarget(layer, at, LET_IN) : null;
    const colour = layer ? kColour(layer.k) : "var(--text)";
    const dying = c.water <= 0;
    // the change the viewer's own uses would make here: greyed steps
    const delta = o.between ? 0 : Math.round(ghost?.[id] ?? 0);
    const to = delta ? Math.max(0, Math.min(5, c.water + delta)) : null;
    // the squares: what the use under the pointer earns here (on the cells it reaches), else the cell's worth
    const pointing = points && reach?.cells.includes(id) && !reach.blocked;
    const n = o.between ? 0 : pointing ? (points?.[id] ?? 0) : layer ? layerWorth(layer, at, LET_IN) : 0;
    const pieces = o.here.filter((k) => k.style !== "proposal" || k.standing !== undefined || o.up);
    const rings = o.up ? [] : o.proposals.filter((k) => k.standing === undefined);
    // the pieces fill the middle and right slots; more than two overlap within them
    const midY = y + PT.midY;
    const room = PT.rightX - PT.middleX;
    const stepPiece = pieces.length > 1 ? Math.min(room, room / (pieces.length - 1)) : 0;
    return (
      <>
        <g className={`map-gauge${dying ? " dying" : ""}`} data-level={c.water} data-to={to ?? undefined}>
          {[1, 2, 3, 4, 5].map((l) => (
            <rect
              key={`s${l}`}
              className={`map-step${stepClass(l, c.water, to)}${o.gained !== null && l > o.gained && l <= c.water ? " new" : ""}`}
              x={stepX(l)}
              y={gy}
              width={PT.stepW}
              height={PT.stepH}
              rx={3}
            />
          ))}
        </g>
        {target && (
          <g className="map-target" data-target={`${target.min}-${target.max}`} style={{ stroke: colour }}>
            <rect
              x={stepX(target.min) - 3}
              y={gy - 3}
              width={stepX(target.max) + PT.stepW - stepX(target.min) + 6}
              height={PT.stepH + 6}
              rx={5}
            />
          </g>
        )}
        {o.weatherHere &&
          !o.between &&
          weatherBadge(o.weatherHere, x + PT.leftX, midY, o.sheltered, PT.piece / 2)}
        {pieces.map((k, i) =>
          chip(k, x + PT.middleX - PT.piece / 2 + i * stepPiece, midY - PT.piece / 2, PT.piece),
        )}
        {n > 0 && layer && !dying && (
          <PointSquares n={n} cx={x + S / 2} cy={y + PT.bottomY} colour={colour} hollow={pointsTheirs} />
        )}
        {dying && (
          <g className="map-dying" data-dying="true">
            <rect x={x + 6} y={y + PT.bottomY - NOTE_H / 2} width={S - 12} height={NOTE_H} rx={7} />
            <text x={x + S / 2} y={y + PT.bottomY + 4.5} textAnchor="middle">
              ✕ dies unless raised
            </text>
          </g>
        )}
        {rings.slice(0, 4).map((k, i) => (
          <circle
            key={`p-${k.key}`}
            className="map-proposal-dot"
            data-proposal={k.power}
            cx={x + PAD + 4 + i * 11}
            cy={y + S - PAD - 4}
            r={4}
            style={{ stroke: kColour(k.power) }}
          />
        ))}
      </>
    );
  };

  /**
   * Whether a province dries out (play): between rounds, it did (`untended`); in a round, none of the
   * viewer's uses tends it, so it will unless someone's use does (the projection's drying).
   */
  const dryingOf = (p: Province): "dried" | "dries" | null => {
    if (changes) return untended?.includes(p) ? "dried" : null;
    const id = cellsOfProvince(board, p).find((c) => projection?.[c]);
    const f = id ? projection?.[id] : undefined;
    return f?.untended && f.dry < 0 ? "dries" : null;
  };

  /* ── one cell ── */
  const drawCell = (id: string) => {
    const [x, y] = xy(id)!;
    const c = cells?.[id];
    const ch = changes?.[id];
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
    // a live cell at 0 dies when the round ends unless a use raises it: said in words where its droplets would be
    const dying = !compact && c && !c.lost && c.water <= 0;
    const band = !play && c && !c.lost && !dying ? goodRange(c) : null;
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
    const dyingMark = dying ? (
      <g className="map-dying" data-dying="true">
        <rect x={x + 8} y={dropY - 2} width={S - 16} height={DROP_SIZE + 4} rx={7} />
        <text
          x={x + S / 2}
          y={dropY + DROP_SIZE * 0.75}
          textAnchor="middle"
          textLength={S - 30}
          lengthAdjust="spacingAndGlyphs"
        >
          ✕ dies unless raised
        </text>
      </g>
    ) : null;
    const changed = ch && ch.to.water !== ch.from.water ? signed(ch.to.water - ch.from.water) : null;
    const badge = !compact && c ? changed : null;
    const noteY = play ? y + PT.noteY : y + CHIP_TOP;
    const noteH = play ? 12 : NOTE_H;
    // the viewer's knowledge: one round badge per layer, side by side from the bottom left (roleLook.tsx)
    const knowledge: ReactNode[] = [];
    if (c && !play)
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
    // what this round's planned and locked-in uses shield it from, in round badges at the top left (the
    // facilitator's maps; the play tile shows only each use's direction)
    const guards: Array<{ guard: GuardKind; power: PLabel }> =
      !c || c.lost || play ? [] : (guardsAt.get(id) ?? []);
    const weatherHere = wetter.has(id) ? "wetter" : drier.has(id) ? "drier" : null;
    const up = lit.get(id);

    const here = chipsAt.get(id) ?? [];
    const proposals = here.filter((k) => k.style === "proposal");
    const f = play && !ch ? projection?.[id] : undefined;
    const playNodes =
      play && c
        ? playTile(id, x, y, c, {
            up,
            here,
            proposals,
            weatherHere,
            sheltered: shelteredAt.has(id) || !!f?.sheltered,
            between: changes !== null,
            gained: ch ? ch.from.water : null,
          })
        : null;
    return (
      <g
        key={id}
        data-cell={id}
        data-tip={interactive && cellTips ? tipText(id) : undefined}
        className={`map-cell-hit${interactive ? " interactive" : ""}${up ? (up.blocked ? " lit blocked" : up.suggest ? " lit suggest" : " lit") : ""}`}
        style={up ? ({ "--edge": up.edge } as CSSProperties) : undefined}
        onClick={() => {
          if (suppressClick.current || !interactive) return;
          props.onCellClick?.(id);
        }}
        onPointerEnter={() => props.onCellEnter?.(id)}
        onPointerLeave={() => {
          quarter.current = null;
          props.onCellLeave?.(id);
        }}
        onPointerMove={props.onCellPoint ? (e) => pointQuarter(id, x, y, e) : undefined}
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
          {/* the land's texture: crop rows and mowing stripes on a farm, grass and trees on nature */}
          {c && themed && !compact && (
            <rect
              className={`map-texture ${c.land}`}
              x={x}
              y={y}
              width={S}
              height={S}
              rx={TILE_R}
              style={{ fill: `url(#${texId}-${c.land})` }}
              pointerEvents="none"
            />
          )}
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
          {up?.note && !up.note.maybe && (
            <rect
              className="map-skip-wash"
              x={x}
              y={y}
              width={S}
              height={S}
              rx={TILE_R}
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
          {c && !c.lost && (
            <g pointerEvents="none">
              {/* top left: what this round's uses shield it from; top right: the weather forecast */}
              {!play &&
                guards.map((g, i) => (
                  <GuardBadge
                    key={`${g.guard}-${g.power}`}
                    guard={g.guard}
                    p={g.power}
                    cx={x + PAD + BADGE_R + i * (2 * BADGE_R + 4)}
                    cy={y + PAD + BADGE_R}
                    r={BADGE_R}
                  />
                ))}
              {weatherHere &&
                !play &&
                weatherBadge(weatherHere, x + S - PAD - BADGE_R, y + PAD + BADGE_R, shelteredAt.has(id))}
              {play ? (
                playNodes
              ) : (
                <>
                  {/* middle: its water, on its good levels */}
                  {zone}
                  {dyingMark ?? drops}
                  {/* the uses that act on it, every one as a chip */}
                  {chipRow(id, x, y)}
                  {/* bottom left: the viewer's knowledge */}
                  {knowledge}
                </>
              )}
              {/* a reached cell the use leaves as it was: a tag (play: in the bottom row, kept free for it) */}
              {up?.note && (
                <g className={`map-skip${up.note.maybe ? " maybe" : ""}`} data-skip={up.note.tag}>
                  <rect x={x + 6} y={noteY} width={S - 12} height={noteH} rx={noteH / 3} />
                  <text
                    x={x + S / 2}
                    y={noteY + noteH / 2}
                    dominantBaseline="central"
                    textAnchor="middle"
                    textLength={Math.min(up.note.tag.length * (play ? 4.6 : 5.6), S - 24)}
                    lengthAdjust="spacingAndGlyphs"
                    style={play ? { fontSize: 10 } : undefined}
                  >
                    {up.note.tag}
                  </text>
                </g>
              )}
              {badge !== null && (
                <g key={badge} className="map-badge change">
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
          {/* a farm: mowing stripes (wide light and dark bands) with crop rows (fine lines) along them */}
          <pattern id={`${texId}-farm`} width={24} height={24} patternUnits="userSpaceOnUse">
            <rect className="map-tex-mow" width={12} height={24} />
            {[3, 9, 15, 21].map((lx) => (
              <line key={lx} className="map-tex-row" x1={lx} y1={0} x2={lx} y2={24} />
            ))}
          </pattern>
          {/* nature: tufts of grass and small trees, scattered */}
          <pattern id={`${texId}-nature`} width={40} height={40} patternUnits="userSpaceOnUse">
            <path className="map-tex-grass" d="M4 12 l2 -5 M7 12 l0 -6 M10 12 l-2 -5" />
            <path className="map-tex-grass" d="M24 34 l2 -5 M27 34 l0 -6 M30 34 l-2 -5" />
            <path className="map-tex-grass" d="M33 16 l1.5 -4 M35.5 16 l0 -5 M38 16 l-1.5 -4" />
            <g className="map-tex-tree">
              <line x1={21} y1={14} x2={21} y2={18} />
              <circle cx={21} cy={10.5} r={4} />
            </g>
            <g className="map-tex-tree">
              <line x1={9} y1={32} x2={9} y2={36} />
              <circle cx={9} cy={28.5} r={4} />
            </g>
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

        {/* provinces: their names (northern ones above the map, southern ones below), and whether they dry
            out: the play screen says it once beside the name instead of on all nine tiles */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            const dries = !compact && play ? dryingOf(p) : null;
            return (
              <text
                key={p}
                x={b.x0 - 4}
                y={p.startsWith("N") ? b.y0 - 14 : b.y1 + 27}
                className="map-province-name"
                data-dries={dries ?? undefined}
              >
                {compact ? p : provinceName(skin, p)}
                {dries && (
                  <tspan className="map-province-dry" dx={10}>
                    {dries === "dried"
                      ? `dried −1: no use reached ${LET_IN.tendCells} of its cells`
                      : `dries −1 unless a use reaches ${LET_IN.tendCells} of its cells`}
                  </tspan>
                )}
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

/** A land's swatch in the key: its tint, with its texture on a themed skin. */
function LandSwatch({ land, themed }: { land: "farm" | "nature"; themed: boolean }) {
  return (
    <span
      className={`map-sw land ${land}${themed ? " textured" : ""}`}
      style={{ backgroundColor: `var(--land-${land})` }}
    />
  );
}

/**
 * The play screen's key: only what a play tile shows. The land, the gauge, the viewer's target
 * and points, the grey change their use would make, and each power as its colour with the way its uses
 * move the water; filled will act, hollow is proposed; a dead cell; the weather for whoever sees it.
 */
function PlayKey({
  skin,
  layers,
  power,
}: {
  skin: Skin | null;
  layers: readonly LayerView[];
  power: PLabel;
}) {
  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";
  const layer = layers[0] ?? null;
  const colour = layer ? kColour(layer.k) : kColour(power);
  const range = !layer
    ? null
    : layer.layer === "ground"
      ? { min: 4, max: 4 }
      : layer.layer === "sites"
        ? null
        : layer.layer === "habitat"
          ? LET_IN.good.nature
          : LET_IN.good.farm;
  return (
    <div className="legend play-key">
      <span>
        <LandSwatch land="farm" themed={themed} />
        {sk.land.farm}
      </span>
      <span>
        <LandSwatch land="nature" themed={themed} />
        {sk.land.nature}
      </span>
      <span data-tip="Across the top of a tile: one step per level, 0 to 5, filled from the left">
        <TileSample level={3} />
        {sk.terms.water.toLowerCase()} level
      </span>
      {range && (
        <span data-tip="Your knowledge's target: the levels at which the cell earns its points">
          <TileSample level={3} target={range} colour={colour} />
          target
        </span>
      )}
      {layer && (
        <span data-tip="Point squares: what a cell is worth, one square per point. Pointing at a use shows what it would earn on each cell it reaches">
          <TileSample level={3} squares={2} colour={colour} />
          points
        </span>
      )}
      <span data-tip="Grey steps: the change your use would make (greyed in: raised; greyed out: lowered). The other players' uses and the drying can still change it">
        <TileSample level={2} end={3} />
        your change
      </span>
      {P_LABELS.map((p) => (
        <span key={p} data-tip={KEY_LOOK[p](skin, LET_IN)[0]?.tip}>
          <PowerChip p={p} />
          {sk.powers[p].name}
        </span>
      ))}
      <span
        data-tip={`The weather forecast, at the left of a tile: it acts at the end of the round, after everyone's uses. Only the player who knows the ground types sees it`}
      >
        <span className="legend-round wetter">{DIR_GLYPH.up}</span>
        <span className="legend-round drier">{DIR_GLYPH.down}</span>
        {sk.terms.wetter} +1, {sk.terms.drier} −1
      </span>
      <span data-tip="Filled: a use that will act. Hollow: a proposal, which changes nothing">
        <PowerChip p={power} dir="up" />
        <PowerChip p={power} dir="up" proposal />
        planned, proposed
      </span>
      <span data-tip="A dead cell: at 0 once a round's uses had acted. It never comes back">
        <span className="map-sw dead" />
        {sk.terms.lost}
      </span>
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
  /** The play screen's key, for the viewer's power (PlayKey); else the facilitator's. */
  effects?: PLabel | null;
}) {
  if (effects) return <PlayKey skin={skin} layers={layers} power={effects} />;
  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";
  const weatherTip = `The weather forecast, in setup rounds ${WEATHER_ROUNDS_TEXT.forecast}: it acts at the end of the round, after everyone's uses, so it hits the start of rounds ${WEATHER_ROUNDS_TEXT.hits}. Only the player who knows the ground types sees it`;
  return (
    <div className="legend">
      <span>
        <LandSwatch land="farm" themed={themed} />
        {sk.land.farm}
      </span>
      <span>
        <LandSwatch land="nature" themed={themed} />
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
      <span data-tip="The good water levels of the cell's land">
        <span className="legend-zone" />
        good levels
      </span>
      <span data-tip={weatherTip}>
        <span className="legend-round wetter">{DIR_GLYPH.up}</span>
        {sk.terms.wetter} +1
      </span>
      <span data-tip={weatherTip}>
        <span className="legend-round drier">{DIR_GLYPH.down}</span>
        {sk.terms.drier} −1
      </span>
      <span data-tip="A live cell at 0 dies for good when the round ends, farm or nature, unless a use raises it. It says “dies unless raised” on its tile">
        <span className="map-sw dead" />
        {sk.terms.lost}
      </span>
      <span data-tip="A use shows on every tile it acts on as the way it moves the water (▲ up, ▼ down, a bar: no change), in its power's colour, and acts this round only. A proposal is hollow: a suggestion, it changes nothing. A planned use is filled; a locked-in one outlined in ink">
        <PowerChip p="Pa" dir="up" proposal />
        <PowerChip p="Pa" dir="up" />
        proposed, planned
      </span>
      {P_LABELS.flatMap((p) => KEY_LOOK[p](skin, LET_IN)).map((e) => (
        <span key={e.key} data-tip={e.tip}>
          {e.swatch}
          {e.text}
        </span>
      ))}
      <span
        data-tip={`No use reached ${LET_IN.tendCells} of this province's cells this round: it dries out, −1 on every cell`}
      >
        <span className="legend-chip others">
          <svg width="1em" height="1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
            <UseSquare dir="down" x={1} y={1} size={18} colour="var(--term-others)" />
          </svg>
          −1
        </span>
        {sk.terms.untended}
      </span>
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
