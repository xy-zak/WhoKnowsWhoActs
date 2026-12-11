import { z } from "zod";
import { type Board, BoardSchema } from "../board";
import type { DeepReadonly } from "../state";
import { cellsOf } from "./geometry";
import { Rows, readGrid } from "./grid";
import type { LandUse, Level, MapState } from "./model";
import {
  farmAdvisory,
  type GroundType,
  natureFund,
  ROLE_LIST,
  waterBoard,
  waterCompany,
  type YieldLevel,
} from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * BOARD FILES — one map: its starting state and all four knowledge layers.
 *
 * Written as rows of characters (top row first, column A first), so a board
 * can be read and edited by hand (grid.ts):
 *
 *   land       F = farm, N = nature
 *   water      0–5 (Dried out … Flooded)
 *   ground     P = peat, C = clay, S = sand            (Ka, the water board's layer)
 *   wellSites  list of cell ids                        (Kb, the water company's)
 *   habitat    0–3 per cell                            (Kc, the nature fund's)
 *   yields     1–3 per 2 × 2 block: rows/2 rows of     (Kd, the farm advisory's)
 *              cols/2 characters
 *
 * Each layer's field is its role's (roles/: `layer.file`, `layer.read`). The
 * board also holds the seed of its weather, so every group that plays this
 * board gets the same weather (requirement V7). Provinces have no starting
 * rule since rule set 6: a `startRules` field in an older file is ignored.
 * ═══════════════════════════════════════════════════════════════════════════ */

const layerField = <R extends { layer: { file: { key: string; schema: z.ZodType } } }>(r: R) =>
  r.layer.file.schema;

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
    water: Rows("Starting water level per cell: 0–5"),
    // the four knowledge layers, one field per role
    ground: layerField(waterBoard) as z.ZodArray<z.ZodString>,
    wellSites: layerField(waterCompany) as z.ZodArray<z.ZodString>,
    habitat: layerField(natureFund) as z.ZodArray<z.ZodString>,
    yields: layerField(farmAdvisory) as z.ZodArray<z.ZodString>,
    weatherSeed: z.string().min(1).describe("Seed of the board's random weather (the same for every group)"),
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
  /** Ka: ground type per cell. */
  ground: Record<string, GroundType>;
  /** Kb: the well sites. */
  wellSites: string[];
  /** Kc: habitat value per cell. */
  habitat: Record<string, number>;
  /** Kd: crop yield per block id ("A1:B2"). */
  yields: Record<string, YieldLevel>;
  weatherSeed: string;
}

/**
 * What a reader knows of a board's knowledge layers: on the server the whole board, in a player's
 * browser only the fields of the layer they hold (roles' `layer.toBoard`), so a rule that a layer
 * changes (a well on a well site, the weights of the bars) is worked out with what the reader knows and
 * nothing more (requirement K7).
 */
export type KnownBoard = Partial<Pick<GameBoard, "ground" | "wellSites" | "habitat" | "yields">>;

const LAND: Record<string, LandUse> = { F: "farm", N: "nature" };

/** Read and check a board file; throws a readable error when it is broken. */
export function parseBoard(input: unknown): GameBoard {
  const f = BoardFileSchema.parse(input);
  const size = f.size;
  if (size.cols % 2 || size.rows % 2)
    throw new Error(`Board ${f.id}: the size must be even in both directions (provinces and 2 × 2 blocks)`);
  const land = readGrid(f.land, size, "land", (c) => LAND[c]);
  const water = readGrid(f.water, size, "water", (c) =>
    /^[0-5]$/.test(c) ? (Number(c) as Level) : undefined,
  );
  const layers = Object.assign(
    {},
    ...ROLE_LIST.map((r) => r.layer.read(f[r.layer.file.key as keyof typeof f], size, f.id)),
  ) as Pick<GameBoard, "ground" | "wellSites" | "habitat" | "yields">;
  const cells = cellsOf(size);
  return {
    id: f.id,
    title: f.title,
    version: f.version,
    description: f.description,
    size,
    cells,
    land,
    water,
    ...layers,
    weatherSeed: f.weatherSeed,
  };
}

/** The map at the start of a condition: the board's land and water, nothing lost. */
export function startMap(board: DeepReadonly<GameBoard>): MapState {
  const cells: MapState["cells"] = {};
  for (const id of board.cells)
    cells[id] = { land: board.land[id]!, water: board.water[id]!, lost: false, bought: false };
  return { cells };
}

/** Characters of the board file format (the inverse of the tables at the top). */
export const LAND_CHAR: Record<LandUse, string> = { farm: "F", nature: "N" };
