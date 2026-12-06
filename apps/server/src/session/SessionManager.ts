import { createHmac, timingSafeEqual } from "node:crypto";
import {
  type ActorKind,
  AUDIO_CONSENT_ITEM,
  type AudioAck,
  activeSeats,
  afterReplay,
  agentSeed,
  applyEvent,
  calibrationReadyToStart,
  canSayCalibrationReady,
  canStartFirstRound,
  cellsOf,
  checkSimulationConfig,
  type EventType,
  everyoneHasProposed,
  type FakePlayerPace,
  type GameState,
  generateParticipantCode,
  generateSessionId,
  getGameRules,
  getPolicy,
  type IntentAck,
  initialState,
  isFinalPhase,
  isMicCheckHeld,
  isOnboardingComplete,
  isSimulated,
  K_LABELS,
  lockInFor,
  type MicCheckResult,
  micCheckApplies,
  type NewEvent,
  nextOnboardingStep,
  normaliseForPlayers,
  type OnboardingContent,
  type OnboardingStep,
  onboardingStepsFor,
  P_LABELS,
  type PayloadOf,
  type PLabel,
  type PlayerMessage,
  pairedK,
  parseSessionConfig,
  parseTelemetryItem,
  partChangeFor,
  planFor,
  proposalFor,
  quotaUsed,
  RECORDING_PHASES,
  type ReadonlyGameState,
  randomCrockford,
  replacedProposalsFor,
  resolutionFor,
  resolvePolicyParams,
  roundActiveMs,
  roundCountOf,
  roundIsComplete,
  roundRemainingMs,
  roundStartFor,
  type Scenario,
  type SessionConfig,
  type Skin,
  type StoredEvent,
  type StoredTelemetry,
  seatList,
  seatPolicyId,
  seededRandom,
  stageCompletionFor,
  stagePlan,
  stageStartFor,
  type TelemetryItem,
  targetOfUse,
  validateIntent,
} from "@wkwa/shared";
import type { Logger } from "pino";
import { type AudioChunkMsg, type AudioStartMsg, type AudioStopMsg, LiveAudio } from "../audio/live";
import type { Store } from "../db/store";
import { harnessVersion, nowTs, wall } from "../runtime";
import { CalibrationRunner } from "./CalibrationRunner";
import { CommandError } from "./errors";
import { type MicLevelReading, SeatMonitor } from "./SeatMonitor";

export interface SessionDeps {
  store: Store;
  scenario: Scenario;
  /** The skin the players see (config.game.skin, from config/skins/). */
  skin: Skin;
  onboarding: OnboardingContent;
  serverSecret: string;
  log: Logger;
  /** Called once per command with every event appended during that command. */
  onEvents: (events: StoredEvent[]) => void;
  clock?: () => number;
}

type PowerAssignment = { seat: number; p: PLabel };

/**
 * Answers to recent intents kept per seat. A browser resends only the intents it has no answer
 * for, so a handful would do; the cache is rebuilt from the event log when a session is loaded.
 */
const ACK_CACHE_SIZE = 50;

/** The answer an intent got, read back from its event (null for events that are not intents). */
function intentAckOf(ev: StoredEvent): IntentAck | null {
  if (
    ev.type === "ProposalMade" ||
    ev.type === "UsePlanned" ||
    ev.type === "DecisionMade" ||
    ev.type === "SeatLockedIn"
  )
    return { ok: true, seq: ev.seq };
  if (ev.type === "IntentRejected")
    return { ok: false, reason: ev.payload.reason, detail: ev.payload.detail };
  return null;
}

/**
 * Owns ONE session: validates commands and intents, appends events to the
 * store, applies them to the in-memory state via the shared reducer, and
 * notifies the network layer. All state changes go through `append`.
 */
export class SessionManager {
  /** Changed only by the reducer (`append`, `load`); everything else reads `state`. */
  private readonly game: GameState = initialState();
  get state(): ReadonlyGameState {
    return this.game;
  }
  private pending: StoredEvent[] = [];
  private depth = 0;
  private roundTimer: NodeJS.Timeout | null = null;
  private advanceTimer: NodeJS.Timeout | null = null;
  private lastClientSeq = new Map<number, number>();
  private ackCache = new Map<number, Map<number, IntentAck>>();
  private readonly clock: () => number;
  /** Live audio ingest: tracks, chunks and the calibration audio of this session (see audio/live.ts). */
  private readonly audio: LiveAudio;
  /**
   * The volatile per-seat figures of the facilitator's dashboard (see SeatMonitor.ts). The hub reads
   * them; they change only through this manager's submit* methods and the events it appends.
   */
  readonly monitor: SeatMonitor;
  /** The facilitator-led calibration of an audio session (see CalibrationRunner.ts). */
  private readonly calibration: CalibrationRunner;

  private constructor(
    readonly sessionId: string,
    private readonly deps: SessionDeps,
  ) {
    this.clock = deps.clock ?? nowTs;
    this.audio = new LiveAudio({
      sessionId,
      store: deps.store,
      clock: this.clock,
      log: deps.log,
      state: () => this.state,
      append: (ev) => this.append(ev),
      run: (fn) => this.run(fn),
      isFinal: () => this.isFinal,
    });
    this.calibration = new CalibrationRunner({
      sessionId,
      clock: this.clock,
      log: deps.log,
      state: () => this.state,
      append: (ev) => this.append(ev),
      run: (fn) => this.run(fn),
      isFinal: () => this.isFinal,
      audio: this.audio,
      content: () => this.onboarding.audio?.calibration,
    });
    this.monitor = new SeatMonitor({
      state: () => this.state,
      trackStats: (seat) => this.audio.seatStats(seat),
    });
  }

  get scenario(): Scenario {
    return this.deps.scenario;
  }
  get onboarding(): OnboardingContent {
    return this.deps.onboarding;
  }
  /** The database this session lives in (participant or simulation database). */
  get store(): Store {
    return this.deps.store;
  }
  /** Played by agents instead of participants? */
  get simulated(): boolean {
    return isSimulated(this.state);
  }

  /* ═════════════════════════ lifecycle ═════════════════════════ */

