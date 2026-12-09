import { z } from "zod";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import { areaFrom, areasOf, BlockIdSchema, CellIdSchema, cellsOfBlock, isArea, onBoard } from "../geometry";
import { Rows, readGrid } from "../grid";
import { defineRole, sumPoints } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pc · NATURE FUND — protects a 2 × 2 block, this round    ↔  Kc · HABITAT VALUE
 *
 * Power (rule set 6): protect a 2 × 2 block: since rule set 9 any 2 × 2 area
 * of the map (25 on 6 × 6; before, only the nine blocks A1:B2 … E5:F6).
 * In the round it is used, and no other: +1 water on its 4 cells, and no
 * player's use may lower those cells (the water board's Drain, a well pumping
 * them, the farm advisory's intensive farming). The drying of untended land
 * and the weather are nobody's use and still act. Farming the same block
 * intensely blocks the +1 in turn, so the two cancel out there. Nothing is
 * bought and no land changes use. Its uses in a round must be for different
 * blocks.
 * Layer: a habitat value of 0–3 for every cell.
 * Points: the habitat value of the block's nature cells that are alive and at
 * a good nature level (3–5) once the uses have acted.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const NATURE_FUND_NUMBERS = {
  /** Change per cell of a protected block, the round it is protected. */
  protect: 1,
};

export const ProtectUseSchema = z.object({
  power: z.literal("protect").describe("Nature fund"),
  block: BlockIdSchema,
});
export type ProtectUse = z.infer<typeof ProtectUseSchema>;

const ProtectRecordSchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  block: BlockIdSchema,
  raised: z.array(CellIdSchema).describe("The block's cells the +1 raised (not intensely farmed, not at 5)"),
  good: z
    .array(CellIdSchema)
    .describe("The block's live nature cells at a good level once the uses had acted"),
  points: z.number().describe("Their habitat value: the fund's points for this use"),
});

export type ProtectRecord = z.infer<typeof ProtectRecordSchema>;

/** The cells of a block that are on the board. */
const blockCells = (size: { cols: number; rows: number }, block: string) =>
  cellsOfBlock(block).filter((c) => onBoard(size, c));

/** The fund's points for one use, by cell: the habitat value of each live nature cell doing well. */
function cellPoints(board: DeepReadonly<GameBoard>, r: DeepReadonly<ProtectRecord>): Record<string, number> {
  return Object.fromEntries(r.good.map((id) => [id, board.habitat[id] ?? 0]));
}

export const natureFund = defineRole<
  ProtectUse,
  ProtectRecord,
  "habitat",
  { habitat: Record<string, number> }
>({
  p: "Pc",
  name: "nature fund",
  power: "protect",
  summary: "protects a 2 × 2 block for the round: +1 water, and no use may lower it ↔ habitat value",
  numbers: NATURE_FUND_NUMBERS,

  options: [],
  useAt: (size, cell, _options, within) => {
    const block = onBoard(size, cell) ? areaFrom(size, cell, within) : null;
    return block ? { power: "protect", block } : null;
  },
  normalise: (u) => ({ ...u }),
  target: (u) => u.block,
  option: () => null,
  reach: (size, u) => blockCells(size, u.block),
  check(size, _map, u, others) {
    if (!isArea(size, u.block)) return "That block is not on the map";
    if (others.some((o) => o?.power === "protect" && o.block === u.block))
      return "Each block can be protected only once per round";
    return null;
  },
  candidates: (size) => areasOf(size).map((block) => ({ power: "protect" as const, block })),
  describe: (skin, u) =>
    `${skin.terms.protect.charAt(0).toUpperCase()}${skin.terms.protect.slice(1)} ${skin.terms.block} ${u.block}`,

  step: "blocks",
  guards: (size, u) => ({ noLower: blockCells(size, u.block) }),
  record: ProtectRecordSchema,
  resolve(ctx, uses) {
    return uses.map((u) => {
      const raised = blockCells(ctx.board.size, u.use.block).filter(
        (cell) =>
          !!ctx.map.cells[cell] &&
          ctx.setWater(cell, ctx.map.cells[cell].water + ctx.numbers.protect, [u.seq]),
      );
      return { seat: u.seat, seq: u.seq, block: u.use.block, raised, good: [], points: 0 };
    });
  },
  settle: (board, map, records, n) =>
    records.map((r) => {
      const good = blockCells(board.size, r.block).filter((id) => {
        const c = map.cells[id];
        return (
          c?.land === "nature" && !c.lost && c.water >= n.good.nature.min && c.water <= n.good.nature.max
        );
      });
      return { ...r, good, points: sumPoints(cellPoints(board, { ...r, good })) };
    }),
  cellPoints,
  points: (_board, _map, records) => records.reduce((s, r) => s + r.points, 0),
  effect(records, _changes, seq) {
    const r = records.find((x) => x.seq === seq);
    if (!r) return "no effect";
    return `protected ${r.block}; ${r.raised.length ? `raised ${r.raised.join(", ")}` : "raised nothing"}; ${r.good.length} nature doing well${r.good.length ? ` (${r.good.join(", ")})` : ""}`;
  },

  params: (n) => ({
    "nature fund: protect a block, this round": `+${n.protect} on the 4 cells of any 2 × 2 area, and no player's use may lower them that round (drain, wells, intensive farming); the drying and the weather still act`,
  }),
  pointsText: () => "habitat value of the protected block's live nature at a good level",

  layer: {
    id: "habitat",
    k: "Kc",
    file: { key: "habitat", schema: Rows("Habitat value per cell: 0–3") },
    read: (value, size) => ({
      habitat: readGrid(value as string[], size, "habitat", (c) =>
        /^[0-3]$/.test(c) ? Number(c) : undefined,
      ),
    }),
    view: (board) => ({ habitat: { ...board.habitat } }),
    toBoard: (v) => ({ habitat: { ...v.habitat } }),
    textAt: (_skin, v, cell) => `${v.habitat[cell] ?? 0} of 3`,
  },
});
