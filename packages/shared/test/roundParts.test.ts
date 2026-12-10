import { describe, expect, it } from "vitest";
import {
  everyoneHasProposed,
  type GameState,
  openingPartOf,
  playerView,
  reduceEvents,
  type StoredEvent,
  seatsYetToPropose,
  type Use,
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

const parts = (log: { events: StoredEvent[] }) =>
  log.events.filter((e) => e.type === "RoundStarted" || e.type === "RoundPartChanged");

describe("two-part rounds: which part a round opens in", () => {
  it("every round opens in propose, aligned or separated, practice or setup (rule set 14)", () => {
    // aligned-first with practices: 1 practice (aligned), 2–7 Setup 1, 8 practice (separated), 9–14 Setup 2
    const log = readySession();
    const opened: Record<number, string> = {};
    for (let r = 1; r <= 14; r++) {
      startRound(log);
      opened[r] = log.state.roundPart!;
      expect(log.state.rounds.at(-1)!.openedIn).toBe(opened[r]);
      // play it through: Part A (if any) moved on by the facilitator, then everyone locks in
      moveToAct(log);
      for (const seat of [1, 2, 3, 4]) lock(log, seat);
      endRound(log);
      expect(log.state.roundPart).toBeNull();
    }
    expect([1, 2, 7].map((r) => opened[r])).toEqual(["propose", "propose", "propose"]);
    expect([8, 9, 14].map((r) => opened[r])).toEqual(["propose", "propose", "propose"]);
    expect(log.state.phase).toBe("game_complete");
  });

  it("decides by the seats' pairing, not by the condition's name", () => {
    const log = separatedSession();
    startRound(log);
    expect(openingPartOf(log.state)).toBe("propose");
    // with every seat's layer fitting its own power (aligned) it opens in propose as well; only a
    // round where no seat holds a layer opens in act
    const aligned = structuredClone(log.state) as GameState;
    for (const s of Object.values(aligned.seats))
      s.k = ({ Pa: "Ka", Pb: "Kb", Pc: "Kc", Pd: "Kd" } as const)[s.p!];
    expect(openingPartOf(aligned)).toBe("propose");
    const none = structuredClone(log.state) as GameState;
    for (const s of Object.values(none.seats)) s.k = null;
    expect(openingPartOf(none)).toBe("act");
    expect(log.events.find((e) => e.type === "RoundStarted")!.payload).toMatchObject({ part: "propose" });
  });
});

describe("two-part rounds: Part A (propose)", () => {
  it("moves to Part B the moment the last active seat proposes, not before", () => {
    const log = separatedSession();
    startRound(log);
    expect(log.state.roundPart).toBe("propose");
    for (const seat of [1, 2, 3]) {
      expect(propose(log, seat, proposalOf(log, seat)).ok).toBe(true);
      expect(log.state.roundPart).toBe("propose");
      expect(everyoneHasProposed(log.state)).toBe(false);
    }
    expect(seatsYetToPropose(log.state)).toEqual([4]);
    expect(propose(log, 4, proposalOf(log, 4)).ok).toBe(true);
    expect(log.state.roundPart).toBe("act");
    expect(log.events.at(-1)).toMatchObject({
      type: "RoundPartChanged",
      payload: { round: 1, part: "act", reason: "all_proposed", note: null, waitingFor: [] },
    });
    const rec = log.state.rounds.at(-1)!;
    expect(rec).toMatchObject({
      openedIn: "propose",
      actBy: "all_proposed",
      actStartedTs: log.events.at(-1)!.serverTs,
    });
  });

  it("a new proposal replaces the seat's earlier one (one live proposal per seat)", () => {
    const log = separatedSession();
    startRound(log);
    const power = playerView(log.state, 1, null, 0).me.proposesFor!.power;
    const first = useOf(power);
    const second: Use =
      first.power === "well"
        ? { power: "well" as const, cell: "C3" }
        : first.power === "rule"
          ? { power: "rule" as const, province: "SE" as const, rule: "wet" as const }
          : first.power === "protect"
            ? { power: "protect" as const, block: "A1:B2" }
            : { power: "intensive" as const, block: "C1:D2" };
    expect(propose(log, 1, first).ok).toBe(true);
    const firstSeq = log.events.at(-1)!.seq;
    expect(propose(log, 1, second).ok).toBe(true);
    const revoke = log.events.find((e) => e.type === "ActionRevoked")!;
    expect(revoke).toMatchObject({
      seat: 1,
      payload: { targetSeq: firstSeq, by: "replaced", reason: "replaced" },
    });
    expect(log.events.at(-1)!.payload).toMatchObject({ quotaUsed: 2, quotaLimit: 1 });
    const v = playerView(log.state, 1, null, 0);
    expect(v.proposals).toHaveLength(1);
    expect(v.proposals[0]!.use).toMatchObject(second);
    expect(v.me.proposed).toBe(true);
    expect(v.me.quota.propose).toEqual({ used: 1, limit: 1 });
    expect(log.state.roundPart).toBe("propose");
  });

  it("a withdrawn seat does not block Part A; a disconnected one does", () => {
    const log = separatedSession();
    startRound(log);
    log.push("PlayerDisconnected", { seat: 3, reason: "transport close" }, { seat: 3 });
    log.push("ParticipantWithdrawn", { seat: 4, by: "facilitator", phase: "round_active" }, { seat: 4 });
    for (const seat of [1, 2]) propose(log, seat, proposalOf(log, seat));
    expect(seatsYetToPropose(log.state)).toEqual([3]); // the disconnected seat still counts
    expect(log.state.roundPart).toBe("propose");
    propose(log, 3, proposalOf(log, 3));
    expect(log.state.roundPart).toBe("act");
  });

  it("a withdrawal can complete Part A (every remaining seat has proposed)", () => {
    const log = separatedSession();
    startRound(log);
    for (const seat of [1, 2, 3]) propose(log, seat, proposalOf(log, seat));
    expect(everyoneHasProposed(log.state)).toBe(false);
    log.push("ParticipantWithdrawn", { seat: 4, by: "facilitator", phase: "round_active" }, { seat: 4 });
    expect(everyoneHasProposed(log.state)).toBe(true); // the server then logs RoundPartChanged (afterAction)
  });

  it("rejects plans and lock-ins in Part A, and proposals in Part B", () => {
    const log = separatedSession();
    startRound(log);
    const own = useOf(log.state.seats[1]!.p!);
    expect(plan(log, 1, 1, own)).toMatchObject({ ok: false, reason: "propose_first" });
    expect(lock(log, 1)).toMatchObject({ ok: false, reason: "propose_first" });
    const detail = (validateIntent(log.state, 1, { kind: "lock" }) as { detail: string }).detail;
    expect(detail).toMatch(/^First propose a use for seat \d/);
    proposeAll(log);
    expect(propose(log, 1, proposalOf(log, 1))).toMatchObject({
      ok: false,
      reason: "proposals_closed",
      detail: "Proposals are closed: plan your own use now",
    });
    expect(plan(log, 1, 1, own).ok).toBe(true);
    expect(lock(log, 1).ok).toBe(true);
  });

  it("aligned rounds: each seat announces a use of its own power, public to all, then plans", () => {
    const log = readySession({ game: { practice: false } });
    startRound(log);
    expect(log.state.roundPart).toBe("propose");
    // a proposal must be a use of the power the layer fits: aligned, the seat's own
    expect(propose(log, 1, useOf("Pb"))).toMatchObject({ ok: false, reason: "rule" });
    expect(propose(log, 1, useOf("Pa")).ok).toBe(true);
    const others = playerView(log.state, 2, null, 0).proposals;
    expect(others).toHaveLength(1);
    expect(others[0]).toMatchObject({ power: "Pa", mine: false, forMe: false });
    const own = playerView(log.state, 1, null, 0).proposals[0];
    expect(own).toMatchObject({ mine: true, forMe: true });
    proposeAll(log);
    expect(log.state.roundPart).toBe("act");
    expect(propose(log, 1, useOf("Pa"))).toMatchObject({ reason: "proposals_closed" });
  });

  it("the time limit in Part A resolves the round with no uses (every use a pass)", () => {
    const log = separatedSession();
    startRound(log);
    propose(log, 1, proposalOf(log, 1));
    endRound(log, "time_limit");
    expect(log.events.filter((e) => e.type === "DecisionMade")).toHaveLength(0);
    const locked = log.events.filter((e) => e.type === "SeatLockedIn");
    expect(locked.map((e) => e.payload)).toEqual(
      Array(4).fill({ uses: 0, passes: 1, by: "time_limit", msSinceRoundStart: 0 }),
    );
    expect(log.events.some((e) => e.type === "RoundPartChanged")).toBe(false);
    expect(log.state.resolutions).toHaveLength(1);
    expect(log.state.rounds.at(-1)).toMatchObject({
      reason: "time_limit",
      openedIn: "propose",
      actStartedTs: null,
    });
    expect(log.state.roundPart).toBeNull();
  });

  it("the facilitator moves the round to Part B, recording the reason and who had not proposed", () => {
    const log = separatedSession();
    startRound(log);
    propose(log, 2, proposalOf(log, 2));
    moveToAct(log, "seat 3 stalled");
    expect(log.state.roundPart).toBe("act");
    expect(log.events.at(-1)).toMatchObject({
      type: "RoundPartChanged",
      actorKind: "facilitator",
      payload: { reason: "facilitator", note: "seat 3 stalled", waitingFor: [1, 3, 4] },
    });
    expect(log.state.rounds.at(-1)!.actBy).toBe("facilitator");
    // no second change
    const n = log.events.length;
    moveToAct(log);
    expect(log.events).toHaveLength(n);
  });
});

describe("two-part rounds: projections", () => {
  it("shows the part, who has proposed, and only live proposals", () => {
    const log = separatedSession({ visibility: { showActorToPlayers: false } });
    startRound(log);
    propose(log, 2, proposalOf(log, 2));
    const v = playerView(log.state, 1, null, 0);
    expect(v.roundPart).toBe("propose");
    expect(v.me.proposed).toBe(false);
    expect(v.others.map((o) => [o.seat, o.proposed])).toEqual([
      [2, true],
      [3, false],
      [4, false],
    ]);
    proposeAll(log);
    expect(playerView(log.state, 1, null, 0)).toMatchObject({ roundPart: "act", me: { proposed: true } });
    endRound(log);
    const after = playerView(log.state, 1, null, 0);
    expect(after.roundPart).toBeNull();
    expect(after.me.proposed).toBe(true); // `proposed` is about the round shown (the one just played)
    startRound(log);
    expect(playerView(log.state, 1, null, 0)).toMatchObject({
      roundPart: "propose",
      me: { proposed: false },
    });
  });
});

describe("two-part rounds: replay", () => {
  it("replaying the events reproduces roundPart at every step", () => {
    const log = separatedSession();
    const seen: Array<[number, string | null]> = [];
    const track = () => seen.push([log.state.lastSeq, log.state.roundPart]);
    startRound(log);
    track();
    for (const seat of [1, 2, 3]) {
      propose(log, seat, proposalOf(log, seat));
      track();
    }
    proposeAll(log);
    track();
    playRound(log); // round 2, Part A skipped by the facilitator
    track();
    for (const [seq, part] of seen) expect(reduceEvents(log.events, seq).roundPart).toBe(part);
    expect(reduceEvents(log.events)).toEqual(log.state);
    expect(parts(log).map((e) => e.type)).toEqual([
      "RoundStarted",
      "RoundPartChanged",
      "RoundStarted",
      "RoundPartChanged",
    ]);
  });

  it("an old log without parts replays: its rounds are in act, as before", () => {
    const log = separatedSession();
    startRound(log);
    // a log recorded before the two parts: RoundStarted has no `part`, proposals and plans mix freely
    const old = log.events.map((e) => {
      if (e.type !== "RoundStarted") return e;
      const { part: _part, ...payload } = e.payload;
      return { ...e, payload } as unknown as StoredEvent;
    });
    const st = reduceEvents(old);
    expect(st.roundPart).toBe("act");
    expect(st.rounds.at(-1)).toMatchObject({ openedIn: "act", actStartedTs: st.roundStartedTs, actBy: null });
    // ActionRevoked of old logs has no `by` either
    expect(() =>
      reduceEvents([
        ...old,
        {
          ...old.at(-1)!,
          seq: old.at(-1)!.seq + 1,
          type: "ActionRevoked",
          payload: { targetSeq: 1, targetType: "ProposalMade", targetSeat: 1, regionId: "NW", reason: "x" },
        } as unknown as StoredEvent,
      ]),
    ).not.toThrow();
  });
});
