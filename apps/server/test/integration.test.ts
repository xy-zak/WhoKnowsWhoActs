import { readFileSync } from "node:fs";
import path from "node:path";
import { type PlayerView, roundCountOf } from "@wkwa/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Bot, FacilitatorClient } from "../src/tools/botClient";
import { SAMPLE_USE } from "./direct";
import { cleanup, setupSession, startTestServer, type TestServer } from "./harness";

/** A session whose first round is separated (no practice): rounds open in Part A (propose). */
const SEPARATED_FIRST = { game: { practice: false, order: "separated-first" } };

/** A valid proposal for a bot (a use of the power its layer fits). */
const proposal = (v: PlayerView) => SAMPLE_USE[v.me.proposesFor!.power];

describe("full game with 4 bot players (default: a practice before each of 2 setups × 6 rounds, 1 use per round)", () => {
  let srv: TestServer;
  let result: Awaited<ReturnType<typeof setupSession>>;

  beforeAll(async () => {
    srv = await startTestServer();
    result = await setupSession(srv.url, {}, 4, { minDelayMs: 5, maxDelayMs: 20 });
    const { fac } = result;
    const rounds = roundCountOf(srv.ctx.hub.session!.state.config);
    for (let round = 1; round <= rounds; round++) {
      await fac.cmd("round:start");
      await fac.waitForDashboard(
        (d) =>
          d.state?.phase === (round < rounds ? "round_complete" : "game_complete") && d.state.round === round,
        20_000,
      );
    }
    for (const b of result.bots) await b.flushTelemetry();
  }, 120_000);

  afterAll(async () => {
    result?.stop();
    await srv?.close();
    cleanup(srv.dir);
  });

  it("logs 1 use per seat per round, a resolution per round and the stages in order", () => {
    const events = srv.ctx.store.listEvents(result.sessionId);
    const types = events.map((e) => e.type);
    expect(types.filter((t) => t === "DecisionMade")).toHaveLength(4 * 14);
    expect(types.filter((t) => t === "SeatLockedIn")).toHaveLength(4 * 14);
    expect(types.filter((t) => t === "RoundResolved")).toHaveLength(14);
    // two-part rounds: the 7 aligned rounds open in act (no proposals); the 7 separated ones in propose,
    // where every seat proposes exactly once (the bots never replace) and the last proposal moves on
    const started = events.filter((e) => e.type === "RoundStarted").map((e) => e.payload.part);
    expect(started).toEqual([...Array(7).fill("act"), ...Array(7).fill("propose")]);
    expect(types.filter((t) => t === "ProposalMade")).toHaveLength(4 * 7);
    expect(types.filter((t) => t === "ActionRevoked")).toHaveLength(0);
    const changes = events.filter((e) => e.type === "RoundPartChanged");
    expect(changes.map((e) => [e.payload.round, e.payload.reason])).toEqual(
      Array.from({ length: 7 }, (_, i) => [i + 8, "all_proposed"]),
    );
    // every proposal came before its round's part change, every plan after it
    for (const c of changes) {
      const inRound = events.filter((e) => e.round === c.payload.round);
      expect(inRound.filter((e) => e.type === "ProposalMade").every((e) => e.seq < c.seq)).toBe(true);
      expect(inRound.filter((e) => e.type === "UsePlanned").every((e) => e.seq > c.seq)).toBe(true);
    }
    const rounds = events.filter((e) => e.type === "RoundCompleted");
    expect(rounds.map((e) => e.payload)).toMatchObject(
      Array.from({ length: 14 }, (_, i) => i + 1).map((round) => ({ round, reason: "quota_met" })),
    );
    expect(events.filter((e) => e.type === "StageStarted").map((e) => e.payload)).toMatchObject([
      {
        stage: "practice",
        condition: "aligned",
        board: "practice",
        pairing: { mode: "aligned" },
        firstRound: 1,
      },
      { stage: "setup1", condition: "aligned", board: "a", firstRound: 2, lastRound: 7 },
      {
        stage: "practice2",
        condition: "separated",
        board: "practice",
        pairing: { mode: "dissociated", id: 1 },
        firstRound: 8,
      },
      {
        stage: "setup2",
        condition: "separated",
        board: "b",
        pairing: { mode: "dissociated", id: 1 },
        firstRound: 9,
        lastRound: 14,
      },
    ]);
    expect(types.filter((t) => t === "StageCompleted")).toHaveLength(4);
    // weather only in setup rounds 2–5 (session rounds 3–6, then 10–13)
    const drawn = events
      .filter((e) => e.type === "RoundStarted" && e.payload.weather.wetter.length > 0)
      .map((e) => (e.payload as { round: number }).round);
    expect(drawn).toEqual([3, 4, 5, 6, 10, 11, 12, 13]);
    expect(types.at(-1)).toBe("GameCompleted");
    // seq is gap-free and every player event carries the participant code in the column
    events.forEach((e, i) => {
      expect(e.seq).toBe(i + 1);
    });
    for (const e of events.filter((x) => x.actorKind === "player")) expect(e.participantCode).toMatch(/^WK-/);
  });

  it("never puts participant codes inside payloads", () => {
    for (const e of srv.ctx.store.listEvents(result.sessionId)) {
      expect(JSON.stringify(e.payload)).not.toMatch(/WK-[0-9A-Z]{4}-/);
    }
  });

  it("each player only ever received its own knowledge layer, and nobody else's plans or scores", () => {
    for (const bot of result.bots) {
      expect(bot.states.length).toBeGreaterThan(10);
      for (const s of bot.states) {
        if (s.map.layer) expect(s.map.layer.k).toBe(s.me.layer);
        // the weather forecast is knowledge held with the ground-types layer
        if (s.map.weather) expect(s.me.layer).toBe("Ka");
        const json = JSON.stringify({ ...s, skin: null }); // the skin names every layer: leave it out
        expect(json).not.toContain("wellSites"); // board files never leave the server
        if (s.map.layer?.layer !== "sites") expect(json).not.toContain('"sites":[');
        if (s.map.layer?.layer !== "yield") expect(json).not.toContain('"yields":{');
        for (const o of s.others) expect(Object.keys(o)).not.toContain("plan");
        if (s.summary) for (const u of s.summary.uses) if (!u.mine && !u.advised) expect(u.effect).toBeNull();
      }
      // participant code only revealed once the game is over
      for (const s of bot.states) {
        if (s.phase !== "game_complete") expect(s.me.participantCode).toBeNull();
      }
      expect(bot.states.at(-1)!.me.participantCode).toMatch(/^WK-/);
    }
  });

  it("stores telemetry under the right seat and code", () => {
    const tel = srv.ctx.store.listTelemetry(result.sessionId);
    expect(tel.length).toBeGreaterThan(100);
    const state = srv.ctx.hub.session!.state;
    for (const t of tel) expect(t.participantCode).toBe(state.seats[t.seat]!.participantCode);
    expect(new Set(tel.map((t) => t.type))).toEqual(
      new Set(["state_received", "region_hover", "tool_select", "action_draft"]),
    );
  });

  it("rejects and logs intents after the game ended", async () => {
    const bot = result.bots[0]!;
    const ack = await bot.emit("intent", { clientSeq: 10_000, kind: "lock", clientTs: Date.now() });
    expect(ack).toMatchObject({ ok: false, reason: "round_not_active" });
    const last = srv.ctx.store.listEvents(result.sessionId).at(-1)!;
    expect(last).toMatchObject({ type: "IntentRejected", seat: bot.seat, clientSeq: 10_000 });
  });

  it("writes no client IP addresses, user agents or query strings to the server log", async () => {
    await fetch(`${srv.url}/api/health?secret=querystring-value`, { headers: { "user-agent": "UA-MARKER" } });
    await fetch(`${srv.url}/api/sessions`);
    // pino writes asynchronously: wait for both requests in the log
    const lines = await vi.waitFor(() => {
      const all = readFileSync(path.join(srv.runtime.dataDir, "logs", "server.log"), "utf8")
        .split("\n")
        .filter((l) => l && !l.includes("Server listening at")); // the server's own bind address
      expect(all.filter((l) => l.includes('"req"') && l.includes("/api/sessions")).length).toBeGreaterThan(0);
      expect(all.filter((l) => l.includes('"req"') && l.includes("/api/health")).length).toBeGreaterThan(0);
      return all;
    });
    const text = lines.join("\n");
    expect(text).not.toMatch(
      /127\.0\.0\.1|::1|remoteAddress|remotePort|hostname|UA-MARKER|querystring-value/i,
    );
  });
});

