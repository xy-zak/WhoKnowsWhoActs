import { afterEach, describe, expect, it, vi } from "vitest";
import { CommandError } from "../src/session/errors";
import {
  consent,
  type Direct,
  direct,
  finishOnboarding,
  onboard,
  ownUse,
  proposalUse,
  ROUND,
} from "./direct";

/** Two seats, no practice, one round per condition: round 1 separated (Part A first), round 2 aligned. */
const SEPARATED = { game: { practice: false, roundsPerCondition: 1, order: "separated-first" as const } };

let d: Direct;
afterEach(() => {
  vi.useRealTimers();
  d?.close();
});

function ready(config: Parameters<typeof direct>[0] = SEPARATED, clock?: () => number) {
  d = direct(config, { clock });
  onboard(d.m);
  for (const s of Object.keys(d.m.state.seats).map(Number)) {
    consent(d.m, s);
    finishOnboarding(d.m, s);
  }
  return d.m;
}

let cs = 0;
const propose = (seat: number) =>
  d.m.intent(seat, { clientSeq: ++cs, kind: "propose", use: proposalUse(d.m, seat), clientTs: 1 });
const planOwn = (seat: number) =>
  d.m.intent(seat, { clientSeq: ++cs, kind: "plan", slot: 1, use: ownUse(d.m, seat), clientTs: 1 });
const lock = (seat: number) => d.m.intent(seat, { clientSeq: ++cs, kind: "lock", clientTs: 1 });
const types = () => d.events.map((e) => e.type);

describe("two-part rounds on the server", () => {
  it("a separated round opens in Part A and moves to Part B when the last seat proposes", () => {
    const m = ready();
    m.startRound();
    expect(m.state.roundPart).toBe("propose");
    expect(planOwn(1)).toMatchObject({ ok: false, reason: "propose_first" });
    expect(propose(1)).toMatchObject({ ok: true });
    expect(propose(1)).toMatchObject({ ok: true }); // replaces the first
    expect(m.state.roundPart).toBe("propose");
    expect(d.events.filter((e) => e.type === "ActionRevoked").map((e) => e.payload)).toMatchObject([
      { by: "replaced", targetSeat: 1 },
    ]);
    expect(propose(2)).toMatchObject({ ok: true });
    expect(m.state.roundPart).toBe("act");
    expect(d.events.at(-1)).toMatchObject({
      type: "RoundPartChanged",
      actorKind: "system",
      payload: { round: 1, part: "act", reason: "all_proposed", note: null, waitingFor: [] },
    });
    expect(propose(1)).toMatchObject({ ok: false, reason: "proposals_closed" });
    for (const s of [1, 2]) {
      expect(planOwn(s)).toMatchObject({ ok: true });
      expect(lock(s)).toMatchObject({ ok: true });
    }
    expect(m.state.phase).toBe("round_complete");
    expect(m.state.rounds[0]).toMatchObject({
      reason: "quota_met",
      openedIn: "propose",
      actBy: "all_proposed",
    });
    // round 2 is aligned: it opens in Part A too (rule set 14), where each seat announces its own plan
    m.startRound();
    expect(m.state.roundPart).toBe("propose");
    expect(propose(1)).toMatchObject({ ok: true });
  });

  it("the facilitator moves a stalled Part A on (round:act), with the reason; not outside Part A", () => {
    const m = ready();
    m.startRound();
    propose(2);
    m.moveToAct("seat 1 stalled");
    expect(d.events.at(-1)).toMatchObject({
      type: "RoundPartChanged",
      actorKind: "facilitator",
      payload: { reason: "facilitator", note: "seat 1 stalled", waitingFor: [1] },
    });
    expect(m.state.roundPart).toBe("act");
    expect(() => m.moveToAct("again")).toThrow(CommandError);
    expect(planOwn(1)).toMatchObject({ ok: true });
  });

  it("a withdrawal can complete Part A; withdrawn seats never block it", () => {
    const m = ready();
    m.startRound();
    propose(1);
    m.withdraw(2);
    expect(m.state.roundPart).toBe("act");
    expect(d.events.at(-1)).toMatchObject({ type: "RoundPartChanged", payload: { reason: "all_proposed" } });
  });

  it("the time limit in Part A ends the round with every use a pass", () => {
    let t = 1_000_000;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const m = ready({ ...SEPARATED, defaultRound: { ...ROUND, timeLimitSec: 5 } }, () => t);
    m.startRound();
    propose(1);
    t += 5000;
    vi.advanceTimersByTime(5000);
    expect(m.state.phase).toBe("round_complete");
    expect(types()).not.toContain("DecisionMade");
    expect(types()).not.toContain("RoundPartChanged");
    expect(d.events.filter((e) => e.type === "SeatLockedIn").map((e) => e.payload)).toMatchObject([
      { uses: 0, passes: 1, by: "time_limit" },
      { uses: 0, passes: 1, by: "time_limit" },
    ]);
    expect(m.state.rounds[0]).toMatchObject({ reason: "time_limit", actStartedTs: null });
    expect(m.state.roundPart).toBeNull();
  });

  it("the part survives a restart (the session is rebuilt from its log)", () => {
    const m = ready();
    m.startRound();
    propose(1);
    expect(d.reload().state.roundPart).toBe("propose");
    propose(2);
    expect(d.reload().state.roundPart).toBe("act");
  });
});
