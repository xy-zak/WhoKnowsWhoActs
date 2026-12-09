import { z } from "zod";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import {
  areaFrom,
  areasOf,
  BlockIdSchema,
  blockOf,
  CellIdSchema,
  cellsOfBlock,
  isArea,
  onBoard,
} from "../geometry";
import { Rows, readBlockGrid } from "../grid";
import type { GameNumbers } from "../numbers";
import { defineRole, sumPoints } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pd · FARM ADVISORY — farms a 2 × 2 block intensely, this round  ↔  Kd · CROP YIELD
 *
 * Power (rule set 6): farm a 2 × 2 block intensely: since rule set 9 any
 * 2 × 2 area of the map (25 on 6 × 6; before, only the nine blocks A1:B2 …
 * E5:F6). In the round it is used, and no other: −1 water on its nature
 * cells, and on its farm cells that are above the lowest good farm level (a
 * farm at 1 is not lowered: the advisory does not kill its own farms), and no
 * player's use may raise any of its 4 cells (the water board's Wet, the
 * nature fund's protection). The weather is nobody's use and still acts.
 * Protecting the same block blocks the −1 in turn, so the two cancel out
 * there. Its uses in a round must be for different blocks.
 * Farms do well at the usual good levels (1–3, AR-66); there are no crops.
 * Layer (AR-48): the yield of each of the nine fixed blocks, 1–3: how much
 * a farm there that does well is worth (an area spanning several blocks
 * counts each farm at its own block's yield).
 * Points: the yield for each of its farms that is alive and at a good
 * farm level once the uses have acted; a farm at the lowest good level (1)
 * scores 1 more (rule set 8: high risk, high reward).
 * ═══════════════════════════════════════════════════════════════════════════ */

export const YIELD_LEVELS = ["1", "2", "3"] as const;
export type YieldLevel = (typeof YIELD_LEVELS)[number];

export const FARM_ADVISORY_NUMBERS = {
  /** Change per cell of an intensely farmed block, the round it is farmed. */
  intensive: -1,
  /** Extra points for a farm doing well at the lowest good level (rule set 8: high risk, high reward). */
  lowFarmBonus: 1,
};

export const IntensiveUseSchema = z.object({
  power: z.literal("intensive").describe("Farm advisory"),
  block: BlockIdSchema,
});
export type IntensiveUse = z.infer<typeof IntensiveUseSchema>;

const IntensiveRecordSchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  block: BlockIdSchema,
  lowered: z
    .array(CellIdSchema)
    .describe(
      "The block's cells the −1 lowered (not protected, not at 0, and not a farm already at the lowest good farm level)",
    ),
  good: z.array(CellIdSchema).describe("The block's live farms at a good level once the uses had acted"),
  low: z
    .array(CellIdSchema)
    .optional()
    .describe(
      "Of those, the farms at the lowest good level, which score 1 more (absent in rounds recorded before rule set 8)",
    ),
  points: z.number().describe("Their yield: the advisory's points for this use"),
});

export type IntensiveRecord = z.infer<typeof IntensiveRecordSchema>;

/** The cells of a block that are on the board. */
const blockCells = (size: { cols: number; rows: number }, block: string) =>
  cellsOfBlock(block).filter((c) => onBoard(size, c));

/**
 * The advisory's points for one use, by cell: the yield of each live farm doing well (the yield of the
 * layer's block it lies in: an area may span several), plus `lowFarmBonus` for a farm at the lowest
 * good level.
 */
function cellPoints(
  board: DeepReadonly<GameBoard>,
  r: DeepReadonly<IntensiveRecord>,
  n: GameNumbers,
): Record<string, number> {
  const low = new Set(r.low ?? []);
  return Object.fromEntries(
    r.good.map((id) => {
      const y = Number(board.yields[blockOf(id)] ?? "1");
      return [id, low.has(id) ? y + n.lowFarmBonus : y];
    }),
  );
}

export const farmAdvisory = defineRole<
  IntensiveUse,
  IntensiveRecord,
  "yield",
  { yields: Record<string, YieldLevel> }
