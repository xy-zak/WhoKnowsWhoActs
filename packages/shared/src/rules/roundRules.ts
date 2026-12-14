import type { ActionKind } from "../labels";
import { actionsOf, activeSeats, type ReadonlyGameState, type RoundPart, seatsYetToPropose } from "../state";

/*
 * Round rules (RoundSpecSchema.rule in config.ts): what counts as "a round".
 *  - quota:  the round resolves as soon as every active seat has locked in.
 *  - manual: only the facilitator (or the time limit) ends the round.
 * In both, the time limit locks in every seat that has not locked in yet, with what it planned.
 * `quota.decide` is the number of uses each seat plans and locks in per round.
 *
 * The two parts of a round (state.roundPart): every round opens in Part A, "propose", in both
 * conditions (rule set 14, AR-130): every active seat makes exactly one public proposal, a use of the
 * power its layer fits (a new one replaces its earlier one; no plans, no lock-in). When separated
 * that is another seat's power: the proposal passes knowledge on. When aligned it is the seat's own:
 * the proposal announces the use it plans. The moment every active seat has a live proposal, the
 * round moves to Part B, "act" (RoundPartChanged): plan, lock in; proposals closed. Up to rule set 13
 * an aligned round opened in Part B. One time limit covers both parts. Proposals no longer have a quota: a seat holds PROPOSALS_PER_SEAT live
 * proposal (`quota.propose` in older configs is ignored).
 */

/** Live proposals a seat holds in Part A: one (a new proposal replaces it). */
export const PROPOSALS_PER_SEAT = 1;

export function quotaLimit(state: ReadonlyGameState, kind: ActionKind): number | null {
  if (kind === "propose") return PROPOSALS_PER_SEAT;
  return state.roundSpec?.quota[kind] ?? null;
}

/** Live proposals / uses locked in by `seat` this round (revoked ones do not count). */
export function quotaUsed(state: ReadonlyGameState, seat: number, kind: ActionKind): number {
  return actionsOf(state, seat, state.round, kind).length;
}

/**
 * The part a round opens in (call after the stage's LabelsAssigned): "propose" whenever an active seat
 * holds a layer and a power, aligned or separated, practice or setup (rule set 14, AR-130), so both
 * conditions have the same two parts and the same clock; "act" only when no seat holds a layer.
 */
export function openingPartOf(state: ReadonlyGameState): RoundPart {
  return activeSeats(state).some((s) => s.k && s.p) ? "propose" : "act";
}

/** Is Part A of the current round done: every active seat holding a layer has a live proposal? */
export function everyoneHasProposed(state: ReadonlyGameState): boolean {
  if (state.phase !== "round_active" || state.roundPart !== "propose") return false;
  return activeSeats(state).some((s) => s.k !== null) && seatsYetToPropose(state).length === 0;
}

/** Is the current round finished by its rule (checked after every lock-in and withdrawal)? Never for 'manual'. */
export function roundIsComplete(state: ReadonlyGameState): boolean {
  if ((state.roundSpec?.rule ?? "quota") !== "quota") return false;
  const seats = activeSeats(state);
  return seats.length > 0 && seats.every((s) => s.lockedIn);
}
