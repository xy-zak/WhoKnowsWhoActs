import { z } from "zod";
import type { PLabel } from "../labels";
import { PLabelSchema, SeatSchema } from "../labels";
import type { DeepReadonly } from "../state";
import { type GameBoard, trustAt } from "./boardFile";
import {
  CellIdSchema,
  cellsOfProvince,
  lineCells,
  PROVINCES,
  ProvinceSchema,
  sideNeighbours,
} from "./geometry";
import {
  type Bars,
  BarsSchema,
  type CellState,
  type GameNumbers,
  LandUseSchema,
  LET_IN,
  type Level,
  LevelSchema,
  MAX_LEVEL,
  type MapState,
  MIN_LEVEL,
  ProvinceRuleSchema,
} from "./model";
import { normaliseUse, type Use, type UseOf } from "./uses";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * RESOLVING A ROUND — every locked-in use takes effect at once, in a fixed
 * order (AR-11), so it never matters who locked in first:
 *
 *   1. parcels    the nature fund's purchases (a bought farm turns into nature;
 *                 from now on drain rules and well spill-over skip the cell)
 *   2. weather    this round's draw: a third of the cells +1, a third −1
 *   3. rules      new province rules are set, then every province's standing
 *                 rule acts on its cells: Drain −1 (not bought cells), Hold 0, Let in +1
 *   4. campaigns  farms on the line that follow the advice move one level
 *                 (trust High: always; Medium: if it takes them no further from
 *                 2–3; Low: never)
 *   5. wells      each well pumps one level from its cell and its side
 *                 neighbours (not Parched or bought cells); a cell that cannot
 *                 give every well a level shares what it has equally
 *   6. loss       nature that ends the round Parched is lost for good
 *
 * Levels stay within 1–5 after every step. Inside a step, uses act in seat
 * and slot order. The function is pure: the server runs it once, when the
 * round ends, and records the result (RoundResolved); replay only applies
 * the recorded result.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const RESOLUTION_STEPS = ["parcels", "weather", "rules", "campaigns", "wells", "loss"] as const;
export type ResolutionStep = (typeof RESOLUTION_STEPS)[number];

/** A locked-in use, as the resolution sees it. */
export interface DecidedUse {
  seat: number;
  /** seq of its DecisionMade event. */
  seq: number;
  /** 1 or 2: which of the seat's uses this round. */
  slot: number;
  p: PLabel;
  use: Use;
}

const Seqs = z
  .array(z.number().int())
  .describe("seq of the DecisionMade events that caused it (empty for weather)");

export const CellChangeSchema = z.discriminatedUnion("field", [
  z.object({
    cell: CellIdSchema,
    step: z.enum(RESOLUTION_STEPS),
    field: z.literal("water"),
    from: LevelSchema,
    to: LevelSchema,
    seqs: Seqs,
  }),
  z.object({
    cell: CellIdSchema,
    step: z.enum(RESOLUTION_STEPS),
    field: z.literal("land"),
    from: LandUseSchema,
    to: LandUseSchema,
    seqs: Seqs,
  }),
  z.object({
    cell: CellIdSchema,
    step: z.enum(RESOLUTION_STEPS),
    field: z.literal("lost"),
    from: z.literal(false),
    to: z.literal(true),
    seqs: Seqs,
  }),
  z.object({
    cell: CellIdSchema,
    step: z.enum(RESOLUTION_STEPS),
    field: z.literal("bought"),
    from: z.literal(false),
    to: z.literal(true),
    seqs: Seqs,
  }),
]);
export type CellChange = z.infer<typeof CellChangeSchema>;

const CellStateSchema = z.object({
  land: LandUseSchema,
  water: LevelSchema,
  lost: z.boolean().describe("Nature lost for good (reached Parched)"),
  bought: z.boolean().describe("Bought by the nature fund"),
});
const StandingRuleSchema = z.object({
  rule: ProvinceRuleSchema,
  seq: z.number().int().nullable().describe("DecisionMade that set it (null = starting rule)"),
  seat: SeatSchema.nullable(),
});
export const MapStateSchema = z
  .object({
    cells: z.record(CellIdSchema, CellStateSchema).describe("State of every cell"),
    rules: z.record(ProvinceSchema, StandingRuleSchema).describe("Standing rule of every province"),
  })
  .describe("The public state of the map");

