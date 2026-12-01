import { readFileSync } from "node:fs";
import path from "node:path";
import { isEvent } from "@wkwa/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { Bot, FacilitatorClient } from "../src/tools/botClient";
import { cleanup, PASSPHRASE, playToEnd, readCsv, startTestServer, type TestServer } from "./harness";

const ROUND = { rule: "quota" as const, quota: { propose: 2, decide: 1 }, timeLimitSec: null };

describe("fake players (real sessions)", () => {
  let srv: TestServer;
  let fac: FacilitatorClient;
  let human: Bot;
  let sessionId: string;
  let closed = false;

  beforeAll(async () => {
    srv = await startTestServer();
    fac = new FacilitatorClient(srv.url);
    await fac.connected();
    ({ sessionId } = await fac.cmd("session:create", {
      scenarioId: "let-in",
      config: { game: { practice: false, roundsPerCondition: 1 }, defaultRound: ROUND },
      notes: "fake player test",
    }));
    // seat 4: an ordinary client (stands in for a person's browser); seats 1–3: fake players
    human = new Bot({ url: srv.url, name: "human", minDelayMs: 5, maxDelayMs: 20 });
    const terminal = await human.waitForTerminal();
    await fac.cmd("seat:bind", { terminal, seat: 4 });
    const r = await fac.cmd("fake:add", { pace: "fast" });
    expect(r.seats).toEqual([1, 2, 3]);
    await fac.cmd("labels:randomise");
    await fac.cmd("onboarding:start");
    // only the real client goes through consent, demographics and briefing
    await fac.waitForDashboard((d) => d.state?.seats[4]?.briefing === true);
    await playToEnd(fac);
  }, 60_000);

  afterAll(async () => {
    human?.stop();
    fac?.close();
    if (!closed) await srv?.close();
    cleanup(srv.dir);
  });

  const events = () => srv.ctx.store.listEvents(sessionId);
  const bound = () => events().filter(isEvent("SeatBound"));

  it("stores the session in the participant database", () => {
    expect(srv.ctx.store.getSession(sessionId)).toBeDefined();
    expect(srv.ctx.stores.simulated.getSession(sessionId)).toBeUndefined();
  });

  it("logs which seats are fake, with no participant code for them", () => {
    const b = bound();
    expect(b.map((e) => [e.payload.seat, e.payload.fake])).toEqual([
      [4, false],
      [1, true],
      [2, true],
      [3, true],
    ]);
    for (const e of b) {
      if (e.payload.fake) {
        expect(e.participantCode).toBeNull();
        expect(e.payload.fakePace).toBe("fast");
      } else expect(e.participantCode).toMatch(/^WK-/);
    }
    const st = srv.ctx.hub.session!.state;
    expect([1, 2, 3, 4].map((s) => st.seats[s]!.fake)).toEqual([true, true, true, false]);
  });

  it("skips onboarding for fake players: no consent or demographics are made up", () => {
    const onboardingEvents = events().filter((e) =>
      ["ConsentRecorded", "DemographicsSubmitted", "BriefingAcknowledged"].includes(e.type),
    );
    expect(onboardingEvents.map((e) => e.seat)).toEqual([4, 4, 4]);
    const st = srv.ctx.hub.session!.state;
    for (const s of [1, 2, 3]) expect(st.seats[s]!.consent).toBe("skipped");
    expect(st.seats[4]!.consent).toBe("given");
  });

  it("fake players play over the network like a client: they plan and lock in every round", () => {
    const decisions = events().filter((e) => e.type === "DecisionMade");
    expect(decisions).toHaveLength(4 * 1 * 2); // 4 seats × 1 use × 2 rounds
    for (const seat of [1, 2, 3]) {
      expect(decisions.filter((a) => a.seat === seat)).toHaveLength(2);
      expect(events().filter((e) => e.type === "SeatLockedIn" && e.seat === seat)).toHaveLength(2);
      expect(events().some((e) => e.type === "PlayerConnected" && e.seat === seat)).toBe(true);
    }
    // fake players send no telemetry
    expect(srv.ctx.store.listTelemetry(sessionId).every((t) => t.seat === 4)).toBe(true);
  });

  it("marks the session and the seats in listings and exports", async () => {
    expect(srv.ctx.store.listSessions().find((s) => s.id === sessionId)?.fakeSeats).toEqual([1, 2, 3]);
    const { dir } = (await srv.api("POST", `/api/sessions/${sessionId}/export`)).json;
    const session = JSON.parse(readFileSync(path.join(dir, "session.json"), "utf8"));
    expect(session.fakeSeats).toEqual([1, 2, 3]);
    const players = readCsv(dir, "players.csv");
    const col = (name: string) => players.map((p) => p[name]);
    expect(col("seat")).toEqual(["1", "2", "3", "4"]);
    expect(col("fake_player")).toEqual(["1", "1", "1", "0"]);
    expect(col("consent_status")).toEqual(["skipped", "skipped", "skipped", "given"]);
    expect(col("participant_code").map((c) => c?.startsWith("WK-"))).toEqual([false, false, false, true]);
  });

  it("lists fake players on the key sheet without a code, and gives them no takedown card", async () => {
    const sheet = (await srv.api("GET", `/api/sessions/${sessionId}/print/keysheet`)).text;
    expect(sheet.match(/FAKE PLAYER/g)).toHaveLength(3);
    expect((await srv.api("GET", `/api/sessions/${sessionId}/cards`)).json.seats).toEqual([4]);
  });

  it("answers a refused fake:add with the reason (the rules themselves: seatMonitor.test.ts)", async () => {
    await expect(fac.cmd("fake:add", {})).rejects.toThrow(/lobby/);
    // left unfinished: on the restart below, both databases hold an unfinished session
    await fac.cmd("session:create", { scenarioId: "let-in", config: { players: "simulated" } });
    await expect(fac.cmd("fake:add", {})).rejects.toThrow(/simulated session/);
  });

  it("only server-created clients count as fake; a fake seat ends with its unbinding", async () => {
    const { sessionId: id } = await fac.cmd("session:create", {
      scenarioId: "let-in",
      config: { seatCount: 2 },
    });
    const browser = new Bot({ url: srv.url, name: "browser", autoPlay: false });
    const terminal = await browser.waitForTerminal();
    await fac.cmd("seat:bind", { terminal, seat: 1 });
    await fac.cmd("fake:add", { seats: [2] });
    const d = await fac.waitForDashboard((x) => x.terminals.filter((t) => t.seat !== null).length === 2);
    expect(d.terminals.find((t) => t.terminal === terminal)?.fake).toBe(false);
    expect(d.terminals.filter((t) => t.fake)).toHaveLength(1);
    await fac.cmd("seat:unbind", { seat: 2, reason: "test" });
    await fac.waitForDashboard((x) => x.terminals.every((t) => !t.fake));
    expect(srv.ctx.store.listSessions().find((s) => s.id === id)?.fakeSeats).toEqual([]);
    browser.stop();
    await fac.cmd("session:abort", { reason: "test" });
  });

  it("restores fake players after a server restart; they re-claim their seats", async () => {
    // a manual round with 5 uses each: the fake players are still planning when the server restarts
    const { sessionId: id } = await fac.cmd("session:create", {
      scenarioId: "let-in",
      config: {
        seatCount: 2,
        game: { practice: false, roundsPerCondition: 1 },
        defaultRound: { rule: "manual", quota: { propose: null, decide: 5 }, timeLimitSec: null },
      },
    });
    await fac.cmd("fake:add", { pace: "fast" });
    await fac.cmd("labels:randomise");
    await fac.cmd("onboarding:start");
    await fac.cmd("round:start");
    const planned = (st: { plans: Readonly<Record<number, readonly unknown[]>> } | null | undefined) =>
      Object.values(st?.plans ?? {})
        .flat()
        .filter(Boolean).length;
    await fac.waitForDashboard((x) => planned(x.state) >= 1, 10_000);
    fac.close();
    human.stop();
    await srv.close();
    closed = true;
    const ctx = await createApp(srv.runtime, PASSPHRASE);
    try {
      await ctx.app.listen({ host: "127.0.0.1", port: 0 });
      expect(ctx.hub.session?.sessionId).toBe(id);
      const st = () => ctx.hub.session!.state;
      const playerEvents = () =>
        ctx.store.listEvents(id).filter((e) => e.type === "UsePlanned" || e.type === "SeatLockedIn").length;
      const before = playerEvents();
      // the restart paused the game; resume once both fake players are back, then they plan on and lock in
      await vi.waitFor(
        () => {
          if (st().paused && Object.values(st().seats).every((s) => s.connected)) ctx.hub.session!.resume();
          expect(st().paused).toBe(false);
          expect(playerEvents()).toBeGreaterThan(before);
          expect(Object.values(st().seats).every((s) => s.lockedIn)).toBe(true);
        },
        // 5 uses each after a reconnect: on a loaded machine this can take longer than 10 s
        { timeout: 20_000, interval: 50 },
      );
      expect(Object.values(st().seats).every((s) => s.connected && s.fake)).toBe(true);
    } finally {
      await ctx.close();
    }
  }, 30_000);
});
