import { z } from "zod";
import type { Board } from "../board";
import type { PLabel } from "../labels";
import { PLabelSchema } from "../labels";
import type { DeepReadonly } from "../state";
import type { GameBoard, KnownBoard } from "./boardFile";
import {
  blockOf,
  CellIdSchema,
  cellsOfProvince,
  PROVINCES,
  type Province,
  ProvinceSchema,
  provinceOf,
} from "./geometry";
import {
  type Bars,
  BarsSchema,
  type BarWeights,
  type CellState,
  EQUAL_WEIGHTS,
  LandUseSchema,
  type Level,
  LevelSchema,
  MAX_LEVEL,
  type MapState,
  MIN_LEVEL,
} from "./model";
import { type GameNumbers, LET_IN } from "./numbers";
import {
  type GenericRole,
  RESOLUTION_STEPS,
  type ResolutionRecords,
  ResolutionRecordsSchema,
  ROLE_LIST,
  roleOfUse,
  type StepContext,
  type Use,
} from "./roles";
import type { Weather } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * RESOLVING A ROUND — every locked-in use takes effect at once, in a fixed
 * order (AR-11), so it never matters who locked in first. Every use acts in
 * the round it is used and no other (rule set 6): only the water levels and
 * the dead cells it leaves carry over.
 *
 *   0. guards     before anything acts, the guards of every use of the round
 *                 are gathered (role.guards): the nature fund's protected
 *                 cells (no player's use may lower them), the farm advisory's
 *                 intensely farmed cells (no player's use may raise them) and
 *                 the water board's sheltered provinces (the weather skips
 *                 them). So a guard holds whatever the order of the steps,
 *                 and protection and intensive farming on one block cancel
 *                 each other out: neither changes those cells.
 *   1. blocks     the nature fund's protection (+1 on a 2 × 2 block) and the
 *                 farm advisory's intensive farming (−1 on a 2 × 2 block)
 *   2. provinces  the water board's Drain (−1) or Wet (+1) on all 9 cells of
 *                 a province (Shelter changes no water)
 *   3. wells      each well pumps one level from its cell and its side
 *                 neighbours (not dried-out or protected cells; a well on a
 *                 well site only from its own cell, rule set 15); a cell that
 *                 cannot give every well a level shares what it has equally
 *   4. drying     every province that no use of the round tended (any
 *                 power, any seat: a use tends a province when its role.reach
 *                 covers at least 2 of the province's cells, tendedProvinces)
 *                 loses 1 on all its cells: land nobody tends dries out
 *      (the round's private points are counted here: each power's on the map its
 *      OWN uses made, the others' left out (AR-77), so a player is paid for what
 *      their uses did; everyone's uses still make the real map, bars and health)
 *   5. loss       every cell (farm or nature) at 0 dies: lost for good (AR-57, AR-58)
 *   6. weather    the weather forecast of this round: its wetter cells +1, its
 *                 drier cells −1, except in sheltered provinces. It opens the
 *                 next round, before anyone acts (AR-59); a round without
 *                 weather has an empty forecast (flow.ts decides which)
 *   7. recharge   every province that a use tended (as in 4) and that no
 *                 player's use lowered (none of its cells went down in steps
 *                 1–3) recharges: +1 on its live nature cells (rule set 10).
 *                 After the points, so it never pays anyone: it rewards
 *                 keeping the lowering uses together, out of the other provinces
 *
 * Why this order: the block uses are the most local and go first; the
 * province-wide uses follow; wells go last among the uses, so a well pumps
 * what the round's other uses left (a well in a wetted province pumps the
 * river water). The drying comes once every use has acted, since only then is
 * it known which provinces nobody tended. Points and deaths read the map the
 * uses and the drying made; the weather comes last, as the next round's
 * opening. Guards make the order between blocks and provinces matter only at
 * the edges of the scale (0 and 5).
 *
 * Each power's step is its role's (roles/); drying, loss and weather are the
 * map's, here. Levels stay within 0–5 after every step. Inside a step, uses
 * act in seat and slot order. The function is pure: the server runs it once,
 * when the round ends, and records the result (RoundResolved); replay only
 * applies the recorded result.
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
  .describe("seq of the DecisionMade events that caused it (empty for the drying and the weather)");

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
    field: z.literal("lost"),
    from: z.literal(false),
    to: z.literal(true),
    seqs: Seqs,
  }),
]);
export type CellChange = z.infer<typeof CellChangeSchema>;

