import { AUDIO_CONSENT_ITEM } from "../audio";
import { parseSessionConfig } from "../config";
import type { StoredEvent } from "../events";
import { type GameBoard, parseBoard, startMap } from "../game/boardFile";
import type { MapState } from "../game/model";
import { normaliseUse } from "../game/uses";
import type { BoardKey } from "../stages";
import {
  type CalibrationState,
  emptyAudioState,
  emptyCalibration,
  emptySeat,
  type GameState,
  initialState,
  type SeatState,
} from "../state";

/**
 * The log was replayed to load a session on the server (a restart, a resume, a reload after an
 * erasure): no browser is connected to it yet, so every seat counts as disconnected until its
 * browser says hello again (an agent is always there). Not used by replays of a past session.
 */
export function afterReplay(state: GameState): GameState {
  for (const s of Object.values(state.seats)) if (!s.agent) s.connected = false;
  return state;
}

/**
 * Apply one event to the state (mutates `state` in place and returns it).
 *
 * The reducer is the ONLY place game state changes. It must stay pure with
 * respect to its inputs (no clocks, no randomness) so that replaying the
 * event log always reproduces exactly the same state — on the server, in
 * the facilitator's replay view, and in tests.
 */
export function applyEvent(state: GameState, ev: StoredEvent): GameState {
  state.lastSeq = ev.seq;
  state.lastTs = ev.serverTs;
  const seatOf = (n: number | null | undefined): SeatState | undefined =>
    n === null || n === undefined ? undefined : state.seats[n];

  switch (ev.type) {
    case "SessionCreated": {
      const p = ev.payload;
      state.sessionId = ev.sessionId;
      state.createdTs = ev.serverTs;
      // upgrade older configs (e.g. `condition` → `tags`) so replays of old sessions keep working
      state.config = parseSessionConfig(p.config);
      state.scenario = p.scenario;
      state.regionIds = p.regionIds;
      state.viewIds = p.viewIds;
      // (a log written by hand, e.g. by a test, may leave the map out: the session then has no game)
      state.board = p.board ?? null;
      state.rules = p.rules ?? null;
      state.skin = p.skin ?? null;
      // the board files were checked when the session was created; read them the same way again
      state.boards = p.boards
        ? ({
            practice: parseBoard(p.boards.practice),
            a: parseBoard(p.boards.a),
            b: parseBoard(p.boards.b),
          } satisfies Record<BoardKey, GameBoard>)
        : null;
      state.phase = "lobby";
      state.seats = {};
      for (let i = 1; i <= p.config.seatCount; i++) state.seats[i] = emptySeat(i);
      state.audio = emptyAudioState(state.config);
      break;
    }
    case "SessionNote":
      state.notes.push({ seq: ev.seq, text: ev.payload.text, serverTs: ev.serverTs });
      break;
    case "SeatBound": {
      const s = seatOf(ev.payload.seat);
      if (!s) break;
      const fake = ev.payload.fake === true;
      Object.assign(s, emptySeat(s.seat), {
        k: s.k,
        p: s.p,
        view: s.view,
        bound: true,
        participantCode: ev.participantCode,
        terminal: ev.payload.terminal,
        bindingId: ev.payload.bindingId,
        bindingSeq: ev.seq,
        // a fake player is nobody: no consent is asked or recorded
        fake,
        fakePace: fake ? (ev.payload.fakePace ?? "normal") : null,
        consent: fake ? "skipped" : "pending",
      });
      break;
    }
    case "SeatUnbound": {
      const s = seatOf(ev.payload.seat);
      if (!s) break;
      Object.assign(s, emptySeat(s.seat), { k: s.k, p: s.p, view: s.view });
      break;
    }
    case "AgentBound": {
      const s = seatOf(ev.payload.seat);
      if (!s) break;
      // an agent is always "there": bound and connected, with no participant code or client
      Object.assign(s, emptySeat(s.seat), {
        k: s.k,
        p: s.p,
        view: s.view,
        bound: true,
        bindingSeq: ev.seq,
        agent: {
          policy: ev.payload.policy,
          policyVersion: ev.payload.policyVersion,
          params: ev.payload.params,
          seed: ev.payload.seed,
        },
        connected: true,
        everConnected: true,
      });
      break;
    }
    case "LabelsAssigned":
      state.labelPairing = ev.payload.pairing ?? null;
      for (const a of ev.payload.assignments) {
        const s = seatOf(a.seat);
        if (!s) continue;
        s.k = a.k;
        s.p = a.p;
        s.view = a.view;
      }
      break;
    case "OnboardingStarted":
      state.phase = "onboarding";
      state.onboardingSteps = ev.payload.steps;
      for (const s of Object.values(state.seats)) {
        if (!ev.payload.steps.includes("consent")) s.consent = "skipped";
      }
      break;
    case "ConsentRecorded": {
      const s = seatOf(ev.seat);
      if (!s) break;
      s.consent = ev.payload.consented ? "given" : "declined";
      // audio needs its own item ticked as well; a skipped consent never permits recording
      s.audioConsent = ev.payload.consented && ev.payload.answers[AUDIO_CONSENT_ITEM] === true;
      break;
    }
    case "MicCheckCompleted": {
      const s = seatOf(ev.seat);
      // a failed check leaves the step open; a skipped one stays skipped
      if (s && ev.payload.passed && s.micCheck === "pending") s.micCheck = "passed";
      break;
    }
    case "MicCheckSkipped": {
      const s = seatOf(ev.payload.seat);
      if (s) s.micCheck = "skipped";
      break;
    }
    case "AudioTrackStarted":
    case "AudioTrackStopped":
      // audit trail only: tracks live in the audio store, not in the game state
      break;
    case "CalibrationRequested":
      // a redo (ends a running run): the next run waits for every recorded seat to say it is ready again
      state.audio.calibration = { ...emptyCalibration(), requested: true };
      break;
    case "CalibrationReady": {
      const c = state.audio.calibration;
      if (c.status === "pending" && ev.seat !== null && !c.ready.includes(ev.seat)) c.ready.push(ev.seat);
      break;
    }
    case "CalibrationStarted": {
      const p = ev.payload;
      state.audio.calibrationRuns++;
      state.audio.calibration = {
        ...emptyCalibration(),
        status: "running",
        order: [...p.order],
        sentenceIds: [...p.sentenceIds],
        turnMs: p.turnMs,
        gapMs: p.gapMs,
        startedTs: ev.serverTs,
      };
      break;
    }
    // Calibration events apply only in the matching status, so a late event of an earlier run
    // (e.g. a check arriving after a redo) never changes the current one.
    case "CalibrationTurn": {
      const c = state.audio.calibration;
      if (c.status !== "running") break;
      endRunningTurn(c, ev.serverTs);
      c.turnIndex = ev.payload.index;
      c.turns.push({
        seat: ev.payload.seat,
        sentenceId: ev.payload.sentenceId,
        startTs: ev.serverTs,
        endTs: null,
      });
      break;
    }
    case "CalibrationCompleted": {
      const c = state.audio.calibration;
      if (c.status !== "running") break;
      c.status = "done";
      c.turnIndex = null;
      c.turns = ev.payload.turns.map((t) => ({ ...t }));
      c.completedTs = ev.serverTs;
      break;
    }
    case "CalibrationChecked":
      if (state.audio.calibration.status !== "done") break;
      state.audio.calibration.quality = {
        perSeat: ev.payload.perSeat.map((r) => ({ ...r })),
        ok: ev.payload.ok,
        checkedTs: ev.serverTs,
      };
      break;
    case "CalibrationSkipped": {
      // stopped by the server (recording paused, restart): not done, so it has to run (or be skipped) again
      if (ev.payload.cancelled) {
        if (state.audio.calibration.status === "running")
          state.audio.calibration = {
            ...emptyCalibration(),
            requested: true,
            lastCancel: { reason: ev.payload.reason, ts: ev.serverTs },
          };
        break;
      }
      const c = state.audio.calibration;
      // a finished calibration stays done (its measurements are complete)
      if (c.status === "done") break;
      endRunningTurn(c, ev.serverTs);
      c.status = "skipped";
      c.turnIndex = null;
      c.completedTs = ev.serverTs;
      break;
    }
    case "RecordingPaused":
      state.audio.recordingPaused = true;
      state.audio.pausedTs = ev.serverTs;
      state.audio.pauseReason = ev.payload.reason ?? null;
      state.audio.pauses.push({ fromTs: ev.serverTs, toTs: null });
      break;
    case "RecordingResumed": {
      state.audio.recordingPaused = false;
      state.audio.pausedTs = null;
      state.audio.pauseReason = null;
      const open = state.audio.pauses.at(-1);
      if (open && open.toTs === null) open.toTs = ev.serverTs;
      break;
    }
    case "DemographicsSubmitted": {
      const s = seatOf(ev.seat);
      if (s) s.demographics = true;
      break;
    }
    case "BriefingAcknowledged": {
      const s = seatOf(ev.seat);
      if (s) s.briefing = true;
      break;
    }
    case "PlayerConnected": {
      const s = seatOf(ev.payload.seat);
      if (!s) break;
      s.connected = true;
      if (ev.payload.reconnect) s.reconnects += 1;
      s.everConnected = true;
      break;
    }
    case "PlayerDisconnected": {
      const s = seatOf(ev.payload.seat);
      if (s) s.connected = false;
      break;
    }
    case "StageStarted": {
      const p = ev.payload;
      const board = state.boards?.[p.board];
      state.stages.push({
        stage: p.stage,
        condition: p.condition,
        board: p.board,
        boardId: p.boardId,
        pairing: p.pairing,
        firstRound: p.firstRound,
        lastRound: p.lastRound,
        startedTs: ev.serverTs,
        result: null,
      });
      state.map = board ? startMap(board) : null;
      state.weather = null;
      state.plans = {};
      break;
    }
    case "RoundStarted": {
      // older logs have no part: their rounds behave as before (plan, lock in, propose at any time)
      const part = ev.payload.part ?? "act";
      state.phase = "round_active";
      state.round = ev.payload.round;
      state.roundSpec = ev.payload.spec;
      state.roundPart = part;
      state.roundStartedTs = ev.serverTs;
      state.roundPausedMs = 0;
      state.paused = false;
      state.pauseReason = null;
      state.pausedSince = null;
      state.weather = ev.payload.weather;
      state.plans = {};
      for (const s of Object.values(state.seats)) {
        s.lockedIn = false;
        s.lockedBy = null;
      }
      state.rounds.push({
        round: ev.payload.round,
        spec: ev.payload.spec,
        startedTs: ev.serverTs,
        endedTs: null,
        reason: null,
        openedIn: part,
        actStartedTs: part === "act" ? ev.serverTs : null,
        actBy: null,
      });
      break;
    }
    case "RoundPartChanged": {
      if (state.phase !== "round_active" || state.round !== ev.payload.round) break;
      state.roundPart = ev.payload.part;
      const r = state.rounds.find((x) => x.round === ev.payload.round);
      if (r && r.actStartedTs === null) {
        r.actStartedTs = ev.serverTs;
        r.actBy = ev.payload.reason;
      }
      break;
    }
    case "UsePlanned": {
      const s = seatOf(ev.seat);
      if (!s) break;
      const plan = state.plans[s.seat] ?? [];
      while (plan.length < ev.payload.slot) plan.push(null);
      plan[ev.payload.slot - 1] = ev.payload.use ? normaliseUse(ev.payload.use) : null;
      state.plans[s.seat] = plan;
      break;
    }
    case "ProposalMade": {
      const s = seatOf(ev.seat);
      state.actions.push({
        seq: ev.seq,
        kind: "propose",
        seat: ev.seat ?? 0,
        regionId: ev.payload.regionId,
        use: normaliseUse(ev.payload.use),
        power: ev.payload.power,
        forSeat: ev.payload.forSeat,
        slot: null,
        round: state.round,
        stage: state.stages.at(-1)?.stage ?? null,
        serverTs: ev.serverTs,
        revoked: false,
        k: s?.k ?? null,
        p: s?.p ?? null,
      });
      if (s) s.lastActionTs = ev.serverTs;
      break;
    }
    case "DecisionMade": {
      const s = seatOf(ev.seat);
      state.actions.push({
        seq: ev.seq,
        kind: "decide",
        seat: ev.seat ?? 0,
        regionId: ev.payload.regionId,
        use: normaliseUse(ev.payload.use),
        power: s?.p ?? "Pa",
        forSeat: ev.seat ?? null,
        slot: ev.payload.slot,
        round: state.round,
        stage: state.stages.at(-1)?.stage ?? null,
        serverTs: ev.serverTs,
        revoked: false,
        k: s?.k ?? null,
        p: s?.p ?? null,
      });
      if (s) s.lastActionTs = ev.serverTs;
      break;
    }
    case "SeatLockedIn": {
      const s = seatOf(ev.seat);
      if (!s) break;
      s.lockedIn = true;
      s.lockedBy = ev.payload.by;
      break;
    }
    case "SeatUnlocked": {
      const s = seatOf(ev.payload.seat);
      if (s) {
        s.lockedIn = false;
        s.lockedBy = null;
      }
      for (const a of state.actions) if (ev.payload.revokedSeqs.includes(a.seq)) a.revoked = true;
      break;
    }
    case "IntentRejected": {
      const s = seatOf(ev.seat);
      if (s) s.rejections += 1;
      break;
    }
    case "ActionRevoked": {
      const a = state.actions.find((x) => x.seq === ev.payload.targetSeq);
      if (a) a.revoked = true;
      break;
    }
    case "RoundResolved": {
      const { round, stage, stageRound, weather, seatPoints, seatTotals, ...resolution } = ev.payload;
      // the server ran the rules once and recorded the result; replay only applies it
      state.map = resolution.map as MapState;
      state.resolutions.push({
        ...resolution,
        map: resolution.map as MapState,
        round,
        stage,
        stageRound,
        weather,
        seatPoints: numberKeys(seatPoints),
        seatTotals: numberKeys(seatTotals),
        resolvedTs: ev.serverTs,
      });
      break;
    }
    case "RoundCompleted": {
      if (state.paused && state.pausedSince !== null) state.roundPausedMs += ev.serverTs - state.pausedSince;
      state.paused = false;
      state.pauseReason = null;
      state.pausedSince = null;
      state.phase = "round_complete";
      state.roundPart = null;
      state.weather = null;
      const r = state.rounds.find((x) => x.round === ev.payload.round);
      if (r) {
        r.endedTs = ev.serverTs;
        r.reason = ev.payload.reason;
      }
      break;
    }
    case "StageCompleted": {
      const st = state.stages.find((x) => x.stage === ev.payload.stage);
      if (st)
        st.result = {
          health: ev.payload.health,
          bars: ev.payload.bars,
          collapseLine: ev.payload.collapseLine,
          checked: ev.payload.checked ?? true,
          collapsed: ev.payload.collapsed,
          totals: numberKeys(ev.payload.totals),
          completedTs: ev.serverTs,
        };
      break;
    }
    case "GamePaused":
      state.paused = true;
      state.pauseReason = ev.payload.reason;
      state.pausedSince = ev.serverTs;
      break;
    case "GameResumed":
      if (state.pausedSince !== null) state.roundPausedMs += ev.serverTs - state.pausedSince;
      state.paused = false;
      state.pauseReason = null;
      state.pausedSince = null;
      break;
    case "FacilitatorBroadcast":
      state.broadcasts.push({ seq: ev.seq, text: ev.payload.text, serverTs: ev.serverTs });
      break;
    case "ParticipantWithdrawn": {
      const s = seatOf(ev.payload.seat);
      if (!s) break;
      s.withdrawn = true;
      s.connected = false;
      if (ev.payload.by === "erasure") s.participantCode = null;
      break;
    }
    case "GameCompleted":
      state.phase = "game_complete";
      state.roundPart = null;
      state.endReason = ev.payload.reason;
      state.paused = false;
      state.audio.gameCompleteTs = ev.serverTs;
      break;
    case "SessionClosed":
      state.phase = "closed";
      state.roundPart = null;
      state.paused = false;
      break;
    case "SessionAborted":
      state.phase = "aborted";
      state.roundPart = null;
      state.endReason = ev.payload.reason;
      state.paused = false;
      break;
    default: {
      const _exhaustive: never = ev;
      void _exhaustive;
    }
  }
  return state;
}

/** { "1": 3 } → { 1: 3 } (per-seat records are keyed by seat number). */
function numberKeys(rec: Record<string, number>): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [k, v] of Object.entries(rec)) out[Number(k)] = v;
  return out;
}

/** Close the calibration's latest turn if still open: at its nominal end, or at `ts` if that is earlier. */
function endRunningTurn(c: CalibrationState, ts: number) {
  const last = c.turns[c.turns.length - 1];
  if (last && last.endTs === null) last.endTs = Math.min(last.startTs + (c.turnMs ?? 0), ts);
}

/** Fold a list of events into a fresh state (optionally only up to and including `uptoSeq`). */
export function reduceEvents(events: readonly StoredEvent[], uptoSeq = Number.POSITIVE_INFINITY): GameState {
  const state = initialState();
  for (const ev of events) {
    if (ev.seq > uptoSeq) break;
    applyEvent(state, ev);
  }
  return state;
}
