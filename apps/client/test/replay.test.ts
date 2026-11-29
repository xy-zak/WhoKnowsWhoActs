import { type PLabel, powerForLayer, type Use } from "@wkwa/shared";
import { describe, expect, it } from "vitest";
import { endRound, propose, readySession, startRound } from "../../../packages/shared/test/helpers";
import { nextBeat, prevBeat } from "../src/facilitator/Replay";

const SAMPLE: Record<PLabel, Use> = {
  Pa: { power: "rule", province: "NW", rule: "drain" },
  Pb: { power: "well", cell: "B2" },
  Pc: { power: "parcel", cells: ["C2", "D2"] },
  Pd: { power: "campaign", line: { axis: "row", index: 0 }, advice: "irrigate" },
};

/** Two stages of one round each: two proposals (a note between them), then the facilitator ends the round. */
function game() {
  const log = readySession({ game: { practice: false, roundsPerCondition: 1 } });
  for (let round = 1; round <= 2; round++) {
    startRound(log);
    // a proposal is a use of the power the proposer's layer fits
    const use = (seat: number) => SAMPLE[powerForLayer(log.state.seats[seat]!.k!)];
    expect(propose(log, 1, use(1)).ok).toBe(true);
    log.push("SessionNote", { text: "between actions" });
    expect(propose(log, 2, use(2)).ok).toBe(true);
    endRound(log, "facilitator"); // locks every seat in (4 beats), then resolves
  }
  return log.events;
}

describe("replay pacing (one beat per action, pause at round end)", () => {
  it("steps action by action and stops after each round", () => {
    const events = game();
    const first = events.findIndex((e) => e.type === "ProposalMade");
    const beats: Array<{ type: string; roundEnd: boolean }> = [];
    let c = first;
    while (c < events.length) {
      const b = nextBeat(events, c);
      beats.push({ type: events[b.cursor - 1]!.type, roundEnd: b.roundEnd });
      c = b.cursor;
    }
    const round = (end: string) => [
      { type: "ProposalMade", roundEnd: false },
      { type: "ProposalMade", roundEnd: false }, // the note in between is applied in the same beat
      ...[1, 2, 3, 4].map(() => ({ type: "SeatLockedIn", roundEnd: false })), // each lock-in, with its decisions
      { type: end, roundEnd: true }, // RoundResolved and RoundCompleted, up to the next stage
    ];
    // the next stage (StageStarted, labels, RoundStarted) is applied together with its first action
    expect(beats).toEqual([...round("StageCompleted"), ...round("GameCompleted")]);
  });

  it("steps back one action at a time", () => {
    const events = game();
    const afterSecond = nextBeat(
      events,
      nextBeat(
        events,
        events.findIndex((e) => e.type === "ProposalMade"),
      ).cursor,
    ).cursor;
    const back = prevBeat(events, afterSecond);
    expect(events[back - 1]!.type).toBe("ProposalMade");
    expect(back).toBeLessThan(afterSecond);
  });
});
