import { z } from "zod";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE BOARD SIZE — every session is played on a grid of cells (6 × 6 for the
 * water game). Cells, provinces, blocks and lines are in game/geometry.ts;
 * what is on a board (land, water, the four knowledge layers) is in
 * game/boardFile.ts.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Largest number of columns or rows (columns are lettered A–Z). */
export const MAX_BOARD_SIDE = 26;

export const BoardSchema = z
  .object({
    cols: z.number().int().min(1).max(MAX_BOARD_SIDE).describe("Number of columns (lettered A, B, C, …)"),
    rows: z.number().int().min(1).max(MAX_BOARD_SIDE).describe("Number of rows (numbered 1, 2, 3, …)"),
  })
  .describe("Size of the grid map, in cells");
export type Board = z.infer<typeof BoardSchema>;
