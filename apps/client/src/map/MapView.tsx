import {
  anchorOfUse,
  type Board,
  blockOf,
  blocksOf,
  type CellForecast,
  type CellState,
  cellAt,
  cellsOfBlock,
  cellsOfProvince,
  cellsOfUse,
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
import { SvgIcon } from "../ui/Icon";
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

/* ═══════════════════════════════════════════════════════════════════════════
 * THE BOARD — the shared 6 × 6 map of the water game, drawn as a game board.
 *
 * Every cell is a tile in three bands:
 *   top     its land (farm / tree icon, or F / N), this round's weather badge
 *           (rain +1 / sun −1) and the viewer's knowledge layer, in its colour
 *   middle  its water: one droplet per level (1–5), with the level written as a
 *           small number; with a forecast, the droplets it gains or loses by
 *           the end of the round (weather + standing rule + the viewer's plan)
 *   bottom  one chip per power (Pa–Pd): the viewer's own shows what their plan
 *           does here, the other three are grey "?" (unknown until the round
 *           resolves; hatched when someone proposed a use here). A chip only
 *           shows where that power can still change the cell.
 * Provinces are framed, with a banner for their standing rule (and any rule
 * proposed or planned for them). Uses are pieces: a pump on a well, a fence
 * round a parcel, an arrow along a campaign's line. Proposals are dashed,
 * planned uses solid, locked-in uses solid and thick.
 * Colours: docs/AESTHETIC-RULES.md § 2.2. Nothing is shown by colour alone.
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface ViewChange {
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
  /** proposal: dashed piece · plan: solid · locked: solid and thick. */
  style: "proposal" | "plan" | "locked";
  /** Short label next to the piece, e.g. "2" (a slot) or "S3" (a proposer). */
  label?: string;
  seat?: number | null;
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
  /** Cells the drafted use would change (outlined). */
  preview?: readonly string[] | null;
  /** Cells that can be picked in the current step (e.g. the second cell of a parcel). */
  pick?: readonly string[] | null;
  /** Cells to point out (e.g. the cells of a proposal the pointer is on). */
  highlight?: readonly string[] | null;
  selectedCell?: string | null;
  /** The player's forecast for the end of the round (droplets gained / lost, their chip). */
  forecast?: Readonly<Record<string, CellForecast>> | null;
  /** Draw the four power chips on every cell, from this viewer's point of view. */
  chipsFor?: PLabel | null;
  /** Between rounds: the net change of the cells that changed (before → after). */
  changes?: Readonly<Record<string, { from: CellState; to: CellState }>> | null;
  /** Live "who is hovering where" markers (facilitator mirrors and composite), by cell. */
  hoverMarkers?: Array<{ seat: number; regionId: string }>;
  /** Column letters and row numbers around the grid. */
  showAxes?: boolean;
  /** Small maps (mirrors): no province names, no layer details, no chips. */
  compact?: boolean;
  interactive?: boolean;
  zoomable?: boolean;
  onCellClick?: (cell: string) => void;
  onCellEnter?: (cell: string) => void;
  onCellLeave?: (cell: string) => void;
  /** Debounced (500 ms) after pan/zoom settles. */
  onViewChange?: (v: ViewChange) => void;
  /** Extra hover text per cell. */
  tip?: (cell: string) => string | undefined;
}

/* Geometry in SVG user units. */
const S = 120; // cell side
const GAP = 8; // gap between cells
const PGAP = 34; // extra gap between provinces (room for the trust tags of blocks across them)
const AXIS = 34; // room for column letters / row numbers (and campaign pieces)
const BAND = 44; // room above the grid for the northern provinces' banners, and below it for the southern ones
const P_ORDER: PLabel[] = ["Pa", "Pb", "Pc", "Pd"];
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
  return { x, y, width, height, top, left };
}

export function boardBox(
  board: Pick<Board, "cols" | "rows">,
  axes: boolean,
): [number, number, number, number] {
  const l = layout(board, axes);
  return [0, 0, l.width, l.height];
}

