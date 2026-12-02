import { z } from "zod";
import type { Board } from "../board";
import { blocksOf, cellsOf } from "./geometry";

/* ═══════════════════════════════════════════════════════════════════════════
 * GRIDS IN BOARD FILES — a board file writes each map as rows of characters
 * (top row first, column A first), so it can be read and edited by hand.
 * Per cell: one string per row, one character per cell. Per 2 × 2 block:
 * rows/2 strings of cols/2 characters. The board file (boardFile.ts) and
 * every role's knowledge layer (roles/) read their grids with these.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** A grid field of a board file: one string per row, top row first. */
export const Rows = (what: string) =>
  z.array(z.string()).describe(`${what}: one string per row, top row first`);

/** Read a grid of characters into a value per id (`cellsAt` names the id at a column and row). */
export function readGrid<T>(
  rows: readonly string[],
  size: Board,
  what: string,
  read: (ch: string) => T | undefined,
  cellsAt: (col: number, row: number) => string = (col, row) => cellsOf(size)[row * size.cols + col]!,
): Record<string, T> {
  if (rows.length !== size.rows) throw new Error(`${what}: ${rows.length} rows, expected ${size.rows}`);
  const out: Record<string, T> = {};
  rows.forEach((line, row) => {
    if (line.length !== size.cols)
      throw new Error(`${what} row ${row + 1}: ${line.length} characters, expected ${size.cols}`);
    [...line].forEach((ch, col) => {
      const v = read(ch);
      if (v === undefined) throw new Error(`${what} row ${row + 1}: '${ch}' is not allowed`);
      out[cellsAt(col, row)] = v;
    });
  });
  return out;
}

/** Read a grid with one character per 2 × 2 block (rows/2 strings of cols/2 characters). */
export function readBlockGrid<T>(
  rows: readonly string[],
  size: Board,
  what: string,
  read: (ch: string) => T | undefined,
): Record<string, T> {
  const blocks = blocksOf(size);
  const half = { cols: size.cols / 2, rows: size.rows / 2 };
  return readGrid(rows, half, what, read, (col, row) => blocks[row * half.cols + col]!);
}

/** Rows of characters again, one per cell (for board generators and tests). */
export function boardRows<T>(
  board: { size: Board; cells: readonly string[] },
  values: Readonly<Record<string, T>>,
  write: (v: T) => string,
): string[] {
  const out: string[] = [];
  for (let row = 0; row < board.size.rows; row++) {
    let line = "";
    for (let col = 0; col < board.size.cols; col++)
      line += write(values[board.cells[row * board.size.cols + col]!]!);
    out.push(line);
  }
  return out;
}
