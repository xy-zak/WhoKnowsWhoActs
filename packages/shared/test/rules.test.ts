import { describe, expect, it } from "vitest";
import {
  afterReplay,
  barsIn,
  currentStage,
  DEFAULT_VALIDATORS,
  hasWeather,
  isOnboardingComplete,
  LET_IN,
  type PLabel,
  pairedK,
  playerView,
  reduceEvents,
  roundCountOf,
  roundIsComplete,
  roundRemainingMs,
  roundSpecFor,
  seatList,
  seatsYetToPropose,
  stagePlan,
  stageRound,
  type Use,
  type Validator,
  validateIntent,
} from "../src";
import {
  endRound,
  lock,
  moveToAct,
  plan,
  playRound,
  proposalOf,
  propose,
  proposeAll,
  readySession,
  separatedSession,
  startRound,
  useOf,
} from "./helpers";

const drainNW: Use = { power: "rule", province: "NW", rule: "drain" };
const wellB2: Use = { power: "well", cell: "B2" };
const protectC1: Use = { power: "protect", block: "C1:D2" };
const farmA1: Use = { power: "intensive", block: "A1:B2" };

describe("session setup", () => {
  it("binds seats, gives every seat its power and completes onboarding", () => {
    const log = readySession();
    const s = log.state;
    expect(s.phase).toBe("onboarding");
    expect(seatList(s)).toHaveLength(4);
    expect(seatList(s).map((x) => x.p)).toEqual(["Pa", "Pb", "Pc", "Pd"]);
    for (const seat of seatList(s)) {
      expect(seat.bound).toBe(true);
      expect(seat.participantCode).toMatch(/^WK-/);
      expect(isOnboardingComplete(s, seat)).toBe(true);
    }
    expect(s.boards?.a.id).toBe("test-a");
    expect(s.map).toBeNull(); // no map until the first stage starts
  });

  it("after a replay on load nobody is connected until their browser says hello (agents always are)", () => {
    const log = readySession();
    const agent = log.state.seats[2]!;
    agent.agent = { policy: "random", policyVersion: "1", params: {}, seed: "s" };
    afterReplay(log.state);
    expect(seatList(log.state).map((x) => x.connected)).toEqual([false, true, false, false]);
  });
});

