import type { PLabel } from "../labels";
import {
  currentBoard,
  currentStage,
  type DeepReadonly,
  lastResolution,
  type ReadonlyGameState,
} from "../state";
import type { GameBoard } from "./boardFile";
import { type Bars, type BarWeights, EQUAL_WEIGHTS, type MapState } from "./model";
import { barsOf, barWeightsOf, type DecidedUse, healthOf, type Resolution, resolveRound } from "./resolve";
import { powerForLayer, type RoundInfo } from "./roles";
import { DEFAULT_GAME_RULES, type GameRules, getGameRules, weightsBars } from "./rules";
import type { Use } from "./uses";
import { NO_WEATHER } from "./weather";

/** A read-only view of the state, as the plain type the pure rules take (they never change their inputs). */
const plain = <T>(v: DeepReadonly<T>): T => v as T;

/* Glue between the game rules and the session state. Used by the server (to
 * resolve a round and record the result), by the projections and by the
 * clients. */

/** The rule set of a session (the one recorded at creation, else the configured one). */
export function rulesFor(state: ReadonlyGameState): GameRules {
  const id = state.rules?.id ?? state.config.rules ?? DEFAULT_GAME_RULES;
  const rules = getGameRules(id);
  if (!rules) throw new Error(`Unknown game rules '${id}'`);
  return rules;
}

/**
 * What each cell weighs in the bars of this session on `board` (BarWeights): the board's crop yield and
 * habitat value under rule set 15 and later, every cell 1 for a session recorded with an earlier version
 * (weightsBars). Only the server and the facilitator use it: they hold every layer.
 */
export function barWeightsFor(
  state: ReadonlyGameState,
  board: DeepReadonly<GameBoard> | null = currentBoard(state),
): BarWeights {
  // a session not created yet (no recorded rule set) plays the current rules
  return board && weightsBars(state.rules) ? barWeightsOf(board) : EQUAL_WEIGHTS;
}

/** The bars and system health of `map` in this session (its board's weights, barWeightsFor). */
export function barsIn(
  state: ReadonlyGameState,
  map: DeepReadonly<MapState>,
  board: DeepReadonly<GameBoard> | null = currentBoard(state),
): { bars: Bars; health: number } {
  const bars = barsOf(map, rulesFor(state).numbers, barWeightsFor(state, board));
  return { bars, health: healthOf(bars) };
}

/** The bound, active seat holding power `p` (null when nobody does). */
export function seatWithPower(state: ReadonlyGameState, p: PLabel): number | null {
  const s = Object.values(state.seats).find((x) => x.bound && !x.withdrawn && x.p === p);
  return s ? s.seat : null;
}

/** The bound, active seat holding the knowledge layer that fits power `p` (null when nobody does). */
export function seatHoldingLayerFor(state: ReadonlyGameState, p: PLabel): number | null {
  const s = Object.values(state.seats).find(
    (x) => x.bound && !x.withdrawn && x.k && powerForLayer(x.k) === p,
  );
  return s ? s.seat : null;
}

/** The power a seat proposes uses of: the one its knowledge layer fits (its own when aligned). */
export function proposalPowerOf(state: ReadonlyGameState, seat: number): PLabel | null {
  const k = state.seats[seat]?.k;
  return k ? powerForLayer(k) : null;
}

/** Uses per seat this round (the decide quota), at least 1. */
export function usesPerRound(state: ReadonlyGameState): number {
  return Math.max(1, state.roundSpec?.quota.decide ?? state.config.defaultRound.quota.decide ?? 1);
}

/** A seat's planned uses this round, one entry per slot (null = empty). */
export function planOf(state: ReadonlyGameState, seat: number): Array<Use | null> {
  const plan = state.plans[seat] ?? [];
  return Array.from({ length: usesPerRound(state) }, (_, i) => {
    const u = plan[i];
    return u ? plain<Use>(u) : null;
  });
}

/** The locked-in (non-revoked) uses of a round, as the resolution needs them. */
export function decidedUses(state: ReadonlyGameState, round: number = state.round): DecidedUse[] {
  return state.actions
    .filter((a) => a.kind === "decide" && a.round === round && !a.revoked && a.p)
    .map((a) => ({ seat: a.seat, seq: a.seq, slot: a.slot ?? 1, p: a.p!, use: plain<Use>(a.use) }));
}

/**
 * What the checks of the current round may know besides the map: its weather (a Shelter needs some)
 * and the uses locked in in the previous round of this stage (a power may not use the same target
 * two rounds running).
 */
export function roundInfoFor(state: ReadonlyGameState): RoundInfo {
  const res = lastResolution(state);
  const previous = res && res.round < state.round ? decidedUses(state, res.round).map((u) => u.use) : [];
  return { weather: state.weather ?? null, previous };
}

/** Resolve the current round from the state (the server records the result in RoundResolved). */
export function resolveCurrentRound(state: ReadonlyGameState): Resolution | null {
  const board = currentBoard(state);
  if (!board || !state.map) return null;
  return resolveRound(
    {
      board,
      map: state.map,
      weather: state.weather ?? NO_WEATHER,
      uses: decidedUses(state),
      weights: barWeightsFor(state, board),
    },
    rulesFor(state).numbers,
  );
}

/** Private points per seat, from the points per power of a resolution. */
export function seatPointsOf(
  state: ReadonlyGameState,
  points: Readonly<Partial<Record<PLabel, number>>>,
): Record<number, number> {
  const out: Record<number, number> = {};
  for (const s of Object.values(state.seats)) if (s.bound && s.p) out[s.seat] = points[s.p] ?? 0;
  return out;
}

/** Every seat's private score in the current stage so far (sum of its points over the stage's resolved rounds). */
export function stageTotals(state: ReadonlyGameState): Record<number, number> {
  const st = currentStage(state);
  const last = st ? state.resolutions.filter((r) => r.stage === st.stage).at(-1) : undefined;
  const out: Record<number, number> = {};
  for (const s of Object.values(state.seats)) if (s.bound) out[s.seat] = last?.seatTotals[s.seat] ?? 0;
  return out;
}

/**
 * The bars and system health of the map now (null before the first stage starts), worked out on the
 * server with every layer (rule set 15 weights them): public numbers, sent to every player.
 */
export function healthNow(state: ReadonlyGameState): { bars: Bars; health: number } | null {
  if (!state.map) return null;
  return barsIn(state, state.map);
}
