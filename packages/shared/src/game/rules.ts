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
 *   weather.ts   the random weather of each round
 *   resolve.ts   how a round resolves: the steps in order, the bars, health, private points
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
  parcels: "parcels",
  rules: "province rules",
  crops: "crops",
  wells: "wells",
  loss: "cells at 0 die (points are counted here)",
  weather: "the weather forecast this round (none after a setup's last round)",
};

export const letInRules: GameRules = {
  id: "let-in",
  version: "4",
  name: "Water game (let-in branch, crop advice AR-47, dead cells AR-57, wider good levels AR-66)",
  summary:
    "Four seats manage water on a shared 6 × 6 map of farms and nature. The water board sets standing province rules (Drain, Hold, Let in), the water company drills wells, the nature fund buys parcels and the farm advisory advises a wet or dry crop for a 2 × 2 block of farms. Each round every seat plans and locks in its uses, and they all resolve at once after the round's random weather. System health is the lowest of three bars (groundwater, farms at a good level, nature alive); below the collapse line at the end of a setup, everyone loses.",
  numbers: n,
  params: {
    "water levels": "0 Dried out, 1 Parched … 5 Flooded",
    "dead cells":
      "any cell (farm or nature) at 0 once the round's uses have acted dies for good: it never counts as alive or doing well again, and cannot be bought or advised",
    "good level: farm": `${n.good.farm.min}–${n.good.farm.max} (or its crop's, for the round it is advised)`,
    "good level: nature": `${n.good.nature.min}–${n.good.nature.max}`,
    ...Object.assign({}, ...ROLE_LIST.map((r) => r.params(n))),
    "weather each round": `${Math.round(n.weather.wetterShare * 100)} % of cells +${n.weather.step}, ${Math.round(n.weather.drierShare * 100)} % −${n.weather.step} (seeded per board and round)`,
    "resolution order": RESOLUTION_STEPS.map((s) => STEP_TEXT[s]).join(" → "),
    bars: "groundwater = total water ÷ (cells × 5); farms = farms at a good level ÷ farms; nature = live nature ÷ nature",
    "system health": "the lowest bar",
    "collapse line": `${n.collapseLine} %, checked once at the end of each setup`,
    "private points per round": ROLE_LIST.map((r) => `${r.name}: ${r.pointsText}`).join("; "),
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