  /**
   * Create a session. A simulated session (config.players = "simulated") gets
   * a `SIM-` id, no onboarding, a logged seed, and one agent per seat
   * (`AgentBound`); `deps.store` must then be the simulation database.
   */
  static create(deps: SessionDeps, input: SessionConfig, notes: string): SessionManager {
    let config = normaliseForPlayers(parseSessionConfig(input)); // normalises tags
    const simulated = config.players === "simulated";
    if (simulated) {
      const problem = checkSimulationConfig(config.simulation, config.seatCount);
      if (problem) throw new CommandError(problem);
      // the effective seed is part of the logged config, so every run can be repeated
      if (!config.simulation.seed) {
        config = { ...config, simulation: { ...config.simulation, seed: randomCrockford(8) } };
      }
    }
    if (config.audio.enabled) {
      // nobody is recorded without being asked: the consent step, with its required audio item
      if (!config.onboarding.consent)
        throw new CommandError("Recording audio needs the consent step (onboarding.consent)");
      if (!deps.onboarding.consent.items.some((i) => i.id === AUDIO_CONSENT_ITEM && i.required))
        throw new CommandError(
          `Recording audio needs the required consent item '${AUDIO_CONSENT_ITEM}' in config/consent.json`,
        );
      if (!deps.onboarding.audio)
        throw new CommandError(
          "Recording audio needs the mic check and calibration texts (config/audio.json)",
        );
      if (!deps.store.audioFiles) throw new CommandError("This database cannot store audio");
    }
    const rules = getGameRules(config.rules);
    if (!rules) throw new CommandError(`Unknown game rules '${config.rules}'`);
    if (deps.skin.id !== config.game.skin)
      throw new CommandError(
        `The session asks for skin '${config.game.skin}', but '${deps.skin.id}' was loaded`,
      );
    const sessionId = generateSessionId(new Date(), config.players);
    const m = new SessionManager(sessionId, deps);
    const hv = harnessVersion();
    deps.store.insertSession({
      id: sessionId,
      created_wall: wall(m.clock()),
      scenario_id: deps.scenario.id,
      scenario_version: deps.scenario.version,
      scenario_hash: deps.scenario.hash,
      status: "lobby",
      tags_json: JSON.stringify(config.tags),
      notes,
      config_json: JSON.stringify(config),
      harness_version: hv.version,
      git_commit: hv.gitCommit,
    });
    m.run(() => {
      m.append({
        type: "SessionCreated",
        actorKind: "facilitator",
        payload: {
          config,
          scenario: {
            id: deps.scenario.id,
            title: deps.scenario.title,
            version: deps.scenario.version,
            hash: deps.scenario.hash,
          },
          regionIds: cellsOf(deps.scenario.boards.a.size),
          viewIds: [...K_LABELS],
          board: deps.scenario.boards.a.size,
          boards: deps.scenario.files,
          skin: deps.skin,
          rules: { id: rules.id, version: rules.version },
          harness: hv,
          notes,
        },
      });
      if (simulated) m.bindAgents();
    });
    return m;
  }

  /** Put one agent in every seat (simulated sessions; called once, at creation). */
  private bindAgents() {
    const sim = this.state.config.simulation;
    for (const s of seatList(this.state)) {
      const policy = getPolicy(seatPolicyId(sim, s.seat));
      if (!policy) throw new CommandError(`Unknown policy for seat ${s.seat}`);
      this.append({
        type: "AgentBound",
        actorKind: "system",
        seat: s.seat,
        payload: {
          seat: s.seat,
          policy: policy.id,
          policyVersion: policy.version,
          params: resolvePolicyParams(policy, sim.params[policy.id]),
          seed: agentSeed(sim.seed ?? "", s.seat),
        },
      });
    }
  }

  /** Rebuild a session from its event log (e.g. after a server restart). */
  static load(deps: SessionDeps, sessionId: string): SessionManager {
    const m = new SessionManager(sessionId, deps);
    const events = deps.store.listEvents(sessionId);
    if (events.length === 0) throw new Error(`Session ${sessionId} has no events`);
    for (const ev of events) {
      applyEvent(m.game, ev);
      if (ev.clientSeq !== null && ev.seat !== null) {
        m.lastClientSeq.set(ev.seat, Math.max(m.lastClientSeq.get(ev.seat) ?? 0, ev.clientSeq));
        // the answers to recent intents, so a browser's resend after a restart gets the same one
        const ack = intentAckOf(ev);
        if (ack) m.rememberAck(ev.seat, ev.clientSeq, ack);
      }
    }
    if (m.state.scenario && m.state.scenario.hash !== deps.scenario.hash) {
      deps.log.warn(
        { sessionId, expected: m.state.scenario.hash, actual: deps.scenario.hash },
        "scenario files changed since the session was created",
      );
    }
    if (m.state.rules) {
      const now = getGameRules(m.state.rules.id);
      if (!now || now.version !== m.state.rules.version) {
        deps.log.warn(
          { sessionId, recorded: m.state.rules, current: now ? { id: now.id, version: now.version } : null },
          "game rules changed since the session was created; recorded rounds stay as they were, new rounds use the current rules",
        );
      }
    }
    afterReplay(m.game);
    m.run(() => {
      m.audio.recover();
      // the calibration's timers did not survive the restart: end that run (the facilitator can redo it)
      m.calibration.cancel("The server restarted during the calibration (run it again)");
    });
    m.armTimers();
    return m;
  }

  /** Stop timers (call when detaching or shutting down). */
  dispose() {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    if (this.advanceTimer) clearTimeout(this.advanceTimer);
    this.roundTimer = null;
    this.advanceTimer = null;
    this.calibration.dispose();
  }

  /** Close every open audio track (e.g. `interrupted` when the hub switches to another session). */
  closeAudioTracks(reason: "interrupted") {
    this.run(() => {
      if (!this.isFinal) this.audio.closeOpen(reason);
    });
  }

  get isFinal(): boolean {
    return isFinalPhase(this.state.phase);
  }

  /* ═════════════════════════ internals ═════════════════════════ */

