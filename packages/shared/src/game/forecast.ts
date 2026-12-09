import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { GameBoard } from "./boardFile";
import { cellsOf, provinceOf } from "./geometry";
import type { Bars, CellState, Level, MapState } from "./model";
import { type GameNumbers, LET_IN } from "./numbers";
import { type DecidedUse, guardsOf, isGood, resolveRound } from "./resolve";
import type { Use } from "./roles";
import { cellsOfUse } from "./uses";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * FORECAST — what a player can work out about next round from what they see:
 *
 *   level now + their own planned uses
 *   ± what the other three players do (unknown until the round resolves)
 *   − the drying of every province no use reaches (with only their own uses
 *     known, every province they do not reach shows as drying: it dries
 *     unless someone else acts there)
 *   → dies if at 0 → + the weather forecast (it opens the next round), except
 *     where their own Shelter keeps it off
 *   → + the recharge of live nature in a province their own use tends and
 *     lowers nothing in (rule set 10; another player's lowering use there
 *     would still stop it)
 *
 * It runs the real resolution (resolve.ts) on the public map with only the
 * viewer's own uses, so clamping (0–5), the guards and the order of the steps
 * are exactly the server's. It reads nothing a player may not see: the public
 * map, this round's weather and the viewer's own plan. No knowledge layer
 * changes what a use does (each only sets what it is worth to its owner), so
 * the forecast is the same for every viewer.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** One cell's forecast: each known term of the sum, and the level they lead to. */
export interface CellForecast {
  now: Level;
  /** Change from the viewer's own uses (protection, intensive farming, Drain or Wet, wells), after the guards. */
  mine: number;
  /** Change from the drying: the cell's province is reached by none of the known uses (0 or −1). */
  dry: number;
  /** Change from the weather forecast, after the uses (after clamping to 0–5; 0 on a sheltered cell). */
  weather: number;
  /**
   * Change from the recharge, which acts last (rule set 10): +1 on live nature in a province the known
   * uses tend without lowering any of its cells; 0 elsewhere.
   */
  recharge: number;
  /** The viewer's own plan reaches this cell (even when it changes nothing). */
  touched: boolean;
  /**
   * The cell's province is reached by none of the known uses, so it dries out unless someone acts
   * there (any use, any seat, on any cell of the province).
   */
  untended: boolean;
  /** The viewer's own plan protects the cell this round: no player's use may lower it. */
  protected: boolean;
  /** The viewer's own plan farms the cell intensely this round: no player's use may raise it. */
  intensive: boolean;
  /** The viewer's own Shelter keeps the weather off the cell at the end of this round. */
  sheltered: boolean;
  /** The level once the known uses and the drying have acted, before the weather and the recharge: it decides death and the points. */
  acted: Level;
  /** The level after the known terms, the weather and the recharge, before anything the other players do. */
  next: Level;
  /** The cell would be at 0 once the uses have acted, so it dies (farm or nature), from the known terms alone. */
  lost: boolean;
  /** The cell would be alive and at a good level once the uses have acted, before the weather. */
  good: boolean;
}

export interface ForecastInput {
  size: Board;
  cells: Readonly<Record<string, CellState>>;
  weather: Readonly<Weather> | null;
  /** The viewer's own planned uses (with their power), or none. */
  mine?: { power: PLabel; uses: readonly Use[] } | null;
  numbers?: GameNumbers;
}

/**
 * Run the real resolution on the public map with only the viewer's own uses. `layer` fills the board
 * fields of a knowledge layer (roles' `layer.toBoard`), which only the points depend on; without it
 * the board holds none. Shared by the cell forecast, the bars and the value of a use.
 */
export function runForecast(input: ForecastInput, layer: Partial<GameBoard> = {}) {
  const { size, cells: now } = input;
  const numbers = input.numbers ?? LET_IN;
  const ids = cellsOf(size).filter((id) => now[id]);

  const board: GameBoard = {
    id: "forecast",
    title: "",
    version: "",
    description: "",
    size,
    cells: ids,
    land: Object.fromEntries(ids.map((id) => [id, now[id]!.land])),
    water: Object.fromEntries(ids.map((id) => [id, now[id]!.water])),
    ground: {},
    habitat: {},
    yields: {},
    wellSites: [],
    weatherSeed: "",
    ...layer,
  };
  const map: MapState = { cells: Object.fromEntries(ids.map((id) => [id, { ...now[id]! }])) };
  // the viewer's uses get negative seqs, so their changes are told apart
  const mine = input.mine;
  const uses: DecidedUse[] = (mine?.uses ?? []).map((use, i) => ({
    seat: 1,
    seq: -(i + 1),
    slot: i + 1,
    p: mine!.power,
    use,
  }));
  const res = resolveRound(
    { board, map, weather: input.weather ?? { wetter: [], drier: [] }, uses },
    numbers,
  );
  return { ids, numbers, uses, res, board };
}

/**
 * The three bars and system health after this round, from the viewer's own uses and the weather
 * forecast alone (the others unknown, so the provinces the viewer does not reach dry out): the
 * resolution's own bars, so measured after the weather like the tiles' "next" and the round
 * summary's "after".
 */
export function forecastBars(input: ForecastInput): { bars: Bars; health: number } {
  const { res } = runForecast(input);
  return { bars: res.bars, health: res.health };
}

/** Forecast every cell of the map for the start of the next round (see the header). */
export function forecastRound(input: ForecastInput): Record<string, CellForecast> {
  const { size, cells: now } = input;
  const { ids, numbers, uses, res } = runForecast(input);
  const touched = new Set(uses.flatMap((u) => cellsOfUse(size, u.use, now)));
  const guards = guardsOf(
    size,
    uses.map((u) => u.use),
  );
  const untended = new Set(res.untended ?? []);

  // the level each cell had before the weather and the recharge acted (the resolution's last two steps)
  const beforeWeather = new Map<string, Level>();
  for (const c of res.changes)
    if (c.field === "water" && (c.step === "weather" || c.step === "recharge") && !beforeWeather.has(c.cell))
      beforeWeather.set(c.cell, c.from);
  const out: Record<string, CellForecast> = {};
  for (const id of ids) {
    const acted = beforeWeather.get(id) ?? res.map.cells[id]!.water;
    out[id] = {
      now: now[id]!.water,
      mine: 0,
      dry: 0,
      weather: 0,
      recharge: 0,
      touched: touched.has(id),
      untended: untended.has(provinceOf(size, id)),
      protected: guards.noLower.has(id),
      intensive: guards.noRaise.has(id),
      sheltered: guards.noWeather.has(id),
      acted,
      next: res.map.cells[id]!.water,
      lost: !now[id]!.lost && res.map.cells[id]!.lost,
      good: isGood({ ...res.map.cells[id]!, water: acted }, numbers),
    };
  }
  for (const c of res.changes) {
    const f = out[c.cell];
    if (!f || c.field !== "water") continue;
    const d = c.to - c.from;
    if (c.step === "weather") f.weather += d;
    else if (c.step === "recharge") f.recharge += d;
    else if (c.step === "drying") f.dry += d;
    else f.mine += d;
  }
  for (const f of Object.values(out)) f.mine = Math.round(f.mine * 1000) / 1000;
  return out;
}
