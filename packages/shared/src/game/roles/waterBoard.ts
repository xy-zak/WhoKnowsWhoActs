import { z } from "zod";
import { SeatSchema } from "../../labels";
import type { DeepReadonly } from "../../state";
import { CellIdSchema, cellsOfProvince, PROVINCES, ProvinceSchema, provinceOf } from "../geometry";
import { Rows, readGrid } from "../grid";
import type { Level } from "../model";
import type { GameNumbers } from "../numbers";
import { defineRole, forecastHasWeather, sumPoints } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pa · WATER BOARD — one province, this round               ↔  Ka · GROUND TYPES
 *
 * Power (rule set 6): one use acts on all 9 cells of one province, in the
 * round it is used and no other:
 *   Drain    −1 on every cell (not a cell protected this round)
 *   Wet      +1 on every cell, river water (not a cell farmed intensely this round)
 *   Shelter  the weather does not act on the province's cells at the end of
 *            this round (only in a round that has weather)
 * Nothing stands: next round the province is left to the next uses. Its uses
 * in a round must be for different provinces.
 * Layer: the ground under every cell (peat, clay or sand), in zones that cross
 * province borders; each ground has an ideal level.
 * Points: per live cell of the province it acted on, once the uses (and the
 * drying) have acted: 2 if the cell is at its ground's ideal, else 0 (rule
 * set 8). Rule set 7 also paid 1 for a cell moved closer to its ideal, and the
 * board outscored the other powers; 1 for either (tried for rule set 8) made it
 * the weakest, and holding its layer worth little.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const PROVINCE_RULES = ["drain", "wet", "shelter"] as const;
export type ProvinceRule = (typeof PROVINCE_RULES)[number];
export const ProvinceRuleSchema = z
  .enum(PROVINCE_RULES)
  .describe("Water board rule for one province, this round: 'drain', 'wet' or 'shelter'");

export const GROUND_TYPES = ["peat", "clay", "sand"] as const;
export type GroundType = (typeof GROUND_TYPES)[number];
const GROUND: Record<string, GroundType> = { P: "peat", C: "clay", S: "sand" };
/** Characters of the board file format. */
export const GROUND_CHAR: Record<GroundType, string> = { peat: "P", clay: "C", sand: "S" };

export const WATER_BOARD_NUMBERS = {
  /** Ideal water level per ground type (the water board's private score). */
  groundIdeal: { peat: 4, clay: 3, sand: 2 } satisfies Record<GroundType, Level>,
  /**
   * Points per live cell of the province: at its ground's ideal, or (not there) moved closer to it
   * this round. Rule set 8: 2 at the ideal, nothing for closer (rule set 7: 2 and 1).
   */
  score: { atIdeal: 2, toward: 0 },
  /** Change per cell of a province, the round the rule is used (Shelter changes no water). */
  rule: { drain: -1, wet: 1 },
};

export const RuleUseSchema = z.object({
  power: z.literal("rule").describe("Water board"),
  province: ProvinceSchema,
  rule: ProvinceRuleSchema,
});
export type RuleUse = z.infer<typeof RuleUseSchema>;

const RuleRecordSchema = z.object({
  seat: SeatSchema,
  seq: z.number().int(),
  province: ProvinceSchema,
  rule: ProvinceRuleSchema,
  ideal: z
    .array(CellIdSchema)
    .describe("The province's live cells at their ground's ideal once the uses had acted"),
  toward: z
    .array(CellIdSchema)
    .optional()
    .describe(
      "The province's live cells not at their ground's ideal but closer to it than at the start of the round (absent in rounds recorded before this was scored)",
    ),
  points: z
    .number()
    .describe(
      "The board's points for this use: score.atIdeal per cell at the ideal (2), score.toward per cell moved closer to it (1 in rule set 7, 0 from rule set 8)",
    ),
});

export type RuleRecord = z.infer<typeof RuleRecordSchema>;
export interface GroundView {
  ground: Record<string, GroundType>;
  ideals: Record<GroundType, number>;
}

/** The board's points for one use, by cell: at the ideal, or moved closer to it. */
function cellPoints(_board: unknown, r: DeepReadonly<RuleRecord>, n: GameNumbers): Record<string, number> {
  return {
    ...Object.fromEntries((r.toward ?? []).map((id) => [id, n.score.toward])),
    ...Object.fromEntries(r.ideal.map((id) => [id, n.score.atIdeal])),
  };
}

