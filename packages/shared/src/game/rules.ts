import { type GameNumbers, LET_IN } from "./numbers";
import { RESOLUTION_STEPS, ROLE_LIST } from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * GAME RULES — the registry of rule sets a session can be played with.
 *
 * The rules themselves are pure code in this folder:
 *
 *   roles/       the four roles: each power and the knowledge layer that fits it,
 *                with its numbers, uses, resolution step and points (roles/index.ts)
 *   model.ts     the map model and the map's numbers
 *   numbers.ts   every number in one table (LET_IN)
 *   uses.ts      uses of any power (dispatched to its role)
 *   weather.ts   the random weather draw
 *   resolve.ts   how a round resolves: the guards, the steps in order, the drying of
 *                untended land, the bars, health, private points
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

const STEP_TEXT: Record<(typeof RESOLUTION_STEPS)[number], string> = {
  blocks: "protection and intensive farming (2 × 2 blocks)",
  provinces: "drain and wet (provinces)",
  wells: "wells",
  drying: "untended provinces dry out",
  loss: "cells at 0 die (points are counted just before, each power's from its own uses only)",
  weather: "the round's weather, if any (not on sheltered provinces)",
  recharge: "tended provinces no use lowered recharge their nature",
};

export const letInRules: GameRules = {
  id: "let-in",
  version: "15",
  name: "Water game, one-round uses",
  summary:
    "Four seats manage water on a shared 6 × 6 map of farms and nature. Every use acts only in the round it is used; the water levels and dead cells it leaves carry over. The water board drains, wets or shelters one province from the weather, the water company drills wells (on a well site a well pumps only its own cell), the nature fund protects any 2 × 2 block (+1, and no use may lower it) and the farm advisory farms any 2 × 2 block intensely (−1, and no use may raise it); on the same block the two cancel out. A province no use tends dries out; a province a use tends and no use lowers recharges its nature. Each round every seat plans and locks in its use, and all uses resolve at once, before the round's weather. System health is the lowest of three bars (groundwater, farms at a good level weighted by crop yield, nature alive weighted by habitat value); below the collapse line at the end of a setup, everyone loses.",
  numbers: n,
  params: {
    "water levels": "0 Dried out, 1 Parched … 5 Flooded",
    "every use":
      "acts in the round it is used and no other; only the water levels and the dead cells carry over",
    "dead cells":
      "any cell (farm or nature) at 0 once the round's uses and the drying have acted dies for good: it never counts as alive or doing well again",
    "good level: farm": `${n.good.farm.min}–${n.good.farm.max}`,
    "good level: nature": `${n.good.nature.min}–${n.good.nature.max}`,
    ...Object.assign({}, ...ROLE_LIST.map((r) => r.params(n))),
    blocking:
      "on the cells it covers, protection blocks every lowering by players' uses and intensive farming every raising; on one block the two cancel out; the drying and the weather are nobody's use and are not blocked",
    "untended land dries out": `every province no use tended this round (any power, any seat; a use tends a province when it reaches at least ${n.tendCells} of its cells, so a block in the centre of the map, with one cell in each of 4 provinces, tends none): ${n.drying} on all its cells, after the uses`,
    recharge: `every province a use tended this round (as above) and no player's use lowered (none of its cells went down by a use): +${n.recharge} on its live nature cells, after the weather; it pays no points`,
    weather: `in the rounds that have it: ${Math.round(n.weather.wetterShare * 100)} % of cells +${n.weather.step}, ${Math.round(n.weather.drierShare * 100)} % −${n.weather.step} (seeded per board and round); sheltered provinces are skipped`,
    "resolution order": RESOLUTION_STEPS.map((s) => STEP_TEXT[s]).join(" → "),
    bars: `groundwater = total water ÷ (cells × ${n.groundwaterFull}), at most 100 %; farms = crop yield of the farms at a good level ÷ crop yield of all farms (dead ones included; each farm counts its block's yield); nature = habitat value of the live nature ÷ habitat value of all nature (an empty total counts as 100 %)`,
    "system health": "the lowest bar",
    "collapse line": `${n.collapseLine} %, checked once at the end of each setup`,
    "private points per round": `each power scores only on what its own uses reached, on the map as only its own uses would leave it (the other powers' uses left out, so every province its uses do not tend dries), counted before the deaths, the weather and the recharge; ${ROLE_LIST.map((r) => `${r.name}: ${r.pointsText(n)}`).join("; ")}`,
  },
};

/* ─────────────────────────── Versions ─────────────────────────── */

/**
 * Rule set 15 weights the farms bar by crop yield and the nature bar by habitat value (BarWeights): true
 * for a session recorded with let-in 15 or later. A session recorded with an earlier version keeps bars
 * that count cells wherever bars are worked out again from a map (the round summary's "before", the
 * health now, the forecast), so its recorded rounds read as they were played. Unknown: the current rules.
 */
export function weightsBars(rules: { id: string; version: string } | null | undefined): boolean {
  if (!rules) return true;
  return rules.id !== letInRules.id || Number(rules.version) >= 15;
}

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
