import { z } from "zod";
import { definePolicy, type PlayerPolicy, randomTurn, registerPolicy } from "./policy";

/* ═══════════════════════════════════════════════════════════════════════════
 * BUILT-IN AGENT POLICIES
 *
 * Baselines that make a simulated session run end to end. The floor and
 * ceiling agents of the design checks (Data Requirements v3) are still to be
 * written; add them here:
 *
 *   export const ownLayerPolicy = definePolicy({
 *     id: "own-layer",
 *     version: "1",
 *     name: "Own layer",
 *     description: "Proposes anything in Part A; plans the uses its own layer says are best.",
 *     params: z.object({}),
 *     act(view, ctx) {
 *       // view.map.cells = the public map; view.map.layer = this seat's OWN knowledge layer;
 *       // view.me.power = its power; view.me.plan = its planned uses; view.me.proposesFor = the
 *       // power its layer fits. ownUses(view, slot) lists every valid use of its power.
 *       // view.roundPart: "propose" (Part A: it must propose once, view.me.proposed) or "act"
 *       // (Part B: plan and lock in; proposals closed).
 *       // Return { kind: "plan", slot, use }, { kind: "propose", use }, { kind: "lock" } or null.
 *       // Use ctx.random() for every random choice, ctx.memory to remember things between turns.
 *       return null;
 *     },
 *   });
 *
 * then add it to BUILT_IN_POLICIES below, run `npm run docs:generate`
 * (ARCHITECTURE.md lists every policy and its parameters) and add a test in
 * packages/shared/test/simulation.test.ts. Bump `version` whenever a policy's
 * behaviour changes: every simulated seat logs the version it ran with.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Baseline: random proposals and random uses, then lock in. */
export const randomPolicy = definePolicy({
  id: "random",
  version: "4",
  name: "Random",
  description:
    "Baseline. In Part A of a round it proposes a random use of the power its layer fits (and may replace it); in Part B it plans a random valid use of its own power into each slot, then locks in. It ignores the map and its layer.",
  params: z.object({
    proposeBias: z
      .number()
      .min(0)
      .max(1)
      .default(0.5)
      .describe(
        "Chance, on each turn in Part A after it has proposed, of replacing its proposal with a new one (while it has made fewer than `proposals`)",
      ),
    proposals: z
      .number()
      .int()
      .min(0)
      .max(20)
      .default(1)
      .describe(
        "Most proposals per round, replacements included (0 or 1 = it never replaces its proposal; it always makes the one Part A asks for)",
      ),
    passBias: z.number().min(0).max(1).default(0).describe("Chance of leaving a slot empty (a pass)"),
  }),
  act(view, ctx) {
    return randomTurn(view, ctx.random, ctx.memory, ctx.params);
  },
});

/** Never acts. */
export const idlePolicy = definePolicy({
  id: "idle",
  version: "1",
  name: "Idle",
  description:
    "Never acts. Use it for a seat that only watches, or to test time limits and rounds the facilitator ends.",
  params: z.object({}),
  act: () => null,
});

export const BUILT_IN_POLICIES: PlayerPolicy[] = [randomPolicy, idlePolicy] as unknown as PlayerPolicy[];

for (const p of BUILT_IN_POLICIES) registerPolicy(p);
