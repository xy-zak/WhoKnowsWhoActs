import { describe, expect, it } from "vitest";
import {
  agentSeed,
  checkSimulationConfig,
  type GameState,
  generateSessionId,
  getPolicy,
  isSimulatedSessionId,
  listPolicies,
  normaliseForPlayers,
  type PlayerView,
  parseSessionConfig,
  playerView,
  randomPolicy,
  resolvePolicyParams,
  type SessionConfigInput,
  seatPolicyId,
  seededRandom,
  type Use,
} from "../src";
import { lock, moveToAct, newSession, plan, propose, startRound } from "./helpers";

/** A simulated session with agents in every seat, labelled, at round 1. */
const simulatedSession = (seatCount = 2, game: SessionConfigInput["game"] = {}) =>
  newSession({
    sessionId: "SIM-TEST-0001",
    agents: true,
    config: normaliseForPlayers(
      parseSessionConfig({ players: "simulated", seatCount, game, simulation: { seed: "S" } }),
    ),
  });

const view = (state: GameState, seat: number): PlayerView => playerView(state, seat, null, 0);
const ctx = (
  seed = "x",
  params: Partial<{ proposeBias: number; proposals: number; passBias: number }> = {},
) => ({
  seat: 1,
  params: { proposeBias: 0.5, proposals: 1, passBias: 0, ...params },
  random: seededRandom(seed),
  memory: {} as Record<string, unknown>,
  now: 0,
});

describe("session config: players", () => {
  it("defaults to real players and leaves real sessions untouched", () => {
    const c = parseSessionConfig({});
    expect(c.players).toBe("real");
    expect(c.simulation).toMatchObject({ policy: "random", seed: null, minDelayMs: 800, maxDelayMs: 2500 });
    expect(normaliseForPlayers(c)).toBe(c);
  });

  it("switches off onboarding and pause-on-disconnect for simulated players", () => {
    const c = normaliseForPlayers(parseSessionConfig({ players: "simulated" }));
    expect(c.onboarding).toEqual({ consent: false, demographics: false, briefing: false });
    expect(c.pauseOnDisconnect).toBe(false);
  });

  it("gives simulated sessions a SIM- id", () => {
    const id = generateSessionId(new Date("2026-11-17T10:00:00Z"), "simulated");
    expect(id).toMatch(/^SIM-20261117-[0-9A-Z]{4}$/);
    expect(isSimulatedSessionId(id)).toBe(true);
    expect(isSimulatedSessionId(generateSessionId())).toBe(false);
  });
});

describe("agent policy registry", () => {
  it("has the built-in baselines", () => {
    expect(listPolicies().map((p) => p.id)).toEqual(expect.arrayContaining(["random", "idle"]));
    expect(getPolicy("random")).toBe(randomPolicy);
  });

  it("completes parameters with defaults and rejects invalid ones", () => {
    expect(resolvePolicyParams(getPolicy("random")!, undefined)).toEqual({
      proposeBias: 0.5,
      proposals: 1,
      passBias: 0,
    });
    expect(resolvePolicyParams(getPolicy("random")!, { proposeBias: 0.9 })).toMatchObject({
      proposeBias: 0.9,
    });
    expect(() => resolvePolicyParams(getPolicy("random")!, { proposeBias: 2 })).toThrow(/proposeBias/);
  });

  it("checks a session's simulation settings", () => {
    const sim = (patch: object) => parseSessionConfig({ simulation: patch }).simulation;
    expect(checkSimulationConfig(sim({}), 4)).toBeNull();
    expect(checkSimulationConfig(sim({ policy: "nope" }), 4)).toMatch(/Unknown policy 'nope'/);
    expect(checkSimulationConfig(sim({ seatPolicies: { "5": "idle" } }), 4)).toMatch(/seat 5/);
    expect(checkSimulationConfig(sim({ minDelayMs: 900, maxDelayMs: 100 }), 4)).toMatch(/pause/);
    expect(checkSimulationConfig(sim({ params: { random: { proposeBias: -1 } } }), 4)).toMatch(/proposeBias/);
  });

  it("resolves per-seat policies and seeds", () => {
    const sim = parseSessionConfig({ simulation: { seatPolicies: { "3": "idle" } } }).simulation;
    expect([1, 2, 3, 4].map((s) => seatPolicyId(sim, s))).toEqual(["random", "random", "idle", "random"]);
    expect(agentSeed("ABC", 2)).toBe("ABC:2");
  });
});