describe("stages: a practice before each setup, then the two conditions", () => {
  it("numbers the rounds through the session (practice 1, Setup 1 2–7, practice 8, Setup 2 9–14), separated first", () => {
    const log = readySession({ game: { order: "separated-first", separatedPairing: 3, boardOrder: "b-a" } });
    expect(roundCountOf(log.state.config)).toBe(14);
    const separated = { mode: "dissociated", id: 3 };
    const aligned = { mode: "aligned" };
    expect(stagePlan(log.state.config)).toMatchObject([
      {
        stage: "practice",
        condition: "separated",
        board: "practice",
        pairing: separated,
        firstRound: 1,
        lastRound: 1,
      },
      {
        stage: "setup1",
        condition: "separated",
        board: "b",
        pairing: separated,
        firstRound: 2,
        lastRound: 7,
      },
      {
        stage: "practice2",
        condition: "aligned",
        board: "practice",
        pairing: aligned,
        firstRound: 8,
        lastRound: 8,
      },
      { stage: "setup2", condition: "aligned", board: "a", pairing: aligned, firstRound: 9, lastRound: 14 },
    ]);
    expect(
      roundCountOf(readySession({ game: { practice: false, roundsPerCondition: 2 } }).state.config),
    ).toBe(4);
    expect(stagePlan(readySession({ game: { practice: false } }).state.config).map((p) => p.stage)).toEqual([
      "setup1",
      "setup2",
    ]);
  });

  it("aligned first: aligned practice and setup, then separated practice and setup", () => {
    const log = readySession();
    expect(
      stagePlan(log.state.config).map((p) => [p.stage, p.condition, p.board, p.firstRound, p.lastRound]),
    ).toEqual([
      ["practice", "aligned", "practice", 1, 1],
      ["setup1", "aligned", "a", 2, 7],
      ["practice2", "separated", "practice", 8, 8],
      ["setup2", "separated", "b", 9, 14],
    ]);
    expect(log.state.config.game.roundsPerCondition).toBe(6);
    expect(roundSpecFor(log.state.config, 2, "setup1")).toMatchObject({
      quota: { decide: 1 },
      timeLimitSec: 120,
    });
  });

  it("plays the practice rounds untimed (the guide is read there), unless the config says otherwise", () => {
    const log = readySession();
    expect(roundSpecFor(log.state.config, 1, "practice").timeLimitSec).toBeNull();
    expect(roundSpecFor(log.state.config, 8, "practice2").timeLimitSec).toBeNull();
    const timed = readySession({ game: { practiceUntimed: false } });
    expect(roundSpecFor(timed.state.config, 1, "practice").timeLimitSec).toBe(120);
    const override = readySession({ roundOverrides: { "1": { timeLimitSec: 60 } } });
    expect(roundSpecFor(override.state.config, 1, "practice").timeLimitSec).toBe(60);
  });

  it("plays each practice with the labels of the setup it precedes, on the practice board", () => {
    const log = readySession({ game: { roundsPerCondition: 1, separatedPairing: 1 } });
    const layersOf = () => seatList(log.state).map((s) => s.k);
    const aligned = ["Ka", "Kb", "Kc", "Kd"];
    const separated = ["Pa", "Pb", "Pc", "Pd"].map((p) =>
      pairedK(p as PLabel, { mode: "dissociated", id: 1 }),
    );
    const seen: Array<[string | undefined, string | undefined, Array<string | null>]> = [];
    for (let r = 1; r <= roundCountOf(log.state.config); r++) {
      playRound(log);
      seen.push([currentStage(log.state)?.stage, currentStage(log.state)?.board, layersOf()]);
    }
    expect(seen).toEqual([
      ["practice", "practice", aligned],
      ["setup1", "a", aligned],
      ["practice2", "practice", separated],
      ["setup2", "b", separated],
    ]);
    expect(log.state.stages.map((s) => [s.stage, s.condition, s.board])).toEqual([
      ["practice", "aligned", "practice"],
      ["setup1", "aligned", "a"],
      ["practice2", "separated", "practice"],
      ["setup2", "separated", "b"],
    ]);
  });

  it("starts each stage on a fresh board; people keep their power and get the stage's layer", () => {
    const log = readySession({ game: { order: "separated-first", separatedPairing: 1 } });
    playRound(log);
    expect(currentStage(log.state)?.stage).toBe("practice");
    for (let i = 0; i < 6; i++) playRound(log);
    startRound(log);
    const st = currentStage(log.state)!;
    expect(st).toMatchObject({ stage: "practice2", condition: "aligned", board: "practice" });
    for (const s of seatList(log.state)) {
      expect(s.p).toBe(["Pa", "Pb", "Pc", "Pd"][s.seat - 1]);
      expect(s.k).toBe(`K${s.p![1]}`);
    }
  });

  it("checks the collapse line only at the end of a setup, never of a practice", () => {
    const log = readySession({ game: { roundsPerCondition: 1 } });
    playRound(log);
    expect(log.state.stages[0]!.result).toMatchObject({ checked: false, collapsed: false });
    expect(playerView(log.state, 1, null, 0).stageResult).toMatchObject({
      stage: "practice",
      checked: false,
    });
    expect(playerView(log.state, 1, null, 0).stage?.next).toBe("setup1");
    playRound(log);
    expect(log.state.stages[1]!.result).toMatchObject({ checked: true });
    expect(playerView(log.state, 1, null, 0).stage?.next).toBe("practice2");
  });

  it("checks the collapse line once, at the end of each stage, and reveals every private score", () => {
    const log = readySession({ game: { practice: false, roundsPerCondition: 1 } });
    playRound(log, { 2: [wellB2] });
    const st = log.state.stages[0]!;
    expect(st.result).not.toBeNull();
    expect(st.result!.collapsed).toBe(st.result!.health < st.result!.collapseLine);
    expect(st.result!.totals[2]).toBe(
      log.state.resolutions[0]!.records.well[0]!.delivered - LET_IN.well.cost,
    );
    const v = playerView(log.state, 1, null, 0);
    expect(v.stageResult?.totals).toEqual(st.result!.totals);
    playRound(log);
    expect(log.state.phase).toBe("game_complete");
  });
});

