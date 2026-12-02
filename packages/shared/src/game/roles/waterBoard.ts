import { z } from "zod";
import { SeatSchema } from "../../labels";
import { cellsOfProvince, PROVINCES, ProvinceSchema, provinceOf } from "../geometry";
import { Rows, readGrid } from "../grid";
import type { Level } from "../model";
import { defineRole } from "./role";

/* ═══════════════════════════════════════════════════════════════════════════
 * Pa · WATER BOARD — a standing rule for a whole province   ↔  Ka · GROUND TYPES
 *
 * Power: set a province's standing rule, Drain (−1 per cell per round, not
 * bought cells), Hold (0) or Let in (+1, river water). The rule stands, and
 * acts every round, until it is changed. Its two uses in a round must be for
 * different provinces.
 * Layer: the ground under every cell (peat, clay or sand), in zones that cross
 * province borders; each ground has an ideal level.
 * Points: cells whose level equals their ground's ideal, anywhere on the map.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const PROVINCE_RULES = ["drain", "hold", "letin"] as const;
export type ProvinceRule = (typeof PROVINCE_RULES)[number];
export const ProvinceRuleSchema = z
  .enum(PROVINCE_RULES)
  .describe("Water board rule: 'drain', 'hold' or 'letin'");

export const GROUND_TYPES = ["peat", "clay", "sand"] as const;
export type GroundType = (typeof GROUND_TYPES)[number];
const GROUND: Record<string, GroundType> = { P: "peat", C: "clay", S: "sand" };
/** Characters of the board file format. */
export const GROUND_CHAR: Record<GroundType, string> = { peat: "P", clay: "C", sand: "S" };

export const WATER_BOARD_NUMBERS = {
  /** Ideal water level per ground type (the water board's private score). */
  groundIdeal: { peat: 4, clay: 3, sand: 2 } satisfies Record<GroundType, Level>,
  /** Change per cell per round of each standing province rule. Drain skips bought cells. */
  rule: { drain: -1, hold: 0, letin: 1 } satisfies Record<ProvinceRule, number>,
  /** Rule every province starts with (unless the board file says otherwise). */
  startRule: "hold" as ProvinceRule,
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
  from: ProvinceRuleSchema,
  to: ProvinceRuleSchema,
});

export type RuleRecord = z.infer<typeof RuleRecordSchema>;
export interface GroundView {
  ground: Record<string, GroundType>;
  ideals: Record<GroundType, number>;
}

export const waterBoard = defineRole<RuleUse, RuleRecord, "ground", GroundView>({
  p: "Pa",
  name: "water board",
  power: "rule",
  summary: "sets a province's standing rule (Drain, Hold, Let in) ↔ ground types",
  numbers: WATER_BOARD_NUMBERS,

  options: [{ key: "rule", values: ["drain", "hold", "letin"] }],
  useAt: (size, cell, o) => ({
    power: "rule",
    province: provinceOf(size, cell),
    rule: (PROVINCE_RULES as readonly string[]).includes(o.rule ?? "") ? (o.rule as ProvinceRule) : "drain",
  }),
  normalise: (u) => ({ ...u }),
  target: (u) => u.province,
  option: (u) => u.rule,
  reach: (size, u) => cellsOfProvince(size, u.province),
  check: (_size, _map, u, others) =>
    others.some((o) => o?.power === "rule" && o.province === u.province)
      ? "Each province can get only one rule per round"
      : null,
  candidates: () =>
    PROVINCES.flatMap((province) =>
      PROVINCE_RULES.map((rule) => ({ power: "rule" as const, province, rule })),
    ),
  describe: (skin, u) => `${skin.rules[u.rule]} ${skin.provinces[u.province]}`,

  step: "rules",
  record: RuleRecordSchema,
  // set the new rules, then every province's standing rule acts on its cells
  resolve(ctx, uses) {
    const records = uses.map((u) => {
      const from = ctx.map.rules[u.use.province].rule;
      ctx.map.rules[u.use.province] = { rule: u.use.rule, seq: u.seq, seat: u.seat };
      return { seat: u.seat, seq: u.seq, province: u.use.province, from, to: u.use.rule };
    });
    for (const province of PROVINCES) {
      const standing = ctx.map.rules[province];
      const delta = ctx.numbers.rule[standing.rule];
      if (delta === 0) continue;
      const seqs = standing.seq === null ? [] : [standing.seq];
      for (const cell of cellsOfProvince(ctx.board.size, province)) {
        const c = ctx.map.cells[cell]!;
        if (delta < 0 && c.bought) continue;
        ctx.setWater(cell, c.water + delta, seqs);
      }
    }
    return records;
  },
  points: (board, map, _records, n) =>
    board.cells.filter((id) => map.cells[id]?.water === n.groundIdeal[board.ground[id]!]).length,
  effect(records, changes, seq, use) {
    const r = records.find((x) => x.seq === seq);
    const cells = new Set(
      changes.filter((c) => c.field === "water" && c.seqs.includes(seq)).map((c) => c.cell),
    );
    return `${use.province} ${r?.from ?? "?"}→${use.rule}; ${cells.size} cell${cells.size === 1 ? "" : "s"} changed`;
  },

  params: (n) => ({
    "ground ideal: peat / clay / sand": `${n.groundIdeal.peat} / ${n.groundIdeal.clay} / ${n.groundIdeal.sand}`,
    "province rule per round: drain / hold / let in": `${n.rule.drain} / ${n.rule.hold} / +${n.rule.letin} per cell (drain skips bought cells)`,
    "starting rule": n.startRule,
  }),
  pointsText: "cells at their ground's ideal",

  layer: {
    id: "ground",
    k: "Ka",
    file: { key: "ground", schema: Rows("Ground type per cell: P = peat, C = clay, S = sand") },
    read: (value, size) => ({ ground: readGrid(value as string[], size, "ground", (c) => GROUND[c]) }),
    view: (board, n) => ({ ground: { ...board.ground }, ideals: { ...n.groundIdeal } }),
    textAt: (skin, v, cell) => {
      const g = v.ground[cell];
      return g ? `${skin.ground[g]} (ideal level ${v.ideals[g]})` : null;
    },
  },
});
