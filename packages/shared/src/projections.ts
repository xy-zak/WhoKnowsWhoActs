import type { Board } from "./board";
import type { OnboardingContent, RoundSpec, StudyConfig } from "./config";
import { roundCountOf } from "./config";
import type { GameBoard } from "./game/boardFile";
import { startMap } from "./game/boardFile";
import type { Province } from "./game/geometry";
import type { Bars, CellState, MapState } from "./game/model";
import { effectOf } from "./game/resolve";
import { type LayerView, layerView, type Use } from "./game/roles";
import {
  barsIn,
  healthNow,
  planOf,
  proposalPowerOf,
  rulesFor,
  seatHoldingLayerFor,
  seatWithPower,
  stageTotals,
  usesPerRound,
} from "./game/session";
import type { Skin } from "./game/skin";
import type { Weather } from "./game/weather";
import type { ActionKind, KLabel, PLabel } from "./labels";
import {
  calibrationNotReadySeats,
  calibrationWaitsIn,
  canSayCalibrationReady,
  type NotRecordingReason,
  recordingVerdict,
} from "./recordingVerdict";
import { quotaLimit, quotaUsed } from "./rules/roundRules";
import { type StageId, stagePlan, stageRound } from "./stages";
import {
  type CalibrationStatus,
  type ConsentStatus,
  calibrationWaitingSeats,
  currentBoard,
  currentCalibrationTurn,
  currentStage,
  type DeepReadonly,
  type GameState,
  hasEnded,
  hasLiveProposal,
  isMicCheckHeld,
  lastResolution,
  type MicCheckStatus,
  nextOnboardingStep,
  type OnboardingStep,
  type Phase,
  type ReadonlyGameState,
  type ReadonlySeatState,
  type RoundPart,
  seatList,
  visibleProposals,
} from "./state";

/* ═══════════════════════════════════════════════════════════════════════════
 * PROJECTIONS — what each recipient is allowed to see.
 *
 * Information asymmetry is enforced HERE, on the server: a player's
 * projection contains the public map (land, water, lost and bought cells,
 * the round's weather, for the seat that holds the forecast) and only their OWN knowledge layer.
 * The other three layers never leave the server towards that player, and
 * neither do the other seats' plans or private scores (revealed only when
 * the stage ends) or anything that would give a layer away (whether a well
 * was on a well site, how much it delivered).
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface QuotaStatus {
  used: number;
  limit: number | null;
}

/** Actions still allowed by a quota (Infinity when unlimited). */
export function quotaLeft(q: QuotaStatus): number {
  return q.limit === null ? Number.POSITIVE_INFINITY : Math.max(0, q.limit - q.used);
}

/** A proposal on the map, as a player sees it. */
export interface ProposalMark {
  seq: number;
  /** Seat that proposed; null when the session hides proposers from players. */
  seat: number | null;
  mine: boolean;
  /** The power proposed and the seat that holds it. */
  power: PLabel;
  forSeat: number | null;
  /** The proposal is aimed at this player's own power. */
  forMe: boolean;
  use: Use;
  regionId: string;
  round: number;
}

/** Bars and system health, with the collapse line. */
export interface HealthView {
  bars: Bars;
  health: number;
  collapseLine: number;
}

/** What a player sees of a resolved round (the round summary). */
export interface RoundSummary {
  round: number;
  stageRound: number;
  weather: Weather;
  /** Every seat's locked-in uses (the seat is null when the session hides actors). */
  uses: Array<{
    seat: number | null;
    power: PLabel;
    slot: number;
    use: Use;
    regionId: string;
    mine: boolean;
    /**
     * What the use did, for the player's OWN uses and the uses of the power their layer fits (AR-73).
     * Another power's effect could give away a layer the player does not hold, so it stays null.
     */
    effect: string | null;
    /**
     * The use is of the power the player's layer fits and is not their own: their knowledge served
     * it (a separated adviser's advice). Always false in aligned, where that power is their own.
     */
    advised: boolean;
  }>;
  /** Cells whose state changed over the round: before and after (the net change, not the steps). */
  cells: Array<{ cell: string; from: CellState; to: CellState }>;
  /**
   * The provinces no use tended, which dried out, as the server resolved the round (absent in rounds
   * recorded before rule set 6). Public: the drying shows on the map. Since rule set 15 a well on a well
   * site tends nothing, which only the holder of the well sites could work out from the uses.
   */
  untended?: Province[];
  before: { bars: Bars; health: number };
  after: { bars: Bars; health: number };
  /** This player's own private points this round. */
  myPoints: number | null;
}

