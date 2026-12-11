import type { z } from "zod";
import type { Board } from "../../board";
import type { KLabel, PLabel } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard, KnownBoard } from "../boardFile";
import type { MapState } from "../model";
import type { GameNumbers } from "../numbers";
import type { CellChange } from "../resolve";
import type { Skin } from "../skin";
import type { Weather } from "../weather";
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
 *                 what it shields this round (its guards), what it
 *                 records and its private points
 *   the layer     its field in the board file, the view sent to the seat
 *                 that holds it (and the view turned back into board fields, for
 *                 the value of a use), and how it reads in words
 *   words         the use in the skin's words, the rows of the rules table
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * The steps of a round's resolution, in order (AR-11; resolve.ts says why this order). Each role's use
 * acts in one of the first three; drying, loss, weather and recharge are the map's own.
 */
export const RESOLUTION_STEPS = [
  "blocks",
  "provinces",
  "wells",
  "drying",
  "loss",
  "weather",
  "recharge",
] as const;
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

/**
 * What a use shields this round, on top of what it does (every list optional). The resolution gathers
 * the guards of every use of the round BEFORE any step acts, so they hold whatever the order:
 *   noLower    cells no player's use may lower this round (the drying and the weather still may)
 *   noRaise    cells no player's use may raise this round (the weather still may)
 *   noWeather  cells the weather skips at the end of this round
 */
export interface Guards {
  noLower?: readonly string[];
  noRaise?: readonly string[];
  noWeather?: readonly string[];
}

/** What a check may know about the round besides the map (absent: not known, so not checked). */
export interface RoundInfo {
  /** The weather forecast of this round (null or empty: no weather this round). */
  weather: DeepReadonly<Weather> | null;
  /**
   * The uses locked in in the previous round of this stage, every power's (public once that round
   * resolved; empty or left out in a stage's first round). A power may not use a target it used
   * then: no two rounds running on the same province, cell or block (the repeat rule).
   */
  previous?: readonly DeepReadonly<Use>[];
}

/** A forecast has weather when it makes any cell wetter or drier (a round without weather has an empty one). */
export function forecastHasWeather(
  w: { readonly wetter: readonly string[]; readonly drier: readonly string[] } | null | undefined,
): boolean {
  return !!w && w.wetter.length + w.drier.length > 0;
}

/** What a resolution step may do to the map. */
export interface StepContext {
  board: DeepReadonly<GameBoard>;
  /** The map, changed in place. */
  map: MapState;
  numbers: GameNumbers;
  /**
   * Move a cell's water to `to` (kept within 0–5) by a player's use and record it under this step.
   * A guard of this round can block it (a lowering of a cell no use may lower, a raising of a cell no
   * use may raise): then nothing changes. Returns whether the water changed.
   */
  setWater(cell: string, to: number, seqs: number[]): boolean;
  /** May a player's use lower this cell this round? (No: a guard shields it.) */
  canLower(cell: string): boolean;
  /** May a player's use raise this cell this round? */
  canRaise(cell: string): boolean;
  /** Record a change of another field of a cell under this step. */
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
  /** The inverse of `view`: the board field(s) this layer fills, from the view (the points of the power it fits depend on them). */
  toBoard(view: DeepReadonly<V>): KnownBoard;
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
  /**
   * The use a click on `cell` makes with these options (null: none there). `within` is where in the
   * cell the pointer is (0–1 from its top-left), for a power that picks by it (a 2 × 2 area: the corner
   * nearest the pointer); absent, the cell is the area's top-left.
   */
  useAt(size: Board, cell: string, options: OptionValues, within?: { x: number; y: number } | null): U | null;
  /** The same use in a canonical form, so equal uses compare equal. */
  normalise(use: DeepReadonly<U>): U;
  /** Its target, the same in every skin: "NW", "C3", "C3+C4", "A1:B2". */
  target(use: DeepReadonly<U>): string;
  /** The option chosen with the target (null: none). */
  option(use: DeepReadonly<U>): string | null;
  /**
   * The cells it reaches. `known` is what the caller knows of the board's layers (KnownBoard): the whole
   * board on the server, only the viewer's own layer in a browser, so a reach that a layer changes (a
   * well on a well site, rule set 15) is drawn from what the viewer knows; left out, no layer is known.
   */
  reach(size: Board, use: DeepReadonly<U>, known?: DeepReadonly<KnownBoard> | null): string[];
  /**
   * Why it is not allowed (null: it is). `others` are the seat's other uses this round; `round` what
   * is known of the round (its weather), when the caller knows it.
   */
  check(
    size: Board,
    map: DeepReadonly<MapState> | null,
    use: DeepReadonly<U>,
    others: readonly (DeepReadonly<Use> | null)[],
    round?: RoundInfo,
  ): string | null;
  /** Every use of the power on a board, before the checks (for agents and searches). */
  candidates(size: Board): U[];
  /** The use in the skin's words: "Drain North-west", "Well at C3", "Protect block A1:B2", … */
  describe(skin: Skin, use: DeepReadonly<U>): string;

  /* ── resolution ── */
  step: ResolutionStep;
  /** What the use shields this round (optional; see Guards). */
  guards?(size: Board, use: DeepReadonly<U>): Guards;
  /** What it records of each use in RoundResolved. */
  record: z.ZodType<R>;
  /** Apply this round's uses (seat and slot order) to the map; returns their records. */
  resolve(ctx: StepContext, uses: readonly Decided<U>[]): R[];
  /**
   * Once the uses and the drying have acted (before the deaths and the weather): complete the records from
   * the map (optional). `start` is the map before the round (the water board scores what its use moved).
   */
  settle?(
    board: DeepReadonly<GameBoard>,
    map: DeepReadonly<MapState>,
    records: readonly R[],
    numbers: GameNumbers,
    start: DeepReadonly<MapState>,
  ): R[];
  /**
   * The points one use's record brings, cell by cell (its points spread over the cells that earned
   * them; they add up to the record's points, before a fixed cost per use that belongs to no cell: the
   * water company's running cost). The play screen draws them as squares on the tiles.
   */
  cellPoints(
    board: DeepReadonly<GameBoard>,
    record: DeepReadonly<R>,
    numbers: GameNumbers,
  ): Record<string, number>;
  /** Private points this round, from the map once the uses and the drying have acted (AR-25, AR-77). */
  points(
    board: DeepReadonly<GameBoard>,
    map: DeepReadonly<MapState>,
    records: readonly R[],
    numbers: GameNumbers,
  ): number;
  /** What one use did, skin-free: "drain NW; 9 cells lowered; 3 at their ground's ideal". */
  effect(
    records: readonly DeepReadonly<R>[],
    changes: readonly DeepReadonly<CellChange>[],
    seq: number,
    use: DeepReadonly<U>,
  ): string;

  /* ── words for the docs ── */
  /** Rows of the rules table (docs/GAME-RULES.md § 9, the setup summary). */
  params(numbers: GameNumbers): Record<string, string>;
  /** How its private points are counted, in words. */
  pointsText(numbers: GameNumbers): string;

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

/** The total of a use's points, cell by cell (Role.cellPoints). */
export const sumPoints = (cells: Readonly<Record<string, number>>): number =>
  Object.values(cells).reduce((s, v) => s + v, 0);

/** A term with its first letter in capitals, to start a sentence: "well" → "Well". */
export const capitalised = (term: string): string => `${term.charAt(0).toUpperCase()}${term.slice(1)}`;
