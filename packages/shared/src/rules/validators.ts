import type { PayloadOf } from "../events";
import { lineOnBoard, onBoard } from "../game/geometry";
import { POWER_OF } from "../game/model";
import { planOf, proposalPowerOf, usesPerRound } from "../game/session";
import { checkUse, type Use } from "../game/uses";
import type { PLabel } from "../labels";
import { currentBoard, type ReadonlyGameState } from "../state";
import { checkQuota } from "./roundRules";

/**
 * What a player asks the server to do with their power:
 *  - `propose` a use of the power their knowledge layer fits (shown to everyone, no effect);
 *  - `plan` a use of their own power into one of their slots (or clear the slot with `use: null`);
 *  - `lock` in their plan for this round (final; it resolves with everyone's at the end of the round).
 */
export type IntentKind = "propose" | "plan" | "lock";
export interface Intent {
  kind: IntentKind;
  use?: Use | null;
  /** plan: which slot (1-based). */
  slot?: number;
}

export type RejectionReason = PayloadOf<"IntentRejected">["reason"];
export type ValidationResult = { ok: true } | { ok: false; reason: RejectionReason; detail: string };

/**
 * A validator inspects the state and an intent and either lets it through or
 * rejects it with a reason. Validators run in order; the first rejection wins.
 * Harness checks (round active, paused, seat, quota) and the game's own check
 * (`useAllowed`, which asks game/uses.ts) live here. Add a unit test in
 * packages/shared/test when you add one.
 */
export type Validator = (state: ReadonlyGameState, seat: number, intent: Intent) => ValidationResult;

const OK: ValidationResult = { ok: true };

export const roundIsActive: Validator = (state) =>
  state.phase === "round_active"
    ? OK
    : { ok: false, reason: "round_not_active", detail: "No round is active right now" };

export const notPaused: Validator = (state) =>
  state.paused ? { ok: false, reason: "paused", detail: "The game is paused" } : OK;

export const seatIsActive: Validator = (state, seat) => {
  const s = state.seats[seat];
  if (!s?.bound || s.withdrawn)
    return { ok: false, reason: "seat_inactive", detail: "This seat is not active" };
  return OK;
};

/** Plans and lock-ins stop once the seat has locked in (proposals may go on: the talk does). */
export const notLockedIn: Validator = (state, seat, intent) =>
  intent.kind !== "propose" && state.seats[seat]?.lockedIn
    ? { ok: false, reason: "locked", detail: "You have already locked in this round" }
    : OK;

/** Every cell and line of the use is on the map. */
export const targetOnBoard: Validator = (state, _seat, intent) => {
  const use = intent.use;
  const b = state.board;
  if (!use || !b) return OK;
  const on =
    use.power === "rule"
      ? true
      : use.power === "well"
        ? onBoard(b, use.cell)
        : use.power === "parcel"
          ? use.cells.every((c) => onBoard(b, c))
          : lineOnBoard(b, use.line);
  return on ? OK : { ok: false, reason: "unknown_region", detail: "That target is not on the map" };
};

/** Proposal quota; a planned use must go into one of the seat's slots. */
export const quotaAllows: Validator = (state, seat, intent) => {
  if (intent.kind === "propose") return checkQuota(state, seat, "propose");
  if (intent.kind === "plan") {
    const n = usesPerRound(state);
    const slot = intent.slot ?? 0;
    if (!Number.isInteger(slot) || slot < 1 || slot > n)
      return {
        ok: false,
        reason: "quota_exhausted",
        detail: `You have ${n} use${n === 1 ? "" : "s"} this round (slot ${slot} does not exist)`,
      };
  }
  return OK;
};

const rule = (detail: string): ValidationResult => ({ ok: false, reason: "rule", detail });

/**
 * The game's check: a proposal must be a use of the power the proposer's layer fits; a planned use
 * must be a valid use of the seat's own power that does not clash with its other slot(s); a lock-in
 * must lock in a plan whose uses are all valid together.
 */
export const useAllowed: Validator = (state, seat, intent) => {
  const s = state.seats[seat];
  const board = currentBoard(state);
  if (!board || !state.map) return rule("There is no map yet");
  const map = state.map;
  if (intent.kind === "propose") {
    const power = proposalPowerOf(state, seat);
    if (!power) return rule("You have no knowledge layer yet");
    if (!intent.use) return rule("A proposal needs a use");
    if (intent.use.power !== POWER_OF[power])
      return rule("You can only propose uses of the power your knowledge layer fits");
    const why = checkUse(board.size, map, power, intent.use);
    return why ? rule(why) : OK;
  }
  if (!s?.p) return rule("You have no power yet");
  const p: PLabel = s.p;
  const plan = planOf(state, seat);
  if (intent.kind === "plan") {
    if (!intent.use) return OK; // clearing a slot
    const others = plan.filter((_, i) => i !== (intent.slot ?? 0) - 1);
    const why = checkUse(board.size, map, p, intent.use, others);
    return why ? rule(why) : OK;
  }
  // lock: the whole plan must hold together
  for (let i = 0; i < plan.length; i++) {
    const use = plan[i];
    if (!use) continue;
    const why = checkUse(
      board.size,
      map,
      p,
      use,
      plan.filter((_, j) => j !== i),
    );
    if (why) return rule(`Use ${i + 1}: ${why}`);
  }
  return OK;
};

/**
 * Default validators. A decision never needs a proposal first: whether this use had been proposed
 * (and by whom) is recorded in DecisionMade.priorProposals for analysis.
 */
export const DEFAULT_VALIDATORS: Validator[] = [
  roundIsActive,
  notPaused,
  seatIsActive,
  notLockedIn,
  targetOnBoard,
  quotaAllows,
  useAllowed,
];

export function validateIntent(
  state: ReadonlyGameState,
  seat: number,
  intent: Intent,
  validators: Validator[] = DEFAULT_VALIDATORS,
): ValidationResult {
  for (const v of validators) {
    const r = v(state, seat, intent);
    if (!r.ok) return r;
  }
  return OK;
}