export const ResolutionSchema = z.object({
  changes: z.array(CellChangeSchema).describe("Every change to a cell, in the order of the steps"),
  ruleChanges: z
    .array(
      z.object({
        seat: SeatSchema,
        seq: z.number().int(),
        province: ProvinceSchema,
        from: ProvinceRuleSchema,
        to: ProvinceRuleSchema,
      }),
    )
    .describe("Province rules set this round (from → to)"),
  deliveries: z
    .array(
      z.object({
        seat: SeatSchema,
        seq: z.number().int(),
        cell: CellIdSchema,
        site: z.boolean().describe("The well is on a well site"),
        pumped: z.number().describe("Levels pumped out of the cells (shared levels count in part)"),
        delivered: z.number().describe("Water delivered: levels pumped × the yield (well site or not)"),
      }),
    )
    .describe("What every well pumped and delivered"),
  follows: z
    .array(
      z.object({
        seat: SeatSchema,
        seq: z.number().int(),
        cell: CellIdSchema,
        from: LevelSchema,
        to: LevelSchema,
      }),
    )
    .describe("Every farm that followed a campaign"),
  purchases: z
    .array(
      z.object({
        seat: SeatSchema,
        seq: z.number().int(),
        cells: z.array(CellIdSchema),
        converted: z.array(CellIdSchema).describe("Bought farms that turned into nature"),
      }),
    )
    .describe("Parcels bought this round"),
  losses: z.array(CellIdSchema).describe("Nature lost for good this round"),
  map: MapStateSchema.describe("The map after the round"),
  bars: BarsSchema,
  health: z.number().describe("System health after the round: the lowest bar (%)"),
  points: z.record(PLabelSchema, z.number()).describe("Private points earned this round, per power"),
});
export type Resolution = z.infer<typeof ResolutionSchema>;

/* ─────────────────────────── Bars, health, points ─────────────────────────── */

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/** The three bars of a map (each 0–100). An empty share (no farms, no nature) counts as 100. */
export function barsOf(map: DeepReadonly<MapState>): Bars {
  const cells = Object.values(map.cells);
  const total = cells.reduce((s, c) => s + c.water, 0);
  const farms = cells.filter((c) => c.land === "farm");
  const nature = cells.filter((c) => c.land === "nature");
  const share = (n: number, of: number) => (of === 0 ? 100 : (100 * n) / of);
  return {
    groundwater: share(total, cells.length * MAX_LEVEL),
    food: share(farms.filter((c) => inRange(c.water, LET_IN.good.farm)).length, farms.length),
    nature: share(nature.filter((c) => !c.lost).length, nature.length),
  };
}

/** System health: the lowest of the three bars. */
export function healthOf(bars: Bars): number {
  return Math.min(bars.groundwater, bars.food, bars.nature);
}

/** Cells whose water matches their ground's ideal (the water board's measure). */
export function cellsAtIdeal(
  board: DeepReadonly<GameBoard>,
  map: DeepReadonly<MapState>,
  numbers: GameNumbers = LET_IN,
): number {
  return board.cells.filter((id) => map.cells[id]?.water === numbers.groundIdeal[board.ground[id]!]).length;
}

/** Habitat value of bought cells still alive (the nature fund's measure). */
export function liveHabitat(board: DeepReadonly<GameBoard>, map: DeepReadonly<MapState>): number {
  return board.cells.reduce((s, id) => {
    const c = map.cells[id];
    return c?.bought && c.land === "nature" && !c.lost ? s + (board.habitat[id] ?? 0) : s;
  }, 0);
}

/* ─────────────────────────── The resolution ─────────────────────────── */

const clamp = (v: number): Level => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, v)) as Level;

/** Distance of a level from a good range (0 inside it). */
function distance(level: number, range: { min: number; max: number }): number {
  return level < range.min ? range.min - level : level > range.max ? level - range.max : 0;
}

