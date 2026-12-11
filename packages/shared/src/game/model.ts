import { z } from "zod";
import type { DeepReadonly } from "../state";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE MAP MODEL — water management on a shared map (docs/GAME-RULES.md § 3).
 *
 * Every cell has a LAND USE (farm or nature) and a WATER LEVEL from 0
 * (Dried out) to 5 (Flooded). Farms do well at 1–3, nature at 3–5 (AR-66). A cell
 * that is at 0 once the players' uses of a round have acted dies (is lost for
 * good), farm or nature. Nothing else carries over from round to round: every
 * use acts in the round it is used (rule set 6), so the map is its cells.
 *
 * What each seat can do and know (its power and its knowledge layer) is not
 * here: every role is defined in roles/ (roles/index.ts lists them). The
 * numbers of the map are below; with the roles' own they make LET_IN
 * (numbers.ts). The names players see come from the skin (skin.ts).
 * ═══════════════════════════════════════════════════════════════════════════ */

export const MIN_LEVEL = 0;
export const MAX_LEVEL = 5;
export const LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type Level = (typeof LEVELS)[number];
export const LevelSchema = z.literal(LEVELS).describe("Water level, 0 (Dried out) to 5 (Flooded)");

export const LAND_USES = ["farm", "nature"] as const;
export type LandUse = (typeof LAND_USES)[number];
export const LandUseSchema = z.enum(LAND_USES).describe("Land use: 'farm' or 'nature'");

/** State of one cell of the map (public: every player sees it). */
export interface CellState {
  land: LandUse;
  water: Level;
  /** Dead: the cell was at 0 after the players' uses of a round; lost for good (it never counts as alive or doing well again). */
  lost: boolean;
  /** Bought by the nature fund under rule sets before 6; always false since (kept for recorded sessions). */
  bought: boolean;
}

/** The public state of the map. */
export interface MapState {
  cells: Record<string, CellState>;
}

/** The three bars of system health, each 0–100 (%). */
export interface Bars {
  /** Total water on the map as a share of a full aquifer (every cell at `groundwaterFull`), at most 100. */
  groundwater: number;
  /** Share of farms at a good level (1–3); weighted by crop yield since rule set 15 (barsOf). */
  food: number;
  /** Share of nature that is still alive; weighted by habitat value since rule set 15 (barsOf). */
  nature: number;
}

export const BAR_IDS = ["groundwater", "food", "nature"] as const satisfies readonly (keyof Bars)[];

export const BarsSchema = z
  .object({
    groundwater: z
      .number()
      .describe(
        "Total water on the map as a share of a full aquifer (every cell at level 4 since rule set 10; 5 before), at most 100 (%)",
      ),
    food: z
      .number()
      .describe(
        "Share of farms at a good water level: 1–3 (%); since rule set 15 weighted by each farm's crop yield (dead farms count in the total)",
      ),
    nature: z
      .number()
      .describe("Share of nature still alive (%); since rule set 15 weighted by each cell's habitat value"),
  })
  .describe("The three bars of system health (0–100)");

/** The numbers of the map itself (each role's own are in its role file; all of them: LET_IN). */
export const MAP_NUMBERS = {
  /** Good water levels (inclusive) per land use. */
  good: { farm: { min: 1, max: 3 }, nature: { min: 3, max: 5 } },
  /** Change per cell of a province that no use tended this round ("land nobody tends dries out"). */
  drying: -1,
  /**
   * Recharge (rule set 10): a province that one use tended this round and that no player's use lowered
   * (no cell of it lower after the uses than before) gains this on its live nature cells, after the weather.
   */
  recharge: 1,
  /** Cells of a province one use must reach for the use to tend the province (a corner touch tends nothing). */
  tendCells: 2,
  /** Random weather each round: this share of the cells gets wetter, this share drier, by `step`. */
  weather: { wetterShare: 1 / 3, drierShare: 1 / 3, step: 1 },
  /**
   * Health (the lowest bar, %) below which everyone loses, checked once at the end of a condition. 51 since
   * rule set 15's tuning (45 in 12–15, 33 in 10–11, 30 before): a table that cares only a little about health
   * should be at real risk. Not 50: many such tables end at exactly 50.0 %, which "below 50" would let pass.
   */
  collapseLine: 51,
  /**
   * The average level at which the groundwater bar is full (100 %): total water ÷ (cells × this), at most
   * 100 % (rule set 10; 5, every cell Flooded, before). With every farm at 3 and all nature at 5 it is full.
   */
  groundwaterFull: 4,
} as const;

/** The good water levels of a cell: its land use's. */
export function goodRange(
  c: DeepReadonly<CellState>,
  numbers: Pick<typeof MAP_NUMBERS, "good"> = MAP_NUMBERS,
) {
  return c.land === "farm" ? numbers.good.farm : numbers.good.nature;
}

/** The cell is alive and at a good level for its land use. */
export function isGood(
  c: DeepReadonly<CellState>,
  numbers: Pick<typeof MAP_NUMBERS, "good"> = MAP_NUMBERS,
): boolean {
  if (c.lost) return false;
  const r = goodRange(c, numbers);
  return c.water >= r.min && c.water <= r.max;
}

/** Round to 3 decimals (shares of a level can be fractions). */
export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