  /**
   * Run a command; all events appended inside are delivered to onEvents in one batch. At the end of
   * the outermost command, a calibration the room is now ready for starts (autoStartCalibration).
   */
  private run<T>(fn: () => T): T {
    this.depth++;
    try {
      const out = fn();
      if (this.depth === 1) this.autoStartCalibration();
      return out;
    } finally {
      this.depth--;
      if (this.depth === 0 && this.pending.length > 0) {
        const batch = this.pending;
        this.pending = [];
        try {
          this.deps.onEvents(batch);
        } catch (e) {
          this.deps.log.error({ err: e }, "onEvents handler failed");
        }
      }
    }
  }

  private append(ev: NewEvent): StoredEvent {
    const before = this.state.phase;
    const round = ev.type === "RoundStarted" ? ev.payload.round : this.state.round;
    const stored = this.deps.store.appendEvent(this.sessionId, ev, round, this.clock());
    applyEvent(this.game, stored);
    this.pending.push(stored);
    if (this.state.phase !== before) this.deps.store.setSessionStatus(this.sessionId, this.state.phase);
    // close audio tracks the event ends (pause, withdrawal, disconnect, game complete, ...)
    this.audio.observe(stored);
    // and clear the live figures it ends (unbinding, withdrawal, mic check skipped, end of session)
    this.monitor.observe(stored);
    return stored;
  }

  /** An event of a seat: the seat's participant code is recorded with it (and the browser's clientTs/clientSeq). */
  private seatEvent<K extends EventType>(
    seat: number,
    type: K,
    actorKind: ActorKind,
    payload: PayloadOf<K>,
    clientTs?: number,
    clientSeq?: number,
  ): StoredEvent {
    const participantCode = this.state.seats[seat]?.participantCode ?? null;
    return this.append({ type, actorKind, seat, participantCode, clientTs, clientSeq, payload } as NewEvent);
  }

  private requirePhase(...phases: GameState["phase"][]) {
    if (!phases.includes(this.state.phase)) {
      throw new CommandError(`Not possible in phase '${this.state.phase}' (needs: ${phases.join(", ")})`);
    }
  }

  private requireSeat(seat: number) {
    const s = this.state.seats[seat];
    if (!s) throw new CommandError(`Seat ${seat} does not exist in this session`);
    return s;
  }

  /* ═════════════════════════ seats & tokens ═════════════════════════ */

  seatToken(seat: number): string | null {
    const s = this.state.seats[seat];
    if (!s?.bound || !s.bindingId) return null;
    return createHmac("sha256", this.deps.serverSecret)
      .update(`${this.sessionId}:${seat}:${s.bindingId}`)
      .digest("hex");
  }

  /** Which seat does this reconnect token belong to (constant-time compare)? */
  seatForToken(token: string | null | undefined): number | null {
    if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
    const given = Buffer.from(token, "hex");
    for (const s of seatList(this.state)) {
      const expected = this.seatToken(s.seat);
      if (expected && timingSafeEqual(Buffer.from(expected, "hex"), given)) return s.seat;
    }
    return null;
  }

  private requireReal(what: string) {
    if (this.simulated)
      throw new CommandError(`${what} is not possible in a simulated session: agents take every seat`);
  }

  /**
   * Why a fake player may not take this seat now (null = it may): only in a session with real
   * players, in the lobby (before onboarding), on a seat that exists and is not bound. Stricter than
   * `bindSeat` for a real client, which replaces the client in a bound seat.
   */
  fakePlayerRefusal(seat: number): string | null {
    const s = this.state.seats[seat];
    return (
      this.fakeSessionRefusal() ??
      (!s ? `Seat ${seat} does not exist in this session` : null) ??
      (s?.bound ? `Seat ${seat} is already bound; unbind it first` : null)
    );
  }

  /** The part of fakePlayerRefusal that holds for every seat. */
  private fakeSessionRefusal(): string | null {
    if (this.simulated)
      return "Fake players are for sessions with real players; a simulated session already has an agent in every seat";
    if (this.state.phase !== "lobby")
      return "Fake players can only be added in the lobby (setup step 08), before onboarding";
    return null;
  }

  /**
   * The seats to start fake players for: the given ones, or (null) every unbound seat. Throws a
   * CommandError when there is none, or when one of them may not have a fake player.
   */
  fakePlayerSeats(requested: readonly number[] | null): number[] {
    const why = this.fakeSessionRefusal();
    if (why) throw new CommandError(why);
    const seats = requested
      ? [...requested]
      : seatList(this.state)
          .filter((s) => !s.bound)
          .map((s) => s.seat);
    if (seats.length === 0) throw new CommandError("Every seat is already bound");
    for (const seat of seats) {
      const refused = this.fakePlayerRefusal(seat);
      if (refused) throw new CommandError(refused);
    }
    return seats;
  }

  /**
   * Bind a connected client to a seat. A real client gets a new participant
   * code (and replaces the client in a bound seat). A fake player (a test client
   * the server created, `fake: true`) gets none: it is not a participant, so it
   * never appears on the key sheet, on a takedown card or in an erasure; it may
   * only take a free seat (fakePlayerRefusal).
   */
  bindSeat(
    terminal: number,
    seat: number,
    opts: { fake?: boolean; fakePace?: FakePlayerPace } = {},
  ): { participantCode: string | null; fake: boolean } {
    return this.run(() => {
      this.requireReal("Binding a client");
      this.requirePhase("lobby");
      const s = this.requireSeat(seat);
      const fakeRefused = opts.fake ? this.fakePlayerRefusal(seat) : null;
      if (fakeRefused) throw new CommandError(fakeRefused);
      if (s.bound) {
        this.seatEvent(seat, "SeatUnbound", "facilitator", { seat, reason: "replaced" });
      }
      const fake = opts.fake === true;
      let code: string | null = null;
      if (!fake) {
        code = generateParticipantCode();
        const inSession = new Set(seatList(this.state).map((x) => x.participantCode));
        while (inSession.has(code) || this.deps.store.codeExists(code)) code = generateParticipantCode();
      }
      this.append({
        type: "SeatBound",
        actorKind: "facilitator",
        seat,
        participantCode: code,
        payload: {
          seat,
          terminal,
          bindingId: `b-${randomCrockford(6)}`,
          fake,
          ...(fake ? { fakePace: opts.fakePace ?? "normal" } : {}),
        },
      });
      return { participantCode: code, fake };
    });
  }

