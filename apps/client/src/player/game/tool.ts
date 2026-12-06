import {
  type ActionKind,
  type Bars,
  type Board,
  type CellForecast,
  type CellState,
  cellsOf,
  cellsOfUse,
  checkUse,
  defaultOptions,
  type ForecastInput,
  forecastBars,
  forecastRound,
  hasWeather,
  type MapState,
  type PLabel,
  type PlayerView,
  ROLE_LIST,
  type RoundInfo,
  roleOf,
  type Use,
  valueOfUse,
} from "@wkwa/shared";
import type { CellEffect } from "../../map/MapView";
import { chipMark } from "../../map/roleLook";

/**
 * The tool in the player's hand: the options of the power it uses (each role's `options`,
 * packages/shared/src/game/roles/), chosen before pointing at the board. The part of the round decides
 * the power (partOf, kindOf): in Part A a proposal of the power the player's knowledge fits, in Part B
 * a use of their own. Pointing at a cell turns the tool into a use there (toolUseAt); a click places it.
 */
export interface Tool {
  /** Every role's options, by key (the water board's rule …): each role reads its own. */
  options: Readonly<Record<string, string>>;
}

export const NEW_TOOL: Tool = {
  options: Object.assign({}, ...ROLE_LIST.map((r) => defaultOptions(r))),
};

/**
 * The part of the round: "propose" (Part A, separated rounds only), "act" (Part B, or the whole of an
 * aligned round), null outside an active round.
 */
export function partOf(view: PlayerView): "propose" | "act" | null {
  return view.phase === "round_active" ? (view.roundPart ?? "act") : null;
}

/** What a click on the board does in this part: propose in Part A, plan (decide) otherwise. */
export function kindOf(view: PlayerView): ActionKind {
  return partOf(view) === "propose" ? "propose" : "decide";
}

/**
 * Whether the player's rounds have a Part A: their knowledge fits another seat's power (separated),
 * so they must tell it. In an aligned round it fits their own power and the round is only Part B.
 */
export function hasProposePart(view: PlayerView): boolean {
  const fits = view.me.proposesFor;
  return view.roundPart === "propose" || (fits !== null && fits.power !== view.me.power);
}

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
  return view.map.cells ? { cells: view.map.cells } : null;
}

/** "Your use is planned" / "All 2 uses are planned": every slot is full. */
export function fullText(view: PlayerView): string {
  const n = view.me.plan.length;
  return n === 1 ? "Your use is planned" : `All ${n} uses are planned`;
}

/**
 * What the player knows of this round for the checks: whether it has weather (setup rounds 2 and 4;
 * a Shelter needs some). Everyone knows which rounds have weather; only the forecast's holder knows
 * where it hits, so the others get a stand-in forecast that only says "some".
 */
export function roundInfoOf(view: PlayerView): RoundInfo | undefined {
  const st = view.stage;
  if (!st) return undefined;
  if (!hasWeather(st.stage, st.round)) return { weather: null };
  return { weather: view.map.weather ?? { wetter: ["?"], drier: [] } };
}

/** Why a use cannot be placed now (null: it can). Planning fills the next empty slot. */
export function problemOf(view: PlayerView, kind: ActionKind, power: PLabel, use: Use): string | null {
  if (kind === "decide" && !view.me.plan.includes(null))
    return `${fullText(view)}: clear ${view.me.plan.length === 1 ? "it" : "one"} (✕) to place another`;
  const others = kind === "decide" ? view.me.plan : [];
  return checkUse(view.map.board, mapOf(view), power, use, others, roundInfoOf(view));
}

/**
 * Why an option's value cannot be used this round whatever the cell (null: it can): its role's own
 * check on a use made with it, with nothing else planned (a Shelter in a round without weather).
 */
export function optionProblem(
  view: PlayerView,
  power: PLabel,
  key: string,
  value: string,
  tool: Tool,
): string | null {
  const board = view.map.board;
  const cell = cellsOf(board)[0];
  const use = cell
    ? toolUseAt(board, power, { ...tool, options: { ...tool.options, [key]: value } }, cell)
    : null;
  return use ? checkUse(board, mapOf(view), power, use, [], roundInfoOf(view)) : null;
}

/** The tool with every option of `power` usable this round: a value that is not (a Shelter once the weather is over) gives way to the first that is. */
export function toolForRound(view: PlayerView, power: PLabel | null, tool: Tool): Tool {
  if (!power) return tool;
  let options = tool.options;
  for (const o of roleOf(power).options) {
    const v = options[o.key] ?? o.values[0] ?? "";
    if (!optionProblem(view, power, o.key, v, tool)) continue;
    const ok = o.values.find((x) => !optionProblem(view, power, o.key, x, tool));
    if (ok) options = { ...options, [o.key]: ok };
  }
  return options === tool.options ? tool : { ...tool, options };
}

/** What the forecast takes from the player's view: the public map and this round's weather, with these uses of `power`. */
function forecastInputOf(view: PlayerView, power: PLabel | null, uses: readonly Use[]): ForecastInput | null {
  const { cells, weather, board } = view.map;
  if (!cells) return null;
  return { size: board, cells, weather, mine: power ? { power, uses } : null };
}

/** The forecast of every cell with these uses of `power` (no uses: the drying and the weather alone). */
export function forecastWith(
  view: PlayerView,
  power: PLabel | null,
  uses: readonly Use[],
): Record<string, CellForecast> | null {
  const input = forecastInputOf(view, power, uses);
  return input ? forecastRound(input) : null;
}

/** The three bars and health after the round with these uses of `power` (AR-74); null when the map is not known. */
export function barsWith(
  view: PlayerView,
  power: PLabel | null,
  uses: readonly Use[],
): { bars: Bars; health: number } | null {
  const input = forecastInputOf(view, power, uses);
  return input ? forecastBars(input) : null;
}

/**
 * What `use` is worth to the player, in points of its power, from their own layer (AR-75): null unless
 * the layer fits the use's power. `alongside` are the player's planned uses (of their own power).
 * Computed here and never sent, so a proposal does not carry the layer to the others.
 */
export function valueWith(view: PlayerView, use: Use, alongside: readonly Use[]): number | null {
  const layer = view.map.layer;
  const input = forecastInputOf(view, null, []);
  if (!layer || !input) return null;
  return valueOfUse(input, layer, use, alongside);
}

/**
 * What some uses do to the cells they reach this round: the forecast with them against the forecast
 * without them, once the uses have acted (before the weather). A use that changes no water still
 * shows where it shields a cell (a Shelter, a block whose change is cancelled). Each cell carries the
 * mark of the use that reaches it (its chip's: a rule's ▼ ▲, a Shelter's umbrella).
 */
export function effectsOf(
  board: Board,
  power: PLabel,
  uses: readonly Use[],
  cells: Readonly<Record<string, CellState>> | null,
  without: Readonly<Record<string, CellForecast>>,
  withUses: Readonly<Record<string, CellForecast>>,
  preview: boolean,
): Record<string, CellEffect> {
  const out: Record<string, CellEffect> = {};
  for (const use of uses)
    for (const id of cellsOfUse(board, use, cells)) {
      const f = withUses[id];
      const b = without[id];
      if (!f || !b || out[id]) continue;
      const delta = f.acted - b.acted;
      const shields =
        f.protected !== b.protected || f.intensive !== b.intensive || f.sheltered !== b.sheltered;
      if (delta === 0 && !shields) continue;
      out[id] = { power, delta, mark: chipMark(use, id), preview };
    }
  return out;
}