const CellStateSchema = z.object({
  land: LandUseSchema,
  water: LevelSchema,
  lost: z.boolean().describe("Dead: at 0 after the players' uses of a round; lost for good"),
  bought: z.boolean().describe("Bought by the nature fund (rule sets before 6; always false since)"),
});
export const MapStateSchema = z
  .object({
    cells: z.record(CellIdSchema, CellStateSchema).describe("State of every cell"),
  })
  .describe("The public state of the map");

export const ResolutionSchema = z.object({
  changes: z.array(CellChangeSchema).describe("Every change to a cell, in the order of the steps"),
  records: ResolutionRecordsSchema,
  untended: z
    .array(ProvinceSchema)
    .optional()
    .describe("Provinces no use tended this round, which dried out (absent before rule set 6)"),
  recharged: z
    .array(ProvinceSchema)
    .optional()
    .describe(
      "Provinces a use tended and no player's use lowered this round, whose live nature recharged (absent before rule set 10)",
    ),
  losses: z.array(CellIdSchema).describe("Cells that died this round (at 0 once the uses had acted)"),
  map: MapStateSchema.describe("The map after the round"),
  bars: BarsSchema,
  health: z.number().describe("System health after the round: the lowest bar (%)"),
  points: z.record(PLabelSchema, z.number()).describe("Private points earned this round, per power"),
});
export type Resolution = {
  changes: CellChange[];
  records: ResolutionRecords;
  /** Provinces no use tended this round, which dried out (absent in rounds recorded before rule set 6). */
  untended?: Province[];
  /** Provinces a use tended and no player's use lowered, whose live nature recharged (absent before rule set 10). */
  recharged?: Province[];
  losses: string[];
  map: MapState;
  bars: Bars;
  health: number;
  points: Record<PLabel, number>;
};

/* ─────────────────────────── Guards and reach ─────────────────────────── */

/** What a round's uses shield, gathered before any step acts (role.guards). */
export interface RoundGuards {
  /** Cells no player's use may lower this round (protected). */
  noLower: Set<string>;
  /** Cells no player's use may raise this round (farmed intensely). */
  noRaise: Set<string>;
  /** Cells the weather skips this round (sheltered). */
  noWeather: Set<string>;
}

/** The guards of these uses together. */
export function guardsOf(size: Board, uses: readonly DeepReadonly<Use>[]): RoundGuards {
  const out: RoundGuards = { noLower: new Set(), noRaise: new Set(), noWeather: new Set() };
  for (const use of uses) {
    const g = roleOfUse(use).guards?.(size, use) ?? {};
    for (const c of g.noLower ?? []) out.noLower.add(c);
    for (const c of g.noRaise ?? []) out.noRaise.add(c);
    for (const c of g.noWeather ?? []) out.noWeather.add(c);
  }
  return out;
}

/**
 * The provinces these uses tend this round: a use tends a province when it reaches at least
 * `numbers.tendCells` (2) of that province's cells, counted per use, not summed across uses. So an edge
 * block (2 cells in each of 2 provinces) tends both, the centre block C3:D4 (one cell in each of 4
 * provinces) tends none, a well tends the provinces holding 2 or more of its reached cells (a well on
 * a well site reaches only its own cell, so it tends none: rule set 15). `known`: what the caller knows
 * of the board's layers (the whole board in the resolution; the well sites decide a well's reach).
 */
export function tendedProvinces(
  size: Board,
  uses: readonly DeepReadonly<Use>[],
  numbers: GameNumbers = LET_IN,
  known?: DeepReadonly<KnownBoard> | null,
): Set<Province> {
  const tended = new Set<Province>();
  for (const u of uses) {
    const per = new Map<Province, number>();
    for (const c of roleOfUse(u).reach(size, u, null, known)) {
      const p = provinceOf(size, c);
      per.set(p, (per.get(p) ?? 0) + 1);
    }
    for (const [p, n] of per) if (n >= numbers.tendCells) tended.add(p);
  }
  return tended;
}

/* ─────────────────────────── Bars, health ─────────────────────────── */

/** The good water levels of a cell: its land use's. */
export function goodRange(c: DeepReadonly<CellState>, numbers: GameNumbers = LET_IN) {
  return c.land === "farm" ? numbers.good.farm : numbers.good.nature;
}

