import { z } from "zod";
import { K_LABELS, type KLabel, P_LABELS, type PLabel } from "../labels";
import { columnLetter, type Line, PROVINCES } from "./geometry";
import { ADVICE, GROUND_TYPES, LAND_USES, LET_IN, LEVELS, PROVINCE_RULES, TRUST_LEVELS } from "./model";
import type { Use } from "./uses";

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
              action: Name.describe("What one use is called, e.g. 'Set a province rule'"),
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
    levels: names(LEVELS.map(String) as ["1", "2", "3", "4", "5"], "Names of the water levels 1–5"),
    provinces: names(PROVINCES, "Names of the provinces"),
    rules: names(PROVINCE_RULES, "Names of the water board's rules"),
    advice: names(ADVICE, "Names of the farm advisory's advice"),
    ground: names(GROUND_TYPES, "Names of the ground types"),
    trust: names(TRUST_LEVELS, "Names of the trust levels"),
    bars: names(
      ["groundwater", "food", "nature", "health"] as const,
      "Names of the bars and of system health",
    ),
    terms: z
      .object({
        well: Name,
        wellSite: Name,
        buy: Name,
        parcel: Name,
        along: Name,
        row: Name,
        column: Name,
        water: Name,
        points: Name,
        lost: Name,
        bought: Name,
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

/** "row 3" / "column C" in the skin's words. */
export function lineName(skin: Skin, line: Line): string {
  return line.axis === "row"
    ? `${skin.terms.row} ${line.index + 1}`
    : `${skin.terms.column} ${columnLetter(line.index)}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One use in the skin's words: "Drain North-west", "Well at C3", "Buy C3 + C4", "Irrigate along row 3". */
export function describeUse(skin: Skin, use: Use): string {
  switch (use.power) {
    case "rule":
      return `${skin.rules[use.rule]} ${skin.provinces[use.province]}`;
    case "well":
      return `${cap(skin.terms.well)} at ${use.cell}`;
    case "parcel":
      return `${cap(skin.terms.buy)} ${use.cells[0]} + ${use.cells[1]}`;
    case "campaign":
      return `${skin.advice[use.advice]} ${skin.terms.along} ${lineName(skin, use.line)}`;
  }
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
    Pa: { name: "Water board", action: "Set a province rule", description: "…" },
    Pb: { name: "Water company", action: "Drill a well", description: "…" },
    Pc: { name: "Nature fund", action: "Buy a parcel", description: "…" },
    Pd: { name: "Farm advisory", action: "Run a campaign", description: "…" },
  },
  layers: {
    Ka: { name: "Ground types", description: "…" },
    Kb: { name: "Well sites", description: "…" },
    Kc: { name: "Habitat value", description: "…" },
    Kd: { name: "Trust", description: "…" },
  },
  land: { farm: "Farm", nature: "Nature" },
  levels: { "1": "Parched", "2": "Dry", "3": "Moist", "4": "Wet", "5": "Flooded" },
  provinces: { NW: "North-west", NE: "North-east", SW: "South-west", SE: "South-east" },
  rules: { drain: "Drain", hold: "Hold", letin: "Let in" },
  advice: { irrigate: "Irrigate", drain: "Drain ditches" },
  ground: { peat: "Peat", clay: "Clay", sand: "Sand" },
  trust: { low: "Low", medium: "Medium", high: "High" },
  bars: { groundwater: "Groundwater", food: "Farms", nature: "Nature", health: "System health" },
  terms: {
    well: "well",
    wellSite: "well site",
    buy: "buy",
    parcel: "parcel",
    along: "along",
    row: "row",
    column: "column",
    water: "water",
    points: "points",
    lost: "lost",
    bought: "bought",
    wetter: "wetter",
    drier: "drier",
    collapse: "collapse line",
  },
  stages: { practice: "Practice", setup1: "Setup 1", setup2: "Setup 2" },
};
