import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import type { KnownBoard } from "./boardFile";
import type { CellState, MapState } from "./model";
import { POWER_OF, type PowerId, type RoundInfo, roleOf, roleOfUse, type Use } from "./roles";

export { type PowerId, type Use, type UseOf, UseSchema } from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * USES OF A POWER — what a seat can do with its one power.
 *
 * A use is planned and locked in by the seat that holds the power (a
 * DECISION), or proposed by the seat whose knowledge layer fits that power
 * (a PROPOSAL). Both carry the same Use object (UseSchema, roles/index.ts):
 *
 *   rule       { province, rule }   water board: Drain / Wet / Shelter a whole province
 *   well       { cell }             water company: a well at one cell (pumps it and its side neighbours;
 *                                   on a well site only its own cell, rule set 15)
 *   protect    { block }            nature fund: protect a 2 × 2 block
 *   intensive  { block }            farm advisory: farm a 2 × 2 block intensely
 *
 * Every use acts in the round it is used and no other (rule set 6).
 * Every use has a TARGET, an id the same in every skin and easy to say aloud:
 * "NW", "C3", "A1:B2". The target is the `regionId` of the event and
 * the export. What each power's use does and allows is in its role file;
 * these functions pick the role of the use.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Same use in a canonical form, so equal uses compare equal. */
export function normaliseUse(use: DeepReadonly<Use>): Use {
  return roleOfUse(use).normalise(use);
}

/** Target of a use, the same in every skin: "NW", "C3", "A1:B2". */
export function targetOfUse(use: DeepReadonly<Use>): string {
  return roleOfUse(use).target(use);
}

/** The option chosen with the target: the water board's rule (drain/wet/shelter); null for the others. */
export function optionOfUse(use: DeepReadonly<Use>): string | null {
  return roleOfUse(use).option(use);
}

/** A key that is equal for equal uses: "rule|NW|drain", "well|C3|", "protect|A1:B2|", "intensive|A1:B2|". */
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
 * Cells a use reaches (for its reach on the map, and the land it tends this round). `cells`, the
 * public map's, may narrow it to the cells it acts on (no role does so now). `known`, what the caller
 * knows of the board's layers (KnownBoard): a well on a well site reaches only its own cell (rule set
 * 15), which only a reader who knows the well sites can tell; without them a well reaches its cell and
 * its side neighbours.
 */
export function cellsOfUse(
  board: Board,
  use: DeepReadonly<Use>,
  cells?: Readonly<Record<string, CellState>> | null,
  known?: DeepReadonly<KnownBoard> | null,
): string[] {
  return roleOfUse(use).reach(board, use, cells, known);
}

/** The cell a use is anchored on, for markers (its reach's first cell). */
export function anchorOfUse(board: Board, use: DeepReadonly<Use>): string {
  return cellsOfUse(board, use)[0]!;
}

/**
 * The targets a power may not use this round: those its uses had in the previous round of the stage
 * (the repeat rule; `previous` as in RoundInfo).
 */
export function closedTargets(power: PowerId, previous: readonly DeepReadonly<Use>[] = []): string[] {
  return previous.filter((u) => u.power === power).map(targetOfUse);
}

/**
 * Is `use` a valid use of power `p` on this map? Returns a reason when it is not, else null.
 * `others` are the seat's other uses this round (planned or locked), checked for clashes. `round`
 * is what is known of the round (its weather: a Shelter needs some; the previous round's uses: a
 * power may not use the same target two rounds running); left out, it is not checked.
 */
export function checkUse(
  board: Board,
  map: DeepReadonly<MapState> | null,
  p: PLabel,
  use: DeepReadonly<Use>,
  others: readonly (DeepReadonly<Use> | null)[] = [],
  round?: RoundInfo,
): string | null {
  if (use.power !== POWER_OF[p]) return `That is not a use of your power`;
  const target = targetOfUse(use);
  if (closedTargets(use.power, round?.previous).includes(target))
    return `Your power acted on ${target} last round: choose another target this round`;
  return roleOfUse(use).check(board, map, use, others, round);
}

/**
 * Every valid use of power `p` on this map, given the seat's other uses this round (for agents,
 * fake players and searches). Small: 12 rules, 36 wells, 9 protections, 9 intensive farmings on a
 * 6 × 6 map.
 */
export function possibleUses(
  board: Board,
  map: DeepReadonly<MapState> | null,
  p: PLabel,
  others: readonly (DeepReadonly<Use> | null)[] = [],
  round?: RoundInfo,
): Use[] {
  return roleOf(p)
    .candidates(board)
    .filter((u) => checkUse(board, map, p, u, others, round) === null);
}