/** The end of a stage: the collapse check and every private score, revealed to all. */
export interface StageResultView {
  stage: StageId;
  /** The collapse line was checked: true for a setup, false for a practice (scores only). */
  checked: boolean;
  collapsed: boolean;
  health: number;
  collapseLine: number;
  totals: Record<number, number>;
}

export interface PlayerView {
  seq: number;
  serverTs: number;
  sessionId: string;
  phase: Phase;
  paused: boolean;
  pauseReason: GameState["pauseReason"];
  pausedSince: number | null;
  round: number;
  roundCount: number;
  roundSpec: RoundSpec | null;
  /**
   * The part of the active round: "propose" (Part A: every seat proposes one use of the power its
   * layer fits; no plans, no lock-in) or "act" (Part B: plan your own use and lock in; proposals
   * closed). null outside an active round. Aligned rounds open in "act".
   */
  roundPart: RoundPart | null;
  roundStartedTs: number | null;
  roundPausedMs: number;
  /** The part of the session being played: its name only (never its condition), round within it, its rounds. */
  stage: { stage: StageId; round: number; rounds: number; next: StageId | null } | null;
  me: {
    seat: number;
    terminal: number | null;
    /** Own labels, when the session shows them (showOwnLabels). */
    k: KLabel | null;
    p: PLabel | null;
    /** Own power (the role) and own knowledge layer: always known to the player. */
    power: PLabel | null;
    layer: KLabel | null;
    /** The power this player's layer fits (proposals are uses of it) and the seat holding it. */
    proposesFor: { power: PLabel; seat: number | null } | null;
    /**
     * The seat holding the layer that fits this player's own power (themselves when aligned; null
     * seat: nobody now). The field is null when the session does not say (`showLayerHolder` off).
     */
    layerHolder: { seat: number | null } | null;
    consent: ConsentStatus;
    nextStep: OnboardingStep | null;
    withdrawn: boolean;
    /** propose: proposals made / allowed; decide: uses locked in / uses per round. */
    quota: Record<ActionKind, QuotaStatus>;
    /** This seat has a live (non-revoked) proposal this round. */
    proposed: boolean;
    /** This round's planned uses, one per slot (null = empty). */
    plan: Array<Use | null>;
    lockedIn: boolean;
    /** Own private score in this stage (null before the first stage). */
    score: { total: number; lastRound: number | null } | null;
    /** Only revealed on the end screen, so the participant can note it for takedown requests. */
    participantCode: string | null;
  };
  others: Array<{
    seat: number;
    connected: boolean;
    withdrawn: boolean;
    ready: boolean;
    /** The seat's power (its role): always shown. */
    power: PLabel | null;
    /** The seat's layer, only when the session shows other seats' labels. */
    layer: KLabel | null;
    k: KLabel | null;
    p: PLabel | null;
    lockedIn: boolean;
    /** That seat has a live (non-revoked) proposal this round (shown even when actors are hidden). */
    proposed: boolean;
    progress: Record<ActionKind, QuotaStatus> | null;
  }>;
  map: {
    board: Board;
    /** The public map (null before the first stage). */
    cells: Record<string, CellState> | null;
    /**
     * The weather forecast in this round: it acts once the uses have, opening the next round. It is
     * KNOWLEDGE held with the ground-types layer: only the seat holding layer Ka sees it (aligned: the
     * water board itself; separated: the seat that must warn the board). Everyone else gets null, as
     * does the Ka holder in a round without weather (a setup's rounds 2 to 5 have it, nothing else).
     * What the weather did is public afterwards, in the round summary.
     */
    weather: Weather | null;
    /** This player's OWN knowledge layer of the current board. */
    layer: LayerView | null;
  };
  health: HealthView | null;
  skin: Skin | null;
  /** Game rules of the session (id + version; look the rule set up with getGameRules). */
  rules: { id: string; version: string };
  proposals: ProposalMark[];
  /** The latest resolved round of this stage (shown between rounds). */
  summary: RoundSummary | null;
  /** The result of the latest completed stage, while no new stage has started. */
  stageResult: StageResultView | null;
  broadcasts: Array<{ seq: number; text: string; serverTs: number }>;
  onboarding: OnboardingContent | null;
  /** Onboarding steps used in this session (for the player's wayfinding stepper). */
  onboardingSteps: OnboardingStep[];
  /** Study contact details, shown on the end/withdrawn screen next to the takedown code. */
  study: StudyConfig | null;
  visibility: GameState["config"]["visibility"];
  /** Microphone recording of this seat (sessions that record audio; `enabled` false otherwise). */
  audio: PlayerAudioView;
}

