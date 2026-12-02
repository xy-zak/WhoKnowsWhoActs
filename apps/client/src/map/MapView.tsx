import {
  anchorOfUse,
  type Board,
  blockOf,
  blocksOf,
  type CellState,
  cellAt,
  cellsOfBlock,
  cellsOfProvince,
  columnLetter,
  keyOfUse,
  type LayerView,
  type PLabel,
  PROVINCES,
  type Province,
  type ProvinceRule,
  parseCell,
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
import {
  groundLetter,
  landLetter,
  layerName,
  levelName,
  provinceName,
  RULE_GLYPH,
  ruleName,
  skinOr,
} from "./names";
import "./map.css";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE BOARD — the shared 6 × 6 map of the water game, drawn as a board game
 * (docs/UI-RULES.md § 20). Every cell is a square tile with an edge under it:
 *   top      its land (farm / tree, or F / N) at the left, this round's weather
 *            (rain +1 / sun −1) at the right
 *   middle   its water: one droplet token per level (1–5), only the levels it
 *            has; the viewer's ideal level ringed (ground types)
 *   bottom   the viewer's knowledge (ground letter, well site, habitat dots) at
 *            the left; at the right, what the viewer's own uses do here (a
 *            badge in their power's colour), or between rounds what changed
 * Provinces are framed, with a banner for their standing rule. Uses are
 * pieces in their power's colour: a pump on a well, a fence round a parcel,
 * a line along a campaign; rules go in the banners. Proposals are see-through,
 * planned and locked-in uses solid; nothing is dashed. The use under the
 * pointer shows its reach before it is placed: the tiles it would change lift
 * off the board and the rest of the board dims (red where it cannot go).
 * Nothing is shown by colour alone.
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

/** What the viewer's own uses do to a cell by the end of the round (a badge and ghost droplets). */
export interface CellEffect {
  power: PLabel;
  /** Change of the water level (after clamping to 1–5). */
  delta: number;
  /** The use buys this cell (the nature fund). */
  bought?: boolean;
  /** Only if the farm follows (a campaign, without the trust layer). */
  uncertain?: boolean;
  /** The use under the pointer, not placed yet. */
  preview?: boolean;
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
const PGAP = 34; // extra gap between provinces (room for the trust tags of blocks across them)
const AXIS = 34; // room for column letters / row numbers (and campaign pieces)
const BAND = 44; // room above the grid for the northern provinces' banners, and below it for the southern ones
const DROP_STEP = 21; // droplets: one per level, side by side
const DROP_SIZE = 19;
const EDGE = 5; // a tile's edge (its thickness, under it), and how far a tile lifts
export const ROLE_ICON: Record<PLabel, IconName> = {
  Pa: "rolePa",
  Pb: "rolePb",
  Pc: "rolePc",
  Pd: "rolePd",
};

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
  return parts.join(" · ");
}

/** What is on a cell, in words: id, land, level, state, weather, the change this round, the layers. */
export function describeCell(
  skin: Skin | null,
  id: string,
  m: Pick<MapViewProps, "cells" | "weather" | "layers" | "changes">,
): string {
  const sk = skinOr(skin);
  const parts = [cellSummary(skin, id, m.cells?.[id])];
  if (m.weather?.wetter.includes(id)) parts.push(`weather: ${sk.terms.wetter} (+1)`);
  if (m.weather?.drier.includes(id)) parts.push(`weather: ${sk.terms.drier} (−1)`);
  const ch = m.changes?.[id];
  if (ch) parts.push(`this round: ${ch.from.water} → ${ch.to.water}`);
  for (const l of m.layers ?? []) {
    const name = layerName(skin, l.k);
    if (l.layer === "ground" && l.ground[id])
      parts.push(`${name}: ${sk.ground[l.ground[id]!]} (ideal level ${l.ideals[l.ground[id]!]})`);
    if (l.layer === "sites" && l.sites.includes(id)) parts.push(sk.terms.wellSite);
    if (l.layer === "habitat") parts.push(`${name}: ${l.habitat[id] ?? 0} of 3`);
    if (l.layer === "trust") parts.push(`${name}: ${sk.trust[l.trust[blockOf(id)] ?? "low"]}`);
  }
  return parts.join(" · ");
}

/** A signed change, "+1" / "−1" / "−0.5" / "0". */
export function signed(n: number): string {
  const v = Math.round(n * 10) / 10;
  return v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0";
}

/** The text of an effect badge: "−1", "+1?" (if the farm follows), "◆" (bought). */
function effectText(e: CellEffect): string {
  if (e.bought) return "◆";
  return `${signed(e.delta)}${e.uncertain && e.delta !== 0 ? "?" : ""}`;
}

/** A well site: a ring round a dot, in the layer's colour. */
function SiteMark({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g className="map-site" style={{ stroke: colour }}>
      <circle cx={x} cy={y} r={8} />
      <circle cx={x} cy={y} r={3} style={{ fill: colour }} />
    </g>
  );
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
  const layer = <L extends LayerView["layer"]>(name: L) =>
    layers.find((l): l is Extract<LayerView, { layer: L }> => l.layer === name);
  const ground = layer("ground");
  const sites = layer("sites");
  const habitat = layer("habitat");
  const trust = layer("trust");

  const tipText = (id: string): string =>
    [describeCell(skin, id, { cells, weather, layers, changes }), props.tip?.(id)]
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

  /* ── pieces: a pump on a well, a fence round a parcel, a line along a campaign; rules go in the banners ── */
  const pieces: ReactNode[] = [];
  const ruleUses = new Map<Province, MapUse[]>();
  const tokenCount = new Map<string, number>();
  const strokeOf = (u: MapUse) => (u.style === "locked" ? 4 : 2.5);
  const token = (u: MapUse, cx: number, cy: number, key: string, glyph?: string) => {
    const hollow = u.style === "proposal";
    const ink = hollow ? kColour(u.power) : kOnColour(u.power);
    return (
      <g key={key} className={`map-piece ${u.style}`}>
        <circle
          cx={cx}
          cy={cy}
          r={14}
          style={{
            fill: hollow ? "var(--panel)" : kColour(u.power),
            stroke: kColour(u.power),
            strokeWidth: strokeOf(u),
          }}
        />
        {glyph ? (
          <text x={cx} y={cy + 5} textAnchor="middle" className="map-piece-glyph" style={{ fill: ink }}>
            {glyph}
          </text>
        ) : themed ? (
          <SvgIcon name={ROLE_ICON[u.power]} x={cx - 9} y={cy - 9} size={18} color={ink} strokeWidth={1.8} />
        ) : (
          <text x={cx} y={cy + 6} textAnchor="middle" className="map-piece-glyph" style={{ fill: ink }}>
            {u.power.charAt(1)}
          </text>
        )}
        {u.label && !compact && (
          <g className="map-piece-label">
            <rect
              x={cx + 16}
              y={cy - 10}
              width={8 + u.label.length * 9}
              height={20}
              style={{ stroke: kColour(u.power) }}
            />
            <text
              x={cx + 20 + (u.label.length * 9) / 2}
              y={cy + 5}
              textAnchor="middle"
              style={{ fill: u.style === "proposal" && u.seat ? seatColour(u.seat) : "var(--text)" }}
            >
              {u.label}
            </text>
          </g>
        )}
      </g>
    );
  };
  for (const u of uses) {
    const key = `${u.style}-${keyOfUse(u.use)}-${u.label ?? ""}`;
    const colour = kColour(u.power);
    switch (u.use.power) {
      case "rule": {
        const list = ruleUses.get(u.use.province) ?? [];
        list.push(u);
        ruleUses.set(u.use.province, list);
        break;
      }
      case "well": {
        const p = xy(u.use.cell);
        if (!p) break;
        const n = tokenCount.get(u.use.cell) ?? 0;
        tokenCount.set(u.use.cell, n + 1);
        pieces.push(token(u, p[0] + S / 2 - n * 32, p[1] + 20, `${key}-t`));
        break;
      }
      case "parcel": {
        const [a, b] = u.use.cells.map((c) => xy(c));
        if (!a || !b) break;
        const x0 = Math.min(a[0], b[0]);
        const y0 = Math.min(a[1], b[1]);
        const x1 = Math.max(a[0], b[0]) + S;
        const y1 = Math.max(a[1], b[1]) + S;
        pieces.push(
          <rect
            key={`${key}-fence`}
            className={`map-fence ${u.style}`}
            x={x0 + 2}
            y={y0 + 2}
            width={x1 - x0 - 4}
            height={y1 - y0 - 4}
            style={{ stroke: colour, strokeWidth: strokeOf(u) + 1 }}
          />,
        );
        const anchor = xy(anchorOfUse(board, u.use))!;
        const n = tokenCount.get(u.use.cells[0]) ?? 0;
        tokenCount.set(u.use.cells[0], n + 1);
        pieces.push(token(u, anchor[0] + S / 2 - n * 32, anchor[1] + 20, `${key}-t`));
        break;
      }
      case "campaign": {
        const line = u.use.line;
        const along = line.axis === "row";
        const first = along ? xy(cellAt(0, line.index)) : xy(cellAt(line.index, 0));
        const last = along ? xy(cellAt(cols - 1, line.index)) : xy(cellAt(line.index, rows - 1));
        if (!first || !last) break;
        const n = tokenCount.get(`line-${line.axis}-${line.index}`) ?? 0;
        tokenCount.set(`line-${line.axis}-${line.index}`, n + 1);
        const off = n * 7;
        const advice = u.use.advice === "irrigate" ? "▲" : "▼";
        const at = (v: number) => (showAxes ? AXIS - 17 : 16) + v;
        if (along) {
          const yy = first[1] - GAP / 2 + off;
          pieces.push(
            <line
              key={`${key}-line`}
              className={`map-line ${u.style}`}
              x1={first[0] + 4}
              y1={yy}
              x2={last[0] + S - 4}
              y2={yy}
              style={{ stroke: colour, strokeWidth: strokeOf(u) }}
            />,
          );
          pieces.push(token(u, at(0), yy, `${key}-t`, advice));
        } else {
          const xx = first[0] - GAP / 2 + off;
          pieces.push(
            <line
              key={`${key}-line`}
              className={`map-line ${u.style}`}
              x1={xx}
              y1={first[1] + 4}
              x2={xx}
              y2={last[1] + S - 4}
              style={{ stroke: colour, strokeWidth: strokeOf(u) }}
            />,
          );
          pieces.push(token(u, xx, at(1), `${key}-t`, advice));
        }
        break;
      }
    }
  }

  /* ── the tiles that lift: the reach of the use under the pointer (on an edge in its power's colour,
     or washed red and left down where it cannot go), else the cells pointed out (on an ink edge) ── */
  const lit = new Map<string, { edge: string; blocked: boolean }>();
  for (const id of highlight ?? []) lit.set(id, { edge: "var(--text)", blocked: false });
  for (const id of reach?.cells ?? [])
    lit.set(id, { edge: reach!.blocked ? "var(--danger)" : kColour(reach!.power), blocked: reach!.blocked });
  const maskId = `map-dim-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  /* ── one cell ── */
  const drawCell = (id: string) => {
    const [x, y] = xy(id)!;
    const c = cells?.[id];
    const ch = changes?.[id];
    const fx = effects?.[id];
    const dropY = y + (compact ? 46 : 44);
    const x0 = x + (S - 5 * DROP_STEP) / 2 + (DROP_STEP - DROP_SIZE) / 2;
    const drops = (() => {
      if (!c) return null;
      const now = c.water;
      const before = ch ? ch.from.water : null;
      const next = fx && !fx.bought ? Math.max(1, Math.min(5, now + Math.round(fx.delta))) : now;
      return [1, 2, 3, 4, 5].map((i) => {
        const filled = i <= now;
        // what the viewer's uses do: droplets gained (ghosts in the power's colour) or lost (hollowed)
        const gain = !filled && i <= next;
        const loss = filled && i > next;
        // between rounds: droplets gained (they fill in) or lost (dashed) this round
        const gotNow = before !== null && filled && i > before;
        const lostNow = before !== null && !filled && i <= before;
        // a tile carries only the tokens it has: an empty level is drawn only as a ghost
        if (!filled && !gain && !lostNow) return null;
        const cls = filled
          ? `map-drop full${loss ? " leaving" : ""}${gotNow ? " new" : ""}`
          : `map-drop empty${gain ? " coming" : ""}${lostNow ? " gone" : ""}`;
        const colour = gain || loss ? { stroke: kColour(fx!.power) } : undefined;
        return (
          <g
            key={`d${i}`}
            transform={`translate(${x0 + (i - 1) * DROP_STEP} ${dropY}) scale(${DROP_SIZE / 20})`}
          >
            {themed ? (
              <path className={cls} d={DROP} style={colour} />
            ) : (
              <circle className={cls} cx={10} cy={11} r={8} style={colour} />
            )}
          </g>
        );
      });
    })();
    const ideal = ground?.ground[id] ? ground.ideals[ground.ground[id]!] : null;
    const changed = ch
      ? ch.to.water !== ch.from.water
        ? signed(ch.to.water - ch.from.water)
        : ch.to.bought && !ch.from.bought
          ? "◆"
          : null
      : null;
    const badge = !compact && c ? (fx ? effectText(fx) : changed) : null;
    // the viewer's knowledge marks, side by side from the bottom left
    const knowledge: ReactNode[] = [];
    let mx = x + 10;
    const by = y + S - 18;
    if (c && ground?.ground[id]) {
      knowledge.push(
        <text key="g" className="map-layer" x={mx} y={y + S - 12} style={{ fill: kColour(ground.k) }}>
          {groundLetter(skin, ground.ground[id]!)}
        </text>,
      );
      mx += 18;
    }
    if (c && sites?.sites.includes(id)) {
      knowledge.push(<SiteMark key="s" x={mx + 8} y={by} colour={kColour(sites.k)} />);
      mx += 22;
    }
    if (c && habitat)
      for (let i = 0; i < (habitat.habitat[id] ?? 0); i++)
        knowledge.push(
          <circle
            key={`h${i}`}
            className="map-habitat"
            cx={mx + 5 + i * 13}
            cy={by + 1}
            r={compact ? 6 : 5}
            style={{ fill: kColour(habitat.k) }}
          />,
        );
    const up = lit.get(id);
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
        <rect className="map-cell-edge" x={x} y={y + EDGE} width={S} height={S} />
        <g className="map-tile">
          <rect
            className={`map-cell${c?.lost ? " lost" : ""}`}
            x={x}
            y={y}
            width={S}
            height={S}
            style={{ fill: c ? (c.lost ? "var(--sunken)" : `var(--land-${c.land})`) : "var(--panel)" }}
          />
          {up?.blocked && (
            <rect className="map-blocked-wash" x={x} y={y} width={S} height={S} pointerEvents="none" />
          )}
          {c && (
            <g pointerEvents="none">
              {/* top: land, weather */}
              {themed ? (
                <SvgIcon
                  name={c.land === "farm" ? "farm" : "nature"}
                  x={x + 8}
                  y={y + 8}
                  size={compact ? 26 : 22}
                  color="var(--muted)"
                />
              ) : (
                <text className="map-land" x={x + 10} y={y + 27}>
                  {landLetter(skin, c.land)}
                </text>
              )}
              {(wetter.has(id) || drier.has(id)) &&
                (themed ? (
                  <SvgIcon
                    name={wetter.has(id) ? "wetter" : "drier"}
                    x={x + S - (compact ? 34 : 30)}
                    y={y + 8}
                    size={compact ? 26 : 22}
                    color="var(--text)"
                  />
                ) : (
                  <text className="map-weather" x={x + S - 12} y={y + 27} textAnchor="end">
                    {wetter.has(id) ? "▲" : "▼"}
                  </text>
                ))}
              {/* middle: water, the ideal level ringed */}
              {drops}
              {ideal !== null && (
                <circle
                  className="map-ideal"
                  cx={x0 + (ideal - 1) * DROP_STEP + DROP_SIZE / 2}
                  cy={dropY + DROP_SIZE * 0.58}
                  r={DROP_SIZE * 0.68}
                  style={{ stroke: kColour(ground!.k) }}
                />
              )}
              {c.lost && (
                <g className="map-lost">
                  <line x1={x + 16} y1={y + 16} x2={x + S - 16} y2={y + S - 16} />
                  <line x1={x + S - 16} y1={y + 16} x2={x + 16} y2={y + S - 16} />
                </g>
              )}
              {c.bought && (
                <rect
                  className="map-bought"
                  x={x + 4}
                  y={y + 4}
                  width={S - 8}
                  height={S - 8}
                  style={{ stroke: kColour("Pc") }}
                />
              )}
              {/* bottom left: the viewer's knowledge */}
              {knowledge}
              {/* bottom right: what the viewer's uses do here, or what changed this round */}
              {badge !== null && (
                <g
                  key={`${badge}-${fx?.preview ? "p" : "f"}`}
                  className={`map-badge${fx ? (fx.preview ? " preview" : " mine") : " change"}`}
                  style={
                    fx
                      ? { ["--k" as string]: kColour(fx.power), ["--k-on" as string]: kOnColour(fx.power) }
                      : undefined
                  }
                >
                  <rect x={x + S - 44} y={y + S - 30} width={36} height={22} />
                  <text x={x + S - 26} y={y + S - 14} textAnchor="middle">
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
                x={b.x0 - 7}
                y={b.y0 - 7}
                width={b.x1 - b.x0 + 14}
                height={b.y1 - b.y0 + 14}
              />
            );
          })}
        </g>

        {all.map(drawCell)}

        {/* provinces: a banner with the standing rule (northern ones above the map, southern ones below) */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            const rule = rules?.[p];
            const yy = p.startsWith("N") ? b.y0 - 40 : b.y1 + 12;
            const effect = rule === "drain" ? " −1" : rule === "letin" ? " +1" : " ±0";
            const ruleText = rule
              ? compact
                ? RULE_GLYPH[rule]
                : `${RULE_GLYPH[rule]} ${ruleName(skin, rule)}${effect}`
              : "";
            const ruleW = rule ? (compact ? 34 : 22 + ruleText.length * 9) : 0;
            // the standing rule sits at the right end of the province; rules proposed or planned for it to its left
            const ruleX = b.x1 + 4 - ruleW;
            let px = ruleX - 6;
            return (
              <g key={p} className="map-province">
                <text x={b.x0 - 4} y={yy + 21} className="map-province-name">
                  {compact ? p : provinceName(skin, p)}
                </text>
                {rule && (
                  <g
                    className={`map-rule ${rule}`}
                    data-rule={rule}
                    style={{ ["--rule" as string]: rule === "hold" ? "var(--muted)" : kColour("Pa") }}
                  >
                    <rect x={ruleX} y={yy} width={ruleW} height={30} />
                    <text x={ruleX + ruleW / 2} y={yy + 21} textAnchor="middle">
                      {ruleText}
                    </text>
                  </g>
                )}
                {!compact &&
                  (ruleUses.get(p) ?? []).map((u) => {
                    if (u.use.power !== "rule") return null;
                    const t = `${u.label ? `${u.label} · ` : ""}${RULE_GLYPH[u.use.rule]} ${ruleName(skin, u.use.rule)}`;
                    const w = 22 + t.length * 8.5;
                    const x0 = px - w;
                    px = x0 - 6;
                    const hollow = u.style === "proposal";
                    return (
                      <g key={`${u.style}-${u.label}-${u.use.rule}`} className={`map-rule-piece ${u.style}`}>
                        <rect
                          x={x0}
                          y={yy + 2}
                          width={w}
                          height={26}
                          style={{
                            fill: hollow ? "var(--panel)" : kColour("Pa"),
                            stroke: kColour("Pa"),
                            strokeWidth: strokeOf(u),
                          }}
                        />
                        <text
                          x={x0 + w / 2}
                          y={yy + 20}
                          textAnchor="middle"
                          style={{ fill: hollow ? "var(--text)" : kOnColour("Pa") }}
                        >
                          {t}
                        </text>
                      </g>
                    );
                  })}
              </g>
            );
          })}
        </g>

        {/* trust per 2 × 2 block: outline and level at the block's centre */}
        {trust && (
          <g pointerEvents="none" className="map-trust" style={{ stroke: kColour(trust.k) }}>
            {blocksOf(board).map((b) => {
              const ids = cellsOfBlock(b);
              const first = xy(ids[0]!);
              const last = xy(ids[3]!);
              if (!first || !last) return null;
              const cx = (first[0] + last[0] + S) / 2;
              const cy = (first[1] + last[1] + S) / 2;
              const level = trust.trust[b] ?? "low";
              return (
                <g key={b}>
                  <rect
                    x={first[0] + 2}
                    y={first[1] + 2}
                    width={last[0] + S - first[0] - 4}
                    height={last[1] + S - first[1] - 4}
                  />
                  <rect x={cx - 15} y={cy - 14} width={30} height={28} className="map-trust-tag" />
                  <text x={cx} y={cy + 7} textAnchor="middle" style={{ fill: kColour(trust.k) }}>
                    {sk.trust[level].charAt(0).toUpperCase()}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <g pointerEvents="none">{pieces}</g>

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
                style={{ stroke: seatColour(h.seat) }}
              />
            );
          })}
          {selectedCell &&
            (() => {
              const p = xy(selectedCell);
              return p ? (
                <rect className="map-selected" x={p[0] - 5} y={p[1] - 5} width={S + 10} height={S + 10} />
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
        <span className="map-sw" style={{ background: "var(--land-farm)" }}>
          {icon("farm", landLetter(skin, "farm"))}
        </span>
        {sk.land.farm}
      </span>
      <span>
        <span className="map-sw" style={{ background: "var(--land-nature)" }}>
          {icon("nature", landLetter(skin, "nature"))}
        </span>
        {sk.land.nature}
      </span>
      <span data-tip="One droplet per level, 1 to 5">
        <svg width="1em" height="1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
          {themed ? (
            <path className="map-drop full" d={DROP} />
          ) : (
            <circle className="map-drop full" cx={10} cy={11} r={8} />
          )}
        </svg>
        1 {sk.terms.water.toLowerCase()} level
      </span>
      <span>
        {icon("wetter", "▲")} {sk.terms.wetter} +1
      </span>
      <span>
        {icon("drier", "▼")} {sk.terms.drier} −1
      </span>
      <span>
        <span className="legend-frame" style={{ borderColor: kColour("Pc") }} /> {sk.terms.bought}
      </span>
      <span>
        <span className="t-danger">✕</span> {sk.terms.lost}
      </span>
      {effects && (
        <span data-tip="What your planned uses do to a cell by the end of the round (? if the farm may not follow)">
          <span className="legend-badge" style={{ background: kColour(effects), color: kOnColour(effects) }}>
            −1
          </span>
          your uses
        </span>
      )}
      {layers.map((l) => {
        const colour = kColour(l.k);
        const swatch = (children: ReactNode) => (
          <svg width="1.1em" height="1.1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
            {children}
          </svg>
        );
        return (
          <span key={l.k} data-tip={sk.layers[l.k].description}>
            <span className="strong" style={{ color: colour }}>
              {l.layer === "ground" && (
                <>
                  {(["peat", "clay", "sand"] as const).map((g) => groundLetter(skin, g)).join(" ")}{" "}
                  {swatch(<circle className="map-ideal" cx={10} cy={10} r={7} style={{ stroke: colour }} />)}
                </>
              )}
              {l.layer === "sites" && swatch(<SiteMark x={10} y={10} colour={colour} />)}
              {l.layer === "habitat" && "●●●"}
              {l.layer === "trust" && "H M L"}
            </span>
            {layerName(skin, l.k)}
            {l.layer === "ground" && " (ringed: the ideal level)"}
          </span>
        );
      })}
    </div>
  );
}
