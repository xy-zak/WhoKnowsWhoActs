import { z } from "zod";
import { K_LABELS, type KLabel, P_LABELS, type PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import { PROVINCES } from "./geometry";
import { LAND_USES, LEVELS } from "./model";
import { LET_IN } from "./numbers";
import { GROUND_TYPES, PROVINCE_RULES, roleOfUse, type Use, YIELD_LEVELS } from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * SKINS — every name a player sees (requirements T1–T5).
 *
 * A skin holds names, short descriptions and nothing else: no numbers, no
 * rules. The water theme and the abstract version are two skin files in
 * config/skins/; the facilitator picks one in setup and the whole skin is
 * recorded in SessionCreated. Cell ids ("C3"), province ids ("NW"), line ids
 * ("row 3") and every number are the same in every skin (T5).
 * ═══════════════════════════════════════════════════════════════════════════ */

const Name = z.string().min(1).max(60);
const Text = z.string().max(400);
const names = <T extends readonly string[]>(keys: T, what: string) =>
  z.object(Object.fromEntries(keys.map((k) => [k, Name])) as Record<T[number], typeof Name>).describe(what);

export const SkinSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .describe("Skin id, e.g. 'water' or 'abstract'"),
    name: Name.describe("Name of the skin (facilitator only)"),
    description: Text.default(""),
    mapIcons: z
      .enum(["themed", "plain"])
      .default("themed")
      .describe(
        "Pictures on the game screen: 'themed' (farm, tree, droplets, rain, sun and an icon per power) or 'plain' (letters and shapes only, for a skin without a theme)",
      ),
    powers: z
      .object(
        Object.fromEntries(
          P_LABELS.map((p) => [
            p,
            z.object({
              name: Name.describe("Name of the seat's role, e.g. 'Water board'"),
              action: Name.describe("What one use is called, e.g. 'Drain, wet or shelter a province'"),
              description: Text.describe("One or two sentences on what one use does"),
            }),
          ]),
        ) as Record<
          PLabel,
          z.ZodObject<{ name: typeof Name; action: typeof Name; description: z.ZodString }>
        >,
      )
      .describe("Name, action and description of each power (Pa–Pd)"),
    layers: z
      .object(
        Object.fromEntries(K_LABELS.map((k) => [k, z.object({ name: Name, description: Text })])) as Record<
          KLabel,
          z.ZodObject<{ name: typeof Name; description: z.ZodString }>
        >,
      )
      .describe("Name and description of each knowledge layer (Ka–Kd)"),
    land: names(LAND_USES, "Names of the land uses"),
    levels: names(LEVELS.map(String) as ["0", "1", "2", "3", "4", "5"], "Names of the water levels 0–5"),
    provinces: names(PROVINCES, "Names of the provinces"),
    rules: names(PROVINCE_RULES, "Names of the water board's rules (Drain, Wet, Shelter)"),
    ground: names(GROUND_TYPES, "Names of the ground types"),
    yield: names(YIELD_LEVELS, "Names of the crop yields 1–3 (the farm advisory's layer)"),
    bars: names(
      ["groundwater", "food", "nature", "health"] as const,
      "Names of the bars and of system health",
    ),
    terms: z
      .object({
        well: Name,
        wellSite: Name,
        protect: Name.describe("The nature fund's use, as a verb: 'protect'"),
        intensive: Name.describe("The farm advisory's use, as a verb: 'farm intensely'"),
        block: Name,
        water: Name,
        points: Name,
        lost: Name,
        untended: Name.describe("A province no use reaches this round, which dries out: 'untended'"),
        wetter: Name,
        drier: Name,
        collapse: Name,
      })
      .describe("Other words used on the screens"),
    stages: names(
      ["practice", "setup1", "setup2"] as const,
      "Names of the parts of the session (never the condition)",
    ),
  })
  .describe("Every name a player sees (no numbers, no rules)");
export type Skin = z.infer<typeof SkinSchema>;

/** One use in the skin's words: "Drain North-west", "Well at C3", "Protect block A1:B2", "Farm intensely block A1:B2". */
export function describeUse(skin: Skin, use: DeepReadonly<Use>): string {
  return roleOfUse(use).describe(skin, use);
}

/**
 * Fill a briefing text with the skin's names, the rules' numbers and the session's settings:
 * `{{skin.powers.Pa.name}}`, `{{numbers.collapseLine}}`, `{{config.game.roundsPerCondition}}`,
 * `{{config.defaultRound.quota.decide}}`, … Pure, so the hash of the composed text identifies
 * exactly what a participant read. Throws on a placeholder that names nothing, so a typo never
 * reaches a participant.
 */
export function composeBriefing(
  markdown: string,
  skin: Skin,
  numbers: object = LET_IN,
  config: object = {},
): string {
  const root: Record<string, unknown> = { skin, numbers, config };
  return markdown.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (whole, key: string) => {
    let v: unknown = root;
    for (const part of key.split("."))
      v = v && typeof v === "object" ? (v as Record<string, unknown>)[part] : undefined;
    if (typeof v === "string" || typeof v === "number") return String(v);
    throw new Error(`Briefing: '${whole}' names nothing in the skin or the rules' numbers`);
  });
}

/** A short skin for documentation examples and tests. The real skins are data: config/skins/<id>.json. */
export const EXAMPLE_SKIN: Skin = {
  id: "example",
  name: "Example",
  description: "",
  mapIcons: "themed",
  powers: {
    Pa: { name: "Water board", action: "Drain, wet or shelter a province", description: "…" },
    Pb: { name: "Water company", action: "Drill a well", description: "…" },
    Pc: { name: "Nature fund", action: "Protect a block", description: "…" },
    Pd: { name: "Farm advisory", action: "Farm a block intensely", description: "…" },
  },
  layers: {
    Ka: { name: "Ground types", description: "…" },
    Kb: { name: "Well sites", description: "…" },
    Kc: { name: "Habitat value", description: "…" },
    Kd: { name: "Crop yield", description: "…" },
  },
  land: { farm: "Farm", nature: "Nature" },
  levels: { "0": "Dried out", "1": "Parched", "2": "Dry", "3": "Moist", "4": "Wet", "5": "Flooded" },
  provinces: { NW: "North-west", NE: "North-east", SW: "South-west", SE: "South-east" },
  rules: { drain: "Drain", wet: "Wet", shelter: "Shelter" },
  ground: { peat: "Peat", clay: "Clay", sand: "Sand" },
  yield: { "1": "Low yield", "2": "Medium yield", "3": "High yield" },
  bars: { groundwater: "Groundwater", food: "Farms", nature: "Nature", health: "System health" },
  terms: {
    well: "well",
    wellSite: "well site",
    protect: "protect",
    intensive: "farm intensely",
    block: "block",
    water: "water",
    points: "points",
    lost: "lost",
    untended: "untended",
    wetter: "wetter",
    drier: "drier",
    collapse: "collapse line",
  },
  stages: { practice: "Practice", setup1: "Setup 1", setup2: "Setup 2" },
};