export const waterBoard = defineRole<RuleUse, RuleRecord, "ground", GroundView>({
  p: "Pa",
  name: "water board",
  power: "rule",
  summary: "drains, wets or shelters one province for the round ↔ ground types",
  numbers: WATER_BOARD_NUMBERS,

  options: [{ key: "rule", values: PROVINCE_RULES }],
  useAt: (size, cell, o) => ({
    power: "rule",
    province: provinceOf(size, cell),
    rule: (PROVINCE_RULES as readonly string[]).includes(o.rule ?? "") ? (o.rule as ProvinceRule) : "drain",
  }),
  normalise: (u) => ({ ...u }),
  target: (u) => u.province,
  option: (u) => u.rule,
  reach: (size, u) => cellsOfProvince(size, u.province),
  check(_size, _map, u, others, round) {
    if (others.some((o) => o?.power === "rule" && o.province === u.province))
      return "Each province can get only one rule per round";
    if (u.rule === "shelter" && round && !forecastHasWeather(round.weather))
      return "There is no weather this round to shelter from";
    return null;
  },
  candidates: () =>
    PROVINCES.flatMap((province) =>
      PROVINCE_RULES.map((rule) => ({ power: "rule" as const, province, rule })),
    ),
  describe: (skin, u) => `${skin.rules[u.rule]} ${skin.provinces[u.province]}`,

  step: "provinces",
  guards: (size, u) => (u.rule === "shelter" ? { noWeather: cellsOfProvince(size, u.province) } : {}),
  record: RuleRecordSchema,
  // Drain or Wet acts on every cell of its province, once (a guard may shield a cell)
  resolve(ctx, uses) {
    return uses.map((u) => {
      if (u.use.rule !== "shelter") {
        const delta = ctx.numbers.rule[u.use.rule];
        for (const cell of cellsOfProvince(ctx.board.size, u.use.province))
          if (ctx.map.cells[cell]) ctx.setWater(cell, ctx.map.cells[cell].water + delta, [u.seq]);
      }
      return {
        seat: u.seat,
        seq: u.seq,
        province: u.use.province,
        rule: u.use.rule,
        ideal: [],
        toward: [],
        points: 0,
      };
    });
  },
  settle: (board, map, records, n, start) =>
    records.map((r) => {
      const ideal: string[] = [];
      const toward: string[] = [];
      for (const id of cellsOfProvince(board.size, r.province)) {
        const c = map.cells[id];
        const g = board.ground[id];
        if (!c || !g || c.lost) continue;
        const target = n.groundIdeal[g];
        if (c.water === target) ideal.push(id);
        else {
          const before = start.cells[id]?.water;
          if (before !== undefined && Math.abs(c.water - target) < Math.abs(before - target)) toward.push(id);
        }
      }
      const done = { ...r, ideal, toward };
      return { ...done, points: sumPoints(cellPoints(board, done, n)) };
    }),
  cellPoints,
  points: (_board, _map, records) => records.reduce((s, r) => s + r.points, 0),
  effect(records, changes, seq, use) {
    const r = records.find((x) => x.seq === seq);
    const cells = new Set(
      changes.filter((c) => c.field === "water" && c.seqs.includes(seq)).map((c) => c.cell),
    );
    const did =
      use.rule === "shelter"
        ? "the weather skips it"
        : `${cells.size} cell${cells.size === 1 ? "" : "s"} ${use.rule === "drain" ? "lowered" : "raised"}`;
    return `${use.rule} ${use.province}; ${did}; ${r?.ideal?.length ?? 0} at their ground's ideal, ${r?.toward?.length ?? 0} closer to it`;
  },

  params: (n) => ({
    "ground ideal: peat / clay / sand": `${n.groundIdeal.peat} / ${n.groundIdeal.clay} / ${n.groundIdeal.sand}`,
    "water board: points per cell": `${n.score.atIdeal} for a live cell of the province at its ground's ideal${n.score.toward ? `, ${n.score.toward} for one not there but closer to it than at the start of the round` : ""}`,
    "water board: one province, this round": `drain ${n.rule.drain} / wet +${n.rule.wet} on its 9 cells (not protected cells for drain, not intensely farmed cells for wet), or shelter: the weather skips its cells (only in a round with weather)`,
  }),
  pointsText: (n) =>
    `per live cell of the province it acted on: ${n.score.atIdeal} at its ground's ideal${n.score.toward ? `, ${n.score.toward} if the use moved it closer to its ideal this round` : ""}`,

  layer: {
    id: "ground",
    k: "Ka",
    file: { key: "ground", schema: Rows("Ground type per cell: P = peat, C = clay, S = sand") },
    read: (value, size) => ({ ground: readGrid(value as string[], size, "ground", (c) => GROUND[c]) }),
    view: (board, n) => ({ ground: { ...board.ground }, ideals: { ...n.groundIdeal } }),
    toBoard: (v) => ({ ground: { ...v.ground } }),
    textAt: (skin, v, cell) => {
      const g = v.ground[cell];
      return g ? `${skin.ground[g]} (ideal level ${v.ideals[g]})` : null;
    },
  },
});