/** The cell is alive and at a good level for its land use. */
export function isGood(c: DeepReadonly<CellState>, numbers: GameNumbers = LET_IN): boolean {
  if (c.lost) return false;
  const r = goodRange(c, numbers);
  return c.water >= r.min && c.water <= r.max;
}

/**
 * What each cell weighs in the bars, from what is known of the board's layers (rule set 15, BarWeights):
 * a farm its block's crop yield (Kd), a nature cell its habitat value (Kc). A layer that is not known
 * (no field, or an empty one: a browser holding another layer) leaves its bar unweighted, every cell 1.
 */
export function barWeightsOf(known: DeepReadonly<KnownBoard> | null | undefined): BarWeights {
  const yields = known?.yields;
  const habitat = known?.habitat;
  const has = (r: object | undefined): r is object => !!r && Object.keys(r).length > 0;
  return {
    farm: has(yields) ? (cell) => Number(yields[blockOf(cell)] ?? "1") : null,
    nature: has(habitat) ? (cell) => habitat[cell] ?? 0 : null,
  };
}

/**
 * The three bars of a map (each 0–100). `weights` (rule set 15): what each farm and nature cell weighs
 * (EQUAL_WEIGHTS, the default: every cell 1, as before). An empty share (no farms, no nature, or a total
 * weight of 0) counts as 100.
 */
