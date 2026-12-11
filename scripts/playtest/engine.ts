/**
 * PLAYTEST ENGINE — a session of the water game driven without the server.
 *
 * Every rule comes from @wkwa/shared, the same functions the server calls: the stage plan
 * (stagePlan), the weather schedule and draw (hasWeather, drawWeather), the start map (startMap),
 * the pairing of powers and layers (pairedK, powerForLayer), the move checks (checkUse,
 * possibleUses) and the resolution of a round (resolveRound). What this file adds is only the
 * bookkeeping a session needs around them: whose turn, the map between rounds, the totals of a
 * stage, the collapse check at the end of a setup.
 *
 * Seats are fixed: seat 1 holds Pa (water board), 2 Pb (water company), 3 Pc (nature fund), 4 Pd
 * (farm advisory). In a real session the labels are randomised; with no humans that changes nothing.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type Bars,
  type BoardKey,
  barsOf,
  barWeightsOf,
  checkUse,
  type DecidedUse,
  drawWeather,
  type GameBoard,
  hasWeather,
  healthOf,
  isPracticeStage,
  K_LABELS,
  type KLabel,
  keyOfUse,
  LET_IN,
  type MapState,
  NO_WEATHER,
  P_LABELS,
  type PLabel,
  pairedK,
  parseBoard,
  possibleUses,
  powerForLayer,
  type Resolution,
  resolveRound,
  type Skin,
  SkinSchema,
  type StagePlan,
  seededRandom,
  stagePlan,
  startMap,
  type Use,
  type Weather,
} from "@wkwa/shared";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const COLLAPSE_LINE = LET_IN.collapseLine;
export const SEATS = [1, 2, 3, 4] as const;
export type Seat = (typeof SEATS)[number];

/** The power each seat holds for the whole session. */
export const POWER_OF_SEAT: Record<Seat, PLabel> = { 1: "Pa", 2: "Pb", 3: "Pc", 4: "Pd" };
const SEAT_OF_POWER: Record<PLabel, Seat> = { Pa: 1, Pb: 2, Pc: 3, Pd: 4 };

/** A record with one value per power, in label order (Pa, Pb, Pc, Pd). */
export const perPower = <T>(value: (p: PLabel) => T): Record<PLabel, T> =>
  Object.fromEntries(P_LABELS.map((p) => [p, value(p)])) as Record<PLabel, T>;

/** The water skin (config/skins/water.json), as the server loads it: every name players see. */
export const SKIN: Skin = SkinSchema.parse(
  JSON.parse(readFileSync(path.join(REPO_ROOT, "config", "skins", "water.json"), "utf8")),
);
export const POWER_NAME: Record<PLabel, string> = perPower((p) => SKIN.powers[p].name);
export const LAYER_NAME = Object.fromEntries(K_LABELS.map((k) => [k, SKIN.layers[k].name])) as Record<
  KLabel,
  string
>;

/** A stage's name as players see it: "Practice" (either practice), "Setup 1" or "Setup 2". */
export const stageTitle = (stage: string) =>
  stage === "setup1" || stage === "setup2" ? SKIN.stages[stage] : SKIN.stages.practice;

/** The let-in scenario's three boards. */
export function loadBoards(): Record<BoardKey, GameBoard> {
  const dir = path.join(REPO_ROOT, "scenarios", "let-in");
  const scenario = JSON.parse(readFileSync(path.join(dir, "scenario.json"), "utf8")) as {
    boards: Record<BoardKey, string>;
  };
  const read = (k: BoardKey) =>
    parseBoard(JSON.parse(readFileSync(path.join(dir, scenario.boards[k]), "utf8")));
  return { practice: read("practice"), a: read("a"), b: read("b") };
}

export interface SessionLayout {
  practice: boolean;
  order: "aligned-first" | "separated-first";
  separatedPairing: number;
  boardOrder: "a-b" | "b-a";
  roundsPerCondition: number;
}

/** The server's defaults (config.ts GameSetupSchema): practice on, aligned first, D1, boards a-b, 6 rounds. */
export const DEFAULT_LAYOUT: SessionLayout = {
  practice: true,
  order: "aligned-first",
  separatedPairing: 1,
  boardOrder: "a-b",
  roundsPerCondition: 6,
};

/**
 * The four layouts the LLM sweeps rotate through, so that the condition (aligned or separated) is not
 * confounded with the board or with the order: aligned-first/board A first, separated-first/A first,
 * aligned-first/B first, separated-first/B first.
 */
