import { roundSpecFor } from "../config";
import type { PayloadOf } from "../events";
import { pairedK } from "../labels";
import { openingPartOf, PROPOSALS_PER_SEAT } from "../rules/roundRules";
import { isPracticeStage, stageOfRound, stageRound } from "../stages";
import {
  actionsOf,
  currentBoard,
  currentStage,
  lastResolution,
  type ReadonlyGameState,
  seatList,
  seatsYetToPropose,
} from "../state";
import { startMap } from "./boardFile";
import { belowCollapseLine } from "./resolve";
import {
  barsIn,
  planOf,
  proposalPowerOf,
  resolveCurrentRound,
  roundInfoFor,
  rulesFor,
  seatPointsOf,
  seatWithPower,
  stageTotals,
  usesPerRound,
} from "./session";
import { checkUse, normaliseUse, sameUse, targetOfUse, type Use } from "./uses";
import { weatherOfRound } from "./weather";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE FLOW OF A SESSION — the payloads of the game's events, built from the
 * state. The server appends them in this order (SessionManager), and the
 * tests build sessions with the same functions, so both agree:
 *
 *   start of a round   [StageStarted + LabelsAssigned when a stage begins] → RoundStarted (with the weather
 *                      and the part it opens in: "propose", in both conditions since rule set 14)
 *   Part A (propose)   [ActionRevoked (by = replaced)] → ProposalMade, per proposal; once every active
 *                      seat has one (or the facilitator moves on): RoundPartChanged (part = act)
 *   Part B (act)       UsePlanned · DecisionMade × uses + SeatLockedIn
 *   end of the round   [DecisionMade + SeatLockedIn for every seat not locked in] → RoundResolved
 *                      → RoundCompleted → [StageCompleted at the end of a stage]
 *
 * Every function is pure; each takes the state as it is when its event is
 * appended (after the events before it were applied).
 * ═══════════════════════════════════════════════════════════════════════════ */

/** StageStarted and the stage's LabelsAssigned, when `round` begins a new stage (null otherwise). */
export function stageStartFor(
  state: ReadonlyGameState,
  round: number,
): { started: PayloadOf<"StageStarted">; labels: PayloadOf<"LabelsAssigned"> } | null {
  const plan = stageOfRound(state.config, round);
  if (!plan || currentStage(state)?.stage === plan.stage || !state.boards) return null;
  const assignments = seatList(state)
    .filter((s) => s.p)
    .map((s) => {
      const k = pairedK(s.p!, plan.pairing);
      return { seat: s.seat, k, p: s.p!, view: k };
    });
  return {
    started: {
      stage: plan.stage,
      condition: plan.condition,
      board: plan.board,
      boardId: state.boards[plan.board].id,
      pairing: { ...plan.pairing },
      firstRound: plan.firstRound,
      lastRound: plan.lastRound,
    },
    labels: { assignments, method: "condition", seed: null, pairing: { ...plan.pairing }, stage: plan.stage },
  };
}

/**
 * RoundStarted for `round` (call after the stage has started): the round spec and the weather forecast
 * for the start of the next round (it acts at the end of this round's resolution). Only setup rounds
 * 2 to 5 have weather (WEATHER_SETUP_ROUNDS in stages.ts), so it hits at the start of rounds 3 to 6;
 * every other round, and every practice round, has none.
 */
export function roundStartFor(
  state: ReadonlyGameState,
  round: number,
  startedBy: "facilitator" | "auto",
): PayloadOf<"RoundStarted"> {
  const plan = stageOfRound(state.config, round);
  const board = currentBoard(state);
  if (!plan || !board) throw new Error(`Round ${round} has no stage or board`);
  const sr = stageRound(plan, round);
  return {
    round,
    stage: plan.stage,
    stageRound: sr,
    spec: roundSpecFor(state.config, round, plan.stage),
    weather: weatherOfRound(board, plan.stage, sr, rulesFor(state).numbers),
    startedBy,
    part: openingPartOf(state),
  };
}

/**
 * RoundPartChanged moving the current round to Part B (act): because every active seat has proposed,
 * or because the facilitator moved it on (`note`: their reason). Null when the round is not in Part A.
 */
export function partChangeFor(
  state: ReadonlyGameState,
  reason: PayloadOf<"RoundPartChanged">["reason"],
  note: string | null,
  msSinceRoundStart: number,
): PayloadOf<"RoundPartChanged"> | null {
  if (state.phase !== "round_active" || state.roundPart !== "propose") return null;
  return {
    round: state.round,
    part: "act",
    reason,
    note: reason === "facilitator" ? note || null : null,
    waitingFor: seatsYetToPropose(state),
    msSinceRoundStart,
  };
}

/**
 * ActionRevoked for the live proposal(s) a new proposal of `seat` replaces (a seat holds one live
 * proposal in Part A). Empty when the seat has none.
 */
export function replacedProposalsFor(state: ReadonlyGameState, seat: number): PayloadOf<"ActionRevoked">[] {
  const live = actionsOf(state, seat, state.round, "propose");
  // keep the newest PROPOSALS_PER_SEAT - 1 (none): the new proposal takes the free place
  return live.slice(0, Math.max(0, live.length - (PROPOSALS_PER_SEAT - 1))).map((a) => ({
    targetSeq: a.seq,
    targetType: "ProposalMade" as const,
    targetSeat: seat,
    regionId: a.regionId,
    reason: "replaced",
    by: "replaced" as const,
  }));
}

