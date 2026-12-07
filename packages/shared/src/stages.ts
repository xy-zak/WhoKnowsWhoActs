import { z } from "zod";
import type { SessionConfig } from "./config";
import type { LabelPairing } from "./labels";
import type { DeepReadonly } from "./state";

/* ═══════════════════════════════════════════════════════════════════════════
 * STAGES — the parts of one group's session (docs/GAME-RULES.md § 2):
 *
 *   practice   1 round on the practice board, in the condition of Setup 1 (optional)
 *   setup1     `roundsPerCondition` rounds on one matched board
 *   practice2  1 round on the practice board, in the condition of Setup 2 (optional)
 *   setup2     `roundsPerCondition` rounds on the other matched board
 *
 * One setup is the ALIGNED condition and the other the SEPARATED condition
 * (config.game.order). Every practice is played in the condition of the setup it
 * precedes (same labels, same pairing), so the players rehearse the arrangement they
 * are about to play. Rounds are numbered through the whole session: with the practice
 * on and 6 rounds per condition, round 1 is the first practice, rounds 2–7 Setup 1,
 * round 8 the second practice and rounds 9–14 Setup 2. Each stage starts on a fresh
 * board; scores and the collapse check belong to one stage (the collapse check only to
 * a setup, never to a practice).
 *
 * The id "practice" keeps meaning "the practice before Setup 1" (sessions recorded
 * before the second practice existed have only that one); "practice2" is new.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const STAGES = ["practice", "setup1", "practice2", "setup2"] as const;
export type StageId = (typeof STAGES)[number];
export const StageIdSchema = z
  .enum(STAGES)
  .describe("Part of the session: 'practice', 'setup1', 'practice2' or 'setup2'");

/** True for a practice stage ('practice' or 'practice2'): it never has a collapse check. */
export const isPracticeStage = (stage: StageId): boolean => stage === "practice" || stage === "practice2";

export const CONDITIONS = ["practice", "aligned", "separated"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const ConditionSchema = z
  .enum(CONDITIONS)
  .describe(
    "Condition of a stage: 'aligned' or 'separated' (never shown to players); a practice has the condition of the setup it precedes ('practice' only in sessions recorded before that rule)",
  );

/**
 * The rounds of a setup that have weather, counted within the setup: the weather is drawn and
 * forecast in these rounds and acts at their end, so it hits at the START of the next round
 * (rounds 3 to 6). Every other round of a setup, and every practice round, has none.
 */
export const WEATHER_SETUP_ROUNDS: readonly number[] = [2, 3, 4, 5];

/** Rounds as words: "2", "2 and 3", "2 to 5", or "1, 3, 5" when they are not consecutive. */
export function roundsText(rounds: readonly number[]): string {
  const first = rounds[0];
  const last = rounds.at(-1);
  if (first === undefined || last === undefined || rounds.length === 1) return String(first ?? "");
  if (last - first === rounds.length - 1)
    return rounds.length === 2 ? `${first} and ${last}` : `${first} to ${last}`;
  return rounds.join(", ");
}

/** The setup rounds the weather is forecast in ("2 to 5") and the rounds it hits, one later ("3 to 6"). */
export const WEATHER_ROUNDS_TEXT = {
  forecast: roundsText(WEATHER_SETUP_ROUNDS),
  hits: roundsText(WEATHER_SETUP_ROUNDS.map((r) => r + 1)),
} as const;

/** True when round `stageRound` of a stage has a weather forecast (setup rounds in WEATHER_SETUP_ROUNDS only). */
export function hasWeather(stage: StageId, stageRound: number): boolean {
  return !isPracticeStage(stage) && WEATHER_SETUP_ROUNDS.includes(stageRound);
}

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
  const add = (stage: StageId, condition: Condition, board: BoardKey, rounds: number) => {
    out.push({
      stage,
      condition,
      board,
      pairing: condition === "aligned" ? aligned : separated,
      firstRound: round,
      lastRound: round + rounds - 1,
    });
    round += rounds;
  };
  if (g.practice) add("practice", c1, "practice", 1);
  add("setup1", c1, b1, n);
  if (g.practice) add("practice2", c2, "practice", 1);
  add("setup2", c2, b2, n);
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