  unbindSeat(seat: number, reason: string) {
    this.run(() => {
      this.requireReal("Unbinding a seat");
      this.requirePhase("lobby");
      const s = this.requireSeat(seat);
      if (!s.bound) throw new CommandError(`Seat ${seat} is not bound`);
      this.seatEvent(seat, "SeatUnbound", "facilitator", { seat, reason });
    });
  }

  /* ═════════════════════════ labels ═════════════════════════ */

  /**
   * Give every seat its power (each P at most once), kept for the whole session. The seat's layer
   * (K) follows from the first stage's pairing; every later stage assigns the layers again with its
   * own pairing (LabelsAssigned, method 'condition').
   */
  setPowers(
    assignments: PowerAssignment[],
    method: "manual" | "random" = "manual",
    seed: string | null = null,
  ) {
    this.run(() => {
      this.requirePhase("lobby", "onboarding");
      if (this.state.round > 0) throw new CommandError("Powers are fixed once the game has started");
      const seats = seatList(this.state).map((s) => s.seat);
      const given = assignments.map((a) => a.seat).sort((a, b) => a - b);
      if (given.length !== seats.length || given.some((s, i) => s !== seats[i])) {
        throw new CommandError(`Assign a power to every seat exactly once (seats ${seats.join(", ")})`);
      }
      if (new Set(assignments.map((a) => a.p)).size !== assignments.length) {
        throw new CommandError("Each power may be held by one seat only");
      }
      const first = stagePlan(this.state.config)[0]!;
      const full = assignments.map((a) => {
        const k = pairedK(a.p, first.pairing);
        return { seat: a.seat, k, p: a.p, view: k };
      });
      this.append({
        type: "LabelsAssigned",
        actorKind: "facilitator",
        payload: { assignments: full, method, seed, pairing: { ...first.pairing } },
      });
    });
  }

  /** Shuffle which seat gets which power (or keep seat order: seat n = the n-th power). Seed is logged. */
  randomisePowers(shuffle = true) {
    const seed = randomCrockford(6);
    const rng = seededRandom(seed);
    const ps = [...P_LABELS];
    if (shuffle) {
      for (let i = ps.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [ps[i], ps[j]] = [ps[j]!, ps[i]!];
      }
    }
    const assignments = seatList(this.state).map((s, i) => ({ seat: s.seat, p: ps[i % ps.length]! }));
    this.setPowers(assignments, shuffle ? "random" : "manual", shuffle ? seed : null);
  }

  /* ═════════════════════════ flow ═════════════════════════ */

  startOnboarding() {
    this.run(() => {
      this.requirePhase("lobby");
      const seats = seatList(this.state);
      const unbound = seats.filter((s) => !s.bound).map((s) => s.seat);
      if (unbound.length) throw new CommandError(`Bind all seats first (unbound: ${unbound.join(", ")})`);
      const unlabelled = seats.filter((s) => !s.k || !s.p || !s.view).map((s) => s.seat);
      if (unlabelled.length)
        throw new CommandError(`Assign labels first (missing: seat ${unlabelled.join(", ")})`);
      // recording starts at each participant's own mic check, right after consent
      const steps = onboardingStepsFor(this.state.config);
      this.append({ type: "OnboardingStarted", actorKind: "facilitator", payload: { steps } });
    });
  }

  /**
   * Simulated sessions: lock the seats and start round 1 in one step. There is
   * no onboarding (OnboardingStarted is logged with no steps); from then on
   * the agents play and rounds advance as configured.
   */
  startSimulation() {
    this.run(() => {
      if (!this.simulated) throw new CommandError("Not a simulated session: start onboarding instead");
      this.startOnboarding();
      this.startRound("facilitator");
    });
  }

  /** Can the next round start? Returns null if yes, else the reason. */
  canStartRound(): string | null {
    const st = this.state;
    if (st.phase === "onboarding") {
      const active = activeSeats(st);
      if (active.length === 0) return "No active seats";
      const waiting = active.filter((s) => !isOnboardingComplete(st, s)).map((s) => s.seat);
      if (waiting.length) return `Waiting for onboarding of seat ${waiting.join(", ")}`;
      if (st.audio.calibration.status === "running") return "Wait for the calibration to finish (or skip it)";
      if (!canStartFirstRound(st)) return "Run the calibration first (or skip it)";
      return null;
    }
    if (st.phase === "round_complete") {
      if (st.audio.calibration.status === "running") return "Wait for the calibration to finish (or skip it)";
      return st.round < roundCountOf(st.config) ? null : "All rounds have been played";
    }
    return `Not possible in phase '${st.phase}'`;
  }

  startRound(by: "facilitator" | "auto" = "facilitator") {
    this.run(() => {
      const why = this.canStartRound();
      if (why) throw new CommandError(why);
      if (this.advanceTimer) clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
      const round = this.state.round + 1;
      // a new stage starts on a fresh board, with its condition's pairing
      const stage = stageStartFor(this.state, round);
      if (stage) {
        this.append({ type: "StageStarted", actorKind: "system", payload: stage.started });
        this.append({ type: "LabelsAssigned", actorKind: "system", payload: stage.labels });
      }
      this.append({
        type: "RoundStarted",
        actorKind: by === "auto" ? "system" : "facilitator",
        payload: roundStartFor(this.state, round, by),
      });
      this.armTimers();
    });
  }

  endRound() {
    this.run(() => {
      this.requirePhase("round_active");
      this.finishRound("facilitator");
    });
  }

  /**
   * Move the active round from Part A (propose) to Part B (act) now, without waiting for the seats
   * that have not proposed (e.g. a stalled seat in a pilot). The round's clock runs on.
   */
  moveToAct(reason: string) {
    this.run(() => {
      this.requirePhase("round_active");
      if (this.state.roundPart !== "propose")
        throw new CommandError("The round is not in Part A (propose): it is already in Part B");
      const ms = Math.round(roundActiveMs(this.state, this.clock()));
      const change = partChangeFor(this.state, "facilitator", reason.trim() || null, ms);
      if (change) this.append({ type: "RoundPartChanged", actorKind: "facilitator", payload: change });
    });
  }

