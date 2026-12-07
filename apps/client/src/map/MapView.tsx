import {
  type Board,
  type CellForecast,
  type CellState,
  cellAt,
  cellsOfProvince,
  cellsOfUse,
  columnLetter,
  goodRange,
  keyOfUse,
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
import { Button, kColour, kOnColour, seatColour } from "../ui/components";
import { LineIcons, SvgIcon } from "../ui/Icon";
import type { IconName } from "../ui/icons";
import { layerName, levelName, provinceName, skinOr } from "./names";
import {
  bubblePath,
  chipMark,
  DRY_MARK,
  GUARD_LOOK,
  GuardBadge,
  type GuardKind,
  KEY_LOOK,
  LAYER_LOOK,
  layerKey,
  layerMark,
  layerTarget,
  layerWorth,
  type Mark,
  MarkIn,
  PointSquares,
  ROLE_ICON,
  TileSample,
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
const STEP_W = 22; // a play tile's gauge: five steps, one per level, filled from the bottom
const STEP_H = 14.5;
const STEP_GAP = 2;
const NOTE_H = 20; // a play tile's bottom row, kept free for a message (no effect, dies unless raised, a change)
const PROPOSER_W = 15; // the proposer's badge on a proposal's bubble (its box, with a little room)

export { ROLE_ICON } from "./roleLook";

/** One chip in a tile's row: a use that acts on the tile, or the drying of an untended province (grey). */
interface Chip {
  key: string;
  /** Null for the drying: nobody's use. */
  power: PLabel | null;
  style: MapUse["style"] | "dry";
  /** Its option's mark, or null for the power's icon. */
  mark: Mark | null;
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
    viewer = null,
    points = null,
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
  for (const u of uses) {
    const key = `${u.style}-${keyOfUse(u.use)}-${u.label ?? ""}`;
    for (const cell of cellsOfUse(board, u.use, cells))
      addChip(cell, {
        key,
        power: u.power,
        style: u.style,
        mark: chipMark(u.use, cell),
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
        addChip(id, { key: `dry-${p}`, power: null, style: "dry", mark: DRY_MARK, label: "−1" });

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

  /** A proposal's bubble carries its proposer's badge (play), else its label (the facilitator's maps). */
  const hasBadge = (ch: Chip) => ch.style === "proposal" && ch.from !== undefined && !compact;
  const chipWidth = (ch: Chip) =>
    hasBadge(ch) ? 24 + PROPOSER_W : ch.label && !compact ? 24 + 7.5 * ch.label.length : 24;
  /**
   * One chip, its left end at x: a proposal is a hollow speech bubble (the viewer's own in full, one
   * for the viewer with a bright edge in their colour), a use filled (locked: ink ring), the drying grey.
   */
  const chip = (ch: Chip, x: number, y: number) => {
    const k = ch.power ? kColour(ch.power) : "var(--faint)";
    const solid = ch.style === "plan" || ch.style === "locked";
    const dry = ch.style === "dry";
    const proposal = ch.style === "proposal";
    const ink = solid ? kOnColour(ch.power) : dry ? "var(--muted)" : k;
    const mark = ch.mark;
    const w = chipWidth(ch);
    const badge = hasBadge(ch);
    const by = y + (CHIP_H - PROPOSER_W + 2) / 2;
    return (
      <g
        key={ch.key}
        className={`map-chip ${ch.style}${ch.standing === "mine" ? " mine" : ch.standing === "forViewer" ? " for-me" : ""}`}
        data-power={ch.power ?? undefined}
        data-glyph={ch.mark?.glyph ?? "icon"}
        data-standing={ch.standing}
        style={{ "--k": k } as CSSProperties}
      >
        {proposal ? (
          <path className="map-bubble" d={bubblePath(x, y, w, CHIP_H, 5, 4)} />
        ) : (
          <rect
            x={x}
            y={y}
            width={w}
            height={CHIP_H}
            rx={5}
            style={{
              fill: solid ? k : dry ? "var(--term-others)" : "var(--panel)",
              stroke: ch.style === "locked" ? "var(--text)" : k,
            }}
          />
        )}
        {mark ? (
          <MarkIn mark={mark} cx={x + 12} cy={y + 11} size={15} colour={ink} themed={themed} />
        ) : themed && ch.power ? (
          <SvgIcon name={ROLE_ICON[ch.power]} x={x + 4} y={y + 3} size={16} color={ink} strokeWidth={1.9} />
        ) : (
          <text x={x + 12} y={y + 16} textAnchor="middle" className="map-chip-glyph" style={{ fill: ink }}>
            {ch.power?.charAt(1)}
          </text>
        )}
        {badge && (
          <g className="map-proposer" data-proposer={ch.from ?? "unknown"}>
            <rect
              x={x + 23}
              y={by}
              width={PROPOSER_W - 3}
              height={PROPOSER_W - 3}
              rx={2.5}
              style={{ fill: ch.from ? kColour(ch.from) : "var(--term-others)" }}
            />
            {ch.from && themed ? (
              <SvgIcon
                name={ROLE_ICON[ch.from]}
                x={x + 24.5}
                y={by + 1.5}
                size={PROPOSER_W - 6}
                color={kOnColour(ch.from)}
                strokeWidth={2}
              />
            ) : (
              <text
                x={x + 23 + (PROPOSER_W - 3) / 2}
                y={by + PROPOSER_W - 6.5}
                textAnchor="middle"
                className="map-proposer-glyph"
                style={{ fill: ch.from ? kOnColour(ch.from) : "var(--muted)" }}
              >
                {ch.from ? ch.from.charAt(1) : "?"}
              </text>
            )}
          </g>
        )}
        {ch.label && !compact && !badge && (
          <text
            x={x + 23}
            y={y + 15}
            className="map-chip-label"
            style={{ fill: proposal && ch.seat ? seatColour(ch.seat) : ink }}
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

  /** A round weather badge at (cx, cy): the forecast (a cloud: wetter, a sun: drier), struck through where it is kept off. */
  const weatherBadge = (kind: "wetter" | "drier", cx: number, cy: number, kept: boolean) => (
    <g
      key="weather"
      className={`map-weather ${kind}${kept ? " kept" : ""}`}
      data-weather={kind}
      data-sheltered={kept || undefined}
    >
      <circle className="map-round" cx={cx} cy={cy} r={BADGE_R} />
      {themed ? (
        <SvgIcon name={kind} x={cx - 7.5} y={cy - 7.5} size={15} color="var(--weather-ink)" strokeWidth={2} />
      ) : (
        <text className="map-round-glyph" x={cx} y={cy + 4.5} textAnchor="middle">
          {kind === "wetter" ? "▲" : "▼"}
        </text>
      )}
      {kept && <line className="map-strike" x1={cx - 7} y1={cy - 7} x2={cx + 7} y2={cy + 7} />}
    </g>
  );

  /**
   * The play screen's tile: a gauge. At the left the water level, a column of five steps filled from
   * the bottom; the viewer's target (their knowledge's: a ground's ideal, a land's good levels) is
   * bracketed on it in that knowledge's colour with a ◀, and ▶ marks where the viewer's own uses leave
   * the cell (red where it dies). At the right: the weather forecast at the top centre (its holder
   * only), the point squares level with the bracket (what the cell is worth to the viewer's knowledge,
   * or what the use under the pointer earns there), what the viewer's plan shields it from at the top
   * right, and the pieces (the viewer's uses, proposals) along the bottom.
   */
  const playTile = (
    id: string,
    x: number,
    y: number,
    c: CellState,
    o: {
      ch: { from: CellState; to: CellState } | undefined;
      f: CellProjection | undefined;
      up: { blocked: boolean; suggest: boolean; edge: string } | undefined;
      here: readonly Chip[];
      proposals: readonly Chip[];
      weatherHere: "wetter" | "drier" | null;
      guards: ReadonlyArray<{ guard: GuardKind; power: PLabel }>;
    },
  ): ReactNode => {
    const gx = x + PAD + 6;
    const gy = y + PAD + 1;
    const stepY = (l: number) => gy + (5 - l) * (STEP_H + STEP_GAP);
    const rx = x + 50; // the right side: from here to the tile's inner edge
    const rc = (rx + x + S - PAD) / 2;
    const layer = layers[0] ?? null;
    const at = { id, land: c.land };
    const live = !c.lost;
    const target = layer && live ? layerTarget(layer, at, LET_IN) : null;
    const colour = layer ? kColour(layer.k) : "var(--text)";
    const dying = live && c.water <= 0;
    // the viewer's own uses here, or their use under the pointer: ▶ where the cell is left
    const mineHere =
      o.here.some((k) => k.power === viewer && (k.style === "plan" || k.style === "locked")) ||
      (o.up !== undefined && !o.up.blocked && !o.up.suggest && reach?.power === viewer);
    const end = live && o.f && mineHere ? (o.f.lost ? 0 : o.f.acted) : null;
    const endY = end === null ? 0 : end > 0 ? stepY(end) + STEP_H / 2 : stepY(1) + STEP_H + 4;
    // the squares: what the use under the pointer earns here (on the cells it reaches), else the cell's worth
    const pointing = points && reach?.cells.includes(id) && !reach.blocked;
    const n = !live ? 0 : pointing ? (points?.[id] ?? 0) : layer ? layerWorth(layer, at, LET_IN) : 0;
    const sqY = target
      ? (stepY(target.max) + stepY(target.min) + STEP_H) / 2
      : gy + (5 * STEP_H + 4 * STEP_GAP) / 2;
    const pieces = o.here.filter((k) => k.style !== "proposal" || k.standing !== undefined || o.up);
    const rings = o.up ? [] : o.proposals.filter((k) => k.standing === undefined);
    const topRight = (i: number) => x + S - PAD - BADGE_R - i * (2 * BADGE_R + 4);
    return (
      <>
        <g className={`map-gauge${dying ? " dying" : ""}`} data-level={c.water}>
          {[1, 2, 3, 4, 5].map((l) => (
            <rect
              key={`s${l}`}
              className={`map-step${l <= c.water ? " full" : ""}${o.ch && l > o.ch.from.water && l <= c.water ? " new" : ""}`}
              x={gx}
              y={stepY(l)}
              width={STEP_W}
              height={STEP_H}
              rx={3}
            />
          ))}
        </g>
        {target && (
          <g className="map-target" data-target={`${target.min}-${target.max}`} style={{ stroke: colour }}>
            <rect
              x={gx - 3}
              y={stepY(target.max) - 3}
              width={STEP_W + 6}
              height={stepY(target.min) + STEP_H - stepY(target.max) + 6}
              rx={5}
            />
            <path d={`M ${gx + STEP_W + 5} ${sqY} l 7 -5 v 10 z`} style={{ fill: colour }} />
          </g>
        )}
        {end !== null && (
          <path
            className={`map-end${end === 0 ? " dies" : ""}`}
            data-end={end}
            d={`M ${gx - 10} ${endY - 6} l 8 6 l -8 6 z`}
          />
        )}
        {o.weatherHere &&
          weatherBadge(o.weatherHere, x + S / 2, y + PAD + BADGE_R, shelteredAt.has(id) || !!o.f?.sheltered)}
        {o.guards.map((g, i) => (
          <GuardBadge
            key={`${g.guard}-${g.power}`}
            guard={g.guard}
            p={g.power}
            cx={topRight(i)}
            cy={y + PAD + BADGE_R}
            r={BADGE_R}
          />
        ))}
        {n > 0 && layer && !dying && <PointSquares n={n} cx={rc} cy={sqY} colour={colour} />}
        {dying && (
          <g className="map-dying" data-dying="true">
            <rect x={x + 6} y={y + S - PAD - NOTE_H} width={S - 12} height={NOTE_H} rx={7} />
            <text x={x + S / 2} y={y + S - PAD - 6} textAnchor="middle">
              ✕ dies unless raised
            </text>
          </g>
        )}
        {/* the pieces: in the right half, below the squares (above them when the squares sit low) */}
        {chipLine(
          pieces,
          rx - PAD,
          sqY > y + 56 ? y + 32 : y + S - PAD - NOTE_H - CHIP_H - 3,
          x + S - PAD - rx,
        )}
        {rings.slice(0, 4).map((k, i) => (
          <circle
            key={`p-${k.key}`}
            className="map-proposal-dot"
            data-proposal={k.power}
            cx={topRight(o.guards.length) + BADGE_R - 4 - i * 11}
            cy={y + PAD + 4}
            r={4}
            style={{ stroke: kColour(k.power) }}
          />
        ))}
        {o.up?.suggest && (
          <path
            key="suggest"
            className="map-suggest"
            d={bubblePath(x + S - PAD - 20, y + PAD + 2, 18, 14, 4, 4)}
            style={{ stroke: o.up.edge }}
          />
        )}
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
    const noteY = play ? y + S - PAD - NOTE_H : y + CHIP_TOP;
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
    // what this round's uses shield it from, in round badges at the top left (play: the viewer's own
    // plan and the use under the pointer, from the forecast; else every planned and locked-in use)
    const f = play && !ch ? projection?.[id] : undefined;
    const guards: Array<{ guard: GuardKind; power: PLabel }> =
      !c || c.lost
        ? []
        : play
          ? f && viewer
            ? [
                ...(f.protected ? [{ guard: "noLower" as const, power: viewer }] : []),
                ...(f.intensive ? [{ guard: "noRaise" as const, power: viewer }] : []),
              ]
            : []
          : (guardsAt.get(id) ?? []);
    const weatherHere = wetter.has(id) ? "wetter" : drier.has(id) ? "drier" : null;
    const up = lit.get(id);

    const here = chipsAt.get(id) ?? [];
    const proposals = here.filter((k) => k.style === "proposal");
    const playNodes =
      play && c ? playTile(id, x, y, c, { ch, f, up, here, proposals, weatherHere, guards }) : null;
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
          {c && (
            <g pointerEvents="none" className={c.lost ? "map-faded" : undefined}>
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
              {weatherHere && !play && (
                <g
                  className={`map-weather ${weatherHere}${shelteredAt.has(id) ? " kept" : ""}`}
                  data-weather={weatherHere}
                  data-sheltered={shelteredAt.has(id) || undefined}
                >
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
                  {shelteredAt.has(id) && (
                    <line
                      className="map-strike"
                      x1={x + S - PAD - 2 * BADGE_R + 4}
                      y1={y + PAD + 4}
                      x2={x + S - PAD - 4}
                      y2={y + PAD + 2 * BADGE_R - 4}
                    />
                  )}
                </g>
              )}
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
                  <rect x={x + 6} y={noteY} width={S - 12} height={NOTE_H} rx={6} />
                  <text
                    x={x + S / 2}
                    y={noteY + 14}
                    textAnchor="middle"
                    textLength={Math.min(up.note.tag.length * 5.6, S - 24)}
                    lengthAdjust="spacingAndGlyphs"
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

/** A proposal's piece in the key: a hollow speech bubble (in the viewer's colour, ringed brightly, when it is for them). */
function LegendBubble({ power = null, forMe = false }: { power?: PLabel | null; forMe?: boolean }) {
  return (
    <svg width="1.5em" height="1.5em" viewBox="0 0 24 24" aria-hidden className="legend-icon">
      <path
        className={`legend-bubble${forMe ? " for-me" : ""}`}
        d={bubblePath(2, 2, 20, 15, 4, 4)}
        style={power ? ({ "--k": kColour(power) } as CSSProperties) : undefined}
      />
    </svg>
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
  /** Explain the strip of a play tile (the play screen: the viewer's power). */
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
  // the play key: the viewer's knowledge, its colour and a target to show (the first cell that has one)
  const layer = effects ? (layers[0] ?? null) : null;
  const target = layer
    ? {
        colour: kColour(layer.k),
        range:
          layer.layer === "ground"
            ? { min: 4, max: 4 }
            : layer.layer === "sites"
              ? null
              : layer.layer === "habitat"
                ? LET_IN.good.nature
                : LET_IN.good.farm,
      }
    : null;
  const weatherTip = `The weather forecast, in setup rounds ${WEATHER_ROUNDS_TEXT.forecast}: it acts at the end of the round, after everyone's uses, so it hits the start of rounds ${WEATHER_ROUNDS_TEXT.hits}. Only the player who knows the ground types sees it`;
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
      {effects ? (
        <>
          <span data-tip="The gauge at the left of a tile: one step per level, 0 to 5, filled from the bottom">
            <TileSample level={3} />
            {sk.terms.water.toLowerCase()} level
          </span>
          {target?.range && (
            <span data-tip="Your knowledge's target on the gauge: the levels at which the cell earns its points (a ground type's ideal, or a land's good levels)">
              <TileSample level={3} target={target.range} colour={target.colour} />
              target
            </span>
          )}
          {target && (
            <span data-tip="Point squares: what a cell is worth to your knowledge's role, one square per point. Pointing at a use shows what it would earn on each cell it reaches">
              <TileSample level={3} squares={2} colour={target.colour} />
              points
            </span>
          )}
          <span data-tip="Where your planned use, or the one under the pointer, leaves the cell, after the drying (red: it dies). The other players' uses can still change it">
            <TileSample level={2} end={3} />
            after your use
          </span>
        </>
      ) : (
        <>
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
        </>
      )}
      <span data-tip={weatherTip}>
        <span className="legend-round wetter">{icon("wetter", "▲")}</span>
        {sk.terms.wetter} +1
      </span>
      <span data-tip={weatherTip}>
        <span className="legend-round drier">{icon("drier", "▼")}</span>
        {sk.terms.drier} −1
      </span>
      <span
        data-tip={`A live cell at 0 dies for good when the round ends, farm or nature, unless a use raises it. It says “${effects ? "✕ dies" : "dies unless raised"}” on its tile`}
      >
        <span className="map-sw dead" />
        {sk.terms.lost}
      </span>
      <span data-tip="A use has a chip on every tile it acts on, in its power's colour, and acts this round only. A proposal is a hollow speech bubble: a suggestion, it changes nothing. A planned use is filled: it will act">
        <LegendBubble />
        <span className="legend-chip plan">·</span>
        <span className="legend-chip locked">·</span>
        proposed, planned, locked in
      </span>
      {effects && (
        <>
          <span data-tip="A proposal for you: a speech bubble in your colour with a bright edge. Plan this in the feed makes it your use">
            <LegendBubble power={effects} forMe />
            for you
          </span>
          <span data-tip="Pointing at the board lifts the tiles a click would reach: on a solid edge where your use would act, on a hollow edge with a speech bubble where you would propose">
            <span className="legend-lift" style={{ ["--k" as string]: kColour(effects) }} />
            <span className="legend-lift suggest" style={{ ["--k" as string]: kColour(effects) }} />
            will act, suggested
          </span>
        </>
      )}
      {P_LABELS.flatMap((p) => KEY_LOOK[p](skin, LET_IN)).map((e) => (
        <span key={e.key} data-tip={e.tip}>
          {e.swatch}
          {e.text}
        </span>
      ))}
      <span
        data-tip={
          effects
            ? `None of your uses reaches ${LET_IN.tendCells} of the province's cells: it dries out (−1 on every cell) unless someone's use does. It says so beside the province's name. A block in the centre reaches 1 cell of each of four provinces: it tends none`
            : `No use reached ${LET_IN.tendCells} of this province's cells this round: it dries out, −1 on every cell`
        }
      >
        <span className="legend-chip others">{icon(DRY_MARK.icon ?? "drying", DRY_MARK.glyph)}−1</span>
        {sk.terms.untended}
      </span>
      {effects && (
        <span data-tip="What the other players do is not known until the round resolves: the gauge, ▶ and the squares count only your own uses">
          <span className="legend-chip others">?</span>
          the others
        </span>
      )}
      {(effects ? [] : layers).map((l) => (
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