/** What a player's browser needs to drive its recorder, mic check and calibration screen. */
export interface PlayerAudioView {
  /** The session records audio. */
  enabled: boolean;
  /** This browser should be capturing and uploading now (see recordingVerdict). */
  record: boolean;
  /**
   * Why this browser does not record now (null while `record` is true): the server's verdict, the
   * first reason that applies in NOT_RECORDING_REASONS order. `paused` only when the facilitator's
   * pause is the one thing stopping it. The browser maps it to its stop reason (STOP_REASON_FOR)
   * and its recording indicator; it never rebuilds the reason from the other fields.
   */
  notRecording: NotRecordingReason | null;
  /** The facilitator paused recording for everyone. */
  paused: boolean;
  micCheck: MicCheckStatus;
  /**
   * The mic check is this seat's next step but is held: another seat has not finished the steps
   * before it yet (consent, the questionnaire, the briefing; or declined and was not withdrawn yet).
   * Show "waiting for the others" and do NOT open the microphone; `mic:check` and `audio:start` are
   * refused meanwhile.
   */
  micCheckHeld: boolean;
  /** Sentence to read aloud in the mic check (only while the mic check is this seat's next step). */
  micCheckPhrase?: string;
  /** Speech the mic check must hear before it passes (ms; with micCheckPhrase). */
  micCheckMinSpeechMs?: number;
  calibration: {
    status: CalibrationStatus;
    /** Seat whose turn it is (null = no turn running). */
    turnSeat: number | null;
    myTurn: boolean;
    /** Text of THIS seat's sentence, only while it is this seat's turn. */
    sentence: string | null;
    /** Nominal end of the running turn (server clock; null = no turn running). */
    turnEndsAt: number | null;
    /** Seats in turn order. */
    order: number[];
    /** This seat has said it is ready for the next run (CalibrationReady). */
    ready: boolean;
    /** This seat may say so now: show the "I'm ready for the calibration" button (`calibration:ready`). */
    canSayReady: boolean;
    /**
     * While it waits (pending): the seats it waits for, in seat order. Seats still in their onboarding
     * (or mic check) and recorded seats that have not said they are ready. The turns start once none is left.
     */
    waitingFor: number[];
  };
}

/**
 * Onboarding content as sent to a player: without the audio texts. A player gets the mic-check
 * phrase and their own calibration sentence through `audio`, only when they need them.
 */
function withoutAudioTexts(onboarding: OnboardingContent | null): OnboardingContent | null {
  if (!onboarding?.audio) return onboarding;
  const { audio: _audio, ...rest } = onboarding;
  return rest;
}

function playerAudioView(
  state: ReadonlyGameState,
  seat: ReadonlySeatState,
  nextStep: OnboardingStep | null,
  onboarding: OnboardingContent | null,
): PlayerAudioView {
  const a = state.audio;
  const content = onboarding?.audio;
  const turn = currentCalibrationTurn(state);
  const myTurn = turn !== null && turn.seat === seat.seat;
  const check = a.enabled && nextStep === "mic_check" ? content?.micCheck : undefined;
  const verdict = recordingVerdict(state, seat);
  return {
    enabled: a.enabled,
    record: verdict.record,
    notRecording: verdict.record ? null : verdict.reason,
    paused: a.recordingPaused,
    micCheck: seat.micCheck,
    micCheckHeld: a.enabled && nextStep === "mic_check" && isMicCheckHeld(state),
    ...(check ? { micCheckPhrase: check.phrase, micCheckMinSpeechMs: check.minSpeechMs } : {}),
    calibration: {
      status: a.calibration.status,
      turnSeat: turn?.seat ?? null,
      myTurn,
      sentence: myTurn
        ? (content?.calibration.sentences.find((s) => s.id === turn.sentenceId)?.text ?? null)
        : null,
      turnEndsAt: turn && a.calibration.turnMs !== null ? turn.startTs + a.calibration.turnMs : null,
      order: [...a.calibration.order],
      ready: a.calibration.ready.includes(seat.seat),
      canSayReady: canSayCalibrationReady(state, seat),
      waitingFor:
        a.enabled && a.calibration.status === "pending" && calibrationWaitsIn(state)
          ? [
              ...new Set([
                ...calibrationWaitingSeats(state).map((s) => s.seat),
                ...calibrationNotReadySeats(state),
              ]),
            ].sort((x, y) => x - y)
          : [],
    },
  };
}

