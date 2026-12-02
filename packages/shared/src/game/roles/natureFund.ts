import { z } from "zod";
import { SeatSchema } from "../../labels";
import {
  areSideBySide,
  CellIdSchema,
  cellAt,
  cellsOf,
  compareCells,
  onBoard,
  parseCell,
  sideNeighbours,
} from "../geometry";
import { Rows, readGrid } from "../grid";
import { defineRole } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pc · NATURE FUND — buys land for good                    ↔  Kc · HABITAT VALUE
 *
 * Power: buy a parcel, two side-by-side cells not bought before. It cannot be
 * undone: a bought farm turns into nature, and from then on drain rules and
 * well spill-over no longer lower the cell. Its two parcels in a round cannot
 * share a cell.
 * Layer: a habitat value of 0–3 for every cell.
 * Points: the habitat value of every bought cell that is nature and alive.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const PARCEL_SHAPES = ["across", "down"] as const;
export type ParcelShape = (typeof PARCEL_SHAPES)[number];

export const ParcelUseSchema = z.object({
  power: z.literal("parcel").describe("Nature fund"),
  cells: z.tuple([CellIdSchema, CellIdSchema]).describe("The two side-by-side cells bought"),
});
export type ParcelUse = z.infer<typeof ParcelUseSchema>;

const PurchaseSchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  cells: z.array(CellIdSchema),
  converted: z.array(CellIdSchema).describe("Bought farms that turned into nature"),
});

const normalise = (u: { readonly cells: readonly string[] }): ParcelUse => {
  const [a, b] = [...u.cells].sort(compareCells) as [string, string];
  return { power: "parcel", cells: [a, b] };
};

export type Purchase = z.infer<typeof PurchaseSchema>;

export const natureFund = defineRole<ParcelUse, Purchase, "habitat", { habitat: Record<string, number> }>({
  p: "Pc",
  name: "nature fund",
  power: "parcel",
  summary: "buys a parcel of two cells for good ↔ habitat value",
  numbers: {},

  options: [{ key: "parcel", values: PARCEL_SHAPES }],
  // across: the cell and the one right of it; down: the one below (at the edge, the one before)
  useAt(size, cell, o) {
    const c = parseCell(cell);
    if (!c) return null;
    const across = o.parcel !== "down";
    const last = across ? c.col === size.cols - 1 : c.row === size.rows - 1;
    const a = last ? (across ? cellAt(c.col - 1, c.row) : cellAt(c.col, c.row - 1)) : cell;
    const ac = parseCell(a)!;
    const b = across ? cellAt(ac.col + 1, ac.row) : cellAt(ac.col, ac.row + 1);
    return { power: "parcel", cells: [a, b] };
  },
  normalise,
  target: (u) => {
    const n = normalise(u);
    return `${n.cells[0]}+${n.cells[1]}`;
  },
  option: () => null,
  reach: (_size, u) => [...u.cells],
  check(size, map, u, others) {
    const a = u.cells[0] ?? "";
    const b = u.cells[1] ?? "";
    if (!onBoard(size, a) || !onBoard(size, b)) return "Both cells must be on the map";
    if (!areSideBySide(a, b)) return "A parcel is two cells side by side";
    const bought = [a, b].find((c) => map?.cells[c]?.bought);
    if (bought) return `Cell ${bought} is already bought`;
    const dead = [a, b].find((c) => map?.cells[c]?.lost);
    if (dead) return `Cell ${dead} is dead`;
    if (others.some((o) => o?.power === "parcel" && o.cells.some((c) => c === a || c === b)))
      return "Your two parcels cannot share a cell";
    return null;
  },
  candidates: (size) =>
    cellsOf(size).flatMap((a) =>
      sideNeighbours(size, a)
        .filter((b) => compareCells(a, b) < 0)
        .map((b) => ({ power: "parcel" as const, cells: [a, b] as [string, string] })),
    ),
  describe: (skin, u) =>
    `${skin.terms.buy.charAt(0).toUpperCase()}${skin.terms.buy.slice(1)} ${u.cells[0]} + ${u.cells[1]}`,

  step: "parcels",
  record: PurchaseSchema,
  resolve(ctx, uses) {
    return uses.map((u) => {
      const cells: string[] = [];
      const converted: string[] = [];
      for (const cell of u.use.cells) {
        const c = ctx.map.cells[cell];
        if (!c || c.bought) continue;
        c.bought = true;
        cells.push(cell);
        ctx.note({ cell, field: "bought", from: false, to: true, seqs: [u.seq] });
        if (c.land === "farm") {
          c.land = "nature";
          converted.push(cell);
          ctx.note({ cell, field: "land", from: "farm", to: "nature", seqs: [u.seq] });
        }
      }
      return { seat: u.seat, seq: u.seq, cells, converted };
    });
  },
  points: (board, map) =>
    board.cells.reduce((s, id) => {
      const c = map.cells[id];
      return c?.bought && c.land === "nature" && !c.lost ? s + (board.habitat[id] ?? 0) : s;
    }, 0),
  effect(records, _changes, seq) {
    const p = records.find((x) => x.seq === seq);
    if (!p?.cells.length) return "bought nothing";
    return `bought ${p.cells.join("+")}${p.converted.length ? `; ${p.converted.join(", ")} farm→nature` : ""}`;
  },

  params: () => ({
    parcel: "two side-by-side cells, not bought before and not dead; a bought farm turns into nature",
  }),
  pointsText: "habitat value of live bought cells",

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
    textAt: (_skin, v, cell) => `${v.habitat[cell] ?? 0} of 3`,
  },
});
