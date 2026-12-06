import {
  describeUse,
  EXAMPLE_SKIN,
  type KLabel,
  type Level,
  type PLabel,
  type Province,
  type ProvinceRule,
  pOfPower,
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
export const stageName = (skin: Skin | null | undefined, s: StageId | null | undefined): string =>
  // both practices carry the skin's "practice" name: players never learn which setup a practice precedes
  s ? skinOr(skin).stages[s === "practice2" ? "practice" : s] : "";
export const textOfUse = (skin: Skin | null | undefined, use: Use): string => describeUse(skinOr(skin), use);

/** First letter of a land use's name in the skin (written in every cell: colour is never the only cue). */
export const landLetter = (skin: Skin | null | undefined, land: "farm" | "nature"): string =>
  skinOr(skin).land[land].charAt(0).toUpperCase();

/** The power a use belongs to. */
export const powerOfUse = (use: Use): PLabel => pOfPower(use.power);

/** "12.5" / "50" — a percentage with at most one decimal. */
export const pct = (v: number): string => String(Math.round(v * 10) / 10);
