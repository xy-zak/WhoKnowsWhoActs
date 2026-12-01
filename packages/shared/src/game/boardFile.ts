import { z } from "zod";
import { type Board, BoardSchema } from "../board";
import type { DeepReadonly } from "../state";
import { blockOf, blocksOf, CellIdSchema, cellsOf, onBoard, PROVINCES, type Province } from "./geometry";
import {
  type GroundType,
  type LandUse,
  LET_IN,
  type Level,
  type MapState,
  type ProvinceRule,
  ProvinceRuleSchema,
  type TrustLevel,
} from "./model";

/* ═══════════════════════════════════════════════════════════════════════════
 * BOARD FILES — one map: its starting state and all four knowledge layers.
 *
 * Written as rows of characters (top row first, column A first), so a board
 * can be read and edited by hand:
 *
 *   land     F = farm, N = nature
 *   water    1–5 (Parched … Flooded)
 *   ground   P = peat, C = clay, S = sand            (water board's layer)
 *   habitat  0–3 per cell                            (nature fund's layer)
 *   trust    L / M / H per 2 × 2 block: rows/2 rows of cols/2 characters
 *                                                    (farm advisory's layer)
 *   wellSites  list of cell ids                      (water company's layer)
 *
 * The board also holds the seed of its weather, so every group that plays
 * this board gets the same weather (requirement V7).
 * ═══════════════════════════════════════════════════════════════════════════ */

const Rows = (what: string) => z.array(z.string()).describe(`${what}: one string per row, top row first`);

export const BoardFileSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z0-9-_]+$/)
      .describe("Board id"),
    title: z.string().describe("Board title (for the facilitator; players never see it)"),
    version: z.string().describe("Board version; bump whenever the board changes"),
    description: z.string().default("").describe("What this board is for"),
    size: BoardSchema,
    land: Rows("Land use per cell: F = farm, N = nature"),
    water: Rows("Starting water level per cell: 1–5"),
    ground: Rows("Ground type per cell: P = peat, C = clay, S = sand"),
    habitat: Rows("Habitat value per cell: 0–3"),
    trust: Rows("Trust per 2 × 2 block: L = low, M = medium, H = high (rows/2 strings of cols/2 characters)"),
    wellSites: z.array(CellIdSchema).describe("Cells that are well sites"),
    weatherSeed: z.string().min(1).describe("Seed of the board's random weather (the same for every group)"),
    startRules: z
      .partialRecord(z.enum(PROVINCES), ProvinceRuleSchema)
      .default({})
      .describe("Starting rule per province (default: Hold everywhere)"),
  })
  .describe("One board: starting map and all four knowledge layers");
/** A board file as written (optional fields may be left out). */
export type BoardFile = z.input<typeof BoardFileSchema>;
/** A board file with its defaults filled in: what SessionCreated stores. */
export type BoardFileData = z.output<typeof BoardFileSchema>;

/** A board file read into cell-by-cell maps. */
export interface GameBoard {
  id: string;
  title: string;
  version: string;
  description: string;
  size: Board;
  cells: string[];
  land: Record<string, LandUse>;
  water: Record<string, Level>;
  ground: Record<string, GroundType>;
  habitat: Record<string, number>;
  /** Trust per block id ("A1:B2"). */
  trust: Record<string, TrustLevel>;
  wellSites: string[];
  weatherSeed: string;
  startRules: Record<Province, ProvinceRule>;
}

const LAND: Record<string, LandUse> = { F: "farm", N: "nature" };
const GROUND: Record<string, GroundType> = { P: "peat", C: "clay", S: "sand" };
const TRUST: Record<string, TrustLevel> = { L: "low", M: "medium", H: "high" };

