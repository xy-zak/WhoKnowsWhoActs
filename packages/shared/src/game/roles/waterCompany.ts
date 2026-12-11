import { z } from "zod";
import type { Board } from "../../board";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { KnownBoard } from "../boardFile";
import { CellIdSchema, cellsOf, onBoard, sideNeighbours } from "../geometry";
import { MIN_LEVEL } from "../model";
import { defineRole } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pb · WATER COMPANY — a well with spill-over              ↔  Kb · WELL SITES
 *
 * Power: drill a well at a cell. Off a well site it pumps one level from the
 * cell and from each side neighbour (not dried-out cells, nor cells protected
 * this round) and delivers that water. ON a well site it sits on deep water
 * (rule set 15): it pumps one level from its own cell only, no spill-over, and
 * that level delivers `yieldAtSite` water. It acts in the round it is drilled
 * only, and tends the land it reaches like any use (2 cells of a province), so
 * a well on a site, reaching one cell, tends no province.
 * A cell that cannot give every well that reaches it a level shares what it
 * has equally (fractions of a level are allowed in the delivery).
 * Layer: a few cells (well sites) where a well pumps only its own cell and delivers `yieldAtSite`
 * water per level pumped instead of 1: the layer says where the power helps the company and
 * harms the shared land least.
 * Points: water delivered, less a running cost of 2 per well drilled (rule set 13), so a well
 * that delivers less than 2 loses points; passing scores 0.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const WATER_COMPANY_NUMBERS = {
  well: {
    /** Levels a well pumps from its cell and (off a well site) from each side neighbour (spill-over). */
    pump: 1,
    /**
     * Water delivered per level pumped, at a well site and elsewhere. A well on a site pumps only its own
     * cell since rule set 15 (2 per level before, from up to 5 cells): 10 keeps a full site well paying
     * what it paid then on an inner cell (5 levels × 2 = 10 water, 8 points after the cost), which is
     * where 5 of the 8 sites of boards A and B lie (all of A's; B's edge sites paid 8 water, now 10).
     */
    yieldAtSite: 10,
    yieldElsewhere: 1,
    /** Points each well drilled costs its company: it scores water delivered − cost (rule set 13; 0 before). */
    cost: 2,
  },
};

export const WellUseSchema = z.object({
  power: z.literal("well").describe("Water company"),
  cell: CellIdSchema.describe("Cell of the well"),
});
export type WellUse = z.infer<typeof WellUseSchema>;

const DeliverySchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  cell: CellIdSchema,
  site: z.boolean().describe("The well is on a well site"),
  pumped: z.number().describe("Levels pumped out of the cells (shared levels count in part)"),
  from: z
    .record(CellIdSchema, z.number())
    .optional()
    .describe("Levels pumped, by cell (absent in rounds recorded before this was kept)"),
  delivered: z.number().describe("Water delivered: levels pumped × the yield (well site or not)"),
});

/** Round to 3 decimals (shares of a level can be fractions). */
const round3 = (v: number) => Math.round(v * 1000) / 1000;

export type Delivery = z.infer<typeof DeliverySchema>;

/**
 * The cells a well pumps from (rule set 15): only its own on a well site that `known` holds, else its
 * own and its side neighbours. A reader who does not know the well sites (a browser without layer Kb)
 * always gets the second: the honest forecast of a well whose site it cannot tell.
 */
export function wellCells(size: Board, cell: string, known?: DeepReadonly<KnownBoard> | null): string[] {
  return known?.wellSites?.includes(cell) ? [cell] : [cell, ...sideNeighbours(size, cell)];
}

