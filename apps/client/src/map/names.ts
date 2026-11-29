import {
  type Advice,
  describeUse,
  EXAMPLE_SKIN,
  type GroundType,
  type KLabel,
  type Level,
  lineName,
  type PLabel,
  POWER_OF,
  type Province,
  type ProvinceRule,
  type Skin,
  type StageId,
  type Use,
} from "@wkwa/shared";

/* Every name on a game screen comes from the session's skin (config/skins/<id>.json), never from
 * the code, so the themed and the abstract version show the same game (requirements T1–T5). */

/** The session's skin, or a neutral fallback before the session has one. */
export const skinOr = (skin: Skin | null | undefined): Skin => skin ?? EXAMPLE_SKIN;

export const powerName = (skin: Skin | null | undefined, p: PLabel | null | undefined): string =>
  p ? skinOr(skin).powers[p].name : "–";
export const powerAction = (skin: Skin | null | undefined, p: PLabel): string =>
  skinOr(skin).powers[p].action;
export const layerName = (skin: Skin | null | undefined, k: KLabel | null | undefined): string =>
  k ? skinOr(skin).layers[k].name : "–";
export const levelName = (skin: Skin | null | undefined, level: Level | number): string =>
  skinOr(skin).levels[String(level) as "1"] ?? String(level);
export const provinceName = (skin: Skin | null | undefined, p: Province): string => skinOr(skin).provinces[p];
export const ruleName = (skin: Skin | null | undefined, r: ProvinceRule): string => skinOr(skin).rules[r];
export const adviceName = (skin: Skin | null | undefined, a: Advice): string => skinOr(skin).advice[a];
export const stageName = (skin: Skin | null | undefined, s: StageId | null | undefined): string =>
  s ? skinOr(skin).stages[s] : "";
export const textOfUse = (skin: Skin | null | undefined, use: Use): string => describeUse(skinOr(skin), use);
export const lineText = (skin: Skin | null | undefined, line: Parameters<typeof lineName>[1]): string =>
  lineName(skinOr(skin), line);

/** First letter of a land use's name in the skin (written in every cell: colour is never the only cue). */
export const landLetter = (skin: Skin | null | undefined, land: "farm" | "nature"): string =>
  skinOr(skin).land[land].charAt(0).toUpperCase();

/**
 * Letter of a ground type on the map: the first letter of the last word of its name in the skin,
 * so "Peat" gives P and "Type P" gives P (the letters stay distinct in both skins).
 */
export const groundLetter = (skin: Skin | null | undefined, ground: GroundType): string =>
  (skinOr(skin).ground[ground].trim().split(/\s+/).pop() ?? "").charAt(0).toUpperCase();

/** Glyph of a province rule on the map: ▼ drain, ■ hold, ▲ let in. */
export const RULE_GLYPH: Record<ProvinceRule, string> = { drain: "▼", hold: "■", letin: "▲" };

/** The power a use belongs to. */
export const powerOfUse = (use: Use): PLabel =>
  (Object.entries(POWER_OF).find(([, id]) => id === use.power)?.[0] ?? "Pa") as PLabel;

/** "12.5" / "50" — a percentage with at most one decimal. */
export const pct = (v: number): string => String(Math.round(v * 10) / 10);
