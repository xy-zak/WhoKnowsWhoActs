import { z } from "zod";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import type { GameNumbers } from "../numbers";
import { areaFrom, areasOf, BlockIdSchema, blockOf, CellIdSchema, cellsOfBlockOn, isArea } from "../geometry";
import { Rows, readBlockGrid } from "../grid";
import { isGood } from "../model";
import { capitalised, defineRole, sumPoints } from "./role";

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
 * Layer (AR-48): the yield of each of the nine fixed blocks, 1–3 (1 or 3 on
 * the boards since version 5): how much
 * a farm there that does well is worth (an area spanning several blocks
 * counts each farm at its own block's yield).
 * Points: 1 plus the yield for each of its farms that is alive and at a
 * good farm level once the uses have acted (since rule set 15's tuning; the
 * yield alone in rule sets 11–15; rule sets 8–10 paid 1 more for a farm at the lowest good
 * level, 1, which a guess earned as easily as the layer did).
 * ═══════════════════════════════════════════════════════════════════════════ */

export const YIELD_LEVELS = ["1", "2", "3"] as const;
export type YieldLevel = (typeof YIELD_LEVELS)[number];

export const FARM_ADVISORY_NUMBERS = {
  /** Change per cell of an intensely farmed block, the round it is farmed. */
  intensive: -1,
  /**
   * Points per live farm of the intensely farmed block at a good level, on top of its block's yield. 1 since
   * rule set 15's tuning, beside the fund's `perNature` (0 before).
   */
  perFarm: 1,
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
      "Of those, the farms at the lowest good level, which scored 1 more under rule sets 8–10 (absent in rounds recorded before rule set 8 or since rule set 11)",
    ),
  points: z
    .number()
    .describe(
      "The advisory's points for this use: for each of those farms, perFarm (1 since rule set 15's tuning, 0 before) plus its yield",
    ),
});

export type IntensiveRecord = z.infer<typeof IntensiveRecordSchema>;

/**
 * The crop yield of a farm cell: that of the layer's fixed block it lies in (an area may span several).
 * It is also the farm's weight in the farms bar (rule set 15, barsOf).
 */
export function yieldOf(yields: Readonly<Record<string, YieldLevel>>, cell: string): number {
  return Number(yields[blockOf(cell)] ?? "1");
}

/** The advisory's points for one use, by cell: each live farm doing well, 1 plus its yield. */
function cellPoints(
  board: DeepReadonly<GameBoard>,
  r: DeepReadonly<IntensiveRecord>,
  n: GameNumbers,
): Record<string, number> {
  return Object.fromEntries(r.good.map((id) => [id, n.perFarm + yieldOf(board.yields, id)]));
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
    const block = areaFrom(size, cell, within);
    return block ? { power: "intensive", block } : null;
  },
  normalise: (u) => ({ ...u }),
  target: (u) => u.block,
  option: () => null,
  reach: (size, u) => cellsOfBlockOn(size, u.block),
  check(size, _map, u, others) {
    if (!isArea(size, u.block)) return "That block is not on the map";
    if (others.some((o) => o?.power === "intensive" && o.block === u.block))
      return "Each block can be farmed intensely only once per round";
    return null;
  },
  candidates: (size) => areasOf(size).map((block) => ({ power: "intensive" as const, block })),
  describe: (skin, u) => `${capitalised(skin.terms.intensive)} ${skin.terms.block} ${u.block}`,

  step: "blocks",
  guards: (size, u) => ({ noRaise: cellsOfBlockOn(size, u.block) }),
  record: IntensiveRecordSchema,
  resolve(ctx, uses) {
    return uses.map((u) => {
      const lowered = cellsOfBlockOn(ctx.board.size, u.use.block).filter((cell) => {
        const c = ctx.map.cells[cell];
        // a farm already at the lowest good level is left alone: the advisory does not kill its own farms
        if (!c || (c.land === "farm" && c.water <= ctx.numbers.good.farm.min)) return false;
        return ctx.setWater(cell, c.water + ctx.numbers.intensive, [u.seq]);
      });
      return { seat: u.seat, seq: u.seq, block: u.use.block, lowered, good: [], points: 0 };
    });
  },
  settle: (board, map, records, n) =>
    records.map((r) => {
      const good = cellsOfBlockOn(board.size, r.block).filter((id) => {
        const c = map.cells[id];
        return c?.land === "farm" && isGood(c, n);
      });
      return { ...r, good, points: sumPoints(cellPoints(board, { ...r, good }, n)) };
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
    `${n.perFarm} plus its yield for each of its live farms at a good level (${n.good.farm.min}–${n.good.farm.max})`,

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
