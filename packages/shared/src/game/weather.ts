import { z } from "zod";
import { seededRandom } from "../ids";
import { hasWeather, type StageId } from "../stages";
import type { DeepReadonly } from "../state";
import type { GameBoard } from "./boardFile";
import { CellIdSchema, compareCells } from "./geometry";
import { type GameNumbers, LET_IN } from "./numbers";

/* ═══════════════════════════════════════════════════════════════════════════
 * WEATHER (AR-31) — every round a new random draw makes a third of the cells
 * wetter (+1), a third drier (−1) and leaves the rest as they are.
 *
 * The draw comes from the board's weather seed and the round number within
 * the condition, so every group that plays a board gets the same weather
 * (requirement V7). It is a FORECAST (AR-59): shown to the players while
 * they act in a round, it acts once their uses have (and dead cells have
 * died), so it opens the next round before anyone acts. The last round of a
 * condition has none. It is recorded in RoundStarted, so replay never draws
 * it again.
 * ═══════════════════════════════════════════════════════════════════════════ */

export const WeatherSchema = z
  .object({
    wetter: z.array(CellIdSchema).describe("Cells that get wetter (+1) at the start of the next round"),
    drier: z.array(CellIdSchema).describe("Cells that get drier (−1) at the start of the next round"),
  })
  .describe(
    "The weather forecast in a round, acting at the start of the next: the other cells stay as they are",
  );
export type Weather = z.infer<typeof WeatherSchema>;

export const NO_WEATHER: Weather = { wetter: [], drier: [] };

// forecastHasWeather lives in roles/role.ts (beside RoundInfo), so the roles can use it without an import cycle
export { forecastHasWeather } from "./roles/role";

/** The weather of round `stageRound` (1-based, within the condition) on a board. Pure: same board and round, same draw. */
export function drawWeather(
  board: DeepReadonly<GameBoard>,
  stageRound: number,
  numbers: GameNumbers = LET_IN,
): Weather {
  const cells = [...board.cells];
  const rng = seededRandom(`${board.weatherSeed}:${stageRound}`);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j]!, cells[i]!];
  }
  const wet = Math.round(cells.length * numbers.weather.wetterShare);
  const dry = Math.round(cells.length * numbers.weather.drierShare);
  return {
    wetter: cells.slice(0, wet).sort(compareCells),
    drier: cells.slice(wet, wet + dry).sort(compareCells),
  };
}

/** The weather of round `stageRound` of a stage: drawn in the rounds that have it (hasWeather), none in the others. */
export function weatherOfRound(
  board: DeepReadonly<GameBoard>,
  stage: StageId,
  stageRound: number,
  numbers: GameNumbers = LET_IN,
): Weather {
  return hasWeather(stage, stageRound) ? drawWeather(board, stageRound, numbers) : NO_WEATHER;
}