function grid<T>(
  rows: readonly string[],
  size: Board,
  what: string,
  read: (ch: string) => T | undefined,
  cellsAt: (col: number, row: number) => string = (col, row) => cellsOf(size)[row * size.cols + col]!,
): Record<string, T> {
  if (rows.length !== size.rows) throw new Error(`${what}: ${rows.length} rows, expected ${size.rows}`);
  const out: Record<string, T> = {};
  rows.forEach((line, row) => {
    if (line.length !== size.cols)
      throw new Error(`${what} row ${row + 1}: ${line.length} characters, expected ${size.cols}`);
    [...line].forEach((ch, col) => {
      const v = read(ch);
      if (v === undefined) throw new Error(`${what} row ${row + 1}: '${ch}' is not allowed`);
      out[cellsAt(col, row)] = v;
    });
  });
  return out;
}

/** Read and check a board file; throws a readable error when it is broken. */
export function parseBoard(input: unknown): GameBoard {
  const f = BoardFileSchema.parse(input);
  const size = f.size;
  if (size.cols % 2 || size.rows % 2)
    throw new Error(`Board ${f.id}: the size must be even in both directions (provinces and 2 × 2 blocks)`);
  const land = grid(f.land, size, "land", (c) => LAND[c]);
  const water = grid(f.water, size, "water", (c) => (/^[1-5]$/.test(c) ? (Number(c) as Level) : undefined));
  const ground = grid(f.ground, size, "ground", (c) => GROUND[c]);
  const habitat = grid(f.habitat, size, "habitat", (c) => (/^[0-3]$/.test(c) ? Number(c) : undefined));
  const blocks = blocksOf(size);
  const half = { cols: size.cols / 2, rows: size.rows / 2 };
  const trust = grid(
    f.trust,
    half,
    "trust",
    (c) => TRUST[c],
    (col, row) => blocks[row * half.cols + col]!,
  );
  for (const id of f.wellSites)
    if (!onBoard(size, id)) throw new Error(`Board ${f.id}: well site ${id} is off the board`);
  if (new Set(f.wellSites).size !== f.wellSites.length)
    throw new Error(`Board ${f.id}: a well site is listed twice`);
  const cells = cellsOf(size);
  const parched = cells.find((id) => land[id] === "nature" && water[id] === 1);
  if (parched)
    throw new Error(`Board ${f.id}: nature at ${parched} starts Parched (it would be lost before play)`);
  const startRules = Object.fromEntries(
    PROVINCES.map((p) => [p, f.startRules[p] ?? LET_IN.startRule]),
  ) as Record<Province, ProvinceRule>;
  return {
    id: f.id,
    title: f.title,
    version: f.version,
    description: f.description,
    size,
    cells,
    land,
    water,
    ground,
    habitat,
    trust,
    wellSites: [...f.wellSites],
    weatherSeed: f.weatherSeed,
    startRules,
  };
}

/** The map at the start of a condition: the board's land and water, nothing lost or bought, the starting rules. */
export function startMap(board: DeepReadonly<GameBoard>): MapState {
  const cells: MapState["cells"] = {};
  for (const id of board.cells)
    cells[id] = { land: board.land[id]!, water: board.water[id]!, lost: false, bought: false };
  const rules = Object.fromEntries(
    PROVINCES.map((p) => [p, { rule: board.startRules[p], seq: null, seat: null }]),
  ) as MapState["rules"];
  return { cells, rules };
}

/** Trust of the block a cell lies in. */
export function trustAt(board: DeepReadonly<GameBoard>, cell: string): TrustLevel {
  return board.trust[blockOf(cell)] ?? "low";
}

/** Rows of characters again (for board generators and tests). */
export function boardRows<T>(board: GameBoard, values: Record<string, T>, write: (v: T) => string): string[] {
  const out: string[] = [];
  for (let row = 0; row < board.size.rows; row++) {
    let line = "";
    for (let col = 0; col < board.size.cols; col++)
      line += write(values[board.cells[row * board.size.cols + col]!]!);
    out.push(line);
  }
  return out;
}

/** Characters of the board file format (the inverse of the tables at the top). */
export const GROUND_CHAR: Record<GroundType, string> = { peat: "P", clay: "C", sand: "S" };
export const TRUST_CHAR: Record<TrustLevel, string> = { low: "L", medium: "M", high: "H" };
export const LAND_CHAR: Record<LandUse, string> = { farm: "F", nature: "N" };
