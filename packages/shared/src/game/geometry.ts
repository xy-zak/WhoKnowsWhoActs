import { z } from "zod";
import type { Board } from "../board";

/* ═══════════════════════════════════════════════════════════════════════════
 * MAP GEOMETRY — cells, provinces and 2 × 2 blocks of the grid.
 *
 * The map is a grid of CELLS: columns lettered A, B, C, …, rows numbered
 * 1, 2, 3, …. A cell id is its column letter and row number, e.g. "C3", the
 * same in every skin and easy to say aloud (requirement M1).
 *
 *   PROVINCES  the four quarters of the map (NW, NE, SW, SE). On the 6 × 6 map
 *              each is 3 × 3: NW = A–C × 1–3, NE = D–F × 1–3, SW = A–C × 4–6,
 *              SE = D–F × 4–6.
 *   BLOCKS     2 × 2 squares of cells, named by their corners, e.g. "A1:B2"
 *              (the farm advisory advises a crop for a block, and its yield
 *              layer has one value per block).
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

/* ─────────────────────────── Blocks (2 × 2) ─────────────────────────── */

/** Id of the 2 × 2 block a cell lies in, named by its corners: "A1:B2". */
export function blockOf(id: string): string {
  const c = parseCell(id);
  if (!c) throw new Error(`Not a cell id: '${id}'`);
  const col = c.col - (c.col % 2);
  const row = c.row - (c.row % 2);
  return `${cellAt(col, row)}:${cellAt(col + 1, row + 1)}`;
}

export const BlockIdSchema = z
  .string()
  .regex(/^[A-Z][1-9]\d?:[A-Z][1-9]\d?$/)
  .describe("2 × 2 block, named by its corners, e.g. 'A1:B2'");

/**
 * Every block id of the fixed tiling (A1:B2, C1:D2 … E5:F6), row by row from the top-left: the blocks
 * of the crop-yield layer. The nature fund and the farm advisory may use any 2 × 2 area instead
 * (areasOf, rule set 9).
 */
export function blocksOf(board: Board): string[] {
  const out: string[] = [];
  for (let row = 0; row + 1 < board.rows; row += 2)
    for (let col = 0; col + 1 < board.cols; col += 2) out.push(blockOf(cellAt(col, row)));
  return out;
}

/** The 2 × 2 area whose top-left cell is (col, row), named by its corners: "B2:C3". */
export function areaAt(col: number, row: number): string {
  return `${cellAt(col, row)}:${cellAt(col + 1, row + 1)}`;
}

/**
 * Every 2 × 2 area on the board (any position, 25 on a 6 × 6 map), row by row from the top-left: what
 * the nature fund and the farm advisory may use (rule set 9; before it, only the nine blocks of blocksOf).
 */
export function areasOf(board: Board): string[] {
  const out: string[] = [];
  for (let row = 0; row + 1 < board.rows; row++)
    for (let col = 0; col + 1 < board.cols; col++) out.push(areaAt(col, row));
  return out;
}

/** Whether a block id names a 2 × 2 area that lies on the board. */
export function isArea(board: Board, block: string): boolean {
  return areasOf(board).includes(block);
}

/**
 * The 2 × 2 area a click on `cell` picks: the one round the corner of the cell nearest the pointer
 * (`within`: where in the cell, 0–1 from its top-left; absent: the cell is the area's top-left), kept
 * on the board. Null when the cell is not on the board.
 */
export function areaFrom(
  board: Board,
  cell: string,
  within?: { x: number; y: number } | null,
): string | null {
  const c = parseCell(cell);
  if (!c || c.col >= board.cols || c.row >= board.rows) return null;
  const col = within ? c.col - (within.x < 0.5 ? 1 : 0) : c.col;
  const row = within ? c.row - (within.y < 0.5 ? 1 : 0) : c.row;
  const clamp = (v: number, n: number) => Math.max(0, Math.min(n - 2, v));
  return areaAt(clamp(col, board.cols), clamp(row, board.rows));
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
