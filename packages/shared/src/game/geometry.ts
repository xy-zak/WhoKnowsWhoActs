import { z } from "zod";
import type { Board } from "../board";

/* ═══════════════════════════════════════════════════════════════════════════
 * MAP GEOMETRY — cells, provinces, trust blocks and lines of the grid.
 *
 * The map is a grid of CELLS: columns lettered A, B, C, …, rows numbered
 * 1, 2, 3, …. A cell id is its column letter and row number, e.g. "C3", the
 * same in every skin and easy to say aloud (requirement M1).
 *
 *   PROVINCES  the four quarters of the map (NW, NE, SW, SE). On the 6 × 6 map
 *              each is 3 × 3: NW = A–C × 1–3, NE = D–F × 1–3, SW = A–C × 4–6,
 *              SE = D–F × 4–6.
 *   BLOCKS     2 × 2 squares of cells, named by their corners, e.g. "A1:B2"
 *              (the farm advisory's trust layer has one value per block).
 *   LINES      a whole row ("row 3") or column ("column C").
 *
 * Geometry only: what happens to the cells is in resolve.ts.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const PROVINCES = ["NW", "NE", "SW", "SE"] as const;
export type Province = (typeof PROVINCES)[number];
export const ProvinceSchema = z.enum(PROVINCES).describe("Province: NW, NE, SW or SE (a quarter of the map)");

export const CELL_RE = /^([A-Z])([1-9]\d?)$/;
export const CellIdSchema = z
  .string()
  .regex(CELL_RE)
  .describe("Cell id: column letter and row number, e.g. 'C3'");

export interface CellRef {
  id: string;
  /** 0-based column (A = 0). */
  col: number;
  /** 0-based row (1 = 0). */
  row: number;
}

export function columnLetter(col: number): string {
  return String.fromCharCode(65 + col);
}

/** Cell id from 0-based column and row: (2, 2) → "C3". */
export function cellAt(col: number, row: number): string {
  return `${columnLetter(col)}${row + 1}`;
}

/** Parse a cell id ("C3"); null for anything else (no board check). */
export function parseCell(id: string): CellRef | null {
  const m = CELL_RE.exec(id);
  if (!m) return null;
  return { id, col: m[1]!.charCodeAt(0) - 65, row: Number(m[2]) - 1 };
}

/** Is the cell on this board? */
export function onBoard(board: Board, id: string): boolean {
  const c = parseCell(id);
  return c !== null && c.col < board.cols && c.row < board.rows;
}

/** Every cell id, row by row from the top-left: A1 B1 … F1 A2 … */
export function cellsOf(board: Board): string[] {
  const out: string[] = [];
  for (let row = 0; row < board.rows; row++)
    for (let col = 0; col < board.cols; col++) out.push(cellAt(col, row));
  return out;
}

/** Reading order of cell ids (row first, then column). */
export function compareCells(a: string, b: string): number {
  const ca = parseCell(a);
  const cb = parseCell(b);
  if (!ca || !cb) return a.localeCompare(b);
  return ca.row - cb.row || ca.col - cb.col;
}

/** The cells next to a cell on its four sides (above, left, right, below), on the board. */
export function sideNeighbours(board: Board, id: string): string[] {
  const c = parseCell(id);
  if (!c) return [];
  const out: string[] = [];
  for (const [dc, dr] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ] as const) {
    const col = c.col + dc;
    const row = c.row + dr;
    if (col >= 0 && row >= 0 && col < board.cols && row < board.rows) out.push(cellAt(col, row));
  }
  return out;
}

/** Do two cells share a side? */
export function areSideBySide(a: string, b: string): boolean {
  const ca = parseCell(a);
  const cb = parseCell(b);
  if (!ca || !cb) return false;
  return Math.abs(ca.col - cb.col) + Math.abs(ca.row - cb.row) === 1;
}

/* ─────────────────────────── Provinces ─────────────────────────── */

/** The province (quarter of the map) a cell lies in. */
export function provinceOf(board: Board, id: string): Province {
  const c = parseCell(id);
  if (!c) throw new Error(`Not a cell id: '${id}'`);
  const north = c.row < board.rows / 2;
  const west = c.col < board.cols / 2;
  return `${north ? "N" : "S"}${west ? "W" : "E"}` as Province;
}

/** Every cell of a province, in reading order. */
export function cellsOfProvince(board: Board, province: Province): string[] {
  return cellsOf(board).filter((id) => provinceOf(board, id) === province);
}

/* ─────────────────────────── Trust blocks (2 × 2) ─────────────────────────── */

/** Id of the 2 × 2 block a cell lies in, named by its corners: "A1:B2". */
export function blockOf(id: string): string {
  const c = parseCell(id);
  if (!c) throw new Error(`Not a cell id: '${id}'`);
  const col = c.col - (c.col % 2);
  const row = c.row - (c.row % 2);
  return `${cellAt(col, row)}:${cellAt(col + 1, row + 1)}`;
}

/** Every block id, row by row from the top-left. */
export function blocksOf(board: Board): string[] {
  const out: string[] = [];
  for (let row = 0; row + 1 < board.rows; row += 2)
    for (let col = 0; col + 1 < board.cols; col += 2) out.push(blockOf(cellAt(col, row)));
  return out;
}

/** The four cells of a block ("A1:B2" → A1, B1, A2, B2). */
export function cellsOfBlock(block: string): string[] {
  const first = parseCell(block.split(":")[0] ?? "");
  if (!first) return [];
  return [
    cellAt(first.col, first.row),
    cellAt(first.col + 1, first.row),
    cellAt(first.col, first.row + 1),
    cellAt(first.col + 1, first.row + 1),
  ];
}

/* ─────────────────────────── Lines (rows and columns) ─────────────────────────── */

export const LineSchema = z
  .object({
    axis: z.enum(["row", "col"]).describe("'row' (a whole row) or 'col' (a whole column)"),
    index: z.number().int().min(0).max(25).describe("0-based row or column number (row 1 / column A = 0)"),
  })
  .describe("A whole row or column of the map");
export type Line = z.infer<typeof LineSchema>;

/** Every row, then every column. */
export function linesOf(board: Board): Line[] {
  return [
    ...Array.from({ length: board.rows }, (_, index) => ({ axis: "row" as const, index })),
    ...Array.from({ length: board.cols }, (_, index) => ({ axis: "col" as const, index })),
  ];
}

export function lineOnBoard(board: Board, line: Line): boolean {
  return line.index < (line.axis === "row" ? board.rows : board.cols);
}

/** The cells of a line, in reading order. */
export function lineCells(board: Board, line: Line): string[] {
  if (line.axis === "row") return Array.from({ length: board.cols }, (_, col) => cellAt(col, line.index));
  return Array.from({ length: board.rows }, (_, row) => cellAt(line.index, row));
}

/** Short id of a line, the same in every skin: "row 3", "col C". */
export function lineId(line: Line): string {
  return line.axis === "row" ? `row ${line.index + 1}` : `col ${columnLetter(line.index)}`;
}

/** Parse a line id ("row 3", "col C"); null for anything else. */
export function parseLineId(id: string): Line | null {
  const row = /^row ([1-9]\d?)$/.exec(id);
  if (row) return { axis: "row", index: Number(row[1]) - 1 };
  const col = /^col ([A-Z])$/.exec(id);
  if (col) return { axis: "col", index: col[1]!.charCodeAt(0) - 65 };
  return null;
}
