import type { PLabel } from "../labels";
import type { DeepReadonly } from "../state";
import type { GameBoard } from "./boardFile";
import { type ForecastInput, runForecast } from "./forecast";
import type { GameNumbers } from "./numbers";
import { type LayerView, roleOfLayer, type Use } from "./roles";

/* ═══════════════════════════════════════════════════════════════════════════
 * VALUE — what a use is worth to the player who holds the layer for its power
 * (AR-75): the power's private points with the use against without it, on the
 * forecast board with the layer's own field filled from the player's view.
 *
 * A use shows its value to you whenever you hold the layer for its power: in
 * the aligned condition your own planned uses can show it, in the separated
 * one only the proposals you make (your layer fits another power). It is
 * worked out on the player's own screen and never sent, so a proposal does not
 * carry the knowledge to the others: the conversation stays what the study
 * measures. Like the forecast it knows only the viewer's own uses, none of the
 * other players', and skips the weather: points are counted before it acts.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** The power a layer fits, as a P label (the power whose points it counts). */
export function layerFits(layer: Pick<LayerView, "k">): PLabel {
  return roleOfLayer(layer.k).p;
}

/** The private points of the power `layer` fits, if these uses of it acted (and no others). */
export function pointsWith(
  input: ForecastInput,
  layer: DeepReadonly<LayerView>,
  uses: readonly Use[],
): number {
  const role = roleOfLayer(layer.k);
  const board = role.layer.toBoard(layer as never);
  const { res } = runForecast({ ...input, mine: { power: role.p, uses } }, board);
  return res.points[role.p];
}

/**
 * What `use` is worth, in points of the power the layer fits: the points with it (and `alongside`, the
 * viewer's other uses of that power) minus the points without it. Null when the layer does not fit its power.
 */
export function valueOfUse(
  input: ForecastInput,
  layer: DeepReadonly<LayerView>,
  use: DeepReadonly<Use>,
  alongside: readonly Use[] = [],
): number | null {
  if (roleOfLayer(layer.k).power !== use.power) return null;
  const others = alongside.filter((u) => u.power === use.power);
  const v = pointsWith(input, layer, [...others, use as Use]) - pointsWith(input, layer, others);
  return Math.round(v * 1000) / 1000;
}

/**
 * What `use` earns, cell by cell, in points of the power the layer fits (Role.cellPoints): with it and
 * `alongside` acting (and no one else's uses), the cells its own record earns on. Null when the layer
 * does not fit its power. The play screen draws them as squares on the tiles the use reaches.
 */
export function cellPointsWith(
  input: ForecastInput,
  layer: DeepReadonly<LayerView>,
  use: DeepReadonly<Use>,
  alongside: readonly Use[] = [],
): Record<string, number> | null {
  const role = roleOfLayer(layer.k);
  if (role.power !== use.power) return null;
  const uses = [...alongside.filter((u) => u.power === use.power), use as Use];
  const run = runForecast({ ...input, mine: { power: role.p, uses } }, role.layer.toBoard(layer as never));
  // the viewer's uses carry seqs −1, −2, … in order (runForecast): the use is the last
  const records =
    (run.res.records as unknown as Record<string, readonly { seq: number }[]>)[role.power] ?? [];
  const record = records.find((r) => r.seq === -uses.length);
  return record ? (role.cellPoints as CellPoints)(run.board, record, run.numbers) : {};
}

type CellPoints = (board: GameBoard, record: unknown, numbers: GameNumbers) => Record<string, number>;