function quotaFor(state: ReadonlyGameState, seat: number): Record<ActionKind, QuotaStatus> {
  return {
    propose: { used: quotaUsed(state, seat, "propose"), limit: quotaLimit(state, "propose") },
    decide: { used: quotaUsed(state, seat, "decide"), limit: usesPerRound(state) },
  };
}

const plainMap = (m: DeepReadonly<MapState>) => m as MapState;

/** The round summary of the latest resolved round of the current stage, as `seatNo` may see it. */
export function roundSummaryFor(state: ReadonlyGameState, seatNo: number | null): RoundSummary | null {
  const res = lastResolution(state);
  const board = currentBoard(state);
  if (!res || !board) return null;
  const st = currentStage(state)!;
  const showActor = seatNo === null || state.config.visibility.showActorToPlayers;
  const prior = state.resolutions.filter((r) => r.stage === st.stage && r.round < res.round).at(-1);
  const beforeMap: MapState = prior ? plainMap(prior.map) : startMap(board);
  // the bars before: the previous round's, as recorded, else the start map's (the session's weights)
  const before = prior ? { bars: { ...prior.bars }, health: prior.health } : barsIn(state, beforeMap, board);
  const afterMap = plainMap(res.map);
  const cells: RoundSummary["cells"] = [];
  for (const id of board.cells) {
    const from = beforeMap.cells[id]!;
    const to = afterMap.cells[id]!;
    if (
      from.water !== to.water ||
      from.land !== to.land ||
      from.lost !== to.lost ||
      from.bought !== to.bought
    )
      cells.push({ cell: id, from: { ...from }, to: { ...to } });
  }
  const advisedPower = seatNo === null ? null : proposalPowerOf(state, seatNo);
  const uses = state.actions
    .filter((a) => a.kind === "decide" && a.round === res.round && !a.revoked)
    .map((a) => {
      const mine = seatNo !== null && a.seat === seatNo;
      return {
        seat: showActor || mine ? a.seat : null,
        power: a.power,
        slot: a.slot ?? 1,
        use: a.use as Use,
        regionId: a.regionId,
        mine,
        // an effect only ever shows the layer that fits its own power: the player's own, or the one they hold
        effect: mine || seatNo === null || a.power === advisedPower ? effectOf(res, a) : null,
        advised: !mine && seatNo !== null && a.power === advisedPower,
      };
    });
  return {
    round: res.round,
    stageRound: res.stageRound,
    weather: { wetter: [...res.weather.wetter], drier: [...res.weather.drier] },
    uses,
    cells,
    ...(res.untended ? { untended: [...res.untended] } : {}),
    before,
    after: { bars: { ...res.bars }, health: res.health },
    myPoints: seatNo === null ? null : (res.seatPoints[seatNo] ?? null),
  };
}

/** The latest completed stage's result, while the next stage has not started. */
export function stageResultFor(state: ReadonlyGameState): StageResultView | null {
  const st = currentStage(state);
  if (!st?.result) return null;
  return {
    stage: st.stage,
    checked: st.result.checked,
    collapsed: st.result.collapsed,
    health: st.result.health,
    collapseLine: st.result.collapseLine,
    totals: { ...st.result.totals },
  };
}

/** The knowledge layer that carries the weather forecast: the ground types (Ka), which fit the water board. */
export const FORECAST_LAYER: KLabel = "Ka";

const isEmptyWeather = (w: DeepReadonly<Weather>) => w.wetter.length === 0 && w.drier.length === 0;

/** The stage after `stage` in this session's plan (null after the last). */
function nextStageOf(state: ReadonlyGameState, stage: StageId): StageId | null {
  const plan = stagePlan(state.config);
  const i = plan.findIndex((p) => p.stage === stage);
  return i >= 0 ? (plan[i + 1]?.stage ?? null) : null;
}

