import {
  type ActionKind,
  type Advice,
  type Board,
  type CellForecast,
  cellAt,
  checkUse,
  forecastRound,
  type MapState,
  type PLabel,
  type PlayerView,
  POWER_OF,
  PROVINCES,
  type ProvinceRule,
  parseCell,
  provinceOf,
  type Use,
} from "@wkwa/shared";
import type { CellEffect } from "../../map/MapView";

/**
 * The tool in the player's hand: plan a use of their own power, or propose a use of the power their
 * layer fits; and that power's options, chosen before pointing at the board. Pointing at a cell
 * turns the tool into a use there (toolUseAt); a click places it.
 */
export interface Tool {
  kind: ActionKind;
  /** The water board: the rule to set. */
  rule: ProvinceRule;
  /** The farm advisory: along the row or the column of the cell, and the advice. */
  axis: "row" | "col";
  advice: Advice;
  /** The nature fund: the parcel goes across (the cell and the one right of it) or down. */
  parcel: "across" | "down";
}

export const NEW_TOOL: Tool = {
  kind: "decide",
  rule: "drain",
  axis: "row",
  advice: "irrigate",
  parcel: "across",
};

/** The power a tool uses: the player's own (plan), or the one their layer fits (propose). */
export function powerOfTool(view: PlayerView, kind: ActionKind): PLabel | null {
  return kind === "decide" ? view.me.power : (view.me.proposesFor?.power ?? null);
}

/** The use the tool makes at `cell` (a parcel at the right or bottom edge takes the cell before it). */
export function toolUseAt(board: Board, power: PLabel, tool: Tool, cell: string): Use | null {
  const c = parseCell(cell);
  if (!c) return null;
  switch (POWER_OF[power]) {
    case "rule":
      return { power: "rule", province: provinceOf(board, cell), rule: tool.rule };
    case "well":
      return { power: "well", cell };
    case "parcel": {
      const across = tool.parcel === "across";
      const last = across ? c.col === board.cols - 1 : c.row === board.rows - 1;
      const a = last ? (across ? cellAt(c.col - 1, c.row) : cellAt(c.col, c.row - 1)) : cell;
      const ac = parseCell(a)!;
      const b = across ? cellAt(ac.col + 1, ac.row) : cellAt(ac.col, ac.row + 1);
      return { power: "parcel", cells: [a, b] };
    }
    case "campaign":
      return {
        power: "campaign",
        line: { axis: tool.axis, index: tool.axis === "row" ? c.row : c.col },
        advice: tool.advice,
      };
  }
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
  const { cells, rules, weather, layer, board } = view.map;
  if (!cells || !rules) return null;
  return forecastRound({
    size: board,
    cells,
    rules,
    weather,
    mine: power ? { power, uses } : null,
    trust: layer?.layer === "trust" ? layer.trust : null,
  });
}

/**
 * What some uses do to the cells they reach by the end of the round: the forecast with them against
 * the forecast without them, so the weather and the standing rules cancel out.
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
    const delta = f.next - b.next;
    if (delta === 0 && !f.bought && !f.mineUncertain) continue;
    out[id] = { power, delta, bought: f.bought, uncertain: f.mineUncertain, preview };
  }
  return out;
}
