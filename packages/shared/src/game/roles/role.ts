import type { z } from "zod";
import type { Board } from "../../board";
import type { KLabel, PLabel } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import type { CellState, MapState } from "../model";
import type { GameNumbers } from "../numbers";
import type { CellChange } from "../resolve";
import type { Skin } from "../skin";
import type { Use } from "./index";

/* ═══════════════════════════════════════════════════════════════════════════
 * A ROLE — everything about one seat's power and the knowledge layer that
 * fits it, in one object. Each role lives in its own file in this folder
 * (waterBoard.ts, waterCompany.ts, natureFund.ts, farmAdvisory.ts) and
 * index.ts lists them. The rest of the code (uses, resolution, forecast,
 * board files, player views, agents, the play screen) reads the roles
 * through index.ts and never switches on a power itself, so changing what a
 * power does, or what a layer holds, means changing its role file.
 *
 * What a role file defines:
 *   numbers       its numbers (merged into LET_IN, numbers.ts)
 *   the use       its schema (one branch of UseSchema), the options chosen
 *                 before a click, the use a click makes, its target, reach,
 *                 checks and every candidate use (for agents)
 *   resolution    its step (the order of the steps is RESOLUTION_STEPS),
 *                 what it records and its private points
 *   the layer     its field in the board file, the view sent to the seat
 *                 that holds it, and how it reads in words
 *   words         the use in the skin's words, the rows of the rules table
 * ═══════════════════════════════════════════════════════════════════════════ */

/** The steps of a round's resolution, in order (AR-11). Each role's use acts in one of them. */
export const RESOLUTION_STEPS = ["parcels", "rules", "crops", "wells", "loss", "weather"] as const;
export type ResolutionStep = (typeof RESOLUTION_STEPS)[number];

/** A choice a player makes in the action pool before clicking the board (the water board's rule …). */
export interface RoleOption {
  /** Key of the option in the tool, e.g. "rule". */
  key: string;
  /** Its values; the first is the default. */
  values: readonly string[];
}

/** The options chosen in the action pool, by key. */
export type OptionValues = Readonly<Record<string, string>>;

/** A locked-in use of this role, as its resolution step sees it (seat and slot order). */
export interface Decided<U> {
  seat: number;
  /** seq of its DecisionMade event. */
  seq: number;
  slot: number;
  p: PLabel;
  use: U;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What a resolution step may do to the map. */
export interface StepContext {
  board: DeepReadonly<GameBoard>;
  /** The map, changed in place. */
  map: MapState;
  numbers: GameNumbers;
  /** Move a cell's water to `to` (kept within 0–5) and record it under this step. */
  setWater(cell: string, to: number, seqs: number[]): void;
  /** Record a change of another field of a cell (land, bought, crop) under this step. */
  note(change: DistributiveOmit<CellChange, "step">): void;
}

/** The knowledge layer of a role: one more view of the map (AR-24). */
export interface RoleLayer<L extends string, V extends object> {
  /** Layer id, e.g. "ground". */
  id: L;
  k: KLabel;
  /** Its field in a board file, and the field's schema. */
  file: { key: string; schema: z.ZodType };
  /** Read the field of a board file into the board (throws a readable error when it is broken). */
  read(value: unknown, size: Board, boardId: string): Record<string, unknown>;
  /** What the seat holding the layer is sent: the layer, whole (never sent to anyone else). */
  view(board: DeepReadonly<GameBoard>, numbers: GameNumbers): V;
  /** What the layer says about one cell, in the skin's words (null: nothing). */
  textAt(skin: Skin, view: DeepReadonly<V>, cell: string): string | null;
}

/** One role: a power and the layer that fits it. */
export interface Role<U extends { power: string }, R, L extends string, V extends object> {
  p: PLabel;
  /** Its name in the docs (players see the skin's names instead). */
  name: string;
  /** Power id, the `power` of its uses. */
  power: U["power"];
  /** One line on what the power does and what its layer holds (docs and the rules summary). */
  summary: string;
  /** Its numbers, merged into LET_IN (numbers.ts). */
  numbers: object;

  /* ── the use ── */
  /** Options chosen in the action pool before a click, in the order they are shown. */
  options: readonly RoleOption[];
  /** The use a click on `cell` makes with these options (null: none there). */
  useAt(size: Board, cell: string, options: OptionValues): U | null;
  /** The same use in a canonical form, so equal uses compare equal. */
  normalise(use: DeepReadonly<U>): U;
  /** Its target, the same in every skin: "NW", "C3", "C3+C4", "A1:B2". */
  target(use: DeepReadonly<U>): string;
  /** The option chosen with the target (null: none). */
  option(use: DeepReadonly<U>): string | null;
  /** The cells it reaches (`cells`: the public map, when known, narrows it to the cells it acts on). */
  reach(size: Board, use: DeepReadonly<U>, cells?: Readonly<Record<string, CellState>> | null): string[];
  /** Why it is not allowed (null: it is). `others` are the seat's other uses this round. */
  check(
    size: Board,
    map: DeepReadonly<MapState> | null,
    use: DeepReadonly<U>,
    others: readonly (DeepReadonly<Use> | null)[],
  ): string | null;
  /** Every use of the power on a board, before the checks (for agents and searches). */
  candidates(size: Board): U[];
  /** The use in the skin's words: "Drain North-west", "Well at C3", … */
  describe(skin: Skin, use: DeepReadonly<U>): string;

  /* ── resolution ── */
  step: ResolutionStep;
  /** What it records of each use in RoundResolved. */
  record: z.ZodType<R>;
  /** Apply this round's uses (seat and slot order) to the map; returns their records. */
  resolve(ctx: StepContext, uses: readonly Decided<U>[]): R[];
  /** After the last step: complete the records from the map after the round (optional). */
  settle?(
    board: DeepReadonly<GameBoard>,
    map: DeepReadonly<MapState>,
    records: readonly R[],
    numbers: GameNumbers,
  ): R[];
  /** Private points this round, from the map after the round (AR-25). */
  points(
    board: DeepReadonly<GameBoard>,
    map: DeepReadonly<MapState>,
    records: readonly R[],
    numbers: GameNumbers,
  ): number;
  /** What one use did, skin-free: "NW hold→drain; 9 cells changed". */
  effect(
    records: readonly DeepReadonly<R>[],
    changes: readonly DeepReadonly<CellChange>[],
    seq: number,
    use: DeepReadonly<U>,
  ): string;

  /* ── words for the docs ── */
  /** Rows of the rules table (docs/GAME-RULES.md § 9, the setup summary). */
  params(numbers: GameNumbers): Record<string, string>;
  /** How its private points are counted. */
  pointsText: string;

  layer: RoleLayer<L, V>;
}

/** Declare a role (checks its shape; no behaviour of its own). */
export function defineRole<U extends { power: string }, R, L extends string, V extends object>(
  role: Role<U, R, L, V>,
): Role<U, R, L, V> {
  return role;
}

/** The defaults of a role's options: the first value of each. */
export function defaultOptions(role: { options: readonly RoleOption[] }): Record<string, string> {
  return Object.fromEntries(role.options.map((o) => [o.key, o.values[0]!]));
}
