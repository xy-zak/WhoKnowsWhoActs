import { z } from "zod";
import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import {
  areSideBySide,
  CellIdSchema,
  cellsOf,
  cellsOfProvince,
  compareCells,
  LineSchema,
  lineCells,
  lineId,
  lineOnBoard,
  linesOf,
  onBoard,
  ProvinceSchema,
  sideNeighbours,
} from "./geometry";
import { AdviceSchema, type MapState, POWER_OF, type PowerId, ProvinceRuleSchema } from "./model";

/* ═══════════════════════════════════════════════════════════════════════════
 * USES OF A POWER — what a seat can do with its one power.
 *
 * A use is planned and locked in by the seat that holds the power (a
 * DECISION), or proposed by the seat whose knowledge layer fits that power
 * (a PROPOSAL). Both carry the same Use object.
 *
 *   rule      { province, rule }      water board: Drain / Hold / Let in for a whole province
 *   well      { cell }                water company: a well at one cell (pumps it and its side neighbours)
 *   parcel    { cells: [a, b] }       nature fund: buy two side-by-side cells
 *   campaign  { line, advice }        farm advisory: Irrigate / Drain ditches along a row or column
 *
 * Every use has a TARGET, an id the same in every skin and easy to say aloud:
 * "NW", "C3", "C3+C4", "row 3" / "col C". The target is the `regionId` of
 * the event and the export.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const UseSchema = z
  .discriminatedUnion("power", [
    z.object({
      power: z.literal("rule").describe("Water board"),
      province: ProvinceSchema,
      rule: ProvinceRuleSchema,
    }),
    z.object({
      power: z.literal("well").describe("Water company"),
      cell: CellIdSchema.describe("Cell of the well"),
    }),
    z.object({
      power: z.literal("parcel").describe("Nature fund"),
      cells: z.tuple([CellIdSchema, CellIdSchema]).describe("The two side-by-side cells bought"),
    }),
    z.object({
      power: z.literal("campaign").describe("Farm advisory"),
      line: LineSchema,
      advice: AdviceSchema,
    }),
  ])
  .describe(
    "One use of a power: rule (water board), well (water company), parcel (nature fund) or campaign (farm advisory)",
  );
export type Use = z.infer<typeof UseSchema>;
export type UseOf<P extends PowerId> = Extract<Use, { power: P }>;

/** Same use in a canonical form (a parcel's cells in reading order), so equal uses compare equal. */
export function normaliseUse(use: DeepReadonly<Use>): Use {
  if (use.power === "parcel") {
    const [a, b] = [...use.cells].sort(compareCells) as [string, string];
    return { power: "parcel", cells: [a, b] };
  }
  if (use.power === "campaign") return { power: "campaign", line: { ...use.line }, advice: use.advice };
  return { ...use };
}

/** Target of a use, the same in every skin: "NW", "C3", "C3+C4", "row 3" / "col C". */
export function targetOfUse(use: DeepReadonly<Use>): string {
  switch (use.power) {
    case "rule":
      return use.province;
    case "well":
      return use.cell;
    case "parcel": {
      const n = normaliseUse(use) as UseOf<"parcel">;
      return `${n.cells[0]}+${n.cells[1]}`;
    }
    case "campaign":
      return lineId(use.line);
  }
}

/** The option chosen with the target: the rule (drain/hold/letin) or the advice (irrigate/drain); null for wells and parcels. */
export function optionOfUse(use: DeepReadonly<Use>): string | null {
  if (use.power === "rule") return use.rule;
  if (use.power === "campaign") return use.advice;
  return null;
}

/** A key that is equal for equal uses: "rule|NW|drain", "well|C3|", "parcel|C3+C4|", "campaign|row 3|irrigate". */
export function keyOfUse(use: DeepReadonly<Use>): string {
  return `${use.power}|${targetOfUse(use)}|${optionOfUse(use) ?? ""}`;
}

export function sameUse(
  a: DeepReadonly<Use> | null | undefined,
  b: DeepReadonly<Use> | null | undefined,
): boolean {
  return !!a && !!b && keyOfUse(a) === keyOfUse(b);
}

/** Cells a use can change (for highlighting on the map). */
export function cellsOfUse(board: Board, use: DeepReadonly<Use>): string[] {
  switch (use.power) {
    case "rule":
      return cellsOfProvince(board, use.province);
    case "well":
      return [use.cell, ...sideNeighbours(board, use.cell)];
    case "parcel":
      return [...use.cells];
    case "campaign":
      return lineCells(board, use.line);
  }
}

/** The cell a use is anchored on, for markers (a province's or line's first cell). */
export function anchorOfUse(board: Board, use: DeepReadonly<Use>): string {
  return cellsOfUse(board, use)[0]!;
}

/**
 * Is `use` a valid use of power `p` on this map? Returns a reason when it is not, else null.
 * `others` are the seat's other uses this round (planned or locked), checked for clashes.
 */
export function checkUse(
  board: Board,
  map: DeepReadonly<MapState> | null,
  p: PLabel,
  use: DeepReadonly<Use>,
  others: readonly (DeepReadonly<Use> | null)[] = [],
): string | null {
  if (use.power !== POWER_OF[p]) return `That is not a use of your power`;
  switch (use.power) {
    case "rule":
      if (others.some((o) => o?.power === "rule" && o.province === use.province))
        return "Each province can get only one rule per round";
      return null;
    case "well":
      return onBoard(board, use.cell) ? null : `Cell ${use.cell} is not on the map`;
    case "parcel": {
      const a = use.cells[0] ?? "";
      const b = use.cells[1] ?? "";
      if (!onBoard(board, a) || !onBoard(board, b)) return "Both cells must be on the map";
      if (!areSideBySide(a, b)) return "A parcel is two cells side by side";
      const bought = [a, b].find((c) => map?.cells[c]?.bought);
      if (bought) return `Cell ${bought} is already bought`;
      const clash = others.find((o) => o?.power === "parcel" && o.cells.some((c) => c === a || c === b));
      if (clash) return "Your two parcels cannot share a cell";
      return null;
    }
    case "campaign":
      return lineOnBoard(board, use.line) ? null : "That line is not on the map";
  }
}

/**
 * Every valid use of power `p` on this map, given the seat's other uses this round (for agents,
 * fake players and searches). Small: 12 rules, 36 wells, ≤ 60 parcels, 24 campaigns on a 6 × 6 map.
 */
export function possibleUses(
  board: Board,
  map: DeepReadonly<MapState> | null,
  p: PLabel,
  others: readonly (DeepReadonly<Use> | null)[] = [],
): Use[] {
  const all: Use[] = [];
  switch (POWER_OF[p]) {
    case "rule":
      for (const province of ["NW", "NE", "SW", "SE"] as const)
        for (const rule of ["drain", "hold", "letin"] as const) all.push({ power: "rule", province, rule });
      break;
    case "well":
      for (const cell of cellsOf(board)) all.push({ power: "well", cell });
      break;
    case "parcel":
      for (const a of cellsOf(board))
        for (const b of sideNeighbours(board, a))
          if (compareCells(a, b) < 0) all.push({ power: "parcel", cells: [a, b] });
      break;
    case "campaign":
      for (const line of linesOf(board))
        for (const advice of ["irrigate", "drain"] as const) all.push({ power: "campaign", line, advice });
      break;
  }
  return all.filter((u) => checkUse(board, map, p, u, others) === null);
}