  /**
   * End the active round: every active seat that has not locked in is locked in with what it
   * planned (by the time limit or the facilitator), the round resolves (RoundResolved), then
   * completes.
   */
  private finishRound(reason: "quota_met" | "time_limit" | "facilitator") {
    const by = reason === "facilitator" ? "facilitator" : "time_limit";
    for (const s of activeSeats(this.state)) {
      if (!s.lockedIn) this.lockIn(s.seat, by, reason === "facilitator" ? "facilitator" : "system");
    }
    const resolved = resolutionFor(this.state);
    if (resolved) this.append({ type: "RoundResolved", actorKind: "system", payload: resolved });
    this.completeRound(reason, false);
  }

  /** Lock a seat in: one DecisionMade per planned use, then SeatLockedIn. Returns the last event. */
  private lockIn(
    seat: number,
    by: "player" | "time_limit" | "facilitator",
    actor: ActorKind,
    clientTs?: number,
    clientSeq?: number,
  ): StoredEvent {
    const ms = Math.round(roundActiveMs(this.state, this.clock()));
    const { decisions, locked } = lockInFor(this.state, seat, by, ms);
    for (const d of decisions) this.seatEvent(seat, "DecisionMade", actor, d, clientTs, clientSeq);
    return this.seatEvent(seat, "SeatLockedIn", actor, locked, clientTs, clientSeq);
  }

  private completeRound(reason: "quota_met" | "time_limit" | "facilitator", forceGameEnd: boolean) {
    const st = this.state;
    const now = this.clock();
    const actionCounts: Record<string, { propose: number; decide: number }> = {};
    for (const s of activeSeats(st)) {
      actionCounts[String(s.seat)] = {
        propose: quotaUsed(st, s.seat, "propose"),
        decide: quotaUsed(st, s.seat, "decide"),
      };
    }
    const pausedNow = st.paused && st.pausedSince !== null ? now - st.pausedSince : 0;
    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.roundTimer = null;
    this.append({
      type: "RoundCompleted",
      actorKind: reason === "facilitator" ? "facilitator" : "system",
      payload: {
        round: st.round,
        reason,
        durationMs: Math.max(0, now - (st.roundStartedTs ?? now)),
        pausedMs: st.roundPausedMs + pausedNow,
        actionCounts,
      },
    });
    if (forceGameEnd) {
      this.append({
        type: "GameCompleted",
        actorKind: "facilitator",
        payload: { roundsPlayed: st.round, reason: "facilitator" },
      });
      return;
    }
    // the collapse line is checked once, at the end of each stage, and every private score is revealed
    const stageDone = stageCompletionFor(this.state);
    if (stageDone) this.append({ type: "StageCompleted", actorKind: "system", payload: stageDone });
    if (st.round >= roundCountOf(st.config)) {
      this.append({
        type: "GameCompleted",
        actorKind: "system",
        payload: { roundsPlayed: st.round, reason: "all_rounds" },
      });
    } else {
      this.armTimers();
    }
  }

  pause() {
    this.run(() => {
      this.requirePhase("round_active");
      if (this.state.paused) throw new CommandError("Already paused");
      this.append({
        type: "GamePaused",
        actorKind: "facilitator",
        payload: { reason: "facilitator", seat: null },
      });
      this.armTimers();
    });
  }

  resume() {
    this.run(() => {
      if (!this.state.paused) throw new CommandError("The game is not paused");
      const pausedMs = Math.max(0, this.clock() - (this.state.pausedSince ?? this.clock()));
      this.append({ type: "GameResumed", actorKind: "facilitator", payload: { pausedMs } });
      this.armTimers();
    });
  }

  /** Withdraw a proposal of the current round (e.g. a misclick). */
  revoke(seq: number, reason: string) {
    this.run(() => {
      this.requirePhase("round_active");
      const a = this.state.actions.find((x) => x.seq === seq);
      if (a?.kind !== "propose") throw new CommandError(`No proposal with seq ${seq}`);
      if (a.revoked) throw new CommandError("Already revoked");
      if (a.round !== this.state.round)
        throw new CommandError("Only proposals of the current round can be withdrawn");
      // (in Part A the seat then has no proposal again: the round waits for its new one)
      this.seatEvent(a.seat, "ActionRevoked", "facilitator", {
        targetSeq: seq,
        targetType: "ProposalMade",
        targetSeat: a.seat,
        regionId: a.regionId,
        reason,
        by: "facilitator",
      });
    });
  }

  /** Unlock a seat before the round resolves (e.g. a misclick): its locked-in uses are undone, its plan stays. */
  unlock(seat: number, reason: string) {
    this.run(() => {
      this.requirePhase("round_active");
      const s = this.requireSeat(seat);
      if (!s.lockedIn) throw new CommandError(`Seat ${seat} has not locked in`);
      const revokedSeqs = this.state.actions
        .filter((a) => a.kind === "decide" && a.seat === seat && a.round === this.state.round && !a.revoked)
        .map((a) => a.seq);
      this.seatEvent(seat, "SeatUnlocked", "facilitator", { seat, revokedSeqs, reason });
    });
  }

  broadcast(text: string) {
    this.run(() => {
      if (this.isFinal) throw new CommandError("Session has ended");
      this.append({ type: "FacilitatorBroadcast", actorKind: "facilitator", payload: { text } });
    });
  }

  note(text: string) {
    this.run(() => this.append({ type: "SessionNote", actorKind: "facilitator", payload: { text } }));
  }

  /** A note written by the server itself (e.g. the simulation runner stopping a failing agent). */
  systemNote(text: string) {
    this.run(() => {
      if (this.isFinal) return;
      this.append({ type: "SessionNote", actorKind: "system", payload: { text: text.slice(0, 500) } });
    });
  }

  withdraw(seat: number) {
    this.run(() => {
      this.requirePhase("onboarding", "round_active", "round_complete", "game_complete");
      const s = this.requireSeat(seat);
      if (!s.bound) throw new CommandError(`Seat ${seat} is not bound`);
      if (s.withdrawn) throw new CommandError(`Seat ${seat} already withdrawn`);
      this.seatEvent(seat, "ParticipantWithdrawn", "facilitator", {
        seat,
        by: "facilitator",
        phase: this.state.phase,
      });
      this.afterAction();
    });
  }

  endGame() {
    this.run(() => {
      this.requirePhase("onboarding", "round_active", "round_complete");
      if (this.state.phase === "round_active") {
        this.completeRound("facilitator", true);
      } else {
        this.append({
          type: "GameCompleted",
          actorKind: "facilitator",
          payload: { roundsPlayed: this.state.round, reason: "facilitator" },
        });
      }
      this.dispose();
    });
  }

