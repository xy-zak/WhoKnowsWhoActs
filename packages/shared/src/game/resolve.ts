import { z } from "zod";
import type { PLabel } from "../labels";
import { PLabelSchema, SeatSchema } from "../labels";
import type { DeepReadonly } from "../state";
import type { GameBoard } from "./boardFile";
import { CellIdSchema, PROVINCES, ProvinceSchema } from "./geometry";
import {
  type Bars,
  BarsSchema,
  type CellState,
  LandUseSchema,
  type Level,
  LevelSchema,
  MAX_LEVEL,
  type MapState,
  MIN_LEVEL,
} from "./model";
import { type GameNumbers, LET_IN } from "./numbers";
import {
  CropSchema,
  cropRange,
  type GenericRole,
  ProvinceRuleSchema,
  RESOLUTION_STEPS,
  type ResolutionRecords,
  ResolutionRecordsSchema,
  type ResolutionStep,
  ROLE_LIST,
  roleOfUse,
  type StepContext,
  type Use,
} from "./roles";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * RESOLVING A ROUND — every locked-in use takes effect at once, in a fixed
 * order (AR-11), so it never matters who locked in first:
 *
 *   1. parcels    the nature fund's purchases (a bought farm turns into nature;
 *                 from now on drain rules and well spill-over skip the cell)
 *   2. rules      new province rules are set, then every province's standing
 *                 rule acts on its cells: Drain −1 (not bought cells), Hold 0, Let in +1
 *   3. crops      last round's crops come off; the advised farms take this
 *                 round's crop (their good levels move up or down one)
 *   4. wells      each well pumps one level from its cell and its side
 *                 neighbours (not dried-out or bought cells); a cell that cannot
 *                 give every well a level shares what it has equally
 *      (the round's private points are counted here, on the map the players' uses made)
 *   5. loss       every cell (farm or nature) at 0 dies: lost for good (AR-57, AR-58)
 *   6. weather    the weather forecast during this round: a third of the cells
 *                 +1, a third −1. It opens the next round, before anyone acts
 *                 (AR-59); the last round of a setup has none (flow.ts)
 *
 * Each power's step is its role's (roles/); loss and weather are the map's,
 * here. Levels stay within 0–5 after every step. Inside a step, uses act in
 * seat and slot order. The function is pure: the server runs it once, when
 * the round ends, and records the result (RoundResolved); replay only applies
 * the recorded result.
 * ═══════════════════════════════════════════════════════════════════════════ */

export { RESOLUTION_STEPS, type ResolutionStep } from "./roles";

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

const change = <F extends string, T extends z.ZodType>(field: F, from: T, to: T) =>
  z.object({
    cell: CellIdSchema,
    step: z.enum(RESOLUTION_STEPS),
    field: z.literal(field),
    from,
    to,
    seqs: Seqs,
  });

export const CellChangeSchema = z.discriminatedUnion("field", [
  change("water", LevelSchema, LevelSchema),
  change("land", LandUseSchema, LandUseSchema),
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
  change("crop", CropSchema.nullable(), CropSchema.nullable()),
]);
export type CellChange = z.infer<typeof CellChangeSchema>;

const CellStateSchema = z.object({
  land: LandUseSchema,
  water: LevelSchema,
  lost: z.boolean().describe("Dead: at 0 after the players' uses of a round; lost for good"),
  bought: z.boolean().describe("Bought by the nature fund"),
  crop: CropSchema.nullable().optional().describe("Crop advised for this round (null: the usual crop)"),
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
  records: ResolutionRecordsSchema,
  losses: z.array(CellIdSchema).describe("Cells that died this round (at 0 once the uses had acted)"),
  map: MapStateSchema.describe("The map after the round"),
  bars: BarsSchema,
  health: z.number().describe("System health after the round: the lowest bar (%)"),
  points: z.record(PLabelSchema, z.number()).describe("Private points earned this round, per power"),
});
export type Resolution = {
  changes: CellChange[];
  records: ResolutionRecords;
  losses: string[];
  map: MapState;
  bars: Bars;
  health: number;
  points: Record<PLabel, number>;
};

/* ─────────────────────────── Bars, health ─────────────────────────── */

/** The good water levels of a cell: its land use's, or a farm's crop's. */
export function goodRange(c: DeepReadonly<CellState>, numbers: GameNumbers = LET_IN) {
  return c.land === "farm" ? cropRange(numbers.good.farm, c.crop, numbers.crop) : numbers.good.nature;
}

/** The cell is alive and at a good level for its land use (a farm: for its crop). */
export function isGood(c: DeepReadonly<CellState>, numbers: GameNumbers = LET_IN): boolean {
  if (c.lost) return false;
  const r = goodRange(c, numbers);
  return c.water >= r.min && c.water <= r.max;
}

