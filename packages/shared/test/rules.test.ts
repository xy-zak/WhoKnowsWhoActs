import { describe, expect, it } from "vitest";
import {
  afterReplay,
  currentStage,
  DEFAULT_VALIDATORS,
  isOnboardingComplete,
  pairedK,
  playerView,
  reduceEvents,
  roundCountOf,
  roundIsComplete,
  roundRemainingMs,
  roundSpecFor,
  seatList,
  stagePlan,
  type Use,
  type Validator,
  validateIntent,
} from "../src";
import { endRound, lock, plan, playRound, propose, readySession, startRound } from "./helpers";

const drainNW: Use = { power: "rule", province: "NW", rule: "drain" };
const wellB2: Use = { power: "well", cell: "B2" };
const parcelC2: Use = { power: "parcel", cells: ["C2", "D2"] };
const wetA1: Use = { power: "crop", block: "A1:B2", crop: "wet" };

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

describe("stages: practice, then the two conditions", () => {
  it("numbers the rounds through the session (practice 1, Setup 1 2–4, Setup 2 5–7)", () => {
    const log = readySession({ game: { order: "separated-first", separatedPairing: 3, boardOrder: "b-a" } });
    expect(roundCountOf(log.state.config)).toBe(7);
    expect(stagePlan(log.state.config)).toMatchObject([
      { stage: "practice", condition: "practice", board: "practice", firstRound: 1, lastRound: 1 },
      {
        stage: "setup1",
        condition: "separated",
        board: "b",
        pairing: { mode: "dissociated", id: 3 },
        firstRound: 2,
        lastRound: 4,
      },
      {
        stage: "setup2",
        condition: "aligned",
        board: "a",
        pairing: { mode: "aligned" },
        firstRound: 5,
        lastRound: 7,
      },
    ]);
    expect(
      roundCountOf(readySession({ game: { practice: false, roundsPerCondition: 2 } }).state.config),
    ).toBe(4);
  });

  it("starts each stage on a fresh board; people keep their power and get the stage's layer", () => {
    const log = readySession({ game: { order: "separated-first", separatedPairing: 1 } });
    playRound(log, { 1: [drainNW] });
    expect(currentStage(log.state)?.stage).toBe("practice");
    expect(log.state.map?.cells.A1?.water).toBeLessThan(5);
    expect(seatList(log.state).map((s) => s.k)).toEqual(["Ka", "Kb", "Kc", "Kd"]);
    startRound(log);
    const st = currentStage(log.state)!;
    expect(st).toMatchObject({ stage: "setup1", condition: "separated", board: "a" });
    // a fresh map from board A, starting rules again
    expect(log.state.map?.rules.NW.rule).toBe("hold");
    for (const s of seatList(log.state)) {
      expect(s.p).toBe(["Pa", "Pb", "Pc", "Pd"][s.seat - 1]);
      expect(s.k).toBe(pairedK(s.p!, { mode: "dissociated", id: 1 }));
      expect(s.k).not.toBe(`K${s.p![1]}`);
    }
  });

  it("checks the collapse line once, at the end of each stage, and reveals every private score", () => {
    const log = readySession({ game: { practice: false, roundsPerCondition: 1 } });
    playRound(log, { 2: [wellB2] });
    const st = log.state.stages[0]!;
    expect(st.result).not.toBeNull();
    expect(st.result!.collapsed).toBe(st.result!.health < 50);
    expect(st.result!.totals[2]).toBe(log.state.resolutions[0]!.records.well[0]!.delivered);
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
    const log = readySession();
    startRound(log);
    expect(plan(log, 1, 1, wellB2)).toMatchObject({ ok: false, reason: "rule" });
    expect(plan(log, 1, 3, drainNW)).toMatchObject({ ok: false, reason: "quota_exhausted" });
    expect(plan(log, 1, 1, drainNW).ok).toBe(true);
    expect(plan(log, 1, 2, { power: "rule", province: "NW", rule: "letin" })).toMatchObject({
      reason: "rule",
    });
    expect(plan(log, 3, 1, { power: "parcel", cells: ["A1", "B2"] })).toMatchObject({ reason: "rule" });
    expect(plan(log, 2, 1, { power: "well", cell: "G9" })).toMatchObject({ reason: "unknown_region" });
    expect(log.state.plans[1]).toEqual([drainNW]);
    // clearing a slot
    expect(plan(log, 1, 1, null).ok).toBe(true);
    expect(log.state.plans[1]).toEqual([null]);
  });

  it("completes the round once every active seat has locked in; locked seats cannot plan again", () => {
    const log = readySession();
    startRound(log);
    plan(log, 1, 1, drainNW);
    for (const seat of [1, 2, 3]) expect(lock(log, seat).ok).toBe(true);
    expect(roundIsComplete(log.state)).toBe(false);
    expect(plan(log, 1, 2, { power: "rule", province: "SE", rule: "hold" })).toMatchObject({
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
    const use: Use = { Pa: drainNW, Pb: wellB2, Pc: parcelC2, Pd: wetA1 }[p.power];
    expect(propose(log, 1, drainNW.power === use.power ? wellB2 : drainNW)).toMatchObject({ reason: "rule" });
    expect(propose(log, 1, use).ok).toBe(true);
    const made = log.events.at(-1)!;
    expect(made.payload).toMatchObject({ power: p.power, forSeat: p.seat });
    // proposals go on after locking in (the talk does)
    lock(log, 1);
    expect(propose(log, 1, use).ok).toBe(true);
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
    plan(log, 1, 1, drainNW);
    lock(log, 1);
    const seqs = log.state.actions.filter((a) => a.kind === "decide").map((a) => a.seq);
    log.push("SeatUnlocked", { seat: 1, revokedSeqs: seqs, reason: "misclick" }, { actor: "facilitator" });
    expect(log.state.seats[1]!.lockedIn).toBe(false);
    expect(log.state.actions.every((a) => a.revoked)).toBe(true);
    expect(plan(log, 1, 1, { power: "rule", province: "SW", rule: "letin" }).ok).toBe(true);
  });

  it("revoking a proposal restores the proposal quota", () => {
    const log = readySession({ defaultRound: { quota: { propose: 1 } } });
    startRound(log);
    expect(propose(log, 1, drainNW).ok).toBe(true);
    expect(propose(log, 1, drainNW)).toMatchObject({ reason: "quota_exhausted" });
    const ev =
      log.events.at(-1)!.type === "ProposalMade"
        ? log.events.at(-1)!
        : log.events.findLast((e) => e.type === "ProposalMade")!;
    log.push(
      "ActionRevoked",
      { targetSeq: ev.seq, targetType: "ProposalMade", targetSeat: 1, regionId: "NW", reason: "misclick" },
      { actor: "facilitator" },
    );
    expect(propose(log, 1, drainNW).ok).toBe(true);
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
      quota: { propose: null, decide: 2 },
      timeLimitSec: 240,
    });
    expect(() => readySession({ defaultRound: { quota: { decide: null } } })).toThrow(/1–5 uses/);
  });

  it("withdrawn seats are left out of completion and cannot act", () => {
    const log = readySession();
    startRound(log);
    log.push("ParticipantWithdrawn", { seat: 4, by: "facilitator", phase: "round_active" }, { seat: 4 });
    for (const seat of [1, 2, 3]) lock(log, seat);
    expect(roundIsComplete(log.state)).toBe(true);
    expect(validateIntent(log.state, 4, { kind: "lock" })).toMatchObject({ reason: "seat_inactive" });
  });

  it("custom validators can be added (game-design hook)", () => {
    const log = readySession();
    startRound(log);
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
    const log = readySession({ defaultRound: { timeLimitSec: 60 } });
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
    playRound(log, { 1: [drainNW], 2: [wellB2], 3: [parcelC2], 4: [wetA1] });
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
      // the practice has one round, its last: no weather forecast (AR-59)
      expect(v.map.weather?.wetter).toHaveLength(0);
      const json = JSON.stringify(v);
      for (const other of layers.filter((_, i) => i !== seat - 1))
        expect(json).not.toContain(`"layer":"${other}"`);
      if (seat !== 2) expect(json).not.toContain("wellSites");
      expect(json).not.toMatch(/WK-TEST/);
      expect(v.health?.collapseLine).toBe(30);
    }
  });

  it("shows the weather as a forecast that acts at the end of the round, and none in a stage's last round", () => {
    const log = readySession({ game: { practice: false, roundsPerCondition: 2 } });
    startRound(log);
    const forecast = log.state.weather!;
    expect(forecast.wetter).toHaveLength(12);
    expect(playerView(log.state, 1, null, 0).map.weather).toEqual(forecast);
    endRound(log);
    // the forecast acted last, once the uses had: it opens round 2
    const r1 = log.state.resolutions.at(-1)!;
    expect(r1.weather).toEqual(forecast);
    expect(r1.changes.at(-1)?.step).toBe("weather");
    startRound(log);
    expect(log.state.weather).toEqual({ wetter: [], drier: [] });
    endRound(log);
    expect(log.state.resolutions.at(-1)!.changes.filter((c) => c.step === "weather")).toEqual([]);
  });

  it("hides the other seats' plans and shows only that they locked in", () => {
    const log = readySession();
    startRound(log);
    plan(log, 2, 1, wellB2);
    lock(log, 2);
    const v1 = playerView(log.state, 1, null, 0);
    expect(v1.others.find((o) => o.seat === 2)).toMatchObject({ lockedIn: true, power: "Pb" });
    expect(JSON.stringify(v1)).not.toContain('"cell":"B2"');
    expect(playerView(log.state, 2, null, 0).me.plan).toEqual([wellB2, null]);
  });

  it("shows other seats' uses after resolution, but not what gives a layer or a score away", () => {
    const log = readySession();
    playRound(log, { 2: [wellB2], 3: [parcelC2] });
    const v1 = playerView(log.state, 1, null, 0);
    const s = v1.summary!;
    expect(s.uses.map((u) => u.regionId)).toEqual(["B2", "C2+D2"]);
    expect(s.uses.every((u) => u.effect === null)).toBe(true); // "(well site)" and deliveries stay hidden
    expect(JSON.stringify(v1.summary)).not.toMatch(/delivered|well site|pumped/);
    const v2 = playerView(log.state, 2, null, 0);
    expect(v2.summary!.uses.find((u) => u.mine)?.effect).toMatch(/well site/);
    // private scores: only one's own until the stage ends
    const delivered = log.state.resolutions[0]!.records.well[0]!.delivered; // C2 is bought first: no spill-over there
    expect(delivered).toBe(12);
    expect(v2.me.score).toEqual({ total: delivered, lastRound: delivered });
    expect(v1.me.score).toEqual({ total: v1.me.score!.total, lastRound: v1.me.score!.total });
    expect(JSON.stringify(v1.others)).not.toContain("score");
  });

  it("hides proposers and other layers according to visibility config", () => {
    const log = readySession({ visibility: { showActorToPlayers: false, showOtherLabelsToPlayers: false } });
    startRound(log);
    propose(log, 2, wellB2);
    const v1 = playerView(log.state, 1, null, 0);
    expect(v1.proposals[0]).toMatchObject({ regionId: "B2", seat: null, mine: false, forSeat: 2 });
    expect(v1.others.every((o) => o.layer === null && o.power !== null)).toBe(true);
    expect(playerView(log.state, 2, null, 0).proposals[0]).toMatchObject({
      seat: 2,
      mine: true,
      forMe: true,
    });
  });

  it("clears proposals between rounds when configured", () => {
    const log = readySession();
    startRound(log);
    propose(log, 1, drainNW);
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