  close() {
    this.run(() => {
      this.requirePhase("game_complete");
      // close the open tracks first: each AudioTrackStopped must be logged before the final event
      this.audio.closeOpen("closed");
      this.append({ type: "SessionClosed", actorKind: "facilitator", payload: {} });
      this.dispose();
    });
  }

  abort(reason: string) {
    this.run(() => {
      if (this.isFinal) throw new CommandError("Session has already ended");
      // close the open tracks first: each AudioTrackStopped must be logged before the final event
      this.audio.closeOpen("aborted");
      this.append({ type: "SessionAborted", actorKind: "facilitator", payload: { reason } });
      this.dispose();
    });
  }

  /* ═════════════════════════ player connection ═════════════════════════ */

  playerConnected(seat: number) {
    this.run(() => {
      const s = this.state.seats[seat];
      if (!s?.bound || s.withdrawn || s.connected || this.isFinal) return;
      this.seatEvent(seat, "PlayerConnected", "system", { seat, reconnect: s.everConnected });
    });
  }

  /** The seat's browser disconnected (its socket was the seat's): its live figures go blank, then it is logged. */
  playerDisconnected(seat: number, reason: string) {
    this.monitor.disconnected(seat);
    this.run(() => {
      const s = this.state.seats[seat];
      if (!s?.bound || !s.connected || this.isFinal) return;
      this.seatEvent(seat, "PlayerDisconnected", "system", { seat, reason });
      const st = this.state;
      if (st.phase === "round_active" && !st.paused && st.config.pauseOnDisconnect && !s.withdrawn) {
        this.append({ type: "GamePaused", actorKind: "system", payload: { reason: "disconnect", seat } });
        this.armTimers();
      }
    });
  }

  /* ═════════════════════════ onboarding submissions ═════════════════════════ */

  private requireStep(seat: number, step: OnboardingStep) {
    this.requirePhase("onboarding");
    const s = this.requireSeat(seat);
    if (!s.bound || s.withdrawn) throw new CommandError("Seat is not active");
    const next = nextOnboardingStep(this.state, s);
    if (next !== step)
      throw new CommandError(next ? `Please complete '${next}' first` : "Onboarding already complete");
    return s;
  }

  submitConsent(seat: number, msg: PlayerMessage<"consent:submit">) {
    this.run(() => {
      const s = this.requireStep(seat, "consent");
      if (s.consent === "declined") throw new CommandError("Consent was declined; ask the facilitator");
      const c = this.onboarding.consent;
      if (msg.formVersion !== c.version || msg.textSha256 !== c.sha256) {
        throw new CommandError("The consent text has changed — please reload the page");
      }
      const ids = new Set(c.items.map((i) => i.id));
      for (const k of Object.keys(msg.answers))
        if (!ids.has(k)) throw new CommandError(`Unknown consent item '${k}'`);
      const answers: Record<string, boolean> = {};
      for (const item of c.items) answers[item.id] = msg.answers[item.id] === true;
      const consented = c.items.every((i) => !i.required || answers[i.id]);
      this.seatEvent(
        seat,
        "ConsentRecorded",
        "player",
        {
          formVersion: c.version,
          textSha256: c.sha256,
          answers,
          consented,
          durationMs: msg.durationMs,
        },
        msg.clientTs,
      );
    });
  }

  submitDemographics(seat: number, msg: PlayerMessage<"demographics:submit">) {
    this.run(() => {
      this.requireStep(seat, "demographics");
      const form = this.onboarding.demographics;
      if (msg.formVersion !== form.version)
        throw new CommandError("The questionnaire has changed — please reload");
      const answers: Record<string, string> = {};
      for (const q of form.questions) {
        const v = msg.answers[q.id];
        if (v === undefined) throw new CommandError(`Please answer: ${q.text}`);
        if (!q.options.some((o) => o.value === v)) throw new CommandError(`Invalid answer for '${q.id}'`);
        answers[q.id] = v;
      }
      if (Object.keys(msg.answers).length !== form.questions.length)
        throw new CommandError("Unexpected answers");
      this.seatEvent(
        seat,
        "DemographicsSubmitted",
        "player",
        { formVersion: form.version, answers, durationMs: msg.durationMs },
        msg.clientTs,
      );
    });
  }

  acknowledgeBriefing(seat: number, msg: PlayerMessage<"briefing:ack">) {
    this.run(() => {
      this.requireStep(seat, "briefing");
      if (msg.textSha256 !== this.onboarding.briefing.sha256) {
        throw new CommandError("The briefing has changed — please reload the page");
      }
      this.seatEvent(
        seat,
        "BriefingAcknowledged",
        "player",
        { textSha256: msg.textSha256, durationMs: msg.durationMs },
        msg.clientTs,
      );
    });
  }

  /* ═════════════════════════ audio: mic check ═════════════════════════ */

  private requireAudio() {
    if (!this.state.audio.enabled) throw new CommandError("This session does not record audio");
  }

  /**
   * The player's own mic check (the last onboarding step, part 1 of "Mic check & calibration").
   * Held while any real seat has not finished the steps before it (see micCheckHoldSeats): no
   * microphone opens before everyone has agreed and is ready.
   */
  submitMicCheck(seat: number, msg: MicCheckResult) {
    this.run(() => {
      this.requireAudio();
      this.requireStep(seat, "mic_check");
      if (isMicCheckHeld(this.state))
        throw new CommandError("Please wait: the others have not finished the briefing yet");
      this.seatEvent(
        seat,
        "MicCheckCompleted",
        "player",
        {
          passed: msg.passed,
          attempts: msg.attempts,
          durationMs: msg.durationMs,
          settings: msg.settings,
          noiseFloorDb: msg.noiseFloorDb,
          speechDb: msg.speechDb,
          speechMs: msg.speechMs,
        },
        msg.clientTs,
      );
    });
  }

