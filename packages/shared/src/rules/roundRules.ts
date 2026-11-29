import type { ActionKind } from "../labels";
import { actionsOf, activeSeats, type ReadonlyGameState } from "../state";
import type { ValidationResult } from "./validators";

/*
 * Round rules (RoundSpecSchema.rule in config.ts): what counts as "a round".
 *  - quota:  the round resolves as soon as every active seat has locked in.
 *  - manual: only the facilitator (or the time limit) ends the round.
 * In both, the time limit locks in every seat that has not locked in yet, with what it planned.
 * Quotas: `propose` caps proposals (null = unlimited); `decide` is the number of uses each seat
 * plans and locks in per round.
 */

export function quotaLimit(state: ReadonlyGameState, kind: ActionKind): number | null {
  return state.roundSpec?.quota[kind] ?? null;
}

/** Proposals made / uses locked in by `seat` this round (revoked ones do not count). */
export function quotaUsed(state: ReadonlyGameState, seat: number, kind: ActionKind): number {
  return actionsOf(state, seat, state.round, kind).length;
}

/** May `seat` make another proposal right now (proposal quota)? */
export function checkQuota(state: ReadonlyGameState, seat: number, kind: ActionKind): ValidationResult {
  const limit = quotaLimit(state, kind);
  if (limit === null) return { ok: true };
  const used = quotaUsed(state, seat, kind);
  if (used >= limit) {
    return {
      ok: false,
      reason: "quota_exhausted",
      detail: `No ${kind === "propose" ? "proposals" : "uses"} left this round (${used}/${limit})`,
    };
  }
  return { ok: true };
}

/** Is the current round finished by its rule (checked after every lock-in and withdrawal)? Never for 'manual'. */
export function roundIsComplete(state: ReadonlyGameState): boolean {
  if ((state.roundSpec?.rule ?? "quota") !== "quota") return false;
  const seats = activeSeats(state);
  return seats.length > 0 && seats.every((s) => s.lockedIn);
}
