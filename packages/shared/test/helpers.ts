import {
  AUDIO_CONSENT_ITEM,
  applyEvent,
  type BoardFile,
  cellsOf,
  type EventType,
  EXAMPLE_SKIN,
  everyoneHasProposed,
  type GameState,
  initialState,
  letInRules,
  lockInFor,
  type OnboardingStep,
  onboardingStepsFor,
  type PayloadOf,
  type PLabel,
  pairedK,
  partChangeFor,
  planFor,
  proposalFor,
  proposalPowerOf,
  readScenarioBoards,
  replacedProposalsFor,
  resolutionFor,
  roundCountOf,
  roundStartFor,
  type Scenario,
  type SessionConfigInput,
  SessionConfigSchema,
  type StoredEvent,
  seatsYetToPropose,
  stageCompletionFor,
  stageStartFor,
  type Use,
  type ValidationResult,
  validateIntent,
} from "../src";

/** Builds a sequence of stored events for tests, with increasing seq and timestamps. */
export class EventLog {
  events: StoredEvent[] = [];
  state: GameState = initialState();
  private ts = 1_700_000_000_000;
  constructor(public sessionId = "S-TEST-0001") {}

  push<T extends EventType>(
    type: T,
    payload: PayloadOf<T>,
    opts: { seat?: number | null; code?: string | null; actor?: StoredEvent["actorKind"]; dt?: number } = {},
  ): StoredEvent {
    this.ts += opts.dt ?? 1000;
    const ev = {
      sessionId: this.sessionId,
      seq: this.events.length + 1,
      type,
      actorKind: opts.actor ?? "system",
      seat: opts.seat ?? null,
      participantCode: opts.code ?? null,
      round: this.state.round,
      serverTs: this.ts,
      serverWall: new Date(this.ts).toISOString(),
      clientTs: null,
      clientSeq: null,
      payload,
    } as StoredEvent;
    this.events.push(ev);
    applyEvent(this.state, ev);
    return ev;
  }
}

/* A 6 × 6 test board. Rows top first, column A first.
 *        A B C D E F
 *  land  F F N N F F   row 1      crop yield per 2 × 2 block: A1:B2 3, C1:D2 2, the rest 1
 *        F F N N F F   row 2
 *        N N F F N N   row 3
 *        N N F F N N   row 4
 *        F N F N F N   row 5
 *        N F N F N F   row 6
 */
export const TEST_BOARD_FILE: BoardFile = {
  id: "test",
  title: "Test board",
  version: "1",
  size: { cols: 6, rows: 6 },
  land: ["FFNNFF", "FFNNFF", "NNFFNN", "NNFFNN", "FNFNFN", "NFNFNF"],
  water: ["333333", "333333", "333333", "333333", "333333", "333333"],
  ground: ["PPCCSS", "PPCCSS", "PPCCSS", "CCCCCC", "SSSSSS", "PPPPPP"],
  habitat: ["000000", "001100", "000000", "000000", "000000", "000000"],
  yields: ["321", "111", "111"],
  wellSites: ["B2"],
  weatherSeed: "test-weather",
};

const TEST_BOARDS = readScenarioBoards({
  practice: { ...TEST_BOARD_FILE, id: "test-practice", weatherSeed: "practice" },
  a: { ...TEST_BOARD_FILE, id: "test-a", weatherSeed: "a" },
  b: { ...TEST_BOARD_FILE, id: "test-b", weatherSeed: "b" },
});
const TEST_FILES = TEST_BOARDS.files;

export const testScenario: Scenario = {
  id: "test",
  title: "Test",
  version: "1",
  description: "",
  ...TEST_BOARDS,
  hash: "test",
};

/** The map part of a SessionCreated payload for the test scenario. */
export const TEST_MAP = {
  regionIds: cellsOf(TEST_BOARD_FILE.size),
  viewIds: ["Ka", "Kb", "Kc", "Kd"],
  board: TEST_BOARD_FILE.size,
  boards: TEST_FILES,
  skin: EXAMPLE_SKIN,
  rules: { id: letInRules.id, version: letInRules.version },
};

export const code = (seat: number) => `WK-TEST-000${seat}-X`;

export interface SessionSetup {
  config?: SessionConfigInput;
  sessionId?: string;
  /** A random agent in every seat instead of real players. */
  agents?: boolean;
  /** Seats taken by fake players (no participant code, never connected). */
  fakeSeats?: number[];
  /** The OnboardingStarted steps (default: the ones the config asks for). */
  steps?: OnboardingStep[];
}