export const LAYOUT_ROTATION: readonly SessionLayout[] = [
  { ...DEFAULT_LAYOUT, order: "aligned-first", boardOrder: "a-b" },
  { ...DEFAULT_LAYOUT, order: "separated-first", boardOrder: "a-b" },
  { ...DEFAULT_LAYOUT, order: "aligned-first", boardOrder: "b-a" },
  { ...DEFAULT_LAYOUT, order: "separated-first", boardOrder: "b-a" },
];

/** A short tag of a layout, e.g. "af-ab" (aligned first, board A first) or "sf-ba". */
export const layoutTag = (l: Pick<SessionLayout, "order" | "boardOrder">) =>
  `${l.order === "aligned-first" ? "af" : "sf"}-${l.boardOrder === "a-b" ? "ab" : "ba"}`;

/** The stages of a session with this layout (the server's own stagePlan). */
export function stagesOf(layout: SessionLayout = DEFAULT_LAYOUT): StagePlan[] {
  return stagePlan({ game: { ...layout, practiceUntimed: true, skin: "water" } });
}

/** The layer each seat holds in a stage: pairedK(its power, the stage's pairing). */
export function layersOf(plan: StagePlan): Record<Seat, KLabel> {
  return Object.fromEntries(SEATS.map((s) => [s, pairedK(POWER_OF_SEAT[s], plan.pairing)])) as Record<
    Seat,
    KLabel
  >;
}

/** The seat whose power the given seat's layer fits (the seat it proposes for; itself when aligned). */
export function servedSeat(plan: StagePlan, seat: Seat): Seat {
  return SEAT_OF_POWER[powerForLayer(layersOf(plan)[seat])];
}

/** The seat holding the layer that fits this seat's power. */
export function advisorOf(plan: StagePlan, seat: Seat): Seat {
  return SEATS.find((s) => servedSeat(plan, s) === seat)!;
}

/**
 * Does a round of this stage have Part A (propose)? Every round does since rule set 14 (AR-130), in both
 * conditions: separated, a seat proposes for the seat its layer fits; aligned, it announces the use it
 * plans for itself (servedSeat is itself). `plan` is kept for the callers.
 */
export function hasProposals(_plan: StagePlan): boolean {
  return true;
}

/** Is this stage separated: does some seat's layer fit another seat's power? */
export function isSeparated(plan: StagePlan): boolean {
  return SEATS.some((s) => servedSeat(plan, s) !== s);
}

/**
 * The weather forecast of round `stageRound` of a stage, as flow.ts draws it. `seed` replaces the
 * board's weather seed (to vary the weather between bot runs); left out, the board's own is used.
 */
export function weatherOf(plan: StagePlan, board: GameBoard, stageRound: number, seed?: string): Weather {
  if (!hasWeather(plan.stage, stageRound)) return NO_WEATHER;
  return drawWeather(seed ? { ...board, weatherSeed: seed } : board, stageRound, LET_IN);
}

/**
 * Is `use` a valid use of power `p` this round? A reason when it is not, else null. `previous` are the
 * uses locked in in the previous round of this stage (no power on the same target two rounds running).
 */
export function checkMove(
  board: GameBoard,
  map: MapState,
  p: PLabel,
  use: Use,
  weather: Weather,
  previous: readonly Use[] = [],
): string | null {
  return checkUse(board.size, map, p, use, [], { weather, previous });
}

/** Every valid use of power `p` this round (`previous` as in checkMove). */
export function movesOf(
  board: GameBoard,
  map: MapState,
  p: PLabel,
  weather: Weather,
  previous: readonly Use[] = [],
): Use[] {
  return possibleUses(board.size, map, p, [], { weather, previous });
}

/** One seat's locked-in use (null = pass). */
export interface Move {
  seat: Seat;
  use: Use | null;
}

/** The uses of these moves (passes left out). */
export const usesOf = (moves: readonly { use: Use | null }[]): Use[] =>
  moves.flatMap((m) => (m.use ? [m.use] : []));

/**
 * Resolve a round with these moves (passes left out), as the server does. With `privatePoints: false`
 * the per-power private passes are skipped (the map, bars and health are the same; the points are not).
 */
