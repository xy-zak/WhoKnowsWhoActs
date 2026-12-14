import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import type { GameBoard, KnownBoard } from "./boardFile";
import { cellsOf, provinceOf } from "./geometry";
import { BAR_IDS, type Bars, type CellState, isGood, type Level, type MapState, round3 } from "./model";
import { type GameNumbers, LET_IN } from "./numbers";
import { barsOf, type DecidedUse, guardsOf, healthOf, resolveRound } from "./resolve";
import { type LayerView, roleOfLayer, type Use } from "./roles";
import { cellsOfUse } from "./uses";
import { NO_WEATHER, type Weather } from "./weather";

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
 * map, this round's weather, the viewer's own plan and the viewer's OWN
 * knowledge layer (requirement K7). Since rule set 15 a layer also says where
 * its power helps or harms the shared land, so the forecast depends on it:
 *
 *   - well sites (Kb): a well on a site pumps only its own cell. A viewer who
 *     holds Kb sees the true footprint; anyone else sees every well pump its
 *     cell and its side neighbours (the honest forecast without the layer:
 *     the board holds no sites), so a pointer never gives a site away.
 *   - crop yield (Kd) and habitat value (Kc) weigh the farms and the nature
 *     bar. The forecast weighs only by the layer the viewer holds, every cell
 *     1 in the other bar, and is shown as a CHANGE (forecastBars): the bars
 *     after the round less the bars now, both with those weights, added to
 *     the real bars now that the server sends (public numbers).
 * ═══════════════════════════════════════════════════════════════════════════ */

/** One cell's forecast: each known term of the sum, and the level they lead to. */
export interface CellForecast {
  now: Level;
  /** Change from the viewer's own uses (protection, intensive farming, Drain or Wet, wells), after the guards. */
  mine: number;
  /** Change from the other players' uses given in `others` (0 when none are given). */
  others: number;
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
  /**
   * Other players' uses the viewer has been told of (a plan announced or proposed at the table), resolved
   * with the viewer's own: provinces they reach do not dry. Left out, the others are unknown, as on the
   * game screen today. They are public plans, so they reveal no layer.
   */
  others?: readonly { power: PLabel; uses: readonly Use[] }[] | null;
  numbers?: GameNumbers;
  /**
   * The viewer's OWN knowledge layer (the only one a browser has): it fills its board fields, so a well
   * on a site the viewer knows pumps only its cell and the bar its layer weighs is weighted. Left out,
   * the forecast knows no layer.
   */
  layer?: DeepReadonly<LayerView> | null;
  /**
   * The real bars now, from the server (public). Given, forecastBars returns them moved by the
   * forecast's change; left out, the forecast's own bars.
   */
  now?: Readonly<Bars> | null;
  /** The session's rule set weighs the bars (rule set 15, weightsBars); default true. */
  weighted?: boolean;
}

/** The board fields a layer view fills (its role's `layer.toBoard`); none without a layer. */
export function knownOfLayer(layer: DeepReadonly<LayerView> | null | undefined): KnownBoard {
  return layer ? roleOfLayer(layer.k).layer.toBoard(layer as never) : {};
}

/**
 * Run the real resolution on the public map with only the viewer's own uses. The board holds no layer
 * but the viewer's own (`input.layer`): the points, a well's reach and the weights of the bars read it.
 * Shared by the cell forecast, the bars and the value of a use.
 */
export function runForecast(input: ForecastInput) {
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
    ...knownOfLayer(input.layer),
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
  // the others' uses get positive seqs after the viewer's (seats 2.., as only order matters here)
  const others: DecidedUse[] = (input.others ?? []).flatMap((o, k) =>
    o.uses.map((use, i) => ({ seat: k + 2, seq: 100 * (k + 1) + i, slot: i + 1, p: o.power, use })),
  );
  // the bars weigh only by the layer the board holds: the viewer's own
  const res = resolveRound(
    {
      board,
      map,
      weather: input.weather ?? NO_WEATHER,
      uses: [...uses, ...others],
      weighted: input.weighted,
    },
    numbers,
  );
  return { ids, numbers, uses, res, board };
}

/**
 * The three bars and system health after this round, from the viewer's own uses and the weather
 * forecast alone (the others unknown, so the provinces the viewer does not reach dry out), measured
 * after the weather like the tiles' "next" and the round summary's "after". With `input.now` (the real
 * bars, from the server) it is a CHANGE: the forecast's bars after the round less its bars now, both
 * weighed only by what the viewer knows, added to the real bars (kept within 0–100). So a viewer who
 * does not hold a layer that weighs a bar sees the real bar, moved by an unweighted estimate.
 */
export function forecastBars(input: ForecastInput): { bars: Bars; health: number } {
  const { res, numbers, board } = runForecast(input);
  if (!input.now) return { bars: res.bars, health: res.health };
  const from = barsOf({ cells: input.cells }, numbers, input.weighted === false ? null : board);
  const real = input.now;
  const bars = Object.fromEntries(
    BAR_IDS.map((b) => [b, Math.min(100, Math.max(0, real[b] + res.bars[b] - from[b]))]),
  ) as unknown as Bars;
  return { bars, health: healthOf(bars) };
}

/** Forecast every cell of the map for the start of the next round (see the header). */
export function forecastRound(input: ForecastInput): Record<string, CellForecast> {
  const { size, cells: now } = input;
  const { ids, numbers, uses, res, board } = runForecast(input);
  // the cells the viewer's uses reach, as far as the viewer knows (a well on a site only if they hold Kb)
  const touched = new Set(uses.flatMap((u) => cellsOfUse(size, u.use, board)));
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
      others: 0,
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
    else if (c.seqs.length && c.seqs.every((q) => q > 0)) f.others += d;
    else f.mine += d;
  }
  for (const f of Object.values(out)) {
    f.mine = round3(f.mine);
    f.others = round3(f.others);
  }
  return out;
}
