import { z } from "zod";
import type { Province } from "./geometry";
import type { Crop } from "./roles/farmAdvisory";
import type { ProvinceRule } from "./roles/waterBoard";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE MAP MODEL — water management on a shared map (docs/GAME-RULES.md § 3).
 *
 * Every cell has a LAND USE (farm or nature) and a WATER LEVEL from 0
 * (Dried out) to 5 (Flooded). Farms do well at 1–3, nature at 3–5 (AR-66). A cell
 * that is at 0 once the players' uses of a round have acted dies (is lost for
 * good), farm or nature. Each province has a STANDING RULE (the water board's).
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
  /** Bought by the nature fund: a reserve (drain rules and well spill-over no longer lower it). */
  bought: boolean;
  /** The crop the farm advisory advised for this round (null or absent: the usual crop). */
  crop?: Crop | null;
}

/** The standing rule of a province, and the decision that set it (null for the board's starting rule). */
export interface StandingRule {
  rule: ProvinceRule;
  /** seq of the DecisionMade that set it (null = the starting rule). */
  seq: number | null;
  seat: number | null;
}

/** The public state of the map. */
export interface MapState {
  cells: Record<string, CellState>;
  rules: Record<Province, StandingRule>;
}

/** The three bars of system health, each 0–100 (%). */
export interface Bars {
  /** Total water on the map as a share of the maximum (every cell Flooded). */
  groundwater: number;
  /** Share of farms at a good level (1–3, or their crop's). */
  food: number;
  /** Share of nature that is still alive. */
  nature: number;
}
export const BAR_IDS = ["groundwater", "food", "nature"] as const satisfies readonly (keyof Bars)[];

export const BarsSchema = z
  .object({
    groundwater: z.number().describe("Total water on the map as a share of the maximum (%)"),
    food: z.number().describe("Share of farms at a good water level: 1–3, or their crop's (%)"),
    nature: z.number().describe("Share of nature still alive (%)"),
  })
  .describe("The three bars of system health (0–100)");

/** The numbers of the map itself (each role's own are in its role file; all of them: LET_IN). */
export const MAP_NUMBERS = {
  /** Good water levels (inclusive) per land use (a farm on an advised crop: see roles/farmAdvisory.ts). */
  good: { farm: { min: 1, max: 3 }, nature: { min: 3, max: 5 } },
  /** Random weather each round: this share of the cells gets wetter, this share drier, by `step`. */
  weather: { wetterShare: 1 / 3, drierShare: 1 / 3, step: 1 },
  /** Health (the lowest bar, %) below which everyone loses, checked once at the end of a condition. */
  collapseLine: 30,
} as const;