/** A session in onboarding: every seat bound, connected and labelled, no onboarding step done yet. */
export function newSession(setup: SessionSetup = {}): EventLog {
  const { agents = false, fakeSeats = [] } = setup;
  const log = new EventLog(setup.sessionId);
  const config = SessionConfigSchema.parse(setup.config ?? {});
  log.push(
    "SessionCreated",
    {
      config,
      scenario: { id: "test", title: "Test", version: "1", hash: "test" },
      ...TEST_MAP,
      harness: { version: "0", gitCommit: "test" },
      notes: "",
    },
    { actor: "facilitator" },
  );
  for (let seat = 1; seat <= config.seatCount; seat++) {
    if (agents) {
      log.push(
        "AgentBound",
        {
          seat,
          policy: "random",
          policyVersion: "4",
          params: { proposeBias: 0.5, proposals: 1, passBias: 0 },
          seed: `S:${seat}`,
        },
        { seat },
      );
    } else if (fakeSeats.includes(seat)) {
      log.push(
        "SeatBound",
        { seat, terminal: seat, bindingId: `b${seat}`, fake: true },
        { seat, actor: "facilitator" },
      );
    } else {
      log.push(
        "SeatBound",
        { seat, terminal: seat, bindingId: `b${seat}` },
        { seat, code: code(seat), actor: "facilitator" },
      );
      log.push("PlayerConnected", { seat, reconnect: false }, { seat, code: code(seat) });
    }
  }
  // seat n holds the n-th power for the whole session; the first stage is aligned
  const P = ["Pa", "Pb", "Pc", "Pd"] as const;
  const aligned = { mode: "aligned", id: null } as const;
  log.push(
    "LabelsAssigned",
    {
      assignments: Array.from({ length: config.seatCount }, (_, i) => {
        const k = pairedK(P[i]!, aligned);
        return { seat: i + 1, k, p: P[i]!, view: k };
      }),
      method: "manual",
      seed: null,
      pairing: aligned,
    },
    { actor: "facilitator" },
  );
  log.push(
    "OnboardingStarted",
    { steps: setup.steps ?? onboardingStepsFor(config) },
    { actor: "facilitator" },
  );
  return log;
}

/** A session with every seat bound, labelled and onboarded, ready for round 1. */
export function readySession(config: SessionConfigInput = {}): EventLog {
  const log = newSession({ config });
  for (let seat = 1; seat <= log.state.config.seatCount; seat++) onboard(log, seat);
  return log;
}

export const FULL_CONSENT = { participate: true, [AUDIO_CONSENT_ITEM]: true };