/** The three bars of a map (each 0–100). An empty share (no farms, no nature) counts as 100. */
export function barsOf(map: DeepReadonly<MapState>, numbers: GameNumbers = LET_IN): Bars {
  const cells = Object.values(map.cells);
  const total = cells.reduce((s, c) => s + c.water, 0);
  const farms = cells.filter((c) => c.land === "farm");
  const nature = cells.filter((c) => c.land === "nature");
  const share = (n: number, of: number) => (of === 0 ? 100 : (100 * n) / of);
  return {
    groundwater: share(total, cells.length * MAX_LEVEL),
    food: share(farms.filter((c) => isGood(c, numbers)).length, farms.length),
    nature: share(nature.filter((c) => !c.lost).length, nature.length),
  };
}

/** System health: the lowest of the three bars. */
export function healthOf(bars: Bars): number {
  return Math.min(bars.groundwater, bars.food, bars.nature);
}

/* ─────────────────────────── The resolution ─────────────────────────── */

const clamp = (v: number): Level => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, v)) as Level;

function cloneMap(map: DeepReadonly<MapState>): MapState {
  const cells: Record<string, CellState> = {};
  for (const [id, c] of Object.entries(map.cells)) cells[id] = { ...c };
  const rules = Object.fromEntries(PROVINCES.map((p) => [p, { ...map.rules[p] }])) as MapState["rules"];
  return { cells, rules };
}

const bySeatAndSlot = (a: DecidedUse, b: DecidedUse) => a.seat - b.seat || a.slot - b.slot || a.seq - b.seq;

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
  const { board, weather } = input;
  const map = cloneMap(input.map);
  const changes: CellChange[] = [];
  const records = Object.fromEntries(ROLE_LIST.map((r) => [r.power, [] as unknown[]])) as Record<
    string,
    unknown[]
  >;
  const uses = [...input.uses].sort(bySeatAndSlot);
  const points = {} as Record<PLabel, number>;

  for (const step of RESOLUTION_STEPS) {
    const ctx: StepContext = {
      board,
      map,
      numbers,
      setWater(cell, to, seqs) {
        const c = map.cells[cell]!;
        const level = clamp(to);
        if (c.water === level) return;
        changes.push({ cell, step, field: "water", from: c.water, to: level, seqs });
        c.water = level;
      },
      note: (ch) => changes.push({ ...ch, step } as CellChange),
    };
    if (step === "loss") {
      // the players' uses have all acted: count the round's points on the map they made
      for (const role of ROLE_LIST as readonly unknown[] as GenericRole[]) {
        if (role.settle) records[role.power] = role.settle(board, map, records[role.power]!, numbers);
        points[role.p] = role.points(board, map, records[role.power]!, numbers);
      }
      for (const cell of board.cells) {
        const c = map.cells[cell]!;
        if (!c.lost && c.water === MIN_LEVEL) {
          c.lost = true;
          ctx.note({ cell, field: "lost", from: false, to: true, seqs: [] });
        }
      }
      continue;
    }
    if (step === "weather") {
      for (const cell of weather.wetter)
        if (map.cells[cell]) ctx.setWater(cell, map.cells[cell].water + numbers.weather.step, []);
      for (const cell of weather.drier)
        if (map.cells[cell]) ctx.setWater(cell, map.cells[cell].water - numbers.weather.step, []);
      continue;
    }
    for (const role of ROLE_LIST as readonly unknown[] as GenericRole[]) {
      if (role.step !== step) continue;
      const mine = uses
        .filter((u) => u.use.power === role.power)
        .map((u) => ({ ...u, use: role.normalise(u.use) }));
      records[role.power] = role.resolve(ctx, mine);
    }
  }

  const bars = barsOf(map, numbers);
  return {
    changes,
    records: records as unknown as ResolutionRecords,
    losses: changes.filter((c) => c.field === "lost").map((c) => c.cell),
    map,
    bars,
    health: healthOf(bars),
    points,
  };
}

/* ─────────────────────────── What one decision did ─────────────────────────── */

/** Short, skin-free summary of what one locked-in use did in a resolution, e.g. "NW hold→drain; 9 cells changed". */
export function effectOf(
  resolution: DeepReadonly<Resolution>,
  decision: { seq: number; use: DeepReadonly<Use> },
): string {
  const role = roleOfUse(decision.use);
  const records = (resolution.records as unknown as Record<string, readonly unknown[]>)[role.power] ?? [];
  return role.effect(records, resolution.changes, decision.seq, decision.use);
}

/** Round to 3 decimals (shares of a level can be fractions). */
export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