export function resolveMoves(
  board: GameBoard,
  map: MapState,
  weather: Weather,
  moves: readonly Move[],
  options: { privatePoints?: boolean } = {},
): Resolution {
  const uses: DecidedUse[] = moves
    .filter((m): m is Move & { use: Use } => !!m.use)
    .map((m) => ({ seat: m.seat, seq: m.seat, slot: 1, p: POWER_OF_SEAT[m.seat], use: m.use }));
  return resolveRound({ board, map, weather, uses }, LET_IN, options);
}

/** The points power `p` would score with this one use alone (AR-77: a power scores only from its own uses). */
export function pointsAlone(board: GameBoard, map: MapState, weather: Weather, p: PLabel, use: Use): number {
  return resolveMoves(board, map, weather, [{ seat: SEAT_OF_POWER[p], use }]).points[p] ?? 0;
}

/**
 * The bars and system health of a map on this board: since rule set 15 the farms bar is weighted by the
 * board's crop yields and the nature bar by its habitat values (barWeightsOf), as the server counts them.
 * Pass a board known only in part (boardKnowing) for the bars as a seat without those layers works them out.
 */
export function mapHealth(map: MapState, board: GameBoard): { bars: Bars; health: number } {
  const bars = barsOf(map, LET_IN, barWeightsOf(board));
  return { bars, health: healthOf(bars) };
}

/** The board fields each power's layer fills, emptied: what a board holds of a layer nobody told you. */
const NO_LAYER: Record<PLabel, Partial<GameBoard>> = {
  Pa: { ground: {} },
  Pb: { wellSites: [] },
  Pc: { habitat: {} },
  Pd: { yields: {} },
};

/**
 * The board as a reader who knows only some layers works with it (a layer is named by the power it fits:
 * Pa ground types, Pb well sites, Pc habitat value, Pd crop yield). The fields of every other layer are
 * emptied, so, as on a player's screen (forecast.ts, K7): a well on a well site it does not know pumps its
 * cell and its side neighbours (the off-site footprint), a bar whose weights it does not know counts every
 * cell 1, and an unknown layer scores its power nothing. The map, the moves and the true resolution are
 * untouched: only a plan made on this board is.
 */
export function boardKnowing(board: GameBoard, knows: (p: PLabel) => boolean): GameBoard {
  const hidden = P_LABELS.filter((p) => !knows(p));
  return hidden.length ? Object.assign({ ...board }, ...hidden.map((p) => NO_LAYER[p])) : board;
}

/** Points per power, all 0 (a stage's running totals). */
export const zeroPoints = (): Record<PLabel, number> => perPower(() => 0);

/** Add a round's points to a stage's running totals (a power without points adds 0). */
export function addPoints(totals: Record<PLabel, number>, points: Partial<Record<PLabel, number>>): void {
  for (const p of P_LABELS) totals[p] += points[p] ?? 0;
}

/** Points per power rounded to 2 decimals, as the records store them (a power without points: 0). */
export const roundedPoints = (points: Partial<Record<PLabel, number>>): Record<PLabel, number> =>
  perPower((p) => round2(points[p] ?? 0));

/** The number of rounds of a stage. */
export const roundsOf = (plan: StagePlan) => plan.lastRound - plan.firstRound + 1;

export const isSetup = (plan: StagePlan) => !isPracticeStage(plan.stage);

/** Count the dead cells of a map. */
export const deadCells = (map: MapState) => Object.values(map.cells).filter((c) => c.lost).length;

export const sameMove = (a: Use | null, b: Use | null) =>
  a === null || b === null ? a === b : keyOfUse(a) === keyOfUse(b);

/** How a stage ended: its last round's health and bars, the collapse check (setups only), the rounded totals, the dead cells. */
export function stageFinal(
  plan: StagePlan,
  last: { health: number; bars: Bars },
  totals: Record<PLabel, number>,
  map: MapState,
): {
  health: number;
  bars: Bars;
  collapsed: boolean | null;
  totals: Record<PLabel, number>;
  deadCells: number;
} {
  return {
    health: last.health,
    bars: last.bars,
    collapsed: isSetup(plan) ? last.health < COLLAPSE_LINE : null,
    totals: roundedPoints(totals),
    deadCells: deadCells(map),
  };
}

export type { Bars, GameBoard, KLabel, MapState, PLabel, Resolution, StagePlan, Use, Weather };
export { P_LABELS, startMap };

/** A seeded random number generator from a string (the shared one the simulation runner uses). */
export const rng = (seed: string): (() => number) => seededRandom(seed);

export const round2 = (v: number) => Math.round(v * 100) / 100;