  /** Facilitator: skip a seat's mic check (e.g. no working microphone). The seat is then not recorded. */
  skipMicCheck(seat: number, reason: string) {
    this.run(() => {
      this.requireAudio();
      this.requirePhase("onboarding");
      const s = this.requireSeat(seat);
      if (!s.bound || s.withdrawn) throw new CommandError(`Seat ${seat} is not active`);
      if (!micCheckApplies(this.state, s))
        throw new CommandError(`The mic check does not apply to seat ${seat} (no audio consent)`);
      if (s.micCheck !== "pending")
        throw new CommandError(`The mic check of seat ${seat} is already ${s.micCheck}`);
      this.seatEvent(seat, "MicCheckSkipped", "facilitator", { seat, reason });
    });
  }

  /* ═════════════════════════ audio: live ingest ═════════════════════════ */

  /** A seat's browser starts a track (`audio:start`; gates and acks: see audio/live.ts). */
  submitAudioStart(seat: number, msg: AudioStartMsg): Promise<AudioAck> {
    return this.audio.start(seat, msg);
  }

  /** A chunk of a seat's track (`audio:chunk`). */
  submitAudioChunk(seat: number, msg: AudioChunkMsg): ReturnType<LiveAudio["chunk"]> {
    return this.audio.chunk(seat, msg);
  }

  /** A seat's browser stopped a track (`audio:stop`). */
  submitAudioStop(seat: number, msg: AudioStopMsg): AudioAck {
    return this.audio.stop(seat, msg);
  }

  /**
   * A seat's mic meter reading (`audio:level`, volatile): kept in the seat monitor only while the
   * seat may be recorded at all. Returns whether it was kept.
   */
  submitMicLevel(seat: number, level: MicLevelReading): boolean {
    if (this.audio.refusal(seat) !== null) return false;
    this.monitor.micLevel(seat, level);
    return true;
  }

  /* ═════════════════════════ audio: recording pause ═════════════════════════ */

  /**
   * Facilitator: pause recording for every seat. The server closes every open track at once
   * (reason `paused`) and from now on stores nothing captured after this moment: chunks still in
   * flight are kept up to the pause and cut there (see audio/live.ts). A running calibration ends.
   */
  pauseRecording(reason?: string) {
    this.run(() => {
      this.requireAudio();
      if (!RECORDING_PHASES.has(this.state.phase))
        throw new CommandError(`Nothing is recorded in phase '${this.state.phase}'`);
      if (this.state.audio.recordingPaused) throw new CommandError("Recording is already paused");
      this.append({
        type: "RecordingPaused",
        actorKind: "facilitator",
        payload: reason ? { reason } : {},
      });
      this.calibration.cancel("Recording was paused during the calibration (run it again)");
    });
  }

  /** Facilitator: resume recording; every recorded seat's browser starts a new track (reason `resume`). */
  resumeRecording() {
    this.run(() => {
      this.requireAudio();
      if (this.isFinal) throw new CommandError("Session has ended");
      if (!this.state.audio.recordingPaused) throw new CommandError("Recording is not paused");
      this.append({ type: "RecordingResumed", actorKind: "facilitator", payload: {} });
    });
  }

  /* ═════════════════════════ audio: calibration ═════════════════════════ */

  /**
   * Player: ready for the calibration (part 2 of "Mic check & calibration"), so its turns never start
   * by surprise. When this was the last recorded seat, the calibration starts (see run).
   */
  sayCalibrationReady(seat: number, msg: PlayerMessage<"calibration:ready">) {
    this.run(() => {
      this.requireAudio();
      const s = this.requireSeat(seat);
      if (!canSayCalibrationReady(this.state, s)) {
        if (this.state.audio.calibration.ready.includes(seat)) return; // a resend: already ready
        throw new CommandError("The calibration is not waiting for you now");
      }
      this.seatEvent(seat, "CalibrationReady", "player", {}, msg.clientTs);
    });
  }

  /**
   * Facilitator: start the waiting calibration now, in the onboarding or between rounds. It also
   * starts by itself (autoStartCalibration); either way only once every recorded seat is ready.
   * The turns, their timing and the quick check: see CalibrationRunner.
   */
  startCalibration() {
    this.run(() => {
      this.requireAudio();
      this.requirePhase("onboarding", "round_complete");
      this.calibration.start("facilitator");
    });
  }

  /** Facilitator: run the calibration again; everyone says again that they are ready (see CalibrationRunner.redo). */
  redoCalibration() {
    this.run(() => {
      this.requireAudio();
      this.requirePhase("onboarding", "round_complete");
      this.calibration.redo();
    });
  }

  /**
   * Start the calibration once the room is ready for it (calibrationReadyToStart): the last seat
   * said it is ready, or what it waited for went away (a seat withdrew, its mic check was skipped,
   * recording resumed). Inside the outermost command, so its events go out in the same batch.
   */
  private autoStartCalibration() {
    if (this.isFinal || !calibrationReadyToStart(this.state)) return;
    try {
      this.calibration.start("system");
    } catch (e) {
      if (!(e instanceof CommandError)) throw e;
      this.deps.log.warn({ sessionId: this.sessionId, reason: e.message }, "calibration did not start");
    }
  }

  /** Facilitator: skip the calibration, or cancel a running one (round 1 may then start without it). */
  skipCalibration(reason: string) {
    this.run(() => {
      this.requireAudio();
      if (this.isFinal) throw new CommandError("Session has ended");
      this.calibration.skip(reason);
    });
  }

  /* ═════════════════════════ telemetry and presence ═════════════════════════ */

  /**
   * A seat's telemetry batch: stored only for a participant whose consent was given or skipped and
   * who has not withdrawn, while the session has not ended; items that do not parse are dropped. Returns how many items
   * were stored and the live ones among them (for the facilitator pages open now).
   */
  submitTelemetry(
    seat: number,
    batch: { clockOffsetMs: number; items: readonly unknown[] },
  ): { stored: number; live: StoredTelemetry[] } {
    const none = { stored: 0, live: [] };
    const code = this.collectsInteraction(seat);
    if (!code) return none;
    const items: TelemetryItem[] = [];
    for (const raw of batch.items) {
      const it = parseTelemetryItem(raw);
      if (it) items.push(it);
    }
    if (items.length === 0) return none;
    const stored = this.deps.store.insertTelemetry(
      this.sessionId,
      seat,
      code,
      this.state.round,
      batch.clockOffsetMs,
      items,
    );
    return { stored: stored.length, live: this.monitor.telemetry(seat, items, stored, this.clock()) };
  }

