import { z } from "zod";
import type { Board } from "./board";
import { type BoardFileData, BoardFileSchema, type GameBoard, parseBoard } from "./game/boardFile";
import { BOARD_KEYS, type BoardKey } from "./stages";

/* ═══════════════════════════════════════════════════════════════════════════
 * A SCENARIO = the set of boards one group plays: a practice board and two
 * matched boards, A and B, one for each condition (requirement M4). Which
 * board goes with which setup is chosen per session (config.game.boardOrder).
 *
 *   scenarios/<id>/scenario.json   { id, title, version, description,
 *                                    boards: { practice: "practice.json", a: "board-a.json", b: "board-b.json" } }
 *   scenarios/<id>/<board>.json    a board file (game/boardFile.ts)
 *
 * The three board files are stored whole in SessionCreated, so a session
 * replays the same even when the files change later.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const ScenarioFileSchema = z.object({
  id: z.string().regex(/^[a-z0-9-_]+$/),
  title: z.string(),
  version: z.string(),
  description: z.string().default(""),
  boards: z
    .object({ practice: z.string(), a: z.string(), b: z.string() })
    .describe(
      "Board files (paths relative to scenario.json): the practice board and the matched boards A and B",
    ),
});

/** A fully loaded scenario, as held by the server. */
export interface Scenario {
  id: string;
  title: string;
  version: string;
  description: string;
  /** The board files, defaults filled in (stored in SessionCreated). */
  files: Record<BoardKey, BoardFileData>;
  /** The same boards, read. */
  boards: Record<BoardKey, GameBoard>;
  /** SHA-256 of the loaded scenario (for reproducibility). */
  hash: string;
}

/** Read the three board files of a scenario; throws when one is broken or the sizes differ. */
export function readScenarioBoards(input: Record<BoardKey, unknown>): {
  files: Record<BoardKey, BoardFileData>;
  boards: Record<BoardKey, GameBoard>;
} {
  const files = {} as Record<BoardKey, BoardFileData>;
  const boards = {} as Record<BoardKey, GameBoard>;
  for (const key of BOARD_KEYS) {
    try {
      files[key] = BoardFileSchema.parse(input[key]);
      boards[key] = parseBoard(files[key]);
    } catch (e) {
      throw new Error(`Board '${key}': ${(e as Error).message}`);
    }
  }
  const size = (b: GameBoard) => `${b.size.cols}×${b.size.rows}`;
  if (new Set(BOARD_KEYS.map((k) => size(boards[k]))).size !== 1)
    throw new Error("The three boards of a scenario must have the same size");
  return { files, boards };
}

/** The board size of a scenario (all its boards share it). */
export function scenarioSize(s: Pick<Scenario, "boards">): Board {
  return s.boards.a.size;
}
