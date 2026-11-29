import { z } from "zod";
import { K_LABELS, type KLabel, P_LABELS, type PLabel } from "../labels";
import { columnLetter, type Line, PROVINCES } from "./geometry";
import { ADVICE, GROUND_TYPES, LAND_USES, LEVELS, PROVINCE_RULES, TRUST_LEVELS } from "./model";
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