function cloneMap(map: DeepReadonly<MapState>): MapState {
  const cells: Record<string, CellState> = {};
  for (const [id, c] of Object.entries(map.cells)) cells[id] = { ...c };
  const rules = Object.fromEntries(PROVINCES.map((p) => [p, { ...map.rules[p] }])) as MapState["rules"];
  return { cells, rules };
}

const bySeatAndSlot = (a: DecidedUse, b: DecidedUse) => a.seat - b.seat || a.slot - b.slot || a.seq - b.seq;

function usesOf<P extends Use["power"]>(uses: readonly DecidedUse[], power: P) {
  return uses
    .filter((u) => u.use.power === power)
    .sort(bySeatAndSlot)
    .map((u) => ({ ...u, use: normaliseUse(u.use) as UseOf<P> }));
}

/** Resolve one round: the map after it, every change and why, the bars, health and this round's private points. */
export function resolveRound(
  input: {
    board: DeepReadonly<GameBoard>;
    map: DeepReadonly<MapState>;
    weather: DeepReadonly<Weather>;
    uses: readonly DecidedUse[];
  },
  numbers: GameNumbers = LET_IN,
): Resolution {
  const { board, weather, uses } = input;
  const size = board.size;
  const map = cloneMap(input.map);
  const changes: CellChange[] = [];
  const setWater = (cell: string, step: ResolutionStep, to: Level, seqs: number[]) => {
    const c = map.cells[cell]!;
    if (c.water === to) return;
    changes.push({ cell, step, field: "water", from: c.water, to, seqs });
    c.water = to;
  };

  // 1. parcels
  const purchases: Resolution["purchases"] = [];
  for (const u of usesOf(uses, "parcel")) {
    const bought: string[] = [];
    const converted: string[] = [];
    for (const cell of u.use.cells) {
      const c = map.cells[cell];
      if (!c || c.bought) continue;
      c.bought = true;
      bought.push(cell);
      changes.push({ cell, step: "parcels", field: "bought", from: false, to: true, seqs: [u.seq] });
      if (c.land === "farm") {
        c.land = "nature";
        converted.push(cell);
        changes.push({ cell, step: "parcels", field: "land", from: "farm", to: "nature", seqs: [u.seq] });
      }
    }
    purchases.push({ seat: u.seat, seq: u.seq, cells: bought, converted });
  }

  // 2. weather
  for (const cell of weather.wetter)
    if (map.cells[cell]) setWater(cell, "weather", clamp(map.cells[cell].water + numbers.weather.step), []);
  for (const cell of weather.drier)
    if (map.cells[cell]) setWater(cell, "weather", clamp(map.cells[cell].water - numbers.weather.step), []);

  // 3. province rules: set the new ones, then every standing rule acts
  const ruleChanges: Resolution["ruleChanges"] = [];
  for (const u of usesOf(uses, "rule")) {
    const before = map.rules[u.use.province];
    ruleChanges.push({
      seat: u.seat,
      seq: u.seq,
      province: u.use.province,
      from: before.rule,
      to: u.use.rule,
    });
    map.rules[u.use.province] = { rule: u.use.rule, seq: u.seq, seat: u.seat };
  }
  for (const province of PROVINCES) {
    const standing = map.rules[province];
    const delta = numbers.rule[standing.rule];
    if (delta === 0) continue;
    const seqs = standing.seq === null ? [] : [standing.seq];
    for (const cell of cellsOfProvince(size, province)) {
      const c = map.cells[cell]!;
      if (delta < 0 && c.bought) continue;
      setWater(cell, "rules", clamp(c.water + delta), seqs);
    }
  }

  // 4. campaigns
  const follows: Resolution["follows"] = [];
  for (const u of usesOf(uses, "campaign")) {
    const delta = numbers.campaign[u.use.advice];
    for (const cell of lineCells(size, u.use.line)) {
      const c = map.cells[cell];
      if (!c || c.land !== "farm") continue;
      const from = c.water;
      const to = clamp(from + delta);
      if (to === from) continue;
      const trust = trustAt(board, cell);
      const follow =
        trust === "high" ||
        (trust === "medium" && distance(to, numbers.good.farm) <= distance(from, numbers.good.farm));
      if (!follow) continue;
      setWater(cell, "campaigns", to, [u.seq]);
      follows.push({ seat: u.seat, seq: u.seq, cell, from, to });
    }
  }

  // 5. wells
  const wells = usesOf(uses, "well").map((u) => ({
    ...u,
    targets: [u.use.cell, ...sideNeighbours(size, u.use.cell)].filter(
      (c) => map.cells[c] && !map.cells[c].bought,
    ),
    pumped: 0,
  }));
  const demand = new Map<string, typeof wells>();
  for (const w of wells) for (const cell of w.targets) demand.set(cell, [...(demand.get(cell) ?? []), w]);
  for (const [cell, takers] of [...demand].sort(
    ([a], [b]) => board.cells.indexOf(a) - board.cells.indexOf(b),
  )) {
    const c = map.cells[cell]!;
    const want = takers.length * numbers.well.pump;
    const give = Math.min(want, c.water - MIN_LEVEL);
    if (give <= 0) continue;
    for (const w of takers) w.pumped += give / takers.length;
    setWater(
      cell,
      "wells",
      clamp(c.water - give),
      takers.map((w) => w.seq),
    );
  }
  const deliveries: Resolution["deliveries"] = wells.map((w) => {
    const site = board.wellSites.includes(w.use.cell);
    const yieldPer = site ? numbers.well.yieldAtSite : numbers.well.yieldElsewhere;
    return {
      seat: w.seat,
      seq: w.seq,
      cell: w.use.cell,
      site,
      pumped: w.pumped,
      delivered: w.pumped * yieldPer,
    };
  });

  // 6. loss
  const losses: string[] = [];
  for (const cell of board.cells) {
    const c = map.cells[cell]!;
    if (c.land === "nature" && !c.lost && c.water === MIN_LEVEL) {
      c.lost = true;
      losses.push(cell);
      changes.push({ cell, step: "loss", field: "lost", from: false, to: true, seqs: [] });
    }
  }

  const bars = barsOf(map);
  return {
    changes,
    ruleChanges,
    deliveries,
    follows,
    purchases,
    losses,
    map,
    bars,
    health: healthOf(bars),
    points: {
      Pa: cellsAtIdeal(board, map, numbers),
      Pb: deliveries.reduce((s, d) => s + d.delivered, 0),
      Pc: liveHabitat(board, map),
      Pd: follows.length,
    },
  };
}

