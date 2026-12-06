import { powerForLayer } from "../game/roles";
import type { ActionKind } from "../labels";
import { actionsOf, activeSeats, type ReadonlyGameState, type RoundPart, seatsYetToPropose } from "../state";

/*
 * Round rules (RoundSpecSchema.rule in config.ts): what counts as "a round".
 *  - quota:  the round resolves as soon as every active seat has locked in.
 *  - manual: only the facilitator (or the time limit) ends the round.
 * In both, the time limit locks in every seat that has not locked in yet, with what it planned.
 * `quota.decide` is the number of uses each seat plans and locks in per round.
 *
 * The two parts of a round (state.roundPart): a round where some seat's layer fits another seat's
 * power (separated) opens in Part A, "propose": every active seat makes exactly one proposal (a new
 * one replaces its earlier one; no plans, no lock-in). The moment every active seat has a live
 * proposal, the round moves to Part B, "act" (RoundPartChanged): plan, lock in; proposals closed.
 * A round where every seat's layer fits its own power (aligned) opens in Part B. One time limit
 * covers both parts. Proposals no longer have a quota: a seat holds PROPOSALS_PER_SEAT live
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
 * The part a round opens in, from the seats' pairing (call after the stage's LabelsAssigned):
 * "act" when every active seat's layer fits its own power (aligned, also in a practice), else
 * "propose". Decided by the pairing, never by the condition's name.
 */
export function openingPartOf(state: ReadonlyGameState): RoundPart {
  const seats = activeSeats(state).filter((s) => s.k && s.p);
  return seats.some((s) => powerForLayer(s.k!) !== s.p) ? "propose" : "act";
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