  /**
   * The region a seat's player points at now (`presence`, volatile: never stored). Kept and shown
   * live under the same rule as telemetry. Returns whether it was kept (the hub relays it then).
   */
  submitPresence(seat: number, regionId: string | null): boolean {
    if (!this.collectsInteraction(seat)) return false;
    this.monitor.hover(seat, regionId);
    return true;
  }

  /**
   * The participant code of a seat whose interaction (telemetry, hover) may be collected now, or
   * null: only after consent was given or skipped, never after withdrawal, while the session runs.
   */
  private collectsInteraction(seat: number): string | null {
    const s = this.state.seats[seat];
    if (!s?.participantCode || this.isFinal) return null;
    if (s.consent !== "given" && s.consent !== "skipped") return null;
    if (s.withdrawn) return null;
    return s.participantCode;
  }

  /* ═════════════════════════ intents ═════════════════════════ */

  /** The next unused clientSeq of a seat (for intents that do not come from a browser, i.e. agents). */
  nextClientSeq(seat: number): number {
    return (this.lastClientSeq.get(seat) ?? 0) + 1;
  }

  intent(seat: number, msg: PlayerMessage<"intent">): IntentAck {
    return this.run(() => {
      const last = this.lastClientSeq.get(seat) ?? 0;
      if (msg.clientSeq <= last) {
        const cached = this.ackCache.get(seat)?.get(msg.clientSeq);
        return cached
          ? { ...cached, duplicate: true }
          : { ok: false, reason: "duplicate", detail: "Already processed", duplicate: true };
      }
      this.lastClientSeq.set(seat, msg.clientSeq);
      const stored = this.pending.length;
      let ack: IntentAck;
      try {
        ack = this.processIntent(seat, msg);
      } catch (e) {
        // nothing logged for it (e.g. SQLITE_BUSY): the browser's resend must be processed, not refused as a duplicate
        if (this.pending.length === stored) this.lastClientSeq.set(seat, last);
        throw e;
      }
      this.rememberAck(seat, msg.clientSeq, ack);
      return ack;
    });
  }

  /** Keep the answer to an intent for resends (the last ACK_CACHE_SIZE per seat). */
  private rememberAck(seat: number, clientSeq: number, ack: IntentAck) {
    let cache = this.ackCache.get(seat);
    if (!cache) {
      cache = new Map();
      this.ackCache.set(seat, cache);
    }
    cache.set(clientSeq, ack);
    if (cache.size > ACK_CACHE_SIZE) cache.delete(cache.keys().next().value!);
  }

  private processIntent(seat: number, msg: PlayerMessage<"intent">): IntentAck {
    const st = this.state;
    const intent = { kind: msg.kind, use: msg.use ?? null, slot: msg.slot };
    const v = validateIntent(st, seat, intent);
    if (!v.ok) {
      this.seatEvent(
        seat,
        "IntentRejected",
        "player",
        { kind: msg.kind, regionId: msg.use ? targetOfUse(msg.use) : "", reason: v.reason, detail: v.detail },
        msg.clientTs,
        msg.clientSeq,
      );
      return { ok: false, reason: v.reason, detail: v.detail };
    }
    const ms = Math.round(roundActiveMs(st, this.clock()));
    let ev: StoredEvent;
    switch (msg.kind) {
      case "propose":
        // one live proposal per seat: a new one replaces the earlier one
        for (const r of replacedProposalsFor(st, seat))
          this.seatEvent(seat, "ActionRevoked", "player", r, msg.clientTs, msg.clientSeq);
        ev = this.seatEvent(
          seat,
          "ProposalMade",
          "player",
          proposalFor(st, seat, msg.use!, ms),
          msg.clientTs,
          msg.clientSeq,
        );
        this.afterAction();
        break;
      case "plan":
        ev = this.seatEvent(
          seat,
          "UsePlanned",
          "player",
          planFor(msg.slot!, msg.use ?? null, ms),
          msg.clientTs,
          msg.clientSeq,
        );
        break;
      case "lock":
        ev = this.lockIn(seat, "player", "player", msg.clientTs, msg.clientSeq);
        this.afterAction();
        break;
    }
    return { ok: true, seq: ev.seq };
  }

  /**
   * After a proposal, a lock-in or a withdrawal: move the round to Part B once every active seat has
   * proposed; resolve it once every active seat has locked in.
   */
  private afterAction() {
    if (everyoneHasProposed(this.state)) {
      const ms = Math.round(roundActiveMs(this.state, this.clock()));
      const change = partChangeFor(this.state, "all_proposed", null, ms);
      if (change) this.append({ type: "RoundPartChanged", actorKind: "system", payload: change });
    }
    if (this.state.phase === "round_active" && roundIsComplete(this.state)) {
      this.finishRound("quota_met");
    }
  }

  /* ═════════════════════════ timers ═════════════════════════ */

  private armTimers() {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.roundTimer = null;
    const st = this.state;
    if (st.phase === "round_active" && !st.paused) {
      const remaining = roundRemainingMs(st, this.clock());
      if (remaining !== null) {
        const round = st.round;
        this.roundTimer = setTimeout(() => {
          this.roundTimer = null;
          try {
            this.run(() => {
              if (this.state.phase === "round_active" && this.state.round === round && !this.state.paused) {
                this.finishRound("time_limit");
              }
            });
          } catch (e) {
            this.deps.log.error({ err: e }, "round timer failed");
          }
        }, remaining);
      }
    }
    if (
      st.phase === "round_complete" &&
      st.config.roundAdvance === "auto" &&
      st.round < roundCountOf(st.config)
    ) {
      if (this.advanceTimer) clearTimeout(this.advanceTimer);
      const endedTs = st.rounds.at(-1)?.endedTs ?? this.clock();
      const delay = Math.max(0, endedTs + st.config.autoAdvanceDelaySec * 1000 - this.clock());
      this.advanceTimer = setTimeout(() => {
        this.advanceTimer = null;
        try {
          if (this.state.phase === "round_complete") this.startRound("auto");
        } catch (e) {
          this.deps.log.error({ err: e }, "auto-advance failed");
        }
      }, delay);
    }
  }
}