export function playerView(
  state: ReadonlyGameState,
  seatNo: number,
  onboarding: OnboardingContent | null,
  now: number,
): PlayerView {
  const seat = state.seats[seatNo];
  if (!seat) throw new Error(`No seat ${seatNo}`);
  const vis = state.config.visibility;
  const rules = rulesFor(state);
  const board = currentBoard(state);
  const st = currentStage(state);
  const inGame = state.round > 0;
  const nextStep = state.phase === "onboarding" ? nextOnboardingStep(state, seat) : null;
  const proposesPower = proposalPowerOf(state, seatNo);
  const totals = st ? stageTotals(state) : null;
  const last = lastResolution(state);
  const now_ = healthNow(state);

  return {
    seq: state.lastSeq,
    serverTs: now,
    sessionId: state.sessionId ?? "",
    phase: state.phase,
    paused: state.paused,
    pauseReason: state.pauseReason,
    pausedSince: state.pausedSince,
    round: state.round,
    roundCount: roundCountOf(state.config),
    roundSpec: state.roundSpec,
    roundPart: state.roundPart,
    roundStartedTs: state.roundStartedTs,
    roundPausedMs: state.roundPausedMs,
    stage: st
      ? {
          stage: st.stage,
          round: Math.max(0, stageRound(st, Math.min(state.round, st.lastRound))),
          rounds: st.lastRound - st.firstRound + 1,
          next: nextStageOf(state, st.stage),
        }
      : null,
    me: {
      seat: seat.seat,
      terminal: seat.terminal,
      k: vis.showOwnLabels ? seat.k : null,
      p: vis.showOwnLabels ? seat.p : null,
      power: seat.p,
      layer: seat.k,
      proposesFor: proposesPower ? { power: proposesPower, seat: seatWithPower(state, proposesPower) } : null,
      layerHolder: vis.showLayerHolder && seat.p ? { seat: seatHoldingLayerFor(state, seat.p) } : null,
      consent: seat.consent,
      nextStep,
      withdrawn: seat.withdrawn,
      quota: quotaFor(state, seat.seat),
      proposed: hasLiveProposal(state, seatNo),
      plan: planOf(state, seatNo),
      lockedIn: seat.lockedIn,
      score: totals ? { total: totals[seatNo] ?? 0, lastRound: last?.seatPoints[seatNo] ?? null } : null,
      participantCode: hasEnded(state.phase) || seat.withdrawn ? seat.participantCode : null,
    },
    others: seatList(state)
      .filter((s) => s.seat !== seatNo && s.bound)
      .map((s) => ({
        seat: s.seat,
        connected: s.connected,
        withdrawn: s.withdrawn,
        ready: state.phase === "onboarding" ? nextOnboardingStep(state, s) === null : true,
        power: s.p,
        layer: vis.showOtherLabelsToPlayers ? s.k : null,
        k: vis.showOtherLabelsToPlayers ? s.k : null,
        p: vis.showOtherLabelsToPlayers ? s.p : null,
        lockedIn: s.lockedIn,
        proposed: hasLiveProposal(state, s.seat),
        progress: vis.showOthersProgress && inGame ? quotaFor(state, s.seat) : null,
      })),
    map: {
      board: state.board ?? { cols: 0, rows: 0 },
      cells: state.map ? structuredClone(plainMap(state.map).cells) : null,
      weather:
        seat.k === FORECAST_LAYER && state.weather && !isEmptyWeather(state.weather)
          ? { wetter: [...state.weather.wetter], drier: [...state.weather.drier] }
          : null,
      layer: board && seat.k ? layerView(board, seat.k, rules.numbers) : null,
    },
    health: now_ ? { ...now_, collapseLine: rules.numbers.collapseLine } : null,
    skin: state.skin ? (structuredClone(state.skin) as Skin) : null,
    rules: { id: rules.id, version: state.rules?.version ?? rules.version },
    proposals: visibleProposals(state).map((a) => ({
      seq: a.seq,
      seat: vis.showActorToPlayers || a.seat === seatNo ? a.seat : null,
      mine: a.seat === seatNo,
      power: a.power,
      forSeat: a.forSeat,
      forMe: a.forSeat === seatNo,
      use: a.use as Use,
      regionId: a.regionId,
      round: a.round,
    })),
    summary: roundSummaryFor(state, seatNo),
    stageResult: stageResultFor(state),
    broadcasts: state.broadcasts.slice(-5),
    onboarding: nextStep ? withoutAudioTexts(onboarding) : null,
    onboardingSteps: [...state.onboardingSteps],
    study: hasEnded(state.phase) || seat.withdrawn ? (onboarding?.study ?? null) : null,
    visibility: vis,
    audio: playerAudioView(state, seat, nextStep, onboarding),
  };
}