export const waterCompany = defineRole<WellUse, Delivery, "sites", { sites: string[] }>({
  p: "Pb",
  name: "water company",
  power: "well",
  summary:
    "drills a well that pumps its cell and the cells beside it, or only its own cell on a well site ↔ well sites",
  numbers: WATER_COMPANY_NUMBERS,

  options: [],
  useAt: (_size, cell) => ({ power: "well", cell }),
  normalise: (u) => ({ ...u }),
  target: (u) => u.cell,
  option: () => null,
  reach: (size, u, _cells, known) => wellCells(size, u.cell, known),
  check: (size, _map, u) => (onBoard(size, u.cell) ? null : `Cell ${u.cell} is not on the map`),
  candidates: (size) => cellsOf(size).map((cell) => ({ power: "well" as const, cell })),
  describe: (skin, u) => `${skin.terms.well.charAt(0).toUpperCase()}${skin.terms.well.slice(1)} at ${u.cell}`,

  step: "wells",
  record: DeliverySchema,
  resolve(ctx, uses) {
    const { map, board, numbers: n } = ctx;
    const wells = uses.map((u) => ({
      ...u,
      targets: wellCells(board.size, u.use.cell, board).filter((c) => map.cells[c] && ctx.canLower(c)),
      pumped: 0,
      from: {} as Record<string, number>,
    }));
    // every cell gives each well that reaches it a level, or shares what it has
    const demand = new Map<string, typeof wells>();
    for (const w of wells) for (const cell of w.targets) demand.set(cell, [...(demand.get(cell) ?? []), w]);
    for (const [cell, takers] of [...demand].sort(
      ([a], [b]) => board.cells.indexOf(a) - board.cells.indexOf(b),
    )) {
      const c = map.cells[cell]!;
      const give = Math.min(takers.length * n.well.pump, c.water - MIN_LEVEL);
      if (give <= 0) continue;
      for (const w of takers) {
        w.pumped += give / takers.length;
        w.from[cell] = give / takers.length;
      }
      ctx.setWater(
        cell,
        c.water - give,
        takers.map((w) => w.seq),
      );
    }
    return wells.map((w) => {
      const site = board.wellSites.includes(w.use.cell);
      return {
        seat: w.seat,
        seq: w.seq,
        cell: w.use.cell,
        site,
        pumped: w.pumped,
        from: w.from,
        delivered: w.pumped * (site ? n.well.yieldAtSite : n.well.yieldElsewhere),
      };
    });
  },
  // the water by cell; the running cost belongs to no cell, so these add up to the points + the cost
  cellPoints: (_board, d, n) => {
    const per = d.site ? n.well.yieldAtSite : n.well.yieldElsewhere;
    return Object.fromEntries(Object.entries(d.from ?? {}).map(([id, v]) => [id, v * per]));
  },
  points: (_board, _map, records, n) => records.reduce((s, d) => s + d.delivered - n.well.cost, 0),
  effect(records, _changes, seq) {
    const w = records.find((d) => d.seq === seq);
    if (!w) return "no effect";
    return `pumped ${round3(w.pumped)}, delivered ${round3(w.delivered)}${w.site ? " (well site)" : ""}`;
  },

  params: (n) => ({
    "well: pumped per cell": `${n.well.pump} level from the well cell and each side neighbour, the round it is drilled (not dried-out (0) cells, nor cells protected this round); on a well site ${n.well.pump} level from its own cell only (no spill-over), so it tends no province`,
    "well: water delivered per level": `${n.well.yieldAtSite} at a well site, ${n.well.yieldElsewhere} elsewhere`,
    "well: running cost": `${n.well.cost} points per well drilled, taken from the water it delivers (so a well delivering less loses points)`,
  }),
  pointsText: (n) => `water delivered, less ${n.well.cost} per well`,

  layer: {
    id: "sites",
    k: "Kb",
    file: { key: "wellSites", schema: z.array(CellIdSchema).describe("Cells that are well sites") },
    read(value, size, boardId) {
      const sites = value as string[];
      for (const id of sites)
        if (!onBoard(size, id)) throw new Error(`Board ${boardId}: well site ${id} is off the board`);
      if (new Set(sites).size !== sites.length)
        throw new Error(`Board ${boardId}: a well site is listed twice`);
      return { wellSites: [...sites] };
    },
    view: (board) => ({ sites: [...board.wellSites] }),
    toBoard: (v) => ({ wellSites: [...v.sites] }),
    textAt: (skin, v, cell) => (v.sites.includes(cell) ? skin.terms.wellSite : null),
  },
});
