import { z } from "zod";
import { SeatSchema } from "../../labels";
import { BlockIdSchema, blockOf, blocksOf, CellIdSchema, cellsOfBlock, onBoard } from "../geometry";
import { Rows, readBlockGrid } from "../grid";
import type { CellState } from "../model";
import { defineRole } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pd · FARM ADVISORY — crop advice for a block of farms      ↔  Kd · CROP YIELD
 *
 * Power (AR-47): advise a crop for a 2 × 2 block, a Wet crop or a Dry crop.
 * For this round, the block's farms do well one level higher (2–4) or one
 * lower (1–2: never at 0, where a cell dies) than the usual 1–3. The water does not change:
 * the advisory moves what counts as good, not the water. A crop lasts the
 * round; at the next round's resolution every farm is back on the usual crop
 * unless it is advised again. Its two uses in a round must be for different
 * blocks.
 * Layer (AR-48): the yield of each block, 1–3: how much a farm there that
 * does well is worth.
 * Points: the yield of every advised farm that ends the round doing well.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const CROPS = ["wet", "dry"] as const;
export type Crop = (typeof CROPS)[number];
export const CropSchema = z
  .enum(CROPS)
  .describe("Farm advisory crop: 'wet' (does well one level higher) or 'dry' (one lower)");

export const YIELD_LEVELS = ["1", "2", "3"] as const;
export type YieldLevel = (typeof YIELD_LEVELS)[number];

export const FARM_ADVISORY_NUMBERS = {
  /** How far each crop moves a farm's good levels (the usual 1–3), for the round it is advised. */
  crop: { wet: 1, dry: -1 } satisfies Record<Crop, number>,
};

/** The good levels of a farm on a crop (null: the usual crop); never 0, where a cell dies, nor above 5. */
export function cropRange(
  usual: { readonly min: number; readonly max: number },
  crop: Crop | null | undefined,
  shift: Readonly<Record<Crop, number>> = FARM_ADVISORY_NUMBERS.crop,
): { min: number; max: number } {
  const d = crop ? shift[crop] : 0;
  return { min: Math.max(1, usual.min + d), max: Math.min(5, usual.max + d) };
}

export const CropUseSchema = z.object({
  power: z.literal("crop").describe("Farm advisory"),
  block: BlockIdSchema,
  crop: CropSchema,
});
export type CropUse = z.infer<typeof CropUseSchema>;

const CropRecordSchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  block: BlockIdSchema,
  crop: CropSchema,
  farms: z.array(CellIdSchema).describe("The block's farms, which took the crop"),
  good: z.array(CellIdSchema).describe("Those that ended the round doing well on it"),
  points: z.number().describe("Their yield: the advisory's points for this use"),
});

/** The live farms of a block (all its cells when the map is not known); a dead farm takes no crop. */
const farmsOf = (block: string, cells?: Readonly<Record<string, CellState>> | null) =>
  cellsOfBlock(block).filter((c) => !cells || (cells[c]?.land === "farm" && !cells[c]?.lost));

export type CropRecord = z.infer<typeof CropRecordSchema>;

export const farmAdvisory = defineRole<CropUse, CropRecord, "yield", { yields: Record<string, YieldLevel> }>({
  p: "Pd",
  name: "farm advisory",
  power: "crop",
  summary: "advises a wet or a dry crop for a 2 × 2 block of farms ↔ crop yield per block",
  numbers: FARM_ADVISORY_NUMBERS,

  options: [{ key: "crop", values: CROPS }],
  useAt: (size, cell, o) =>
    onBoard(size, cell)
      ? { power: "crop", block: blockOf(cell), crop: o.crop === "dry" ? "dry" : "wet" }
      : null,
  normalise: (u) => ({ ...u }),
  target: (u) => u.block,
  option: (u) => u.crop,
  reach: (size, u, cells) => farmsOf(u.block, cells).filter((c) => onBoard(size, c)),
  check(size, _map, u, others) {
    if (!blocksOf(size).includes(u.block)) return "That block is not on the map";
    if (others.some((o) => o?.power === "crop" && o.block === u.block))
      return "Each block can get only one crop per round";
    return null;
  },
  candidates: (size) =>
    blocksOf(size).flatMap((block) => CROPS.map((crop) => ({ power: "crop" as const, block, crop }))),
  describe: (skin, u) => `${skin.crops[u.crop]} in ${skin.terms.block} ${u.block}`,

  step: "crops",
  record: CropRecordSchema,
  // last round's crops come off, then the advised farms take this round's
  resolve(ctx, uses) {
    const next = new Map<string, { crop: Crop; seq: number }>();
    const records = uses.map((u) => {
      const farms = farmsOf(u.use.block, ctx.map.cells);
      for (const f of farms) next.set(f, { crop: u.use.crop, seq: u.seq });
      return { seat: u.seat, seq: u.seq, block: u.use.block, crop: u.use.crop, farms, good: [], points: 0 };
    });
    for (const cell of ctx.board.cells) {
      const c = ctx.map.cells[cell]!;
      const to = next.get(cell);
      if ((c.crop ?? null) === (to?.crop ?? null)) continue;
      ctx.note({ cell, field: "crop", from: c.crop ?? null, to: to?.crop ?? null, seqs: to ? [to.seq] : [] });
      c.crop = to?.crop ?? null;
    }
    return records;
  },
  // after the last step: which advised farms do well, and what they yield
  settle(board, map, records, n) {
    return records.map((r) => {
      const good = r.farms.filter((f) => {
        const c = map.cells[f];
        const range = cropRange(n.good.farm, r.crop, n.crop);
        return c?.land === "farm" && c.crop === r.crop && c.water >= range.min && c.water <= range.max;
      });
      return { ...r, good, points: good.length * Number(board.yields[r.block] ?? "1") };
    });
  },
  points: (_board, _map, records) => records.reduce((s, r) => s + r.points, 0),
  effect(records, _changes, seq) {
    const r = records.find((x) => x.seq === seq);
    if (!r?.farms.length) return "no farms in the block";
    return `${r.crop} crop on ${r.farms.join(", ")}; ${r.good.length} doing well${r.good.length ? ` (${r.good.join(", ")})` : ""}`;
  },

  params: (n) => ({
    "crop: good levels of an advised farm": `wet crop ${cropRange(n.good.farm, "wet", n.crop).min}–${cropRange(n.good.farm, "wet", n.crop).max}, dry crop ${cropRange(n.good.farm, "dry", n.crop).min}–${cropRange(n.good.farm, "dry", n.crop).max} (the usual ${n.good.farm.min}–${n.good.farm.max}); for the round it is advised`,
    "crop: reach": "the farms of one 2 × 2 block; one crop per block per round",
  }),
  pointsText: "the yield of advised farms that end the round doing well",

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
    textAt: (skin, v, cell) => {
      const y = v.yields[blockOf(cell)];
      return y ? `${skin.yield[y]} (${y} per farm doing well, block ${blockOf(cell)})` : null;
    },
  },
});