/* ─────────────────────────── What one decision did ─────────────────────────── */

/** Short, skin-free summary of what one locked-in use did in a resolution, e.g. "NW hold→drain; 9 cells changed". */
export function effectOf(
  resolution: DeepReadonly<Resolution>,
  decision: { seq: number; use: DeepReadonly<Use> },
): string {
  const { seq, use } = decision;
  switch (use.power) {
    case "rule": {
      const r = resolution.ruleChanges.find((x) => x.seq === seq);
      const cells = new Set(
        resolution.changes.filter((c) => c.field === "water" && c.seqs.includes(seq)).map((c) => c.cell),
      );
      return `${use.province} ${r?.from ?? "?"}→${use.rule}; ${cells.size} cell${cells.size === 1 ? "" : "s"} changed`;
    }
    case "well": {
      const w = resolution.deliveries.find((d) => d.seq === seq);
      if (!w) return "no effect";
      return `pumped ${round3(w.pumped)}, delivered ${round3(w.delivered)}${w.site ? " (well site)" : ""}`;
    }
    case "parcel": {
      const p = resolution.purchases.find((x) => x.seq === seq);
      if (!p?.cells.length) return "bought nothing";
      return `bought ${p.cells.join("+")}${p.converted.length ? `; ${p.converted.join(", ")} farm→nature` : ""}`;
    }
    case "campaign": {
      const f = resolution.follows.filter((x) => x.seq === seq);
      return `${f.length} farm${f.length === 1 ? "" : "s"} followed${f.length ? ` (${f.map((x) => x.cell).join(", ")})` : ""}`;
    }
  }
}

/** Round to 3 decimals (shares of a level can be fractions). */
export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