/** Seats (sorted) that proposed `use` earlier this round. */
function proposersOf(state: ReadonlyGameState, use: Use): number[] {
  return [
    ...new Set(
      state.actions
        .filter((a) => a.kind === "propose" && a.round === state.round && !a.revoked && sameUse(a.use, use))
        .map((a) => a.seat),
    ),
  ].sort((x, y) => x - y);
}

/** ProposalMade for an accepted proposal of `seat`. */
export function proposalFor(
  state: ReadonlyGameState,
  seat: number,
  use: Use,
  msSinceRoundStart: number,
): PayloadOf<"ProposalMade"> {
  const power = proposalPowerOf(state, seat);
  if (!power) throw new Error(`Seat ${seat} has no layer`);
  const u = normaliseUse(use);
  // every proposal of the seat this round, also the ones it replaced or the facilitator revoked
  const made = state.actions.filter(
    (a) => a.kind === "propose" && a.seat === seat && a.round === state.round,
  );
  return {
    regionId: targetOfUse(u),
    use: u,
    power,
    forSeat: seatWithPower(state, power),
    quotaUsed: made.length + 1,
    quotaLimit: PROPOSALS_PER_SEAT,
    priorProposals: proposersOf(state, u),
    msSinceRoundStart,
  };
}

/** UsePlanned for an accepted plan of `seat`. */
export function planFor(slot: number, use: Use | null, msSinceRoundStart: number): PayloadOf<"UsePlanned"> {
  const u = use ? normaliseUse(use) : null;
  return { slot, use: u, regionId: u ? targetOfUse(u) : null, msSinceRoundStart };
}

/**
 * The lock-in of `seat`: one DecisionMade per planned use, then SeatLockedIn. Empty slots are
 * passes; a planned use that is no longer valid (it never should be) is dropped as a pass.
 */
export function lockInFor(
  state: ReadonlyGameState,
  seat: number,
  by: "player" | "time_limit" | "facilitator",
  msSinceRoundStart: number,
): { decisions: PayloadOf<"DecisionMade">[]; locked: PayloadOf<"SeatLockedIn"> } {
  const s = state.seats[seat];
  const plan = planOf(state, seat);
  const board = currentBoard(state);
  const decisions: PayloadOf<"DecisionMade">[] = [];
  plan.forEach((use, i) => {
    if (!use || !s?.p || !board) return;
    const others = plan.filter((_, j) => j !== i);
    if (checkUse(board.size, state.map, s.p, use, others, roundInfoFor(state)) !== null) return;
    decisions.push({
      regionId: targetOfUse(use),
      use: normaliseUse(use),
      slot: i + 1,
      quotaUsed: decisions.length + 1,
      quotaLimit: usesPerRound(state),
      priorProposals: proposersOf(state, use),
      lockedBy: by,
      msSinceRoundStart,
    });
  });
  return {
    decisions,
    locked: { uses: decisions.length, passes: plan.length - decisions.length, by, msSinceRoundStart },
  };
}

/** RoundResolved for the current round (every lock-in applied). */
export function resolutionFor(state: ReadonlyGameState): PayloadOf<"RoundResolved"> | null {
  const res = resolveCurrentRound(state);
  const st = currentStage(state);
  if (!res || !st) return null;
  const before = stageTotals(state);
  const points = seatPointsOf(state, res.points);
  const key = (rec: Record<number, number>) =>
    Object.fromEntries(Object.entries(rec).map(([k, v]) => [String(k), v]));
  const totals: Record<number, number> = {};
  for (const [seat, p] of Object.entries(points)) totals[Number(seat)] = (before[Number(seat)] ?? 0) + p;
  return {
    ...res,
    round: state.round,
    stage: st.stage,
    stageRound: stageRound(st, state.round),
    weather: { wetter: [...(state.weather?.wetter ?? [])], drier: [...(state.weather?.drier ?? [])] },
    seatPoints: key(points),
    seatTotals: key(totals),
  };
}

/** StageCompleted, when the round just completed was the last of its stage (null otherwise). */
export function stageCompletionFor(state: ReadonlyGameState): PayloadOf<"StageCompleted"> | null {
  const st = currentStage(state);
  if (!st || st.result || state.round < st.lastRound) return null;
  const board = currentBoard(state);
  const last = lastResolution(state);
  const start = !last && board ? barsIn(state, startMap(board), board) : null;
  const bars = last ? { ...last.bars } : (start?.bars ?? { groundwater: 0, food: 0, nature: 0 });
  const health = last ? last.health : (start?.health ?? 0);
  const numbers = rulesFor(state).numbers;
  const checked = !isPracticeStage(st.stage);
  return {
    stage: st.stage,
    condition: st.condition,
    bars,
    health,
    collapseLine: numbers.collapseLine,
    checked,
    collapsed: checked && belowCollapseLine(health, numbers),
    totals: Object.fromEntries(Object.entries(stageTotals(state)).map(([k, v]) => [String(k), v])),
    roundsPlayed: state.resolutions.filter((r) => r.stage === st.stage).length,
  };
}