describe("robustness", () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await startTestServer();
  });
  afterAll(async () => {
    await srv.close();
    cleanup(srv.dir);
  });

  it("deduplicates resent intents, auto-pauses on disconnect and keeps the seat on reconnect", async () => {
    // a separated round: it opens in Part A, where proposals are made
    const { fac, bots, sessionId, stop } = await setupSession(srv.url, SEPARATED_FIRST, 4, {
      autoPlay: false,
    });
    await fac.cmd("round:start");
    const b = bots[1]!;
    await b.waitFor((v) => v.phase === "round_active");
    const msg = {
      clientSeq: 1,
      kind: "propose" as const,
      use: proposal(b.states.at(-1)!),
      clientTs: Date.now(),
    };
    const a1 = await b.emit("intent", msg);
    const a2 = await b.emit("intent", msg);
    expect(a1).toMatchObject({ ok: true });
    expect(a2).toMatchObject({ ok: true, duplicate: true });
    expect(srv.ctx.store.listEvents(sessionId).filter((e) => e.type === "ProposalMade")).toHaveLength(1);

    // a server error before anything was logged: the resend is processed, not refused as a duplicate
    const busy = vi.spyOn(srv.ctx.store, "appendEvent").mockImplementationOnce(() => {
      throw new Error("SQLITE_BUSY");
    });
    const own = SAMPLE_USE[b.states.at(-1)!.me.power!];
    const msg2 = { clientSeq: 2, kind: "plan" as const, slot: 1, use: own, clientTs: Date.now() }; // (Part A: rejected)
    expect(await b.emit("intent", msg2)).toMatchObject({ ok: false, retry: true });
    busy.mockRestore();
    expect(await b.emit("intent", msg2)).not.toMatchObject({ reason: "duplicate" });
    expect(
      srv.ctx.store.listEvents(sessionId).filter((e) => e.clientSeq === 2 && e.seat === b.seat),
    ).toHaveLength(1);

    const seat = b.seat;
    b.socket.disconnect();
    await fac.waitForDashboard((d) => d.state!.paused && d.state!.pauseReason === "disconnect");
    b.socket.connect();
    await b.waitFor((v) => v.me.seat === seat && v.paused);
    expect(b.seat).toBe(seat);
    await fac.cmd("game:resume");
    await b.waitFor((v) => !v.paused);
    const types = srv.ctx.store.listEvents(sessionId).map((e) => e.type);
    expect(types).toContain("PlayerDisconnected");
    expect(types.filter((t) => t === "PlayerConnected").length).toBe(5);
    expect(srv.ctx.hub.session!.state.seats[seat!]!.reconnects).toBe(1);

    // the facilitator withdraws the proposal: the seat has to propose again, and it leaves the map
    const seq = (a1 as { seq: number }).seq;
    await fac.cmd("action:revoke", { seq, reason: "test" });
    const v = await b.waitFor((x) => x.me.quota.propose.used === 0);
    expect(v.proposals.find((p) => p.seq === seq)).toBeUndefined();
    stop();
  });

  it("resumes from the event log after a restart; a resend gets the original answer (ack cache rebuilt)", async () => {
    // a server of its own: it is restarted on the same data folder
    const own = await startTestServer();
    let srv2: TestServer | null = null;
    try {
      const { fac, bots, sessionId, stop } = await setupSession(own.url, SEPARATED_FIRST, 4, {
        autoPlay: false,
      });
      await fac.cmd("round:start");
      const b = bots[2]!;
      await b.waitFor((v) => v.phase === "round_active");
      const ok = {
        clientSeq: 1,
        kind: "propose" as const,
        use: proposal(b.states.at(-1)!),
        clientTs: Date.now(),
      };
      const bad = {
        clientSeq: 2,
        kind: "propose" as const,
        use: { power: "well" as const, cell: "Z9" },
        clientTs: Date.now(),
      };
      const first = await b.emit("intent", ok);
      const rejected = await b.emit("intent", bad);
      expect(first).toMatchObject({ ok: true });
      expect(rejected).toMatchObject({ ok: false, reason: "unknown_region" });
      const { seat, seatToken } = b;
      const codes = Object.values(own.ctx.hub.session!.state.seats).map((s) => s.participantCode);
      stop();

      // restart: the session is rebuilt from its log; the browser comes back with its seat token
      await own.close();
      srv2 = await startTestServer({}, own.dir);
      expect(srv2.ctx.hub.session?.sessionId).toBe(sessionId);
      const st = srv2.ctx.hub.session!.state;
      expect(st.phase).toBe("round_active");
      expect(Object.values(st.seats).map((s) => s.participantCode)).toEqual(codes);
      const back = new Bot({ url: srv2.url, autoPlay: false, seatToken, terminalKey: b.terminalKey });
      await vi.waitFor(() => expect(back.seat).toBe(seat), { timeout: 5000 });
      expect(await back.emit("intent", ok)).toEqual({ ...first, duplicate: true });
      expect(await back.emit("intent", bad)).toEqual({ ...rejected, duplicate: true });
      const events = srv2.ctx.store.listEvents(sessionId);
      expect(events.filter((e) => e.type === "ProposalMade")).toHaveLength(1);
      expect(events.filter((e) => e.type === "IntentRejected")).toHaveLength(1);
      back.stop();
    } finally {
      await srv2?.close();
      cleanup(own.dir);
    }
  });

  it("keeps seats across a session switch and an erasure reload: browsers re-claim them with their token", async () => {
    const { fac, bots, sessionId, stop } = await setupSession(srv.url, {}, 4, { autoPlay: false });
    const tokens = bots.map((b) => b.seatToken);
    expect(tokens.every((t) => typeof t === "string")).toBe(true);

    // another session is created (the first is detached): the browsers lose the seat, not the token
    await fac.cmd("session:create", { scenarioId: "let-in", config: { seatCount: 4 }, notes: "other" });
    await vi.waitFor(() => expect(bots.map((b) => b.seat)).toEqual([null, null, null, null]));
    expect(bots.map((b) => b.seatToken)).toEqual(tokens);

    // switching back: `rehello` re-claims every seat
    await fac.cmd("session:resume", { sessionId });
    await vi.waitFor(() => expect(bots.map((b) => b.seat)).toEqual([1, 2, 3, 4]), { timeout: 5000 });

    // an erasure reloads the attached session the same way (gdprRoutes → reloadActiveSession)
    srv.ctx.hub.reloadActiveSession();
    await vi.waitFor(() => expect(bots.map((b) => b.seat)).toEqual([1, 2, 3, 4]), { timeout: 5000 });
    expect(bots.map((b) => b.seatToken)).toEqual(tokens);
    await fac.cmd("round:start");
    await Promise.all(bots.map((b) => b.waitFor((v) => v.phase === "round_active")));
    stop();
  });

  it("refuses a request from a socket that holds no seat as transient (retry), so it is sent again", async () => {
    const { stop } = await setupSession(srv.url, {}, 4, { autoPlay: false });
    const stranger = new Bot({ url: srv.url, autoPlay: false });
    await stranger.waitForTerminal();
    const ack = await stranger.emit("intent", { clientSeq: 1, kind: "lock", clientTs: 0 });
    expect(ack).toEqual({ ok: false, error: "Not seated", retry: true });
    stranger.stop();
    stop();
  });
});

