import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { EXPORT_FILES, expandColumns } from "@wkwa/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { backupDatabase, openDatabase, rekeyDatabase, WrongPassphraseError } from "../src/db/database";
import { PersonalDataMap } from "../src/db/personalData";
import { Store } from "../src/db/store";
import { exportSession, readManifest } from "../src/gdpr/exporter";
import { REPO_ROOT } from "../src/runtime";
import {
  cleanup,
  PASSPHRASE,
  playToEnd,
  readCsv,
  setupSession,
  startTestServer,
  type TestServer,
} from "./harness";

function readAll(dir: string): string {
  return readdirSync(dir)
    .map((f) => readFileSync(path.join(dir, f), "utf8"))
    .join("\n");
}

describe("GDPR tooling", () => {
  let srv: TestServer;
  let sessionId: string;
  let codes: string[];

  beforeAll(async () => {
    srv = await startTestServer();
    const r = await setupSession(
      srv.url,
      {
        game: { practice: false, roundsPerCondition: 1 },
        defaultRound: { quota: { propose: 2, decide: 2 } },
      },
      4,
      { minDelayMs: 5, maxDelayMs: 15 },
    );
    sessionId = r.sessionId;
    await playToEnd(r.fac);
    for (const b of r.bots) await b.flushTelemetry();
    codes = Object.values(srv.ctx.hub.session!.state.seats).map((s) => s.participantCode!);
    r.stop();
  }, 60_000);

  afterAll(async () => {
    await srv?.close();
    cleanup(srv.dir);
  });

  it("encrypts the database at rest (no plaintext codes, wrong passphrase refused)", () => {
    srv.ctx.db.pragma("wal_checkpoint(TRUNCATE)");
    const file = path.join(srv.runtime.dataDir, "wkwa.db");
    const raw = readFileSync(file);
    expect(raw.subarray(0, 15).toString()).not.toBe("SQLite format 3");
    for (const c of codes) expect(raw.includes(Buffer.from(c))).toBe(false);
    expect(raw.includes(Buffer.from("ProposalMade"))).toBe(false);
    expect(() => openDatabase(file, "wrong passphrase!!")).toThrow(WrongPassphraseError);
  });

  it("a failed export leaves no folder behind", () => {
    const sessionDir = path.join(srv.runtime.exportsDir, sessionId);
    const folders = () => (existsSync(sessionDir) ? readdirSync(sessionDir).sort() : []);
    const before = folders();
    const registered = srv.ctx.store.listExports().length;
    // the files are written, then the last step fails (e.g. the disk is full)
    const store = Object.create(srv.ctx.store, {
      registerExport: {
        value: () => {
          throw new Error("disk full");
        },
      },
    });
    expect(() =>
      exportSession({ store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir }, sessionId),
    ).toThrow("disk full");
    expect(folders()).toEqual(before);
    expect(srv.ctx.store.listExports()).toHaveLength(registered);
  });

  it("writes a standard export that matches the documented columns exactly", () => {
    const r = exportSession(
      { store: srv.ctx.store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir },
      sessionId,
    );
    const files = readdirSync(r.dir).sort();
    expect(files).toEqual(EXPORT_FILES.map((f) => f.file).sort());
    // this session recorded no audio: the audio files are there, header only
    for (const f of ["audio_tracks.csv", "speech_segments.csv"])
      expect(readFileSync(path.join(r.dir, f), "utf8").trimEnd().split("\n")).toHaveLength(1);
    for (const def of EXPORT_FILES.filter((f) => f.format === "csv")) {
      const text = readFileSync(path.join(r.dir, def.file), "utf8");
      const header = text.split("\n")[0]!.split(",");
      const expected = expandColumns(def).map((c) => c.name);
      expect(header.slice(0, expected.length)).toEqual(expected);
      if (!def.dynamicColumns) expect(header).toEqual(expected);
    }
    const actions = readCsv(r.dir, "actions.csv");
    const decisions = actions.filter((a) => a.kind === "decide");
    expect(decisions).toHaveLength(16); // 2 rounds × 4 seats × 2 uses
    // the aligned round has no proposals; in the separated one every seat proposes once (Part A)
    const proposals = actions.filter((a) => a.kind === "propose");
    expect(proposals.map((a) => a.round)).toEqual(["2", "2", "2", "2"]);
    expect(proposals.every((a) => a.revoked === "0" && a.revoke_kind === "" && a.quota_limit === "1")).toBe(
      true,
    );
    expect(actions.every((a) => /^K[a-d]$/.test(a.k_label!) && /^P[a-d]$/.test(a.p_label!))).toBe(true);
    expect(actions.map((a) => a.stage)).toEqual(
      actions.map((a) => (Number(a.round) === 1 ? "setup1" : "setup2")),
    );
    expect(new Set(actions.map((a) => a.condition))).toEqual(new Set(["aligned", "separated"]));
    for (const d of decisions) {
      expect(d.power).toBe(d.p_label);
      expect(d.for_seat).toBe(d.seat);
      expect(d.effect).not.toBe("");
      expect(Number(d.health_after)).toBeGreaterThanOrEqual(0);
      expect(d.locked_by).toBe("player");
    }
    expect(actions.filter((a) => a.reaction_ms !== "").length).toBeGreaterThan(10);
    // reaction_ms: the action's server time minus the seat's last state ack (client time) at or before it
    const bySeq = new Map(srv.ctx.store.listEvents(sessionId).map((e) => [e.seq, e]));
    const acks = srv.ctx.store.listTelemetry(sessionId).filter((t) => t.type === "state_received");
    for (const a of actions) {
      const e = bySeq.get(Number(a.seq))!;
      const before = acks.filter((t) => t.seat === e.seat && t.clientTs <= e.serverTs).map((t) => t.clientTs);
      expect(a.reaction_ms).toBe(before.length ? String(Math.round(e.serverTs - Math.max(...before))) : "");
    }
    expect(actions.filter((a) => a.ms_since_prev_own_action === "").length).toBe(8); // first action per seat per round

    // the per-round snapshots (R3): two stages of one round each
    const stages = readCsv(r.dir, "stages.csv");
    expect(stages.map((x) => [x.stage, x.condition, x.board, x.rounds_resolved])).toEqual([
      ["setup1", "aligned", "a", "1"],
      ["setup2", "separated", "b", "1"],
    ]);
    expect(
      stages.every((x) => x.collapsed === (Number(x.health_end) < Number(x.collapse_line) ? "1" : "0")),
    ).toBe(true);
    const rounds = readCsv(r.dir, "rounds.csv");
    expect(rounds).toHaveLength(2);
    // one round per setup: each is its setup's last round, so no weather acts (AR-59)
    expect(rounds.every((x) => x.wetter === "" && x.uses === "8")).toBe(true);
    // Part B: the aligned round opened in it; the separated one moved to it once every seat had proposed
    expect(rounds[0]).toMatchObject({ opened_in: "act", propose_ms: "0", part_b_by: "" });
    expect(rounds[1]).toMatchObject({ opened_in: "propose", part_b_by: "all_proposed" });
    expect(Number(rounds[1]!.propose_ms)).toBeGreaterThan(0);
    const roundStarts = srv.ctx.store.listEvents(sessionId).filter((e) => e.type === "RoundStarted");
    expect(Number(rounds[0]!.part_b_ts)).toBe(roundStarts[0]!.serverTs);
    expect(Number(rounds[1]!.part_b_ts)).toBeGreaterThan(roundStarts[1]!.serverTs);
    const scores = readCsv(r.dir, "scores.csv");
    expect(scores).toHaveLength(8); // 4 seats × 2 rounds
    expect(scores.every((x) => x.final === "1" && x.points === x.total)).toBe(true);
    const cells = readCsv(r.dir, "cells.csv");
    expect(cells).toHaveLength(2 * 2 * 36); // 2 stages × (start + after its round) × 36 cells
    expect(new Set(cells.map((c) => c.ground))).toEqual(new Set(["peat", "clay", "sand"]));
    const boards = JSON.parse(readFileSync(path.join(r.dir, "boards.json"), "utf8"));
    expect(Object.keys(boards.files)).toEqual(["practice", "a", "b"]);
    expect(boards.stages).toEqual({ setup1: "a", setup2: "b" });

    const events = readCsv(r.dir, "events.csv");
    for (const e of events.filter((x) => x.type === "DemographicsSubmitted")) {
      expect(JSON.parse(e.payload_json!)).toEqual({ redacted: true });
    }
    const demo = readCsv(r.dir, "demographics.csv");
    expect(demo).toHaveLength(4);
    expect(Object.keys(demo[0]!)).toContain("q_age_bracket");
    const consent = readCsv(r.dir, "consent.csv");
    expect(consent.every((c) => c.consented === "1" && c.answer_data_collection === "1")).toBe(true);

    const manifest = readManifest(r.dir);
    expect(manifest.codeHashes).toHaveLength(4);
    for (const f of manifest.files) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(readFileSync(path.join(r.dir, "codebook.md"), "utf8")).toContain("actions.csv");
  });

  it("writes an anonymised export without any participant code", () => {
    const r = exportSession(
      { store: srv.ctx.store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir },
      sessionId,
      "anonymised",
    );
    expect(path.basename(r.dir)).toMatch(/^anon-E-/);
    const all = readAll(r.dir);
    expect(all).not.toMatch(/WK-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]/);
    const players = readCsv(r.dir, "players.csv");
    const ids = players.map((p) => p.participant_code!);
    expect(ids.every((id) => /^A-[0-9A-Z]{6}$/.test(id))).toBe(true);
    // ids are consistent across files of the same export
    const actions = readCsv(r.dir, "actions.csv");
    expect(new Set(actions.map((a) => a.participant_code))).toEqual(new Set(ids));
    expect(readManifest(r.dir).codeHashes).toEqual([]);
  });

  it("produces a key sheet in the app font and one takedown-card PDF per seat", async () => {
    const sheet = (await srv.api("GET", `/api/sessions/${sessionId}/print/keysheet`)).text;
    for (const c of codes) expect(sheet).toContain(c);
    expect(sheet).toContain("CONFIDENTIAL");
    expect(sheet).toContain('font-family: "Allo"');
    expect(sheet).toContain("data:font/ttf;base64,"); // font embedded: works offline and from a blob: URL

    const list = (await srv.api("GET", `/api/sessions/${sessionId}/cards`)).json;
    expect(list.seats).toEqual([1, 2, 3, 4]);
    for (const seat of list.seats) {
      const res = await fetch(`${srv.url}/api/sessions/${sessionId}/cards/${seat}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("application/pdf");
      expect(res.headers.get("content-disposition")).toContain(`seat${seat}.pdf`);
      const pdf = Buffer.from(await res.arrayBuffer());
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pdf.includes(Buffer.from("Allo-SemiBold"))).toBe(true); // the app font is embedded
    }
    expect((await srv.api("GET", `/api/sessions/${sessionId}/cards/9`)).status).toBe(404);
  });

  it("erases a participant over REST after the typed confirmation (as typed), and records it", async () => {
    const code = codes[0]!;
    const sloppy = code.toLowerCase().replace(/-/g, " ");
    const before = new PersonalDataMap(srv.ctx.store).lookup(sloppy);
    expect(before.occurrences[0]!.events).toBeGreaterThan(5);
    expect(before.occurrences[0]!.telemetry).toBeGreaterThan(0);
    expect(before.exports.length).toBe(2); // standard + anonymised from the tests above
    const lastSeqBefore = srv.ctx.store.listEvents(sessionId).at(-1)!.seq;

    const url = `/api/participants/${code}/erase`;
    expect((await srv.api("POST", url, { confirm: codes[1] })).status).toBe(400); // another code
    const res = await srv.api("POST", url, { confirm: sloppy, note: "test request" });
    expect(res.status).toBe(200);
    expect(res.json.erased).toBe(true);
    expect(res.json.exports).toHaveLength(2);

    const events = srv.ctx.store.listEvents(sessionId);
    const marker = events.at(-1)!;
    expect(marker).toMatchObject({
      type: "ParticipantWithdrawn",
      participantCode: null,
      payload: { by: "erasure" },
    });
    expect(marker.seq).toBeGreaterThan(lastSeqBefore); // seq numbers are never reused
    expect(JSON.stringify(events)).not.toContain(code);
    expect(new PersonalDataMap(srv.ctx.store).erasures()).toMatchObject([{ note: "test request" }]);

    // the reloaded session shows the seat as withdrawn, the other three untouched
    const st = srv.ctx.hub.session!.state;
    const seat = before.occurrences[0]!.seat!;
    expect(st.seats[seat]!.withdrawn).toBe(true);
    expect(st.seats[seat]!.participantCode).toBeNull();
    expect(Object.values(st.seats).filter((s) => s.participantCode).length).toBe(3);

    // a fresh export no longer contains the participant
    const r = exportSession(
      { store: srv.ctx.store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir },
      sessionId,
    );
    expect(readAll(r.dir)).not.toContain(code);
    const players = readCsv(r.dir, "players.csv");
    expect(players.find((p) => p.seat === String(seat))).toMatchObject({
      participant_code: "",
      withdrawn: "1",
    });
  });

  it("an erasure whose session reload fails still answers with its result and detaches the session", async () => {
    const code = codes[1]!;
    expect(srv.ctx.hub.session?.sessionId).toBe(sessionId);
    // e.g. config/consent.json was edited into an invalid file since the session was loaded
    const broken = vi.spyOn(srv.ctx.hub as unknown as { sessionDeps(): never }, "sessionDeps");
    broken.mockImplementation(() => {
      throw new Error("invalid consent.json");
    });
    try {
      const res = await fetch(`${srv.url}/api/participants/${code}/erase`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: code }),
      });
      expect(res.status).toBe(200);
      expect(((await res.json()) as { erased: boolean }).erased).toBe(true);
    } finally {
      broken.mockRestore();
    }
    // the old manager, which still held the erased code, is gone
    expect(srv.ctx.hub.session).toBeNull();
    expect(new PersonalDataMap(srv.ctx.store).lookup(code).occurrences).toHaveLength(0);
  });

  it("writes encrypted backups and supports changing the passphrase", async () => {
    const out = path.join(srv.dir, "backup", "wkwa-backup.db");
    await backupDatabase(srv.ctx.db, out);
    const raw = readFileSync(out);
    expect(raw.subarray(0, 15).toString()).not.toBe("SQLite format 3");
    for (const c of codes.slice(1)) expect(raw.includes(Buffer.from(c))).toBe(false);
    expect(() => openDatabase(out, "not the passphrase")).toThrow(WrongPassphraseError);
    const copy = openDatabase(out, PASSPHRASE);
    expect(new Store(copy).listSessions()).toHaveLength(1);
    rekeyDatabase(copy, "a brand new passphrase");
    copy.close();
    expect(() => openDatabase(out, PASSPHRASE)).toThrow(WrongPassphraseError);
    const reopened = openDatabase(out, "a brand new passphrase");
    expect(new Store(reopened).listEvents(sessionId).length).toBeGreaterThan(10);
    reopened.close();
  });
});

describe("public repository safety", () => {
  it("git-ignores every location research data can end up in", () => {
    if (!existsSync(path.join(REPO_ROOT, ".git"))) return;
    const paths = [
      "data/wkwa.db",
      "data/logs/server.log",
      "exports/S-20261116-AAAA/E-1/actions.csv",
      "backup.db",
      "wkwa.db-wal",
      "some/where/players.csv",
      ".env",
      // audio: encrypted recordings, backup copies of the audio folder, decrypted or exported sound
      "data/audio/S-20261116-AAAA/0123456789abcdef0123456789abcdef.wka",
      "backups/wkwa.db.audio/S-20261116-AAAA/0123456789abcdef0123456789abcdef.wka",
      "seat1.wav",
      "some/where/recording.webm",
      "clip.ogg",
      "clip.opus",
      "clip.flac",
    ];
    const out = execFileSync("git", ["check-ignore", ...paths], { cwd: REPO_ROOT })
      .toString()
      .trim()
      .split("\n");
    expect(out.sort()).toEqual([...paths].sort());
  });
});

describe("deleting a whole session", () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await startTestServer();
  });
  afterAll(async () => {
    await srv.close();
    cleanup(srv.dir);
  });

  it("requires the typed session id, refuses a running session, then removes everything", async () => {
    const r = await setupSession(
      srv.url,
      {
        game: { practice: false, roundsPerCondition: 1 },
        defaultRound: { quota: { propose: 1, decide: 1 } },
      },
      4,
      { minDelayMs: 5, maxDelayMs: 15 },
    );
    const id = r.sessionId;
    const post = (body: unknown) => srv.api("POST", `/api/sessions/${id}/delete`, body);
    expect((await post({ confirm: "S-WRONG" })).status).toBe(400);
    expect((await post({ confirm: id })).status).toBe(409); // still running
    await playToEnd(r.fac);
    for (const b of r.bots) await b.flushTelemetry();
    exportSession(
      { store: srv.ctx.store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir },
      id,
    );
    const exportDir = path.join(srv.runtime.exportsDir, id);
    expect(existsSync(exportDir)).toBe(true);

    const res = await post({ confirm: id, deleteExports: true });
    expect(res.status).toBe(200);
    const body = res.json;
    expect(body.rows.events).toBeGreaterThan(20);
    expect(body.rows.telemetry).toBeGreaterThan(0);
    expect(body.exportsDeleted).toBe(true);
    expect(existsSync(exportDir)).toBe(false);

    const db = srv.ctx.db;
    for (const t of ["events", "telemetry", "exports"]) {
      expect(db.prepare(`SELECT count(*) AS n FROM ${t} WHERE session_id = ?`).get(id)).toEqual({ n: 0 });
    }
    expect(srv.ctx.store.getSession(id)).toBeUndefined();
    expect(srv.ctx.hub.session).toBeNull(); // detached
    expect((await srv.api("GET", "/api/session-deletions")).json).toMatchObject([
      { sessionId: id, participants: 4 },
    ]);
    r.stop();
  });
});

describe("export of a session with a practice before each setup", () => {
  let srv: TestServer;
  let dir: string;

  beforeAll(async () => {
    srv = await startTestServer();
    const r = await setupSession(
      srv.url,
      { game: { practice: true, roundsPerCondition: 1, order: "separated-first", separatedPairing: 1 } },
      4,
      { minDelayMs: 5, maxDelayMs: 15 },
    );
    await playToEnd(r.fac);
    for (const b of r.bots) await b.flushTelemetry();
    dir = exportSession(
      { store: srv.ctx.store, scenarios: srv.ctx.scenarios, exportsDir: srv.runtime.exportsDir },
      r.sessionId,
    ).dir;
    r.stop();
  }, 60_000);

  afterAll(async () => {
    await srv?.close();
    cleanup(srv.dir);
  });

  it("records each practice with its own stage id and the condition of the setup it precedes", () => {
    const stages = readCsv(dir, "stages.csv");
    expect(stages.map((x) => [x.stage, x.condition, x.board, x.position, x.pairing])).toEqual([
      ["practice", "separated", "practice", "0", "D1"],
      ["setup1", "separated", "a", "1", "D1"],
      ["practice2", "aligned", "practice", "2", "aligned"],
      ["setup2", "aligned", "b", "3", "aligned"],
    ]);
    // the collapse line is only checked at the end of a setup
    expect(stages.map((x) => x.collapsed === "")).toEqual([true, false, true, false]);
    const players = readCsv(dir, "players.csv");
    for (const p of players) {
      expect(p.k_practice).toBe(p.k_setup1);
      expect(p.k_practice2).toBe(p.k_setup2);
      expect(p.k_setup1).not.toBe(p.k_setup2);
    }
    expect(readCsv(dir, "rounds.csv").map((x) => x.stage)).toEqual([
      "practice",
      "setup1",
      "practice2",
      "setup2",
    ]);
  });
});
