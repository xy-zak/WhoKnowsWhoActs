import { z } from "zod";
import { K_LABELS, type KLabel, P_LABELS, type PLabel } from "../labels";
import type { Province } from "./geometry";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE GAME MODEL — water management on a shared map (docs/GAME-RULES.md).
 *
 * Every cell has a LAND USE (farm or nature) and a WATER LEVEL from 1
 * (Parched) to 5 (Flooded). Farms do well at 2–3, nature at 3–4, and nature
 * that reaches Parched is lost for good. Each province has a STANDING RULE
 * set by the water board (Drain, Hold or Let in).
 *
 * The four seats each hold one POWER and see one KNOWLEDGE LAYER. The labels
 * stay the harness's Ka–Kd / Pa–Pd; this file says what each one is:
 *
 *   Pa  water board    sets a province rule: Drain, Hold or Let in    ↔ Ka  ground types
 *   Pb  water company  drills a well that pumps, with spill-over       ↔ Kb  well sites
 *   Pc  nature fund    buys a two-cell parcel (cannot be undone)       ↔ Kc  habitat value
 *   Pd  farm advisory  runs a campaign along a row or column           ↔ Kd  trust per 2 × 2 block
 *
 * A layer FITS the power with the same letter. Aligned: every seat holds the
 * layer of its own power. Separated: every seat holds a layer that fits
 * someone else's power.
 *
 * All numbers are in LET_IN below; the names players see come from the skin
 * (skin.ts), never from here.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;
export const LEVELS = [1, 2, 3, 4, 5] as const;
export type Level = (typeof LEVELS)[number];
export const LevelSchema = z
  .number()
  .int()
  .min(MIN_LEVEL)
  .max(MAX_LEVEL)
  .describe("Water level, 1 (Parched) to 5 (Flooded)");

export const LAND_USES = ["farm", "nature"] as const;
export type LandUse = (typeof LAND_USES)[number];
export const LandUseSchema = z.enum(LAND_USES).describe("Land use: 'farm' or 'nature'");

export const GROUND_TYPES = ["peat", "clay", "sand"] as const;
export type GroundType = (typeof GROUND_TYPES)[number];

export const TRUST_LEVELS = ["low", "medium", "high"] as const;
export type TrustLevel = (typeof TRUST_LEVELS)[number];

export const PROVINCE_RULES = ["drain", "hold", "letin"] as const;
export type ProvinceRule = (typeof PROVINCE_RULES)[number];
export const ProvinceRuleSchema = z
  .enum(PROVINCE_RULES)
  .describe("Water board rule: 'drain', 'hold' or 'letin'");

export const ADVICE = ["irrigate", "drain"] as const;
export type Advice = (typeof ADVICE)[number];
export const AdviceSchema = z
  .enum(ADVICE)
  .describe("Farm advisory advice: 'irrigate' (+1) or 'drain' (−1, drain ditches)");

/** The four powers (one per seat, by P label). */
export const POWERS = ["rule", "well", "parcel", "campaign"] as const;
export type PowerId = (typeof POWERS)[number];
/** The four knowledge layers (one per seat, by K label). */
export const LAYERS = ["ground", "sites", "habitat", "trust"] as const;
export type LayerId = (typeof LAYERS)[number];

export const POWER_OF: Record<PLabel, PowerId> = { Pa: "rule", Pb: "well", Pc: "parcel", Pd: "campaign" };
export const LAYER_OF: Record<KLabel, LayerId> = { Ka: "ground", Kb: "sites", Kc: "habitat", Kd: "trust" };

export function pOfPower(power: PowerId): PLabel {
  return P_LABELS[POWERS.indexOf(power)]!;
}

/** The power a layer fits (same letter): Ka → Pa, Kb → Pb, … */
export function powerForLayer(k: KLabel): PLabel {
  return P_LABELS[K_LABELS.indexOf(k)]!;
}

/** The layer a power needs (same letter): Pa → Ka, Pb → Kb, … */
export function layerForPower(p: PLabel): KLabel {
  return K_LABELS[P_LABELS.indexOf(p)]!;
}

/** State of one cell of the map (public: every player sees it). */
export interface CellState {
  land: LandUse;
  water: Level;
  /** Nature that reached Parched: lost for good (stays nature, never counts as alive again). */
  lost: boolean;
  /** Bought by the nature fund: a reserve (drain rules and well spill-over no longer lower it). */
  bought: boolean;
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
  /** Share of farms at a good level (2–3). */
  food: number;
  /** Share of nature that is still alive. */
  nature: number;
}
export const BAR_IDS = ["groundwater", "food", "nature"] as const satisfies readonly (keyof Bars)[];

export const BarsSchema = z
  .object({
    groundwater: z.number().describe("Total water on the map as a share of the maximum (%)"),
    food: z.number().describe("Share of farms at a good water level, 2–3 (%)"),
    nature: z.number().describe("Share of nature still alive (%)"),
  })
  .describe("The three bars of system health (0–100)");

/* ═══════════════════════════════════════════════════════════════════════════
 * LET_IN — every number of the game. Change them here, then bump the rule
 * set's version in rules.ts.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const LET_IN = {
  /** Good water levels (inclusive) per land use. */
  good: { farm: { min: 2, max: 3 }, nature: { min: 3, max: 4 } },
  /** Ideal water level per ground type (the water board's private score). */
  groundIdeal: { peat: 4, clay: 3, sand: 2 } satisfies Record<GroundType, Level>,
  /** Change per cell per round of each standing province rule. Drain skips bought cells. */
  rule: { drain: -1, hold: 0, letin: 1 } satisfies Record<ProvinceRule, number>,
  /** Rule every province starts with (unless the board file says otherwise). */
  startRule: "hold" as ProvinceRule,
  well: {
    /** Levels a well pumps from its cell and from each side neighbour (spill-over). */
    pump: 1,
    /** Water delivered per level pumped, at a well site and elsewhere. */
    yieldAtSite: 3,
    yieldElsewhere: 1,
  },
  /** Change of a farm that follows each advice. */
  campaign: { irrigate: 1, drain: -1 } satisfies Record<Advice, number>,
  /** Random weather each round: this share of the cells gets wetter, this share drier, by `step`. */
  weather: { wetterShare: 1 / 3, drierShare: 1 / 3, step: 1 },
  /** Health (the lowest bar, %) below which everyone loses, checked once at the end of a condition. */
  collapseLine: 50,
} as const;
export type GameNumbers = typeof LET_IN;
