import type { Board } from "../board";
import type { PLabel } from "../labels";
import type { GameBoard } from "./boardFile";
import { blocksOf, cellsOf, PROVINCES, type Province, provinceOf } from "./geometry";
import {
  type CellState,
  type GameNumbers,
  LET_IN,
  type Level,
  type MapState,
  type ProvinceRule,
  type TrustLevel,
} from "./model";
import { type DecidedUse, resolveRound } from "./resolve";
import { cellsOfUse, type Use } from "./uses";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * FORECAST — what a player can work out about next round from what they see:
 *
 *   level now + weather + the province's standing rule + their own planned uses
 *   ± what the other three players do (unknown until the round resolves)
 *
 * It runs the real resolution (resolve.ts) on the public map with only the
 * viewer's own uses, so clamping (1–5) and the order of the steps are exactly
 * the server's. It reads nothing a player may not see: the public map, this
 * round's weather, the viewer's own plan and, if the viewer holds it, the
 * trust layer (who follows a campaign). Without the trust layer a campaign is
 * shown as "if the farm follows" (uncertain).
 * ═══════════════════════════════════════════════════════════════════════════ */

/** One cell's forecast: each known term of the sum, and the level they lead to. */
export interface CellForecast {
  now: Level;
  /** Change from this round's weather (after clamping to 1–5). */
  weather: number;
  /** Change from the province's rule (standing, or the viewer's own new rule). */
  rule: number;
  /** The rule acting here is a new rule in the viewer's own plan (the water board). */
  ruleMine: boolean;
  /** Change from the viewer's own campaigns and wells. */
  mine: number;
  /** A campaign of the viewer's may or may not be followed here (the viewer does not know the trust). */
  mineUncertain: boolean;
  /** The viewer's own parcel buys this cell. */
  bought: boolean;
  /** The viewer's own plan reaches this cell (even when it changes nothing). */
  touched: boolean;
  /** The level after the known terms, before anything the other players do. */
  next: Level;
  /** Nature that would end the round Parched (lost for good), from the known terms alone. */
  lost: boolean;
}

export interface ForecastInput {
  size: Board;
  cells: Readonly<Record<string, CellState>>;
  rules: Readonly<Record<Province, ProvinceRule>>;
  weather: Readonly<Weather> | null;
  /** The viewer's own planned uses (with their power), or none. */
  mine?: { power: PLabel; uses: readonly Use[] } | null;
  /** The trust layer, when the viewer holds it (exact campaign forecasts). */
  trust?: Readonly<Record<string, TrustLevel>> | null;
  numbers?: GameNumbers;
}

/** Forecast every cell of the map for the end of this round (see the header). */
export function forecastRound(input: ForecastInput): Record<string, CellForecast> {
  const { size, cells: now } = input;
  const numbers = input.numbers ?? LET_IN;
  const ids = cellsOf(size).filter((id) => now[id]);
  const trustKnown = !!input.trust;
  const trust: Record<string, TrustLevel> = {};
  for (const b of blocksOf(size)) trust[b] = input.trust?.[b] ?? "high";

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
    trust,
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
  const touched = new Set(uses.flatMap((u) => cellsOfUse(size, u.use)));

  const out: Record<string, CellForecast> = {};
  for (const id of ids) {
    out[id] = {
      now: now[id]!.water,
      weather: 0,
      rule: 0,
      ruleMine: false,
      mine: 0,
      mineUncertain: false,
      bought: false,
      touched: touched.has(id),
      next: res.map.cells[id]!.water,
      lost: !now[id]!.lost && res.map.cells[id]!.lost,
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
    } else if (c.step === "campaigns") {
      f.mine += d;
      if (!trustKnown) f.mineUncertain = true;
    } else if (c.step === "wells") f.mine += d;
  }
  // a new rule of the viewer's that leaves the cell as it is (Hold) is still theirs
  for (const r of res.ruleChanges)
    for (const id of ids)
      if (out[id]!.touched && provinceOf(size, id) === r.province) out[id]!.ruleMine = true;
  for (const f of Object.values(out)) f.mine = Math.round(f.mine * 1000) / 1000;
  return out;
}