/** Description of a cell for its hover text: id, land, level, state. */
export function cellSummary(skin: Skin | null, id: string, c: CellState | undefined): string {
  if (!c) return id;
  const sk = skinOr(skin);
  const parts = [id, sk.land[c.land], `${c.water} ${levelName(skin, c.water)}`];
  if (c.lost) parts.push(sk.terms.lost);
  if (c.bought) parts.push(sk.terms.bought);
  return parts.join(" · ");
}

/** A signed change, "+1" / "−1" / "−0.5" / "0". */
export function signed(n: number): string {
  const v = Math.round(n * 10) / 10;
  return v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0";
}

/** Could power `p` still change this cell this round? (Where it can't, the cell shows no chip for it.) */
export function powerReaches(p: PLabel, c: CellState): boolean {
  switch (p) {
    case "Pa":
      return true; // a rule acts on every cell (Let in raises bought land too)
    case "Pb":
      return !c.bought; // wells never lower bought land
    case "Pc":
      return !c.bought; // a cell is bought once
    case "Pd":
      return c.land === "farm"; // campaigns move farms only
  }
}

/** A droplet in a 20 × 20 box at (x, y). */
const DROP = "M10 1.5 C10 1.5 3.2 9.6 3.2 13.4 a6.8 6.8 0 0 0 13.6 0 C16.8 9.6 10 1.5 10 1.5 Z";

/** The value written on the viewer's own chip on a cell (null: their plan does not reach it). */
export function myChipText(p: PLabel, f: CellForecast | undefined): string | null {
  if (!f?.touched) return null;
  switch (p) {
    case "Pa":
      return f.ruleMine ? signed(f.rule) : null;
    case "Pc":
      return f.bought ? "◆" : null;
    case "Pd":
      return `${signed(f.mine)}${f.mineUncertain && f.mine !== 0 ? "?" : ""}`;
    default:
      return signed(f.mine);
  }
}