describe("rounds: plan, lock in, resolve", () => {
  it("rejects actions outside an active round", () => {
    const log = readySession();
    expect(validateIntent(log.state, 1, { kind: "plan", slot: 1, use: drainNW })).toMatchObject({
      ok: false,
      reason: "round_not_active",
    });
  });

  it("only allows uses of one's own power, in one of the round's slots", () => {
    const log = readySession({ defaultRound: { quota: { decide: 2 } } });
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    expect(plan(log, 1, 1, wellB2)).toMatchObject({ ok: false, reason: "rule" });
    expect(plan(log, 1, 3, drainNW)).toMatchObject({ ok: false, reason: "quota_exhausted" });
    expect(plan(log, 1, 1, drainNW).ok).toBe(true);
    expect(plan(log, 1, 2, { power: "rule", province: "NW", rule: "wet" })).toMatchObject({
      reason: "rule",
    });
    expect(plan(log, 3, 1, { power: "protect", block: "F1:G2" })).toMatchObject({ reason: "rule" });
    // the practice round has no weather: nothing to shelter from
    expect(plan(log, 1, 2, { power: "rule", province: "SE", rule: "shelter" })).toMatchObject({
      reason: "rule",
      detail: "There is no weather this round to shelter from",
    });
    expect(plan(log, 2, 1, { power: "well", cell: "G9" })).toMatchObject({ reason: "unknown_region" });
    expect(log.state.plans[1]).toEqual([drainNW]);
    // clearing a slot
    expect(plan(log, 1, 1, null).ok).toBe(true);
    expect(log.state.plans[1]).toEqual([null]);
  });

  it("completes the round once every active seat has locked in; locked seats cannot plan again", () => {
    const log = readySession({ defaultRound: { quota: { decide: 2 } } });
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    plan(log, 1, 1, drainNW);
    for (const seat of [1, 2, 3]) expect(lock(log, seat).ok).toBe(true);
    expect(roundIsComplete(log.state)).toBe(false);
    expect(plan(log, 1, 2, { power: "rule", province: "SE", rule: "wet" })).toMatchObject({
      reason: "locked",
    });
    expect(lock(log, 1)).toMatchObject({ reason: "locked" });
    lock(log, 4);
    expect(roundIsComplete(log.state)).toBe(true);
    // one DecisionMade per planned use; empty slots are passes
    expect(log.state.actions.filter((a) => a.kind === "decide")).toHaveLength(1);
    expect(log.events.filter((e) => e.type === "SeatLockedIn").map((e) => e.payload)).toContainEqual(
      expect.objectContaining({ uses: 1, passes: 1, by: "player" }),
    );
  });

  it("proposals are uses of the power the proposer's layer fits, aimed at the seat holding it", () => {
    const log = readySession({ game: { practice: false, order: "separated-first", separatedPairing: 1 } });
    startRound(log);
    // seat 1 (water board) holds the layer that fits some other power: it proposes uses of that power
    const v1 = playerView(log.state, 1, null, 0);
    const p = v1.me.proposesFor!;
    expect(p.power).not.toBe("Pa");
    const use = useOf(p.power);
    expect(propose(log, 1, drainNW.power === use.power ? wellB2 : drainNW)).toMatchObject({ reason: "rule" });
    expect(propose(log, 1, use).ok).toBe(true);
    const made = log.events.at(-1)!;
    expect(made.payload).toMatchObject({ power: p.power, forSeat: p.seat, quotaUsed: 1, quotaLimit: 1 });
    proposeAll(log);
    expect(log.state.roundPart).toBe("act");
    // the decision records who had proposed the same use
    const holder = p.seat!;
    plan(log, holder, 1, use);
    lock(log, holder);
    const decision = log.events.find((e) => e.type === "DecisionMade" && e.seat === holder)!;
    expect(decision.payload).toMatchObject({ priorProposals: [1], lockedBy: "player" });
  });

  it("the time limit / facilitator lock in what each seat planned", () => {
    const log = readySession();
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    plan(log, 2, 1, wellB2);
    endRound(log, "time_limit");
    const locked = log.events.filter((e) => e.type === "SeatLockedIn");
    expect(locked).toHaveLength(4);
    expect(locked.every((e) => (e.payload as { by: string }).by === "time_limit")).toBe(true);
    expect(log.events.find((e) => e.type === "DecisionMade")?.payload).toMatchObject({
      regionId: "B2",
      lockedBy: "time_limit",
    });
    expect(log.state.resolutions[0]?.records.well[0]).toMatchObject({ seat: 2, site: true });
  });

  it("unlocking a seat undoes its locked-in uses", () => {
    const log = readySession();
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    plan(log, 1, 1, drainNW);
    lock(log, 1);
    const seqs = log.state.actions.filter((a) => a.kind === "decide").map((a) => a.seq);
    log.push("SeatUnlocked", { seat: 1, revokedSeqs: seqs, reason: "misclick" }, { actor: "facilitator" });
    expect(log.state.seats[1]!.lockedIn).toBe(false);
    expect(log.state.actions.every((a) => a.revoked)).toBe(true);
    expect(plan(log, 1, 1, { power: "rule", province: "SW", rule: "wet" }).ok).toBe(true);
  });

  it("a proposal the facilitator revoked must be made again before the round moves on", () => {
    const log = separatedSession();
    startRound(log);
    expect(propose(log, 1, proposalOf(log, 1)).ok).toBe(true);
    const ev = log.events.findLast((e) => e.type === "ProposalMade")!;
    log.push(
      "ActionRevoked",
      {
        targetSeq: ev.seq,
        targetType: "ProposalMade",
        targetSeat: 1,
        regionId: ev.payload.regionId,
        reason: "misclick",
        by: "facilitator",
      },
      { actor: "facilitator" },
    );
    expect(playerView(log.state, 1, null, 0).me.proposed).toBe(false);
    for (const seat of [2, 3, 4]) propose(log, seat, proposalOf(log, seat));
    expect(log.state.roundPart).toBe("propose");
    expect(seatsYetToPropose(log.state)).toEqual([1]);
    expect(propose(log, 1, proposalOf(log, 1)).ok).toBe(true);
    expect(log.state.roundPart).toBe("act");
  });

  it("rejects while paused", () => {
    const log = readySession();
    startRound(log);
    log.push("GamePaused", { reason: "facilitator", seat: null }, { actor: "facilitator" });
    expect(plan(log, 1, 1, drainNW)).toMatchObject({ reason: "paused" });
  });

  it("'manual' rule never auto-completes", () => {
    const log = readySession({ defaultRound: { rule: "manual" } });
    startRound(log);
    for (const seat of [1, 2, 3, 4]) lock(log, seat);
    expect(roundIsComplete(log.state)).toBe(false);
  });

  it("supports per-round overrides and needs 1–5 uses per round", () => {
    const log = readySession({
      roundOverrides: { "1": { quota: { propose: 2, decide: 1 }, timeLimitSec: 600 } },
    });
    expect(roundSpecFor(log.state.config, 1)).toMatchObject({
      quota: { propose: 2, decide: 1 },
      timeLimitSec: 600,
    });
    expect(roundSpecFor(log.state.config, 2)).toMatchObject({
      quota: { propose: 1, decide: 1 },
      timeLimitSec: 120,
    });
    expect(() => readySession({ defaultRound: { quota: { decide: null } } })).toThrow(/1–5 uses/);
  });

  it("withdrawn seats are left out of completion and cannot act", () => {
    const log = readySession();
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    log.push("ParticipantWithdrawn", { seat: 4, by: "facilitator", phase: "round_active" }, { seat: 4 });
    for (const seat of [1, 2, 3]) lock(log, seat);
    expect(roundIsComplete(log.state)).toBe(true);
    expect(validateIntent(log.state, 4, { kind: "lock" })).toMatchObject({ reason: "seat_inactive" });
  });

  it("custom validators can be added (game-design hook)", () => {
    const log = readySession();
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    const onlyProposed: Validator = (state, _seat, intent) =>
      intent.kind === "plan" && intent.use && !state.actions.some((a) => a.kind === "propose" && !a.revoked)
        ? { ok: false, reason: "rule", detail: "Plan only proposed uses" }
        : { ok: true };
    expect(
      validateIntent(log.state, 1, { kind: "plan", slot: 1, use: drainNW }, [
        ...DEFAULT_VALIDATORS,
        onlyProposed,
      ]),
    ).toMatchObject({
      reason: "rule",
    });
  });

  it("time limit excludes paused time", () => {
    const log = readySession({ game: { practice: false }, defaultRound: { timeLimitSec: 60 } });
    startRound(log);
    const t0 = log.state.roundStartedTs!;
    expect(roundRemainingMs(log.state, t0 + 10_000)).toBe(50_000);
    log.push("GamePaused", { reason: "facilitator", seat: null }, { dt: 10_000 });
    expect(roundRemainingMs(log.state, t0 + 40_000)).toBe(50_000);
    log.push("GameResumed", { pausedMs: 30_000 }, { dt: 30_000 });
    expect(roundRemainingMs(log.state, t0 + 50_000)).toBe(40_000);
  });
});