>({
  p: "Pd",
  name: "farm advisory",
  power: "intensive",
  summary:
    "farms a 2 × 2 block intensely for the round: −1 water, and no use may raise it ↔ crop yield per block",
  numbers: FARM_ADVISORY_NUMBERS,

  options: [],
  useAt: (size, cell, _options, within) => {
    const block = onBoard(size, cell) ? areaFrom(size, cell, within) : null;
    return block ? { power: "intensive", block } : null;
  },
  normalise: (u) => ({ ...u }),
  target: (u) => u.block,
  option: () => null,
  reach: (size, u) => blockCells(size, u.block),
  check(size, _map, u, others) {
    if (!isArea(size, u.block)) return "That block is not on the map";
    if (others.some((o) => o?.power === "intensive" && o.block === u.block))
      return "Each block can be farmed intensely only once per round";
    return null;
  },
  candidates: (size) => areasOf(size).map((block) => ({ power: "intensive" as const, block })),
  describe: (skin, u) =>
    `${skin.terms.intensive.charAt(0).toUpperCase()}${skin.terms.intensive.slice(1)} ${skin.terms.block} ${u.block}`,

  step: "blocks",
  guards: (size, u) => ({ noRaise: blockCells(size, u.block) }),
  record: IntensiveRecordSchema,
  resolve(ctx, uses) {
    return uses.map((u) => {
      const lowered = blockCells(ctx.board.size, u.use.block).filter((cell) => {
        const c = ctx.map.cells[cell];
        // a farm already at the lowest good level is left alone: the advisory does not kill its own farms
        if (!c || (c.land === "farm" && c.water <= ctx.numbers.good.farm.min)) return false;
        return ctx.setWater(cell, c.water + ctx.numbers.intensive, [u.seq]);
      });
      return { seat: u.seat, seq: u.seq, block: u.use.block, lowered, good: [], low: [], points: 0 };
    });
  },
  settle: (board, map, records, n) =>
    records.map((r) => {
      const good = blockCells(board.size, r.block).filter((id) => {
        const c = map.cells[id];
        return c?.land === "farm" && !c.lost && c.water >= n.good.farm.min && c.water <= n.good.farm.max;
      });
      const low = good.filter((id) => map.cells[id]?.water === n.good.farm.min);
      return { ...r, good, low, points: sumPoints(cellPoints(board, { ...r, good, low }, n)) };
    }),
  cellPoints,
  points: (_board, _map, records) => records.reduce((s, r) => s + r.points, 0),
  effect(records, _changes, seq) {
    const r = records.find((x) => x.seq === seq);
    if (!r) return "no effect";
    return `farmed ${r.block} intensely; ${r.lowered.length ? `lowered ${r.lowered.join(", ")}` : "lowered nothing"}; ${r.good.length} farm${r.good.length === 1 ? "" : "s"} doing well${r.good.length ? ` (${r.good.join(", ")})` : ""}`;
  },

  params: (n) => ({
    "farm advisory: farm a block intensely, this round": `${n.intensive} on the nature cells and the farm cells above level ${n.good.farm.min} of any 2 × 2 area (a farm at ${n.good.farm.min} is not lowered), and no player's use may raise any of its 4 cells that round (wet, protection); the weather still acts`,
  }),
  pointsText: (n) =>
    `the yield of each of its live farms at a good level (+${n.lowFarmBonus} for a farm at level ${n.good.farm.min})`,

  layer: {
    id: "yield",
    k: "Kd",
    file: {
      key: "yields",
      schema: Rows("Crop yield per 2 × 2 block: 1–3 (rows/2 strings of cols/2 characters)"),
    },
    read: (value, size) => ({
      yields: readBlockGrid(value as string[], size, "yields", (c) =>
        (YIELD_LEVELS as readonly string[]).includes(c) ? (c as YieldLevel) : undefined,
      ),
    }),
    view: (board) => ({ yields: { ...board.yields } }),
    toBoard: (v) => ({ yields: { ...v.yields } }),
    textAt: (skin, v, cell) => {
      const y = v.yields[blockOf(cell)];
      return y ? `${skin.yield[y]} (${y} per farm doing well, block ${blockOf(cell)})` : null;
    },
  },
});
