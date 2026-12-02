import {
  type ActionKind,
  type Board,
  type CellForecast,
  checkUse,
  defaultOptions,
  forecastRound,
  type MapState,
  type PLabel,
  type PlayerView,
  PROVINCES,
  ROLE_LIST,
  roleOf,
  type Use,
} from "@wkwa/shared";
import type { CellEffect } from "../../map/MapView";

/**
 * The tool in the player's hand: plan a use of their own power, or propose a use of the power their
 * layer fits; and that power's options (each role's `options`, packages/shared/src/game/roles/),
 * chosen before pointing at the board. Pointing at a cell turns the tool into a use there
 * (toolUseAt); a click places it.
 */
export interface Tool {
  kind: ActionKind;
  /** Every role's options, by key (rule, parcel, crop …): each role reads its own. */
  options: Readonly<Record<string, string>>;
}

export const NEW_TOOL: Tool = {
  kind: "decide",
  options: Object.assign({}, ...ROLE_LIST.map((r) => defaultOptions(r))),
};

/** The power a tool uses: the player's own (plan), or the one their layer fits (propose). */
export function powerOfTool(view: PlayerView, kind: ActionKind): PLabel | null {
  return kind === "decide" ? view.me.power : (view.me.proposesFor?.power ?? null);
}

/** The use the tool makes at `cell` with the power's options (its role's `useAt`). */
export function toolUseAt(board: Board, power: PLabel, tool: Tool, cell: string): Use | null {
  return roleOf(power).useAt(board, cell, tool.options);
}

/** The public map as the rules' checks take it. */
export function mapOf(view: PlayerView): MapState | null {
  if (!view.map.cells || !view.map.rules) return null;
  const rules = {} as MapState["rules"];
  for (const p of PROVINCES) rules[p] = { rule: view.map.rules[p], seq: null, seat: null };
  return { cells: view.map.cells, rules };
}

/** Why a use cannot be placed now (null: it can). Planning fills the next empty slot. */
export function problemOf(view: PlayerView, kind: ActionKind, power: PLabel, use: Use): string | null {
  if (kind === "decide" && !view.me.plan.includes(null))
    return `Both uses are planned: clear one (✕) to place another`;
  const others = kind === "decide" ? view.me.plan : [];
  return checkUse(view.map.board, mapOf(view), power, use, others);
}

/** The forecast of every cell with these uses of `power` (no uses: the weather and the standing rules alone). */
export function forecastWith(
  view: PlayerView,
  power: PLabel | null,
  uses: readonly Use[],
): Record<string, CellForecast> | null {
  const { cells, rules, weather, board } = view.map;
  if (!cells || !rules) return null;
  return forecastRound({ size: board, cells, rules, weather, mine: power ? { power, uses } : null });
}

/**
 * What some uses do to the cells they reach this round: the forecast with them against the forecast
 * without them, once the uses have acted (before the weather), so the standing rules cancel out. A crop changes no
 * water: its effect is whether the farm does well on it.
 */
export function effectsOf(
  power: PLabel,
  cells: Iterable<string>,
  without: Readonly<Record<string, CellForecast>>,
  withUses: Readonly<Record<string, CellForecast>>,
  preview: boolean,
): Record<string, CellEffect> {
  const out: Record<string, CellEffect> = {};
  for (const id of cells) {
    const f = withUses[id];
    const b = without[id];
    if (!f || !b) continue;
    // the uses' own effect, before the weather acts (it is the same with them or without)
    const delta = f.acted - b.acted;
    const crop = f.crop !== b.crop ? f.crop : null;
    if (delta === 0 && !f.bought && !crop) continue;
    out[id] = { power, delta, bought: f.bought, crop, good: f.good, preview };
  }
  return out;
}