describe("replay determinism", () => {
  it("reduceEvents reproduces the live state (the resolution is replayed, never recomputed)", () => {
    const log = readySession();
    playRound(log, { 1: [drainNW], 2: [wellB2], 3: [protectC1], 4: [farmA1] });
    startRound(log);
    propose(log, 1, drainNW);
    expect(reduceEvents(log.events)).toEqual(log.state);
    const partial = reduceEvents(log.events, log.events.length - 1);
    expect(partial.actions.filter((a) => a.kind === "propose")).toHaveLength(0);
  });
});

describe("player projection (information asymmetry)", () => {
  it("contains the public map and only the player's own knowledge layer", () => {
    const log = readySession();
    startRound(log);
    const layers = ["ground", "sites", "habitat", "yield"];
    for (let seat = 1; seat <= 4; seat++) {
      const v = playerView(log.state, seat, null, 0);
      expect(v.map.layer?.layer).toBe(layers[seat - 1]);
      expect(Object.keys(v.map.cells ?? {})).toHaveLength(36);
      // the practice has no weather
      expect(v.map.weather).toBeNull();
      const json = JSON.stringify(v);
      for (const other of layers.filter((_, i) => i !== seat - 1))
        expect(json).not.toContain(`"layer":"${other}"`);
      if (seat !== 2) expect(json).not.toContain("wellSites");
      expect(json).not.toMatch(/WK-TEST/);
      expect(v.health?.collapseLine).toBe(LET_IN.collapseLine);
    }
  });

  it("sends the bars the server weighs (rule set 15), and no layer, through the view, the summary or the bars", () => {
    const log = readySession();
    playRound(log, { 2: [wellB2] });
    const res = log.state.resolutions[0]!;
    const keys = { 1: '"ideals":', 2: '"sites":', 3: '"habitat":', 4: '"yields":' } as const;
    for (const seat of [1, 2, 3, 4] as const) {
      const v = playerView(log.state, seat, null, 0);
      // the health now: the server's bars, weighed with every layer (public numbers)
      expect(v.health?.bars).toEqual(barsIn(log.state, log.state.map!).bars);
      const json = JSON.stringify(v);
      for (const [k, key] of Object.entries(keys))
        if (Number(k) === seat) expect(json).toContain(key);
        else expect(json).not.toContain(key);
      expect(json).not.toContain("wellSites");
      // the round summary: the bars recorded by the server, and the provinces that dried out as it
      // resolved them (the site well at B2 tends nothing)
      const sum = v.summary!;
      expect(sum.after.bars).toEqual(res.bars);
      expect(sum.untended).toEqual(res.untended);
      // what the well delivered and whether it stood on a site stay with its owner
      if (seat !== 2) expect(JSON.stringify(sum)).not.toMatch(/"site"|delivered|well site|pumped/);
    }
    // off a site the well at B2 would have tended NW; on it, it tends nothing
    expect(res.untended).toEqual(["NW", "NE", "SW", "SE"]);
  });

  it("has weather only in setup rounds 2 to 5 (it hits at the start of rounds 3 to 6), none in practice", () => {
    const log = readySession({ game: { roundsPerCondition: 6 } });
    const drawn: Array<[string, number, boolean]> = [];
    for (let r = 1; r <= 8; r++) {
      startRound(log);
      const w = log.state.weather!;
      drawn.push([
        currentStage(log.state)!.stage,
        stageRound(currentStage(log.state)!, r),
        w.wetter.length > 0,
      ]);
      endRound(log);
      if (w.wetter.length > 0) {
        expect(log.state.resolutions.at(-1)!.changes.at(-1)?.step).toBe("weather");
      } else {
        expect(log.state.resolutions.at(-1)!.changes.filter((c) => c.step === "weather")).toEqual([]);
      }
    }
    expect(drawn).toEqual([
      ["practice", 1, false],
      ["setup1", 1, false],
      ["setup1", 2, true],
      ["setup1", 3, true],
      ["setup1", 4, true],
      ["setup1", 5, true],
      ["setup1", 6, false],
      ["practice2", 1, false],
    ]);
    expect(hasWeather("setup2", 2) && hasWeather("setup2", 4)).toBe(true);
    expect(hasWeather("practice2", 2)).toBe(false);
    for (const stage of ["setup1", "setup2"] as const)
      expect([1, 2, 3, 4, 5, 6].map((r) => hasWeather(stage, r))).toEqual([
        false,
        true,
        true,
        true,
        true,
        false,
      ]);
    for (const stage of ["practice", "practice2"] as const)
      expect([1, 2, 3, 4, 5].some((r) => hasWeather(stage, r))).toBe(false);
  });

  it.each([
    ["aligned", "aligned-first"],
    ["separated", "separated-first"],
  ] as const)("shows the weather forecast only to the seat holding Ka (%s)", (_name, order) => {
    const log = readySession({
      game: { practice: false, order, separatedPairing: 1, roundsPerCondition: 6 },
    });
    playRound(log);
    startRound(log); // setup round 2: the first with weather
    const forecast = log.state.weather!;
    expect(forecast.wetter).toHaveLength(12);
    const holder = seatList(log.state).find((s) => s.k === "Ka")!.seat;
    if (order === "aligned-first") expect(holder).toBe(1);
    else expect(holder).not.toBe(1);
    for (const seat of [1, 2, 3, 4]) {
      const v = playerView(log.state, seat, null, 0);
      if (seat === holder) expect(v.map.weather).toEqual(forecast);
      else expect(v.map.weather).toBeNull();
    }
    endRound(log);
    // what the weather did is public map history afterwards
    expect(playerView(log.state, 2, null, 0).summary?.weather).toEqual(forecast);
    // a round without weather (setup round 6): the holder gets null too
    for (let r = 3; r <= 5; r++) {
      startRound(log);
      endRound(log);
    }
    startRound(log);
    expect(playerView(log.state, holder, null, 0).map.weather).toBeNull();
  });

  it("hides the other seats' plans and shows only that they locked in", () => {
    const log = readySession();
    startRound(log);
    moveToAct(log); // Part A (every round has one since rule set 14) is not what this test is about
    plan(log, 2, 1, wellB2);
    lock(log, 2);
    const v1 = playerView(log.state, 1, null, 0);
    expect(v1.others.find((o) => o.seat === 2)).toMatchObject({ lockedIn: true, power: "Pb" });
    expect(JSON.stringify(v1)).not.toContain('"cell":"B2"');
    expect(playerView(log.state, 2, null, 0).me.plan).toEqual([wellB2]);
  });

  it("shows other seats' uses after resolution, but not what gives a layer or a score away", () => {
    const log = readySession();
    playRound(log, { 2: [wellB2], 3: [protectC1] });
    const v1 = playerView(log.state, 1, null, 0);
    const s = v1.summary!;
    expect(s.uses.map((u) => u.regionId)).toEqual(["B2", "C1:D2"]);
    expect(s.uses.every((u) => u.effect === null && !u.advised)).toBe(true); // "(well site)" and deliveries stay hidden
    expect(JSON.stringify(v1.summary)).not.toMatch(/delivered|well site|pumped/);
    const v2 = playerView(log.state, 2, null, 0);
    expect(v2.summary!.uses.find((u) => u.mine)?.effect).toMatch(/well site/);
    // private scores: only one's own until the stage ends
    // B2 is a well site: the well pumps only B2 (rule set 15), so C2's protection takes nothing from it
    const delivered = log.state.resolutions[0]!.records.well[0]!.delivered;
    expect(delivered).toBe(LET_IN.well.yieldAtSite);
    // the company is paid for what its well would have done alone (AR-77): the same here, less the
    // well's running cost (rule set 13)
    const paid = LET_IN.well.yieldAtSite - LET_IN.well.cost;
    expect(v2.me.score).toEqual({ total: paid, lastRound: paid });
    expect(v1.me.score).toEqual({ total: v1.me.score!.total, lastRound: v1.me.score!.total });
    expect(JSON.stringify(v1.others)).not.toContain("score");
  });

  it("round summary: the effects of the uses of the power one's layer fits, aligned and separated (AR-73)", () => {
    const uses = { 2: [wellB2], 3: [protectC1] };
    // aligned: one's own power is the one the layer fits, so nothing new
    const aligned = readySession({ game: { practice: false, order: "aligned-first" } });
    playRound(aligned, uses);
    for (const seat of [1, 2, 3, 4]) {
      const s = playerView(aligned.state, seat, null, 0).summary!;
      expect(s.uses.every((u) => !u.advised)).toBe(true);
      expect(s.uses.filter((u) => u.effect !== null).every((u) => u.mine)).toBe(true);
    }
    // separated: the holder of the layer that fits the water company sees what its wells earned
    const log = readySession({ game: { practice: false, order: "separated-first", separatedPairing: 1 } });
    playRound(log, uses);
    for (const seat of [1, 2, 3, 4]) {
      const v = playerView(log.state, seat, null, 0);
      const fits = v.me.proposesFor!.power;
      for (const u of v.summary!.uses) {
        expect(u.advised).toBe(!u.mine && u.power === fits);
        expect(u.effect !== null).toBe(u.mine || u.power === fits);
      }
    }
    const adviser = [1, 2, 3, 4].find(
      (n) => playerView(log.state, n, null, 0).me.proposesFor?.power === "Pb",
    )!;
    const seen = playerView(log.state, adviser, null, 0).summary!;
    expect(seen.uses.find((u) => u.power === "Pb")).toMatchObject({
      advised: true,
      effect: expect.stringMatching(/well site/),
    });
    if (adviser !== 3) expect(seen.uses.find((u) => u.power === "Pc")?.effect).toBeNull();
    // still no other seat's points total
    expect(JSON.stringify(playerView(log.state, adviser, null, 0).others)).not.toContain("score");
  });

  it("tells each player which seat holds the layer their power needs (showLayerHolder)", () => {
    // aligned: everyone holds their own layer
    const aligned = readySession({ game: { practice: false, order: "aligned-first" } });
    startRound(aligned);
    const a1 = playerView(aligned.state, 1, null, 0);
    expect(a1.me.layerHolder).toEqual({ seat: 1 });
    // separated: the holder is the seat whose layer fits my power, and is the one that proposes for me
    const log = readySession({ game: { practice: false, order: "separated-first", separatedPairing: 1 } });
    startRound(log);
    for (const seat of [1, 2, 3, 4]) {
      const v = playerView(log.state, seat, null, 0);
      const holder = v.me.layerHolder!.seat!;
      expect(holder).not.toBe(seat);
      expect(playerView(log.state, holder, null, 0).me.proposesFor).toEqual({ power: v.me.power, seat });
    }
    // off: nothing is said
    const off = readySession({
      game: { practice: false, order: "separated-first", separatedPairing: 1 },
      visibility: { showLayerHolder: false },
    });
    startRound(off);
    expect(playerView(off.state, 1, null, 0).me.layerHolder).toBeNull();
  });

  it("hides proposers and other layers according to visibility config", () => {
    const log = separatedSession({
      visibility: { showActorToPlayers: false, showOtherLabelsToPlayers: false },
    });
    startRound(log);
    const use = proposalOf(log, 2);
    const forSeat = playerView(log.state, 2, null, 0).me.proposesFor!.seat!;
    const other = [1, 3, 4].find((x) => x !== forSeat)!;
    expect(propose(log, 2, use).ok).toBe(true);
    const v = playerView(log.state, other, null, 0);
    expect(v.proposals[0]).toMatchObject({ use, seat: null, mine: false, forSeat });
    expect(v.others.every((o) => o.layer === null && o.power !== null)).toBe(true);
    // who has proposed stays visible even with actors hidden
    expect(v.others.find((o) => o.seat === 2)!.proposed).toBe(true);
    expect(playerView(log.state, 2, null, 0).proposals[0]).toMatchObject({
      seat: 2,
      mine: true,
      forMe: false,
    });
    expect(playerView(log.state, forSeat, null, 0).proposals[0]).toMatchObject({ seat: null, forMe: true });
  });

  it("clears proposals between rounds when configured", () => {
    const log = separatedSession();
    startRound(log);
    proposeAll(log);
    expect(playerView(log.state, 1, null, 0).proposals).toHaveLength(4);
    endRound(log);
    startRound(log);
    expect(playerView(log.state, 1, null, 0).proposals).toHaveLength(0);
  });

  it("reveals the participant code only at the end", () => {
    const log = readySession();
    log.push("GameCompleted", { roundsPlayed: 0, reason: "facilitator" });
    expect(playerView(log.state, 1, null, 0).me.participantCode).toBe("WK-TEST-0001-X");
  });
});
