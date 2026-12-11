import { z } from "zod";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import type { GameNumbers } from "../numbers";
import { areaFrom, areasOf, BlockIdSchema, CellIdSchema, cellsOfBlockOn, isArea } from "../geometry";
import { Rows, readGrid } from "../grid";
import { isGood } from "../model";
import { capitalised, defineRole, sumPoints } from "./role";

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
 * Points: for each of the block's nature cells that is alive and at a good
 * nature level (3–5) once the uses have acted, 1 plus its habitat value (since
 * rule set 15's tuning; the habitat value alone before).
 * ═══════════════════════════════════════════════════════════════════════════ */

export const NATURE_FUND_NUMBERS = {
  /** Change per cell of a protected block, the round it is protected. */
  protect: 1,
  /**
   * Points per live nature cell of the protected block at a good level, on top of its habitat value. 1 since
   * rule set 15's tuning: LLM players earned a quarter less with the fund than the mean (0 before).
   */
  perNature: 1,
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
  points: z
    .number()
    .describe(
      "The fund's points for this use: for each of those cells, perNature (1 since rule set 15's tuning, 0 before) plus its habitat value",
    ),
});

export type ProtectRecord = z.infer<typeof ProtectRecordSchema>;

/** The fund's points for one use, by cell: each live nature cell doing well, 1 plus its habitat value. */
function cellPoints(
  board: DeepReadonly<GameBoard>,
  r: DeepReadonly<ProtectRecord>,
  n: GameNumbers,
): Record<string, number> {
  return Object.fromEntries(r.good.map((id) => [id, n.perNature + (board.habitat[id] ?? 0)]));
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
    const block = areaFrom(size, cell, within);
    return block ? { power: "protect", block } : null;
  },
  normalise: (u) => ({ ...u }),
  target: (u) => u.block,
  option: () => null,
  reach: (size, u) => cellsOfBlockOn(size, u.block),
  check(size, _map, u, others) {
    if (!isArea(size, u.block)) return "That block is not on the map";
    if (others.some((o) => o?.power === "protect" && o.block === u.block))
      return "Each block can be protected only once per round";
    return null;
  },
  candidates: (size) => areasOf(size).map((block) => ({ power: "protect" as const, block })),
  describe: (skin, u) => `${capitalised(skin.terms.protect)} ${skin.terms.block} ${u.block}`,

  step: "blocks",
  guards: (size, u) => ({ noLower: cellsOfBlockOn(size, u.block) }),
  record: ProtectRecordSchema,
  resolve(ctx, uses) {
    return uses.map((u) => {
      const raised = cellsOfBlockOn(ctx.board.size, u.use.block).filter(
        (cell) =>
          !!ctx.map.cells[cell] &&
          ctx.setWater(cell, ctx.map.cells[cell].water + ctx.numbers.protect, [u.seq]),
      );
      return { seat: u.seat, seq: u.seq, block: u.use.block, raised, good: [], points: 0 };
    });
  },
  settle: (board, map, records, n) =>
    records.map((r) => {
      const good = cellsOfBlockOn(board.size, r.block).filter((id) => {
        const c = map.cells[id];
        return c?.land === "nature" && isGood(c, n);
      });
      return { ...r, good, points: sumPoints(cellPoints(board, { ...r, good }, n)) };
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
  pointsText: (n) =>
    `${n.perNature} plus its habitat value for each live nature cell of the protected block at a good level (${n.good.nature.min}–${n.good.nature.max})`,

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
