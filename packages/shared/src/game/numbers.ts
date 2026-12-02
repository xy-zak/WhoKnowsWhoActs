import { MAP_NUMBERS } from "./model";
import { FARM_ADVISORY_NUMBERS } from "./roles/farmAdvisory";
import { WATER_BOARD_NUMBERS } from "./roles/waterBoard";
import { WATER_COMPANY_NUMBERS } from "./roles/waterCompany";

/* ═══════════════════════════════════════════════════════════════════════════
 * LET_IN — every number of the game in one table: the map's (model.ts) and
 * each role's own (roles/; the nature fund has none). Change a number where
 * it is defined, then bump the rule set's version in rules.ts. Briefings read
 * them by key ({{numbers.collapseLine}}, {{numbers.good.farm.min}}, …).
 * ═══════════════════════════════════════════════════════════════════════════ */

export const LET_IN = {
  ...MAP_NUMBERS,
  ...WATER_BOARD_NUMBERS,
  ...WATER_COMPANY_NUMBERS,
  ...FARM_ADVISORY_NUMBERS,
} as const;
export type GameNumbers = typeof LET_IN;
