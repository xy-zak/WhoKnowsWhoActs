import {
  anchorOfUse,
  type Board,
  blockOf,
  blocksOf,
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
 * THE MAP — the shared 6 × 6 grid of the water game, drawn as a TUI tile map.
 *
 * Every cell shows its land use (tint + letter F / N), its water (filled from
 * the bottom up to its level, and the level written as a number), whether
 * nature was lost (✕) or the cell was bought (◆). Provinces are framed, with
 * their standing rule above them. On top: this round's weather (▲ wetter,
 * ▼ drier), the knowledge layer(s) the viewer holds, proposals (hatched in the
 * proposed power's colour) and planned or locked-in uses (outlined).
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
  /** proposal: hatched · plan: dashed outline · locked: solid outline. */
  style: "proposal" | "plan" | "locked";
  /** Short label at the use's anchor cell, e.g. "2" (a slot) or "S3" (a proposer). */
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
  selectedCell?: string | null;
  /** Live "who is hovering where" markers (facilitator mirrors and composite), by cell. */
  hoverMarkers?: Array<{ seat: number; regionId: string }>;
  /** Column letters and row numbers around the grid. */
  showAxes?: boolean;
  /** Small maps (mirrors): no province names, no layer details. */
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
const S = 100; // cell side
const GAP = 6; // gap between cells
const PGAP = 30; // extra gap between provinces (room for the trust tags of blocks across them)
const AXIS = 30; // room for column letters / row numbers
const BAND = 34; // room above the grid for the northern provinces' labels, and below it for the southern ones

function layout(board: Pick<Board, "cols" | "rows">, axes: boolean) {
  const left = axes ? AXIS : 6;
  const top = (axes ? AXIS : 6) + BAND;
  const halfC = board.cols / 2;
  const halfR = board.rows / 2;
  const x = (col: number) => left + col * (S + GAP) + (col >= halfC ? PGAP : 0);
  const y = (row: number) => top + row * (S + GAP) + (row >= halfR ? PGAP : 0);
  const width = x(board.cols - 1) + S + 6;
  const height = y(board.rows - 1) + S + BAND + 4;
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
    selectedCell = null,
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

  const tipText = (id: string): string => {
    const c = cells?.[id];
    const parts = [cellSummary(skin, id, c)];
    if (wetter.has(id)) parts.push(`weather: ${sk.terms.wetter}`);
    if (drier.has(id)) parts.push(`weather: ${sk.terms.drier}`);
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

  // province frames and labels
  const provinceBox = (p: Province) => {
    const ids = cellsOfProvince(board, p);
    const pts = ids.map((id) => xy(id)!).filter(Boolean);
    const x0 = Math.min(...pts.map((q) => q[0]));
    const y0 = Math.min(...pts.map((q) => q[1]));
    const x1 = Math.max(...pts.map((q) => q[0])) + S;
    const y1 = Math.max(...pts.map((q) => q[1])) + S;
    return { x0, y0, x1, y1 };
  };

  // uses: every cell each use covers, drawn per style
  const useMarks: ReactNode[] = [];
  const labels: ReactNode[] = [];
  const anchorCount = new Map<string, number>();
  for (const u of uses) {
    const ids = cellsOfUse(board, u.use);
    const key = `${u.style}-${keyOfUse(u.use)}-${u.label ?? ""}`;
    const colour = kColour(u.power);
    for (const id of ids) {
      const p = xy(id);
      if (!p) continue;
      if (u.style === "proposal") {
        useMarks.push(
          <rect
            key={`${key}-${id}`}
            className="map-use proposal"
            x={p[0] + 3}
            y={p[1] + 3}
            width={S - 6}
            height={S - 6}
            style={{ fill: `url(#${hatchId(u.power)})`, stroke: colour }}
          />,
        );
      } else {
        useMarks.push(
          <rect
            key={`${key}-${id}`}
            className={`map-use ${u.style}`}
            x={p[0] + 4}
            y={p[1] + 4}
            width={S - 8}
            height={S - 8}
            style={{ stroke: colour }}
          />,
        );
      }
    }
    if (u.label && !compact) {
      const a = anchorOfUse(board, u.use);
      const p = xy(a);
      if (p) {
        const n = anchorCount.get(a) ?? 0;
        anchorCount.set(a, n + 1);
        labels.push(
          <g key={key} className="map-use-label">
            <rect
              x={p[0] + 2 + n * 30}
              y={p[1] + S - 26}
              width={28}
              height={22}
              style={{ fill: u.style === "proposal" ? "var(--panel)" : colour, stroke: colour }}
            />
            <text
              x={p[0] + 16 + n * 30}
              y={p[1] + S - 9}
              textAnchor="middle"
              style={{
                fontSize: fontSize(15),
                fill:
                  u.style === "proposal" ? (u.seat ? seatColour(u.seat) : "var(--text)") : kOnColour(u.power),
              }}
            >
              {u.label}
            </text>
          </g>,
        );
      }
    }
  }

  const pickSet = new Set(pick ?? []);
  const previewSet = new Set(preview ?? []);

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
          {(["Pa", "Pb", "Pc", "Pd"] as const).map((p) => (
            <pattern
              key={p}
              id={hatchId(p)}
              patternUnits="userSpaceOnUse"
              width={12}
              height={12}
              patternTransform="rotate(45)"
            >
              <rect width={3} height={12} style={{ fill: kColour(p) }} />
            </pattern>
          ))}
        </defs>

        {showAxes && (
          <g className="map-axis" style={{ fontSize: fontSize(20) }}>
            {Array.from({ length: cols }, (_, col) => columnLetter(col)).map((letter, col) => (
              <text key={letter} x={geo.x(col) + S / 2} y={AXIS - 8} textAnchor="middle">
                {letter}
              </text>
            ))}
            {Array.from({ length: rows }, (_, row) => row + 1).map((n) => (
              <text key={`row-${n}`} x={AXIS - 8} y={geo.y(n - 1) + S / 2 + 7} textAnchor="end">
                {n}
              </text>
            ))}
          </g>
        )}

        {/* cells */}
        {all.map(({ id }) => {
          const [x, y] = xy(id)!;
          const c = cells?.[id];
          const level = c?.water ?? 0;
          const waterH = (level / 5) * (S - 2);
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
                className="map-cell"
                x={x}
                y={y}
                width={S}
                height={S}
                style={{ fill: c ? `var(--land-${c.land})` : "var(--panel)" }}
              />
              {c && (
                <rect className="map-water" x={x + 1} y={y + S - 1 - waterH} width={S - 2} height={waterH} />
              )}
              {c && (
                <>
                  <text className="map-land" x={x + 8} y={y + 22} style={{ fontSize: fontSize(17) }}>
                    {landLetter(skin, c.land)}
                  </text>
                  <text
                    className="map-num"
                    x={x + S / 2}
                    y={y + S / 2 + (compact ? 14 : 12)}
                    textAnchor="middle"
                    style={{ fontSize: fontSize(compact ? 44 : 36) }}
                  >
                    {c.water}
                  </text>
                  {c.lost && (
                    <g className="map-lost">
                      <line x1={x + 10} y1={y + 10} x2={x + S - 10} y2={y + S - 10} />
                      <line x1={x + S - 10} y1={y + 10} x2={x + 10} y2={y + S - 10} />
                    </g>
                  )}
                  {c.bought && (
                    <g className="map-bought" style={{ stroke: kColour("Pc") }}>
                      <rect x={x + 6} y={y + 6} width={S - 12} height={S - 12} />
                      <text
                        x={x + S - 10}
                        y={y + S - 10}
                        textAnchor="end"
                        style={{ fontSize: fontSize(18), fill: kColour("Pc"), stroke: "none" }}
                      >
                        ◆
                      </text>
                    </g>
                  )}
                </>
              )}
              {(wetter.has(id) || drier.has(id)) && (
                <text
                  className="map-weather"
                  x={x + S - 8}
                  y={y + 22}
                  textAnchor="end"
                  style={{ fontSize: fontSize(18) }}
                >
                  {wetter.has(id) ? "▲" : "▼"}
                </text>
              )}
              {ground?.ground[id] && (
                <text
                  className="map-layer"
                  x={x + 8}
                  y={y + S - 9}
                  style={{ fontSize: fontSize(16), fill: kColour(ground.k) }}
                >
                  {groundLetter(skin, ground.ground[id]!)}
                  {!compact && `→${ground.ideals[ground.ground[id]!]}`}
                </text>
              )}
              {sites?.sites.includes(id) && (
                <text
                  className="map-layer"
                  x={x + S / 2}
                  y={y + 24}
                  textAnchor="middle"
                  style={{ fontSize: fontSize(22), fill: kColour(sites.k) }}
                >
                  ◎
                </text>
              )}
              {habitat && (habitat.habitat[id] ?? 0) > 0 && (
                <text
                  className="map-layer"
                  x={x + S / 2}
                  y={y + S - 8}
                  textAnchor="middle"
                  style={{ fontSize: fontSize(15), fill: kColour(habitat.k) }}
                >
                  {"●".repeat(habitat.habitat[id] ?? 0)}
                </text>
              )}
            </g>
          );
        })}

        {/* provinces: frame and standing rule (northern ones labelled above the map, southern ones below) */}
        <g pointerEvents="none">
          {PROVINCES.map((p) => {
            const b = provinceBox(p);
            const rule = rules?.[p];
            const north = p.startsWith("N");
            return (
              <g key={p} className="map-province">
                <rect x={b.x0 - 5} y={b.y0 - 5} width={b.x1 - b.x0 + 10} height={b.y1 - b.y0 + 10} />
                <text
                  x={b.x0 - 4}
                  y={north ? b.y0 - 11 : b.y1 + 27}
                  style={{ fontSize: fontSize(compact ? 22 : 18) }}
                >
                  <tspan className="map-province-id">{p}</tspan>
                  {!compact && <tspan className="muted"> {provinceName(skin, p)}</tspan>}
                  {rule && (
                    <tspan
                      className={`map-rule ${rule}`}
                      style={{ fill: rule === "hold" ? "var(--muted)" : kColour("Pa") }}
                    >
                      {"  "}
                      {RULE_GLYPH[rule]} {compact ? "" : ruleName(skin, rule).toUpperCase()}
                    </tspan>
                  )}
                </text>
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
                  <rect x={cx - 15} y={cy - 13} width={30} height={26} className="map-trust-tag" />
                  <text
                    x={cx}
                    y={cy + 7}
                    textAnchor="middle"
                    style={{ fontSize: fontSize(17), fill: kColour(trust.k), stroke: "none" }}
                  >
                    {sk.trust[level].charAt(0).toUpperCase()}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <g pointerEvents="none">{useMarks}</g>
        <g pointerEvents="none">{labels}</g>

        <g pointerEvents="none">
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
                <rect className="map-selected" x={p[0] - 4} y={p[1] - 4} width={S + 8} height={S + 8} />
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
export function MapLegend({ skin, layers = [] }: { skin: Skin | null; layers?: readonly LayerView[] }) {
  const sk = skinOr(skin);
  return (
    <div className="legend">
      <span data-tip={`Background and letter of a ${sk.land.farm} cell`}>
        <span className="map-sw" style={{ background: "var(--land-farm)" }}>
          {landLetter(skin, "farm")}
        </span>
        {sk.land.farm}
      </span>
      <span data-tip={`Background and letter of a ${sk.land.nature} cell`}>
        <span className="map-sw" style={{ background: "var(--land-nature)" }}>
          {landLetter(skin, "nature")}
        </span>
        {sk.land.nature}
      </span>
      <span data-tip="The water fills each cell from the bottom; the number is its level (1–5)">
        <span className="map-sw" style={{ background: "var(--water)" }}>
          3
        </span>
        {sk.terms.water} 1–5
      </span>
      <span data-tip={`This round's weather: ▲ ${sk.terms.wetter} (+1), ▼ ${sk.terms.drier} (−1)`}>
        ▲▼ weather
      </span>
      <span data-tip={`◆ ${sk.terms.bought} · ✕ ${sk.terms.lost}`}>
        ◆ {sk.terms.bought} · ✕ {sk.terms.lost}
      </span>
      {layers.map((l) => (
        <span key={l.k} style={{ color: kColour(l.k) }} data-tip={sk.layers[l.k].description}>
          {l.layer === "ground"
            ? "P/C/S→ideal"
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