describe("AgentBound in the reducer", () => {
  it("binds an agent (policy, version, params, seed) without participant code or client, always connected", () => {
    const st = simulatedSession().state;
    for (const s of Object.values(st.seats)) {
      expect(s).toMatchObject({
        bound: true,
        agent: { policy: "random", policyVersion: "4", params: { proposeBias: 0.5 }, seed: `S:${s.seat}` },
        participantCode: null,
        terminal: null,
        connected: true,
        consent: "skipped",
      });
    }
  });
});

describe("random policy", () => {
  it("passes outside an active round", () => {
    const log = simulatedSession();
    expect(randomPolicy.act(view(log.state, 1), ctx())).toBeNull();
  });

  it("aligned round, Part A: announces a use of its own power (rule set 14)", () => {
    const log = simulatedSession();
    startRound(log);
    expect(log.state.roundPart).toBe("propose");
    const a = randomPolicy.act(view(log.state, 1), ctx("seed-1"));
    expect(a).toMatchObject({ kind: "propose" });
    expect((a as { use: { power: string } }).use.power).toBe("rule"); // its own power: seat 1 holds the water board
  });

  it("aligned round, Part B: plans a valid use of its own power, never proposes; reproducible from its seed", () => {
    const log = simulatedSession();
    startRound(log);
    moveToAct(log);
    expect(log.state.roundPart).toBe("act");
    const v = view(log.state, 1);
    const c = ctx("seed-1", { proposeBias: 1 });
    const first = randomPolicy.act(v, c);
    expect(first).toMatchObject({ kind: "plan", slot: 1 });
    expect((first as { use: { power: string } }).use.power).toBe("rule"); // seat 1 holds the water board
    const run = (seed: string) => {
      const cc = ctx(seed);
      return Array.from({ length: 5 }, () => randomPolicy.act(v, cc));
    };
    expect(run("seed-1")).toEqual(run("seed-1"));
    expect(run("seed-1")).not.toEqual(run("seed-2"));
  });

  it("separated round: proposes once in Part A, waits for the others, then plans in Part B", () => {
    const log = simulatedSession(4, { practice: false, order: "separated-first" });
    startRound(log);
    expect(log.state.roundPart).toBe("propose");
    const c = ctx("seed-1");
    const first = randomPolicy.act(view(log.state, 1), c);
    expect(first).toMatchObject({ kind: "propose" });
    const power = view(log.state, 1).me.proposesFor!.power;
    expect(power).not.toBe("Pa");
    expect(propose(log, 1, (first as { use: Use }).use).ok).toBe(true);
    // it has proposed: with proposals = 1 it never replaces, it waits
    expect(randomPolicy.act(view(log.state, 1), c)).toBeNull();
    for (const seat of [2, 3, 4]) {
      const a = randomPolicy.act(view(log.state, seat), ctx(`s${seat}`));
      expect(a).toMatchObject({ kind: "propose" });
      expect(propose(log, seat, (a as { use: Use }).use).ok).toBe(true);
    }
    expect(log.state.roundPart).toBe("act");
    expect(randomPolicy.act(view(log.state, 1), c)).toMatchObject({ kind: "plan", slot: 1 });
  });

  it("replaces its proposal with proposeBias while it has made fewer than `proposals`", () => {
    const log = simulatedSession(4, { practice: false, order: "separated-first" });
    startRound(log);
    const c = ctx("x", { proposeBias: 1, proposals: 2 });
    const a = randomPolicy.act(view(log.state, 1), c) as { use: Use };
    propose(log, 1, a.use);
    expect(randomPolicy.act(view(log.state, 1), c)).toMatchObject({ kind: "propose" });
    expect(randomPolicy.act(view(log.state, 1), c)).toBeNull(); // two made: no more
  });

  it("locks in once every slot is planned, and stops after locking in", () => {
    const log = simulatedSession();
    startRound(log);
    moveToAct(log);
    plan(log, 1, 1, { power: "rule", province: "NW", rule: "drain" });
    plan(log, 1, 2, { power: "rule", province: "SE", rule: "wet" });
    expect(randomPolicy.act(view(log.state, 1), ctx("x", { proposeBias: 0 }))).toEqual({ kind: "lock" });
    lock(log, 1);
    expect(randomPolicy.act(view(log.state, 1), ctx("x", { proposeBias: 0 }))).toBeNull();
  });

  it("passes a slot with passBias", () => {
    const log = simulatedSession();
    startRound(log);
    moveToAct(log);
    const c = ctx("x", { proposeBias: 0, passBias: 1 });
    expect(randomPolicy.act(view(log.state, 1), c)).toBeNull(); // the one use is passed
    expect(randomPolicy.act(view(log.state, 1), c)).toEqual({ kind: "lock" });
  });
});