export function MapView(props: MapViewProps) {
  const {
    board,
    skin,
    cells,
    rules = null,
    weather = null,
    layers = [],
    uses = [],
    preview = null,
    pick = null,
    highlight = null,
    selectedCell = null,
    forecast = null,
    chipsFor = null,
    changes = null,
    hoverMarkers = [],
    showAxes = true,
    compact = false,
    interactive = false,
    zoomable = false,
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

  const uid = useId().replace(/:/g, "");
  const hatchId = (p: PLabel) => `${uid}-hatch-${p}`;
  const fontSize = (px: number) => `calc(${px}px * var(--map-text, 1))`;
  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";

  const all: Array<{ id: string; col: number; row: number }> = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) all.push({ id: cellAt(col, row), col, row });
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

  // proposals per cell and power (hatched chips)
  const proposed = new Map<string, Set<PLabel>>();
  for (const u of uses)
    if (u.style === "proposal")
      for (const id of cellsOfUse(board, u.use)) {
        const s = proposed.get(id) ?? new Set<PLabel>();
        s.add(u.power);
        proposed.set(id, s);
      }

  const tipText = (id: string): string => {
    const c = cells?.[id];
    const parts = [cellSummary(skin, id, c)];
    if (wetter.has(id)) parts.push(`weather: ${sk.terms.wetter} (+1)`);
    if (drier.has(id)) parts.push(`weather: ${sk.terms.drier} (−1)`);
    const f = forecast?.[id];
    if (f && f.next !== f.now) parts.push(`heading for ${f.next} before the others act`);
    const ch = changes?.[id];
    if (ch) parts.push(`this round: ${ch.from.water} → ${ch.to.water}`);
    if (ground)
      parts.push(
        `${layerName(skin, ground.k)}: ${sk.ground[ground.ground[id]!]} (ideal ${ground.ideals[ground.ground[id]!]})`,
      );
    if (sites?.sites.includes(id)) parts.push(sk.terms.wellSite);
    if (habitat) parts.push(`${layerName(skin, habitat.k)}: ${habitat.habitat[id] ?? 0}`);
    if (trust) parts.push(`${layerName(skin, trust.k)}: ${sk.trust[trust.trust[blockOf(id)] ?? "low"]}`);
    const extra = props.tip?.(id);
    if (extra) parts.push(extra);
    return parts.join(" · ");
  };

  // province frames
  const provinceBox = (p: Province) => {
    const ids = cellsOfProvince(board, p);
    const pts = ids.map((id) => xy(id)!).filter(Boolean);
    const x0 = Math.min(...pts.map((q) => q[0]));
    const y0 = Math.min(...pts.map((q) => q[1]));
    const x1 = Math.max(...pts.map((q) => q[0])) + S;
    const y1 = Math.max(...pts.map((q) => q[1])) + S;
    return { x0, y0, x1, y1 };
  };

  /* ── pieces: a pump on a well, a fence round a parcel, an arrow along a campaign; rules go in the banners ── */
  const pieces: ReactNode[] = [];
  const ruleUses = new Map<Province, MapUse[]>();
  const tokenCount = new Map<string, number>();
  const stroke = (u: MapUse) => (u.style === "proposal" ? 2.5 : u.style === "plan" ? 3.5 : 5);
  const dash = (u: MapUse) => (u.style === "proposal" ? "7 5" : undefined);
  const token = (u: MapUse, cx: number, cy: number, key: string, glyph?: string) => (
    <g key={key} className={`map-piece ${u.style}`}>
      <circle
        cx={cx}
        cy={cy}
        r={13}
        style={{
          fill: u.style === "proposal" ? "var(--panel)" : kColour(u.power),
          stroke: kColour(u.power),
          strokeWidth: stroke(u),
          strokeDasharray: dash(u),
        }}
      />
      {glyph ? (
        <text
          x={cx}
          y={cy + 5}
          textAnchor="middle"
          style={{
            fontSize: fontSize(15),
            fontWeight: 700,
            fill: u.style === "proposal" ? kColour(u.power) : kOnColour(u.power),
          }}
        >
          {glyph}
        </text>
      ) : themed ? (
        <SvgIcon
          name={ROLE_ICON[u.power]}
          x={cx - 9}
          y={cy - 9}
          size={18}
          color={u.style === "proposal" ? kColour(u.power) : kOnColour(u.power)}
          strokeWidth={2}
        />
      ) : (
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          style={{
            fontSize: fontSize(17),
            fontWeight: 700,
            fill: u.style === "proposal" ? kColour(u.power) : kOnColour(u.power),
          }}
        >
          {u.power.charAt(1)}
        </text>
      )}
      {u.label && !compact && (
        <g className="map-piece-label">
          <rect
            x={cx - 15 - (10 + u.label.length * 9)}
            y={cy - 10}
            width={10 + u.label.length * 9}
            height={20}
            rx={6}
            style={{ fill: "var(--panel)", stroke: kColour(u.power) }}
          />
          <text
            x={cx - 15 - (10 + u.label.length * 9) / 2}
            y={cy + 5}
            textAnchor="middle"
            style={{
              fontSize: fontSize(14),
              fontWeight: 700,
              fill: u.style === "proposal" && u.seat ? seatColour(u.seat) : "var(--text)",
            }}
          >
            {u.label}
          </text>
        </g>
      )}
    </g>
  );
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
        // the cells it pumps from: a thin ring
        for (const id of cellsOfUse(board, u.use)) {
          const q = xy(id);
          if (!q) continue;
          pieces.push(
            <rect
              key={`${key}-${id}`}
              className={`map-reach ${u.style}`}
              x={q[0] + 3}
              y={q[1] + 3}
              width={S - 6}
              height={S - 6}
              rx={10}
              style={{ stroke: colour, strokeDasharray: dash(u) ?? (id === u.use.cell ? undefined : "2 5") }}
            />,
          );
        }
        pieces.push(token(u, p[0] + S - 20 - n * 30, p[1] + 75, `${key}-t`));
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
            rx={12}
            style={{ stroke: colour, strokeWidth: stroke(u) + 1, strokeDasharray: dash(u) ?? "14 4 2 4" }}
          />,
        );
        const anchor = xy(anchorOfUse(board, u.use))!;
        const n = tokenCount.get(u.use.cells[0]) ?? 0;
        tokenCount.set(u.use.cells[0], n + 1);
        pieces.push(token(u, anchor[0] + S - 20 - n * 30, anchor[1] + 75, `${key}-t`));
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
              style={{ stroke: colour, strokeWidth: stroke(u), strokeDasharray: dash(u) }}
            />,
          );
          pieces.push(token(u, showAxes ? AXIS - 17 : 16, yy, `${key}-t`, advice));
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
              style={{ stroke: colour, strokeWidth: stroke(u), strokeDasharray: dash(u) }}
            />,
          );
          pieces.push(token(u, xx, showAxes ? AXIS - 16 : 16, `${key}-t`, advice));
        }
        break;
      }
    }
  }

  const pickSet = new Set(pick ?? []);
  const previewSet = new Set(preview ?? []);
  const highlightSet = new Set(highlight ?? []);

  /* ── one cell ── */
  const drawCell = (id: string) => {
    const [x, y] = xy(id)!;
    const c = cells?.[id];
    const f = forecast?.[id];
    const ch = changes?.[id];
    const dropY = y + (compact ? 44 : 38);
    const drops = (() => {
      if (!c) return null;
      const now = c.water;
      const next = f ? f.next : now;
      const before = ch ? ch.from.water : null;
      const size = compact ? 22 : 20;
      const step = compact ? 22 : 21;
      const x0 = x + (S - 5 * step) / 2 + (step - size) / 2;
      return [1, 2, 3, 4, 5].map((i) => {
        const filled = i <= now;
        // forecast: droplets the cell gains (dashed, filled light) or loses (filled, struck through)
        const gain = !filled && i <= next;
        const loss = filled && i > next;
        // between rounds: droplets it gained or lost this round
        const gotNow = before !== null && filled && i > before;
        const lostNow = before !== null && !filled && i <= before;
        const dx = x0 + (i - 1) * step;
        const cls = filled
          ? `map-drop full${loss ? " leaving" : ""}${gotNow ? " new" : ""}`
          : `map-drop empty${gain ? " coming" : ""}${lostNow ? " gone" : ""}`;
        return themed ? (
          <path
            key={`d${i}`}
            className={cls}
            d={DROP}
            transform={`translate(${dx} ${dropY}) scale(${size / 20})`}
          />
        ) : (
          <circle
            key={`d${i}`}
            className={cls}
            cx={dx + size / 2}
            cy={dropY + size / 2 + 1}
            r={size / 2 - 2}
          />
        );
      });
    })();
    const ideal = ground?.ground[id] ? ground.ideals[ground.ground[id]!] : null;
    const myText = chipsFor && f ? myChipText(chipsFor, f) : null;
    return (
      <g
        key={id}
        data-cell={id}
        data-tip={interactive ? tipText(id) : undefined}
        className={`map-cell-hit${interactive ? " interactive" : ""}`}
        onClick={() => {
          if (suppressClick.current || !interactive) return;
          props.onCellClick?.(id);
        }}
        onPointerEnter={() => props.onCellEnter?.(id)}
        onPointerLeave={() => props.onCellLeave?.(id)}
      >
        <rect
          className={`map-cell${c?.lost ? " lost" : ""}`}
          x={x}
          y={y}
          width={S}
          height={S}
          rx={12}
          style={{ fill: c ? (c.lost ? "var(--sunken)" : `var(--land-${c.land})`) : "var(--panel)" }}
        />
        {c && (
          <g pointerEvents="none">
            {/* top band: land, layer, weather */}
            {themed ? (
              <SvgIcon
                name={c.land === "farm" ? "farm" : "nature"}
                x={x + 7}
                y={y + 6}
                size={compact ? 26 : 22}
                color="var(--muted)"
              />
            ) : (
              <text
                className="map-land"
                x={x + 9}
                y={y + 25}
                style={{ fontSize: fontSize(compact ? 22 : 18) }}
              >
                {landLetter(skin, c.land)}
              </text>
            )}
            {(wetter.has(id) || drier.has(id)) && (
              <g className="map-weather">
                <rect
                  x={x + S - (compact ? 34 : 60)}
                  y={y + 6}
                  width={compact ? 28 : 54}
                  height={24}
                  rx={12}
                />
                {themed ? (
                  <SvgIcon
                    name={wetter.has(id) ? "wetter" : "drier"}
                    x={x + S - (compact ? 29 : 57)}
                    y={y + 8}
                    size={20}
                    color="var(--text)"
                  />
                ) : (
                  <text
                    x={x + S - (compact ? 20 : 47)}
                    y={y + 25}
                    textAnchor="middle"
                    style={{ fontSize: fontSize(15) }}
                  >
                    {wetter.has(id) ? "▲" : "▼"}
                  </text>
                )}
                {!compact && (
                  <text
                    x={x + S - 11}
                    y={y + 24}
                    textAnchor="end"
                    style={{ fontSize: fontSize(14), fontWeight: 700 }}
                  >
                    {wetter.has(id) ? "+1" : "−1"}
                  </text>
                )}
              </g>
            )}
            {ground?.ground[id] && (
              <text
                className="map-layer"
                x={x + 42}
                y={y + 25}
                textAnchor="middle"
                style={{ fontSize: fontSize(17), fill: kColour(ground.k) }}
              >
                {groundLetter(skin, ground.ground[id]!)}
              </text>
            )}
            {sites?.sites.includes(id) && (
              <text
                className="map-layer"
                x={x + 46 + (ground ? 20 : 0)}
                y={y + 27}
                textAnchor="middle"
                style={{ fontSize: fontSize(24), fill: kColour(sites.k) }}
              >
                ◎
              </text>
            )}
            {/* middle: water */}
            {drops}
            {ideal !== null && !compact && (
              <g className="map-ideal" style={{ fill: kColour(ground!.k) }}>
                <path d={`M ${x + (S - 5 * 21) / 2 + (ideal - 1) * 21 + 10.5} ${dropY + 22} l -6 8 h 12 z`} />
              </g>
            )}
            {c.lost && (
              <g className="map-lost">
                <line x1={x + 14} y1={y + 14} x2={x + S - 14} y2={y + S - 14} />
                <line x1={x + S - 14} y1={y + 14} x2={x + 14} y2={y + S - 14} />
              </g>
            )}
            {c.bought && (
              <g className="map-bought" style={{ stroke: kColour("Pc") }}>
                <rect x={x + 5} y={y + 5} width={S - 10} height={S - 10} rx={9} />
              </g>
            )}
            {/* the level as a number (and where it is heading / where it came from) */}
            {!compact && (
              <text className="map-num" x={x + 9} y={y + 82} style={{ fontSize: fontSize(15) }}>
                {ch ? (
                  <>
                    <tspan className="faint">{ch.from.water}→</tspan>
                    {c.water}
                  </>
                ) : f && f.next !== f.now ? (
                  <>
                    {c.water}
                    <tspan className="map-num-next">→{f.next}</tspan>
                  </>
                ) : (
                  c.water
                )}
                {c.bought && <tspan style={{ fill: kColour("Pc") }}> ◆</tspan>}
              </text>
            )}
            {habitat && (habitat.habitat[id] ?? 0) > 0 && (
              <text
                className="map-layer"
                x={x + S - 9}
                y={y + 82}
                textAnchor="end"
                style={{ fontSize: fontSize(compact ? 18 : 14), fill: kColour(habitat.k) }}
              >
                {"●".repeat(habitat.habitat[id] ?? 0)}
              </text>
            )}
            {/* bottom: one chip per power */}
            {chipsFor &&
              !compact &&
              P_ORDER.map((p, i) => {
                const cx = x + 6 + i * 27;
                const cy = y + 90;
                const mine = p === chipsFor;
                const reaches = powerReaches(p, c);
                const prop = proposed.get(id)?.has(p) ?? false;
                if (mine) {
                  if (myText === null)
                    return reaches ? (
                      <rect
                        key={p}
                        className="map-chip mine-idle"
                        x={cx}
                        y={cy}
                        width={25}
                        height={23}
                        rx={6}
                        style={{ stroke: kColour(p) }}
                      />
                    ) : null;
                  return (
                    <g key={p} className="map-chip mine">
                      <rect
                        x={cx}
                        y={cy}
                        width={25}
                        height={23}
                        rx={6}
                        style={{ fill: kColour(p), stroke: kColour(p) }}
                      />
                      <text
                        x={cx + 12.5}
                        y={cy + 17}
                        textAnchor="middle"
                        style={{ fontSize: fontSize(myText.length > 2 ? 11 : 14), fill: kOnColour(p) }}
                      >
                        {myText}
                      </text>
                    </g>
                  );
                }
                if (!reaches && !prop) return null;
                return (
                  <g key={p} className={`map-chip other${prop ? " proposed" : ""}`}>
                    <rect
                      x={cx}
                      y={cy}
                      width={25}
                      height={23}
                      rx={6}
                      style={prop ? { fill: `url(#${hatchId(p)})`, stroke: kColour(p) } : undefined}
                    />
                    <text x={cx + 12.5} y={cy + 17} textAnchor="middle" style={{ fontSize: fontSize(14) }}>
                      ?
                    </text>
                  </g>
                );
              })}
          </g>
        )}
      </g>
    );
  };

  return (
    <div className="map-wrap">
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
          {P_ORDER.map((p) => (
            <pattern
              key={p}
              id={hatchId(p)}
              patternUnits="userSpaceOnUse"
              width={8}
              height={8}
              patternTransform="rotate(45)"
            >
              <rect width={8} height={8} style={{ fill: "var(--panel)" }} />
              <rect width={3} height={8} style={{ fill: kColour(p) }} />
            </pattern>
          ))}
        </defs>

        {showAxes && (
          <g className="map-axis" style={{ fontSize: fontSize(20) }}>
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
            const rule = rules?.[p];
            return (
              <rect
                key={p}
                className={`map-province-frame ${rule ?? ""}`}
                x={b.x0 - 7}
                y={b.y0 - 7}
                width={b.x1 - b.x0 + 14}
                height={b.y1 - b.y0 + 14}
                rx={16}
              />
            );
          })}
        </g>

        {all.map(({ id }) => drawCell(id))}

        {/* provinces: banner with the standing rule (northern ones above the map, southern ones below) */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            const rule = rules?.[p];
            const north = p.startsWith("N");
            const yy = north ? b.y0 - 40 : b.y1 + 12;
            const label = compact ? p : `${provinceName(skin, p)}`;
            const ruleText = rule
              ? `${RULE_GLYPH[rule]} ${compact ? "" : ruleName(skin, rule).toUpperCase()}`
              : "";
            const effect =
              rule && !compact ? (rule === "drain" ? " −1" : rule === "letin" ? " +1" : " ±0") : "";
            const ruleW = rule ? (compact ? 34 : 18 + (ruleText.length + effect.length) * 10) : 0;
            // the rule's pill sits at the right end of the province; rules proposed or planned for it to its left
            const ruleX = b.x1 + 4 - ruleW;
            let px = ruleX - 6;
            return (
              <g key={p} className="map-province">
                <text x={b.x0 - 2} y={yy + 21} style={{ fontSize: fontSize(compact ? 22 : 17) }}>
                  <tspan className="map-province-id">{label}</tspan>
                </text>
                {rule && (
                  <g
                    className={`map-rule ${rule}`}
                    data-rule={rule}
                    style={{ ["--rule" as string]: rule === "hold" ? "var(--muted)" : kColour("Pa") }}
                  >
                    <rect x={ruleX} y={yy} width={ruleW} height={30} rx={15} />
                    <text
                      x={ruleX + ruleW / 2}
                      y={yy + 21}
                      textAnchor="middle"
                      textLength={ruleW - 16}
                      lengthAdjust="spacingAndGlyphs"
                      style={{ fontSize: fontSize(compact ? 18 : 15) }}
                    >
                      {ruleText}
                      {effect}
                    </text>
                  </g>
                )}
                {!compact &&
                  (ruleUses.get(p) ?? []).map((u) => {
                    if (u.use.power !== "rule") return null;
                    const t = `${u.label ? `${u.label} ` : ""}${RULE_GLYPH[u.use.rule]} ${ruleName(skin, u.use.rule)}`;
                    const w = 26 + t.length * 9;
                    const x0 = px - w;
                    px = x0 - 6;
                    return (
                      <g key={`${u.style}-${u.label}-${u.use.rule}`} className={`map-rule-piece ${u.style}`}>
                        <rect
                          x={x0}
                          y={yy + 2}
                          width={w}
                          height={26}
                          rx={13}
                          style={{
                            fill: u.style === "proposal" ? `url(#${hatchId("Pa")})` : kColour("Pa"),
                            stroke: kColour("Pa"),
                            strokeWidth: stroke(u),
                            strokeDasharray: dash(u),
                          }}
                        />
                        <rect
                          x={x0 + 4}
                          y={yy + 5}
                          width={w - 8}
                          height={20}
                          rx={10}
                          style={{ fill: u.style === "proposal" ? "var(--panel)" : kColour("Pa") }}
                        />
                        <text
                          x={x0 + w / 2}
                          y={yy + 20}
                          textAnchor="middle"
                          textLength={w - 18}
                          lengthAdjust="spacingAndGlyphs"
                          style={{
                            fontSize: fontSize(13),
                            fontWeight: 700,
                            fill: u.style === "proposal" ? "var(--text)" : kOnColour("Pa"),
                          }}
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
                    rx={12}
                  />
                  <rect x={cx - 16} y={cy - 14} width={32} height={28} rx={8} className="map-trust-tag" />
                  <text
                    x={cx}
                    y={cy + 7}
                    textAnchor="middle"
                    style={{ fontSize: fontSize(18), fill: kColour(trust.k), stroke: "none" }}
                  >
                    {sk.trust[level].charAt(0).toUpperCase()}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <g pointerEvents="none">{pieces}</g>

        <g pointerEvents="none">
          {[...highlightSet].map((id) => {
            const p = xy(id);
            return p ? (
              <rect
                key={`hl-${id}`}
                className="map-highlight"
                x={p[0] - 3}
                y={p[1] - 3}
                width={S + 6}
                height={S + 6}
                rx={14}
              />
            ) : null;
          })}
          {[...pickSet].map((id) => {
            const p = xy(id);
            return p ? (
              <rect
                key={`pk-${id}`}
                className="map-pick"
                x={p[0] + 2}
                y={p[1] + 2}
                width={S - 4}
                height={S - 4}
                rx={11}
              />
            ) : null;
          })}
          {[...previewSet].map((id) => {
            const p = xy(id);
            return p ? (
              <rect
                key={`pv-${id}`}
                className="map-preview"
                x={p[0] - 2}
                y={p[1] - 2}
                width={S + 4}
                height={S + 4}
                rx={13}
              />
            ) : null;
          })}
          {hoverMarkers.map((h) => {
            const p = xy(h.regionId);
            if (!p) return null;
            return (
              <rect
                key={`hover-${h.seat}`}
                x={p[0] - 3}
                y={p[1] - 3}
                width={S + 6}
                height={S + 6}
                rx={14}
                fill="none"
                style={{ stroke: seatColour(h.seat) }}
                strokeWidth={3.5}
                strokeDasharray="2 4"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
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
                  rx={15}
                />
              ) : null;
            })()}
        </g>
      </svg>
      {zoomable && (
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
      )}
    </div>
  );
}

/** Legend of the map's symbols, in the skin's words (and the viewer's layer). */
export function MapLegend({
  skin,
  layers = [],
  chips = null,
}: {
  skin: Skin | null;
  layers?: readonly LayerView[];
  /** Explain the power chips and the forecast (the player's board, whose power this is). */
  chips?: PLabel | null;
}) {
  const sk = skinOr(skin);
  const themed = sk.mapIcons !== "plain";
  const drop = (cls: string) =>
    themed ? (
      <svg width="1.1em" height="1.1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
        <path className={`map-drop ${cls}`} d={DROP} />
      </svg>
    ) : (
      <svg width="1.1em" height="1.1em" viewBox="0 0 20 20" aria-hidden className="legend-icon">
        <circle className={`map-drop ${cls}`} cx={10} cy={11} r={8} />
      </svg>
    );
  const icon = (name: IconName, letter: string) =>
    themed ? (
      <svg width="1.3em" height="1.3em" viewBox="0 0 24 24" aria-hidden className="legend-icon">
        <SvgIcon name={name} x={0} y={0} size={24} />
      </svg>
    ) : (
      <span className="strong">{letter}</span>
    );
  return (
    <div className="legend">
      <span data-tip={`A ${sk.land.farm.toLowerCase()} cell`}>
        <span className="map-sw" style={{ background: "var(--land-farm)" }}>
          {icon("farm", landLetter(skin, "farm"))}
        </span>
        {sk.land.farm}
      </span>
      <span data-tip={`A ${sk.land.nature.toLowerCase()} cell`}>
        <span className="map-sw" style={{ background: "var(--land-nature)" }}>
          {icon("nature", landLetter(skin, "nature"))}
        </span>
        {sk.land.nature}
      </span>
      <span data-tip="One droplet per level (1–5); the small number is the level">
        {drop("full")}
        {sk.terms.water} 1–5
      </span>
      {chips && (
        <span data-tip="Where the level is heading by the end of the round, from the weather, the standing rule and your own plan">
          {drop("empty coming")} coming {drop("full leaving")} leaving
        </span>
      )}
      <span data-tip={`This round's weather: ${sk.terms.wetter} (+1) or ${sk.terms.drier} (−1)`}>
        {icon("wetter", "▲")} +1 {icon("drier", "▼")} −1
      </span>
      <span data-tip={`◆ ${sk.terms.bought} · ✕ ${sk.terms.lost}`}>
        ◆ {sk.terms.bought} · ✕ {sk.terms.lost}
      </span>
      {chips && (
        <span data-tip="The four chips at the bottom of a cell, one per role: yours shows what your plan does there; the others are unknown (?) until the round ends, hatched when someone proposed a use there">
          <span
            className="legend-chip mine"
            style={{ background: kColour(chips), borderColor: kColour(chips), color: kOnColour(chips) }}
          >
            −1
          </span>{" "}
          yours <span className="legend-chip">?</span> others
        </span>
      )}
      {layers.map((l) => (
        <span key={l.k} style={{ color: kColour(l.k) }} data-tip={sk.layers[l.k].description}>
          {l.layer === "ground"
            ? "P/C/S ▲ideal"
            : l.layer === "sites"
              ? "◎"
              : l.layer === "habitat"
                ? "●"
                : "▢ H/M/L"}{" "}
          {layerName(skin, l.k)}
        </span>
      ))}
    </div>
  );
}
