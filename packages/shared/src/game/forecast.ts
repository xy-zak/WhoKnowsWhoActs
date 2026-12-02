import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { GameBoard } from "./boardFile";
import { cellsOf, PROVINCES, type Province, provinceOf } from "./geometry";
import type { CellState, Level, MapState } from "./model";
import { type GameNumbers, LET_IN } from "./numbers";
import { type DecidedUse, isGood, resolveRound } from "./resolve";
import type { Crop, ProvinceRule, Use } from "./roles";
import { cellsOfUse } from "./uses";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * FORECAST — what a player can work out about next round from what they see:
 *
 *   level now + the province's standing rule + their own planned uses
 *   ± what the other three players do (unknown until the round resolves)
 *   → dies if at 0 → + the weather forecast (it opens the next round)
 *
 * It runs the real resolution (resolve.ts) on the public map with only the
 * viewer's own uses, so clamping (0–5) and the order of the steps are exactly
 * the server's. It reads nothing a player may not see: the public map, this
 * round's weather and the viewer's own plan. No knowledge layer changes what
 * a use does (each only sets what it is worth to its owner), so the forecast
 * is the same for every viewer.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** One cell's forecast: each known term of the sum, and the level they lead to. */
export interface CellForecast {
  now: Level;
  /** Change from the weather forecast, which acts last (after clamping to 0–5). */
  weather: number;
  /** Change from the province's rule (standing, or the viewer's own new rule). */
  rule: number;
  /** The rule acting here is a new rule in the viewer's own plan (the water board). */
  ruleMine: boolean;
  /** Change from the viewer's own wells. */
  mine: number;
  /** The crop the farm is on at the end of the round (null: the usual crop). */
  crop: Crop | null;
  /** The viewer's own parcel buys this cell. */
  bought: boolean;
  /** The viewer's own plan reaches this cell (even when it changes nothing). */
  touched: boolean;
  /** The level once the known uses have acted, before the weather: it decides death and the points. */
  acted: Level;
  /** The level after the known terms and the weather, before anything the other players do. */
  next: Level;
  /** The cell would be at 0 once the uses have acted, so it dies (farm or nature), from the known terms alone. */
  lost: boolean;
  /** The cell would be alive and at a good level once the uses have acted, before the weather (a farm: for its crop). */
  good: boolean;
}

export interface ForecastInput {
  size: Board;
  cells: Readonly<Record<string, CellState>>;
  rules: Readonly<Record<Province, ProvinceRule>>;
  weather: Readonly<Weather> | null;
  /** The viewer's own planned uses (with their power), or none. */
  mine?: { power: PLabel; uses: readonly Use[] } | null;
  numbers?: GameNumbers;
}

/** Forecast every cell of the map for the start of the next round (see the header). */
export function forecastRound(input: ForecastInput): Record<string, CellForecast> {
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
    startRules: { ...input.rules },
  };
  const map: MapState = {
    cells: Object.fromEntries(ids.map((id) => [id, { ...now[id]! }])),
    rules: Object.fromEntries(
      PROVINCES.map((p) => [p, { rule: input.rules[p], seq: null, seat: null }]),
    ) as MapState["rules"],
  };
  // the viewer's uses get negative seqs, so their changes are told apart from the standing rules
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
  const touched = new Set(uses.flatMap((u) => cellsOfUse(size, u.use, now)));

  // the level each cell had before the weather acted (the weather is the resolution's last step)
  const beforeWeather = new Map<string, Level>();
  for (const c of res.changes)
    if (c.field === "water" && c.step === "weather") beforeWeather.set(c.cell, c.from);
  const out: Record<string, CellForecast> = {};
  for (const id of ids) {
    const acted = beforeWeather.get(id) ?? res.map.cells[id]!.water;
    out[id] = {
      now: now[id]!.water,
      weather: 0,
      rule: 0,
      ruleMine: false,
      mine: 0,
      crop: res.map.cells[id]!.crop ?? null,
      bought: false,
      touched: touched.has(id),
      acted,
      next: res.map.cells[id]!.water,
      lost: !now[id]!.lost && res.map.cells[id]!.lost,
      good: isGood({ ...res.map.cells[id]!, water: acted }, numbers),
    };
  }
  for (const c of res.changes) {
    const f = out[c.cell];
    if (!f) continue;
    if (c.field === "bought") f.bought = true;
    if (c.field !== "water") continue;
    const d = c.to - c.from;
    if (c.step === "weather") f.weather += d;
    else if (c.step === "rules") {
      f.rule += d;
      if (c.seqs.some((s) => s < 0)) f.ruleMine = true;
    } else if (c.step === "wells") f.mine += d;
  }
  // a new rule of the viewer's that leaves the cell as it is (Hold) is still theirs
  for (const r of res.records.rule)
    for (const id of ids)
      if (out[id]!.touched && provinceOf(size, id) === r.province) out[id]!.ruleMine = true;
  for (const f of Object.values(out)) f.mine = Math.round(f.mine * 1000) / 1000;
  return out;
}