export const MIC_OK = {
  passed: true,
  attempts: 1,
  durationMs: 9000,
  settings: { sampleRate: 48000, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  noiseFloorDb: -60,
  speechDb: -22,
  speechMs: 2500,
};

export function consent(
  log: EventLog,
  seat: number,
  answers: Record<string, boolean> = FULL_CONSENT,
  consented = true,
) {
  log.push(
    "ConsentRecorded",
    { formVersion: "1", textSha256: "x", answers, consented, durationMs: 1 },
    { seat, code: code(seat), actor: "player" },
  );
}

export function micCheck(log: EventLog, seat: number, passed = true) {
  log.push("MicCheckCompleted", { ...MIC_OK, passed }, { seat, code: code(seat), actor: "player" });
}

/** The questionnaire and the briefing: an audio seat is then at its mic check. */
export function questionnaireAndBriefing(log: EventLog, seat: number) {
  log.push(
    "DemographicsSubmitted",
    { formVersion: "1", answers: { age: "25_34" }, durationMs: 1 },
    { seat, code: code(seat), actor: "player" },
  );
  log.push(
    "BriefingAcknowledged",
    { textSha256: "y", durationMs: 1 },
    { seat, code: code(seat), actor: "player" },
  );
}

/** The onboarding steps after consent: demographics, briefing and the mic check (if used). */
export function afterConsent(log: EventLog, seat: number) {
  questionnaireAndBriefing(log, seat);
  if (log.state.onboardingSteps.includes("mic_check")) micCheck(log, seat);
}

/** Full consent, then the rest of onboarding. */
export function onboard(log: EventLog, seat: number) {
  consent(log, seat);
  afterConsent(log, seat);
}

/** Start the next round the way the server does: [StageStarted + LabelsAssigned] then RoundStarted. */
export function startRound(log: EventLog) {
  const round = log.state.round + 1;
  const stage = stageStartFor(log.state, round);
  if (stage) {
    log.push("StageStarted", stage.started);
    log.push("LabelsAssigned", stage.labels);
  }
  log.push("RoundStarted", roundStartFor(log.state, round, "facilitator"), { actor: "facilitator" });
}

const playerEvent = (seat: number) => ({ seat, code: code(seat), actor: "player" as const });

/**
 * Validate and record a proposal, the way the server does: it replaces the seat's earlier proposal
 * (ActionRevoked by = replaced), and the last seat's proposal moves the round to Part B.
 */
export function propose(log: EventLog, seat: number, use: Use): ValidationResult {
  const v = validateIntent(log.state, seat, { kind: "propose", use });
  if (!v.ok) return v;
  for (const r of replacedProposalsFor(log.state, seat)) log.push("ActionRevoked", r, playerEvent(seat));
  log.push("ProposalMade", proposalFor(log.state, seat, use, 0), playerEvent(seat));
  if (everyoneHasProposed(log.state))
    log.push("RoundPartChanged", partChangeFor(log.state, "all_proposed", null, 0)!);
  return v;
}

/** A valid use of each power, on the test boards (the water board's rule, a well, protect, intensive farming). */
export const USE_OF: Record<PLabel, Use> = {
  Pa: { power: "rule", province: "NW", rule: "drain" },
  Pb: { power: "well", cell: "B2" },
  Pc: { power: "protect", block: "C1:D2" },
  Pd: { power: "intensive", block: "A1:B2" },
};
export const useOf = (p: PLabel): Use => USE_OF[p];

/** A valid proposal for `seat` now: a use of the power its layer fits. */
export function proposalOf(log: EventLog, seat: number): Use {
  const p = proposalPowerOf(log.state, seat);
  if (!p) throw new Error(`Seat ${seat} has no layer`);
  return USE_OF[p];
}

/** Every active seat without a live proposal proposes (Part A); the last one moves the round to Part B. */
export function proposeAll(log: EventLog) {
  for (const seat of seatsYetToPropose(log.state)) {
    const v = propose(log, seat, proposalOf(log, seat));
    if (!v.ok) throw new Error(`seat ${seat} could not propose: ${v.detail}`);
  }
}

/** A ready session whose first round is separated (no practice): it opens in Part A. */
export function separatedSession(config: SessionConfigInput = {}): EventLog {
  return readySession({
    ...config,
    game: { practice: false, order: "separated-first", separatedPairing: 1, ...config.game },
  });
}

/** The facilitator moves the round to Part B now (round:act); no-op outside Part A. */
export function moveToAct(log: EventLog, note = "test") {
  const p = partChangeFor(log.state, "facilitator", note, 0);
  if (p) log.push("RoundPartChanged", p, { actor: "facilitator" });
}

/** Validate and record a planned use (or a cleared slot), the way the server does. */
export function plan(log: EventLog, seat: number, slot: number, use: Use | null): ValidationResult {
  const v = validateIntent(log.state, seat, { kind: "plan", slot, use });
  if (v.ok) log.push("UsePlanned", planFor(slot, use, 0), playerEvent(seat));
  return v;
}

/** Lock a seat in (validated when the player does it), the way the server does. */
export function lock(
  log: EventLog,
  seat: number,
  by: "player" | "time_limit" | "facilitator" = "player",
): ValidationResult {
  const v: ValidationResult =
    by === "player" ? validateIntent(log.state, seat, { kind: "lock" }) : { ok: true };
  if (!v.ok) return v;
  const { decisions, locked } = lockInFor(log.state, seat, by, 0);
  const opts =
    by === "player"
      ? playerEvent(seat)
      : {
          seat,
          code: code(seat),
          actor: by === "facilitator" ? ("facilitator" as const) : ("system" as const),
        };
  for (const d of decisions) log.push("DecisionMade", d, opts);
  log.push("SeatLockedIn", locked, opts);
  return v;
}

/**
 * End the round the way the server does: lock in every seat that has not locked in, then
 * RoundResolved, RoundCompleted, [StageCompleted], [GameCompleted].
 */
export function endRound(log: EventLog, reason: PayloadOf<"RoundCompleted">["reason"] = "quota_met") {
  for (const s of Object.values(log.state.seats))
    if (s.bound && !s.withdrawn && !s.lockedIn)
      lock(log, s.seat, reason === "facilitator" ? "facilitator" : "time_limit");
  const resolved = resolutionFor(log.state);
  if (resolved) log.push("RoundResolved", resolved);
  log.push("RoundCompleted", {
    round: log.state.round,
    reason,
    durationMs: 1,
    pausedMs: 0,
    actionCounts: {},
  });
  const done = stageCompletionFor(log.state);
  if (done) log.push("StageCompleted", done);
  if (log.state.round >= roundCountOf(log.state.config))
    log.push("GameCompleted", { roundsPlayed: log.state.round, reason: "all_rounds" });
}

/**
 * Play one whole round: start it, [skip Part A: the facilitator moves it to Part B], plan each seat's
 * uses, lock everyone in, resolve.
 */
export function playRound(log: EventLog, uses: Record<number, Array<Use | null>> = {}) {
  startRound(log);
  moveToAct(log);
  for (const [seat, list] of Object.entries(uses))
    list.forEach((u, i) => {
      const v = plan(log, Number(seat), i + 1, u);
      if (!v.ok) throw new Error(`seat ${seat} slot ${i + 1}: ${v.detail}`);
    });
  for (const s of Object.values(log.state.seats))
    if (s.bound && !s.withdrawn && !s.lockedIn) lock(log, s.seat);
  endRound(log);
}

/** Every event type a helper may push (keeps the import of EventType/GameState/initialState used). */
export type { EventType, GameState };
export const emptyState = initialState;