export function barsOf(
  map: DeepReadonly<MapState>,
  numbers: GameNumbers = LET_IN,
  weights: BarWeights = EQUAL_WEIGHTS,
): Bars {
  const entries = Object.entries(map.cells);
  const total = entries.reduce((s, [, c]) => s + c.water, 0);
  const share = (n: number, of: number) => (of === 0 ? 100 : (100 * n) / of);
  /** The weight of the cells of land `land` that pass `ok`, and of all of them. */
  const weigh = (
    land: CellState["land"],
    w: BarWeights["farm"],
    ok: (c: DeepReadonly<CellState>) => boolean,
  ) => {
    let part = 0;
    let all = 0;
    for (const [id, c] of entries) {
      if (c.land !== land) continue;
      const v = w ? w(id) : 1;
      all += v;
      if (ok(c)) part += v;
    }
    return share(part, all);
  };
  return {
    groundwater: Math.min(100, share(total, entries.length * numbers.groundwaterFull)),
    food: weigh("farm", weights.farm, (c) => isGood(c, numbers)),
    nature: weigh("nature", weights.nature, (c) => !c.lost),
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
  return { cells };
}

/** The steps in which players' uses act (the others are the map's: drying, loss, weather, recharge). */
const PLAYER_STEPS: ReadonlySet<string> = new Set(ROLE_LIST.map((r) => r.step));

const bySeatAndSlot = (a: DecidedUse, b: DecidedUse) => a.seat - b.seat || a.slot - b.slot || a.seq - b.seq;

/** What a round's resolution takes. */
export interface RoundInput {
  board: DeepReadonly<GameBoard>;
  map: DeepReadonly<MapState>;
  weather: DeepReadonly<Weather>;
  uses: readonly DecidedUse[];
  /**
   * What each cell weighs in the bars (BarWeights). Left out: the board's own layers, crop yield and
   * habitat value (rule set 15, barWeightsOf); EQUAL_WEIGHTS for a session of an earlier rule set
   * (session.ts, barWeightsFor), whose bars count cells.
   */
  weights?: BarWeights;
}

/**
 * Resolve one round: the map after it, every change and why, the bars, health and this round's private
 * points. Each power's points are those of the same round with only its own uses acting (AR-77): the map
 * at the start of the round and that power's uses, none of the others' (so, in that pass, every province
 * its own uses do not tend dries out; the points are counted before the weather). With
 * `privatePoints: false` the points are those of the shared map instead, for searches that need only the
 * map, the bars and health.
 */
export function resolveRound(
  input: RoundInput,
  numbers: GameNumbers = LET_IN,
  { privatePoints = true }: { privatePoints?: boolean } = {},
): Resolution {
  const res = resolveOnce(input, numbers);
  if (!privatePoints) return res;
  for (const role of ROLE_LIST) {
    const own = input.uses.filter((u) => u.use.power === role.power);
    // a power with no use scores 0 in either pass; one whose uses are all the round's needs no second pass
    if (own.length > 0 && own.length < input.uses.length)
      res.points[role.p] = resolveOnce({ ...input, uses: own }, numbers).points[role.p];
  }
  return res;
}

/** One pass of the resolution with these uses; its points are counted on the map all of them made. */
function resolveOnce(input: RoundInput, numbers: GameNumbers = LET_IN): Resolution {
  const { board, weather } = input;
  const map = cloneMap(input.map);
  const changes: CellChange[] = [];
  const records = Object.fromEntries(ROLE_LIST.map((r) => [r.power, [] as unknown[]])) as Record<
    string,
    unknown[]
  >;
  const uses = [...input.uses].sort(bySeatAndSlot);
  const points = {} as Record<PLabel, number>;
  // 0. what the round's uses shield, and the land they tend, before anything acts
  const guards = guardsOf(
    board.size,
    uses.map((u) => u.use),
  );
  const tended = tendedProvinces(
    board.size,
    uses.map((u) => u.use),
    numbers,
    board,
  );
  const untended = PROVINCES.filter((p) => !tended.has(p));
  const recharged: Province[] = [];

  /** Move a cell's water (kept within 0–5) and record it under `step`; no guard applies. */
  const move = (step: CellChange["step"], cell: string, to: number, seqs: number[]): boolean => {
    const c = map.cells[cell];
    if (!c) return false;
    const level = clamp(to);
    if (c.water === level) return false;
    changes.push({ cell, step, field: "water", from: c.water, to: level, seqs });
    c.water = level;
    return true;
  };

  for (const step of RESOLUTION_STEPS) {
    const ctx: StepContext = {
      board,
      map,
      numbers,
      // a player's use: a guard of the round may shield the cell
      setWater(cell, to, seqs) {
        const c = map.cells[cell];
        if (!c) return false;
        if (to < c.water && guards.noLower.has(cell)) return false;
        if (to > c.water && guards.noRaise.has(cell)) return false;
        return move(step, cell, to, seqs);
      },
      canLower: (cell) => !guards.noLower.has(cell),
      canRaise: (cell) => !guards.noRaise.has(cell),
      note: (ch) => changes.push({ ...ch, step } as CellChange),
    };
    if (step === "drying") {
      // land nobody tends dries out: not a player's use, so no guard applies
      for (const p of untended)
        for (const cell of cellsOfProvince(board.size, p))
          if (map.cells[cell]) move(step, cell, map.cells[cell].water + numbers.drying, []);
      continue;
    }
    if (step === "loss") {
      // the uses and the drying have acted: count the points on the map they made (resolveRound
      // keeps each power's from a pass with only its own uses)
      for (const role of ROLE_LIST as readonly unknown[] as GenericRole[]) {
        if (role.settle)
          records[role.power] = role.settle(board, map, records[role.power]!, numbers, input.map);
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
      // the forecast acts last, except on sheltered cells
      for (const cell of weather.wetter)
        if (map.cells[cell] && !guards.noWeather.has(cell))
          move(step, cell, map.cells[cell].water + numbers.weather.step, []);
      for (const cell of weather.drier)
        if (map.cells[cell] && !guards.noWeather.has(cell))
          move(step, cell, map.cells[cell].water - numbers.weather.step, []);
      continue;
    }
    if (step === "recharge") {
      // a tended province that no player's use lowered: its live nature recharges (nobody's use: no guard)
      const lowered = new Set(
        changes
          .filter((c) => c.field === "water" && c.to < c.from && PLAYER_STEPS.has(c.step))
          .map((c) => provinceOf(board.size, c.cell)),
      );
      for (const p of PROVINCES) {
        if (!tended.has(p) || lowered.has(p)) continue;
        recharged.push(p);
        for (const cell of cellsOfProvince(board.size, p)) {
          const c = map.cells[cell];
          if (c && !c.lost && c.land === "nature") move(step, cell, c.water + numbers.recharge, []);
        }
      }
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

  const bars = barsOf(map, numbers, input.weights ?? barWeightsOf(board));
  return {
    changes,
    records: records as unknown as ResolutionRecords,
    untended,
    recharged,
    losses: changes.filter((c) => c.field === "lost").map((c) => c.cell),
    map,
    bars,
    health: healthOf(bars),
    points,
  };
}

/* ─────────────────────────── What one decision did ─────────────────────────── */

/** Short, skin-free summary of what one locked-in use did in a resolution, e.g. "drain NW; 9 cells lowered; 3 at their ground's ideal". */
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
