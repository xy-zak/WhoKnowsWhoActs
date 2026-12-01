import { z } from "zod";
import type { SessionConfig } from "./config";
import type { LabelPairing } from "./labels";
import type { DeepReadonly } from "./state";

/* ═══════════════════════════════════════════════════════════════════════════
 * STAGES — the parts of one group's session (docs/GAME-RULES.md § 2):
 *
 *   practice  1 round on the practice board, aligned (optional)
 *   setup1    `roundsPerCondition` rounds on one matched board
 *   setup2    `roundsPerCondition` rounds on the other matched board
 *
 * One setup is the ALIGNED condition and the other the SEPARATED condition
 * (config.game.order). Rounds are numbered through the whole session: with
 * the practice on and 3 rounds per condition, round 1 is the practice,
 * rounds 2–4 Setup 1 and rounds 5–7 Setup 2. Each stage starts on a fresh
 * board; scores and the collapse check belong to one stage.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const STAGES = ["practice", "setup1", "setup2"] as const;
export type StageId = (typeof STAGES)[number];
export const StageIdSchema = z.enum(STAGES).describe("Part of the session: 'practice', 'setup1' or 'setup2'");

export const CONDITIONS = ["practice", "aligned", "separated"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const ConditionSchema = z
  .enum(CONDITIONS)
  .describe("Condition of a stage: 'practice', 'aligned' or 'separated' (never shown to players)");

/** The boards of a scenario: the practice board and the two matched boards. */
export const BOARD_KEYS = ["practice", "a", "b"] as const;
export type BoardKey = (typeof BOARD_KEYS)[number];
export const BoardKeySchema = z.enum(BOARD_KEYS).describe("Board of the scenario: 'practice', 'a' or 'b'");

export interface StagePlan {
  stage: StageId;
  condition: Condition;
  board: BoardKey;
  pairing: LabelPairing;
  /** First and last round of the stage, in the session's numbering. */
  firstRound: number;
  lastRound: number;
}

/** The stages a session with this config plays, in order. */
export function stagePlan(config: DeepReadonly<Pick<SessionConfig, "game">>): StagePlan[] {
  const g = config.game;
  const n = g.roundsPerCondition;
  const aligned: LabelPairing = { mode: "aligned", id: null };
  const separated: LabelPairing = { mode: "dissociated", id: g.separatedPairing };
  const [c1, c2] =
    g.order === "aligned-first" ? (["aligned", "separated"] as const) : (["separated", "aligned"] as const);
  const [b1, b2] = g.boardOrder === "a-b" ? (["a", "b"] as const) : (["b", "a"] as const);
  const out: StagePlan[] = [];
  let round = 1;
  if (g.practice) {
    out.push({
      stage: "practice",
      condition: "practice",
      board: "practice",
      pairing: aligned,
      firstRound: 1,
      lastRound: 1,
    });
    round = 2;
  }
  out.push({
    stage: "setup1",
    condition: c1,
    board: b1,
    pairing: c1 === "aligned" ? aligned : separated,
    firstRound: round,
    lastRound: round + n - 1,
  });
  round += n;
  out.push({
    stage: "setup2",
    condition: c2,
    board: b2,
    pairing: c2 === "aligned" ? aligned : separated,
    firstRound: round,
    lastRound: round + n - 1,
  });
  return out;
}

/** The stage a round belongs to (null for round 0, before the game, or past the last round). */
export function stageOfRound(
  config: DeepReadonly<Pick<SessionConfig, "game">>,
  round: number,
): StagePlan | null {
  return stagePlan(config).find((s) => round >= s.firstRound && round <= s.lastRound) ?? null;
}

/** Round number within its stage (1-based). */
export function stageRound(plan: Pick<StagePlan, "firstRound">, round: number): number {
  return round - plan.firstRound + 1;
}
