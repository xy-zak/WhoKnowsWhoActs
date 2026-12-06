import { afterEach, describe, expect, it } from "vitest";
import { consent, type Direct, direct, finishOnboarding, onboard, ownUse, proposalUse } from "./direct";

let d: Direct;
afterEach(() => d?.close());

describe("seat events", () => {
  it("carry the seat's participant code, and the browser's clientTs/clientSeq on player events", () => {
    // a separated round: it opens in Part A (propose)
    d = direct({ game: { practice: false, roundsPerCondition: 1, order: "separated-first" } });
    onboard(d.m);
    for (const s of Object.keys(d.m.state.seats).map(Number)) {
      consent(d.m, s);
      finishOnboarding(d.m, s);
    }
    if (d.m.state.phase !== "round_active") d.m.startRound();
    d.m.intent(1, { clientSeq: 1, kind: "propose", use: proposalUse(d.m, 1), clientTs: 111 });
    d.m.intent(1, { clientSeq: 2, kind: "plan", slot: 1, use: ownUse(d.m, 1), clientTs: 222 }); // Part A: rejected
    d.m.intent(1, { clientSeq: 3, kind: "propose", use: proposalUse(d.m, 1), clientTs: 250 }); // replaces the first
    d.m.intent(2, { clientSeq: 1, kind: "propose", use: proposalUse(d.m, 2), clientTs: 300 }); // → Part B
    d.m.intent(2, { clientSeq: 2, kind: "plan", slot: 1, use: ownUse(d.m, 2), clientTs: 333 });
    d.m.intent(2, { clientSeq: 3, kind: "lock", clientTs: 444 });
    d.m.withdraw(2);

    const codes = Object.fromEntries(Object.entries(d.m.state.seats).map(([k, s]) => [k, s.participantCode]));
    const seatEvents = d.events.filter((e) => e.seat !== null);
    for (const e of seatEvents) expect(e.participantCode, e.type).toBe(codes[e.seat!]);
    for (const e of seatEvents.filter((x) => x.actorKind === "player"))
      expect(e.clientTs, e.type).not.toBeNull();
    const intents = seatEvents.filter((e) =>
      [
        "ProposalMade",
        "ActionRevoked",
        "IntentRejected",
        "UsePlanned",
        "DecisionMade",
        "SeatLockedIn",
      ].includes(e.type),
    );
    expect(intents.map((e) => [e.type, e.seat, e.clientSeq, e.clientTs])).toEqual([
      ["ProposalMade", 1, 1, 111],
      ["IntentRejected", 1, 2, 222],
      ["ActionRevoked", 1, 3, 250],
      ["ProposalMade", 1, 3, 250],
      ["ProposalMade", 2, 1, 300],
      ["UsePlanned", 2, 2, 333],
      ["DecisionMade", 2, 3, 444],
      ["SeatLockedIn", 2, 3, 444],
    ]);
    const change = d.events.find((e) => e.type === "RoundPartChanged")!;
    expect(change).toMatchObject({ seat: null, participantCode: null, actorKind: "system" });
    expect(seatEvents.map((e) => e.type)).toEqual(
      expect.arrayContaining(["SeatBound", "ConsentRecorded", "ParticipantWithdrawn"]),
    );
  });
});