describe("powers and layers", () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await startTestServer();
  });
  afterAll(async () => {
    await srv.close();
    cleanup(srv.dir);
  });

  it("gives every seat a power for the session; its layer follows from the first stage's pairing", async () => {
    const fac = new FacilitatorClient(srv.url);
    await fac.connected();
    await fac.cmd("session:create", {
      scenarioId: "let-in",
      config: { game: { practice: false, order: "separated-first", separatedPairing: 6 } },
      notes: "",
    });
    const bots = Array.from({ length: 4 }, () => new Bot({ url: srv.url, autoPlay: false }));
    const terminals = await Promise.all(bots.map((b) => b.waitForTerminal()));
    for (let i = 0; i < 4; i++) await fac.cmd("seat:bind", { terminal: terminals[i]!, seat: i + 1 });
    const seats = () => Object.values(srv.ctx.hub.session!.state.seats).map((s) => `${s.k}${s.p}`);

    await fac.cmd("labels:set", {
      assignments: [1, 2, 3, 4].map((seat) => ({ seat, p: (["Pd", "Pc", "Pb", "Pa"] as const)[seat - 1]! })),
    });
    // Setup 1 is separated with D6 (Ka–Pd Kb–Pc Kc–Pa Kd–Pb): the seat holding Pd sees Ka, …
    expect(seats()).toEqual(["KaPd", "KbPc", "KdPb", "KcPa"]);
    expect(srv.ctx.hub.session!.state.labelPairing).toEqual({ mode: "dissociated", id: 6 });

    await fac.cmd("labels:randomise", { shufflePowers: true });
    const st = srv.ctx.hub.session!.state;
    expect(new Set(Object.values(st.seats).map((s) => s.p)).size).toBe(4);
    for (const s of Object.values(st.seats)) expect(s.k!.slice(1)).not.toBe(s.p!.slice(1)); // never the same letter

    await expect(
      fac.cmd("labels:set", { assignments: [1, 2, 3, 4].map((seat) => ({ seat, p: "Pa" as const })) }),
    ).rejects.toThrow(/one seat only/);
    const last = srv.ctx.store
      .listEvents(srv.ctx.hub.session!.sessionId)
      .filter((e) => e.type === "LabelsAssigned")
      .at(-1)!;
    expect(last.payload).toMatchObject({ method: "random", pairing: { mode: "dissociated", id: 6 } });
    for (const b of bots) b.stop();
    fac.close();
  });
});
