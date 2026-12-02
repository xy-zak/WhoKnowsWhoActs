import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import type { CellState, MapState } from "./model";
import { POWER_OF, roleOf, roleOfUse, type Use } from "./roles";

export { type PowerId, type Use, type UseOf, UseSchema } from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * USES OF A POWER — what a seat can do with its one power.
 *
 * A use is planned and locked in by the seat that holds the power (a
 * DECISION), or proposed by the seat whose knowledge layer fits that power
 * (a PROPOSAL). Both carry the same Use object (UseSchema, roles/index.ts):
 *
 *   rule    { province, rule }   water board: Drain / Hold / Let in for a whole province
 *   well    { cell }             water company: a well at one cell (pumps it and its side neighbours)
 *   parcel  { cells: [a, b] }    nature fund: buy two side-by-side cells
 *   crop    { block, crop }      farm advisory: a wet or dry crop for a 2 × 2 block of farms
 *
 * Every use has a TARGET, an id the same in every skin and easy to say aloud:
 * "NW", "C3", "C3+C4", "A1:B2". The target is the `regionId` of the event and
 * the export. What each power's use does and allows is in its role file;
 * these functions pick the role of the use.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Same use in a canonical form (a parcel's cells in reading order), so equal uses compare equal. */
export function normaliseUse(use: DeepReadonly<Use>): Use {
  return roleOfUse(use).normalise(use);
}

/** Target of a use, the same in every skin: "NW", "C3", "C3+C4", "A1:B2". */
export function targetOfUse(use: DeepReadonly<Use>): string {
  return roleOfUse(use).target(use);
}

/** The option chosen with the target: the rule (drain/hold/letin) or the crop (wet/dry); null for wells and parcels. */
export function optionOfUse(use: DeepReadonly<Use>): string | null {
  return roleOfUse(use).option(use);
}

/** A key that is equal for equal uses: "rule|NW|drain", "well|C3|", "parcel|C3+C4|", "crop|A1:B2|wet". */
export function keyOfUse(use: DeepReadonly<Use>): string {
  return `${use.power}|${targetOfUse(use)}|${optionOfUse(use) ?? ""}`;
}

export function sameUse(
  a: DeepReadonly<Use> | null | undefined,
  b: DeepReadonly<Use> | null | undefined,
): boolean {
  return !!a && !!b && keyOfUse(a) === keyOfUse(b);
}

/**
 * Cells a use reaches (for its reach on the map). With the public map's cells, only the cells it
 * can act on (a crop: the block's farms).
 */
export function cellsOfUse(
  board: Board,
  use: DeepReadonly<Use>,
  cells?: Readonly<Record<string, CellState>> | null,
): string[] {
  return roleOfUse(use).reach(board, use, cells);
}

/** The cell a use is anchored on, for markers (its reach's first cell). */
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
  return roleOfUse(use).check(board, map, use, others);
}

/**
 * Every valid use of power `p` on this map, given the seat's other uses this round (for agents,
 * fake players and searches). Small: 12 rules, 36 wells, ≤ 60 parcels, 18 crops on a 6 × 6 map.
 */
export function possibleUses(
  board: Board,
  map: DeepReadonly<MapState> | null,
  p: PLabel,
  others: readonly (DeepReadonly<Use> | null)[] = [],
): Use[] {
  return roleOf(p)
    .candidates(board)
    .filter((u) => checkUse(board, map, p, u, others) === null);
}
