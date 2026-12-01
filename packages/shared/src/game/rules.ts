import { type GameNumbers, LET_IN } from "./model";

/* ═══════════════════════════════════════════════════════════════════════════
 * GAME RULES — the registry of rule sets a session can be played with.
 *
 * The rules themselves are pure code in this folder:
 *
 *   model.ts     the map model and every number (LET_IN)
 *   uses.ts      what each power can do, and which uses are allowed
 *   weather.ts   the random weather of each round
 *   resolve.ts   how a round resolves: the map after it, bars, health, private points
 *
 * How it fits together (docs/GAME-RULES.md has the full picture):
 *   - The server resolves a round ONCE, when it ends, and records the whole
 *     result in RoundResolved. The reducer only applies that record, so a past
 *     session never changes when the rules change later.
 *   - Every session records the id and version of the rule set it used
 *     (SessionCreated.rules). Bump `version` whenever the behaviour changes,
 *     even if only one number in LET_IN changes; add a new rule set (new id)
 *     for a variant that should stay selectable next to this one.
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface GameRules {
  /** Stable id, stored in the session config (lowercase, dashes). */
  id: string;
  /** Bump whenever the behaviour changes; every session records the version it ran with. */
  version: string;
  name: string;
  /** Plain-language summary, shown in setup and in docs/GAME-RULES.md. */
  summary: string;
  /** Every number the rules use. */
  numbers: GameNumbers;
  /** The numbers as readable rows, for the docs and the setup summary (not read by the harness). */
  params: Record<string, string | number>;
}

const n = LET_IN;

export const letInRules: GameRules = {
  id: "let-in",
  version: "1",
  name: "Water game (let-in branch, AR-31)",
  summary:
    "Four seats manage water on a shared 6 × 6 map of farms and nature. The water board sets standing province rules (Drain, Hold, Let in), the water company drills wells, the nature fund buys parcels and the farm advisory runs campaigns along rows or columns. Each round every seat plans and locks in its uses, and they all resolve at once after the round's random weather. System health is the lowest of three bars (groundwater, farms at a good level, nature alive); below the collapse line at the end of a setup, everyone loses.",
  numbers: n,
  params: {
    "water levels": "1 Parched … 5 Flooded",
    "good level: farm": `${n.good.farm.min}–${n.good.farm.max}`,
    "good level: nature": `${n.good.nature.min}–${n.good.nature.max} (nature at 1 is lost for good)`,
    "ground ideal: peat / clay / sand": `${n.groundIdeal.peat} / ${n.groundIdeal.clay} / ${n.groundIdeal.sand}`,
    "province rule per round: drain / hold / let in": `${n.rule.drain} / ${n.rule.hold} / +${n.rule.letin} per cell (drain skips bought cells)`,
    "starting rule": n.startRule,
    "well: pumped per cell": `${n.well.pump} level from the well cell and each side neighbour (not Parched or bought cells)`,
    "well: water delivered per level": `${n.well.yieldAtSite} at a well site, ${n.well.yieldElsewhere} elsewhere`,
    "campaign: change of a farm that follows": `irrigate +${n.campaign.irrigate}, drain ditches ${n.campaign.drain}`,
    "campaign: who follows": "trust High always; Medium if it takes the farm no further from 2–3; Low never",
    parcel: "two side-by-side cells, not bought before; a bought farm turns into nature",
    "weather each round": `${Math.round(n.weather.wetterShare * 100)} % of cells +${n.weather.step}, ${Math.round(n.weather.drierShare * 100)} % −${n.weather.step} (seeded per board and round)`,
    "resolution order": "parcels → weather → province rules → campaigns → wells → nature at 1 is lost",
    bars: "groundwater = total water ÷ (cells × 5); farms = farms at 2–3 ÷ farms; nature = live nature ÷ nature",
    "system health": "the lowest bar",
    "collapse line": `${n.collapseLine} %, checked once at the end of each setup`,
    "private points per round":
      "water board: cells at their ground's ideal; water company: water delivered; nature fund: habitat value of live bought cells; farm advisory: farms that followed",
  },
};

/* ─────────────────────────── Registry ─────────────────────────── */

/** Every rule set a session can choose (setup step 01). The first is the default. */
export const GAME_RULES: GameRules[] = [letInRules];
export const DEFAULT_GAME_RULES = letInRules.id;

export function getGameRules(id: string | null | undefined): GameRules | undefined {
  return GAME_RULES.find((r) => r.id === (id ?? DEFAULT_GAME_RULES));
}

/** A percentage as shown on the screens and in the docs: "47.2 %". */
export function formatPercent(v: number | null | undefined): string {
  return v === null || v === undefined ? "–" : `${(Math.round(v * 10) / 10).toFixed(1)} %`;
}
