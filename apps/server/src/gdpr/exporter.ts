import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  applyEvent,
  blockOf,
  describeUse,
  EXPORT_FILES,
  type ExportColumn,
  type ExportKind,
  effectOf,
  expandColumns,
  exportFile,
  fakeSeats,
  generateAnonymousId,
  initialState,
  isEvent,
  optionOfUse,
  type PayloadOf,
  pairingName,
  pairingText,
  parseSessionConfig,
  provinceOf,
  randomCrockford,
  reduceEvents,
  renderCodebook,
  rulesFor,
  type SessionExportResult,
  STAGES,
  type StageId,
  type StoredTelemetry,
  startMap,
  type Use,
} from "@wkwa/shared";
import { speechSegmentsOf, trackViews } from "../audio/records";
import { type ScenarioLibrary, sha256 } from "../content";
import type { Store } from "../db/store";
import { nowTs, wall } from "../runtime";

/* ─────────────────────────── CSV ─────────────────────────── */

function csvValue(v: unknown, col: ExportColumn): string {
  if (v === null || v === undefined) return "";
  let s: string;
  if (col.type === "bool01") s = v ? "1" : "0";
  else if (col.type === "seat-list") s = Array.isArray(v) ? v.join(" ") : String(v);
  else if (col.type === "json") s = typeof v === "string" ? v : JSON.stringify(v);
  else if (typeof v === "number") s = Number.isFinite(v) ? String(v) : "";
  else s = String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(columns: ExportColumn[], rows: Array<Record<string, unknown>>): string {
  const head = columns.map((c) => c.name).join(",");
  const body = rows.map((r) => columns.map((c) => csvValue(r[c.name], c)).join(","));
  return `${[head, ...body].join("\n")}\n`;
}

/* ─────────────────────────── Export ─────────────────────────── */

/** An export's id, e.g. E-20261120-143005-7K2Q (audio exports use the prefix AU). */
export function exportId(now: number, prefix = "E"): string {
  const d = new Date(now).toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  return `${prefix}-${d}-${randomCrockford(4)}`;
}

/**
 * Write a complete export of one session following EXPORT_FILES
 * (packages/shared/src/exportColumns.ts) exactly. Anonymised exports replace
 * every participant code with a random A-XXXXXX id; the mapping only lives
 * in memory during this function and is never written anywhere.
 */
export function exportSession(
  deps: ExportDeps,
  sessionId: string,
  kind: ExportKind = "standard",
): SessionExportResult {
  const now = nowTs();
  const id = exportId(now);
  const dir = path.join(deps.exportsDir, sessionId, kind === "anonymised" ? `anon-${id}` : id);
  try {
    return writeExport(deps, sessionId, kind, now, id, dir);
  } catch (e) {
    // a half-written folder holds participant codes, and no register entry points to it
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}

type ExportDeps = { store: Store; scenarios: ScenarioLibrary; exportsDir: string };

function writeExport(
  deps: ExportDeps,
  sessionId: string,
  kind: ExportKind,
  now: number,
  id: string,
  dir: string,
): SessionExportResult {
  const { store } = deps;
  const row = store.requireSession(sessionId);
  const events = store.listEvents(sessionId);
  const telemetry = store.listTelemetry(sessionId);
  const final = reduceEvents(events);
  mkdirSync(dir, { recursive: true });

  // stage and condition of a round (the session's stages as they were played)
  const stageOf = (round: number | null | undefined) =>
    round ? (final.stages.find((st) => round >= st.firstRound && round <= st.lastRound) ?? null) : null;
  const stageCols = (round: number | null | undefined) => {
    const st = stageOf(round);
    return { stage: st?.stage ?? null, condition: st?.condition ?? null };
  };
  const resolutionOf = (round: number) => final.resolutions.find((r) => r.round === round) ?? null;

  // participant id mapping (identity for standard exports)
  const codes = new Set<string>();
  for (const e of events) if (e.participantCode) codes.add(e.participantCode);
  for (const t of telemetry) codes.add(t.participantCode);
  // audio metadata carries the code too (a participant can have audio rows and few events)
  const tracks = trackViews(store, sessionId).sort(
    (a, b) => a.row.seat - b.row.seat || a.row.startedServerTs - b.row.startedServerTs,
  );
  const speech = speechSegmentsOf(store, sessionId);
  for (const t of tracks) codes.add(t.row.participantCode);
  for (const s of speech) if (s.participantCode) codes.add(s.participantCode);
  const anon = new Map<string, string>();
  if (kind === "anonymised") {
    const used = new Set<string>();
    for (const c of codes) {
      let a = generateAnonymousId();
      while (used.has(a)) a = generateAnonymousId();
      used.add(a);
      anon.set(c, a);
    }
  }
  const pid = (code: string | null | undefined) =>
    code ? (kind === "anonymised" ? (anon.get(code) ?? null) : code) : null;

  const written: SessionExportResult["files"] = [];
  const write = (name: string, content: string, rows: number) => {
    writeFileSync(path.join(dir, name), content);
    written.push({ name, rows, sha256: sha256(content) });
  };
  const csv = (name: string, rows: Array<Record<string, unknown>>, ids = {}) =>
    write(name, toCsv(expandColumns(exportFile(name), ids), rows), rows.length);

  /* players.csv */
  const lastConsent = new Map<number, PayloadOf<"ConsentRecorded">>();
  for (const e of events) if (e.type === "ConsentRecorded" && e.seat) lastConsent.set(e.seat, e.payload);
  const layerIn = new Map<string, string>(); // `${seat}:${stage}` → K
  for (const e of events)
    if (e.type === "LabelsAssigned" && e.payload.stage)
      for (const a of e.payload.assignments) layerIn.set(`${a.seat}:${e.payload.stage}`, a.k);
  const players = Object.values(final.seats)
    .filter((s) => s.bound || s.withdrawn)
    .map((s) => ({
      session_id: sessionId,
      seat: s.seat,
      participant_code: pid(s.participantCode),
      terminal: s.terminal,
      p_label: s.p,
      k_label: s.k,
      view: s.view,
      k_practice: layerIn.get(`${s.seat}:practice`) ?? null,
      k_setup1: layerIn.get(`${s.seat}:setup1`) ?? null,
      k_practice2: layerIn.get(`${s.seat}:practice2`) ?? null,
      k_setup2: layerIn.get(`${s.seat}:setup2`) ?? null,
      consent_status: s.consent,
      consent_version: lastConsent.get(s.seat)?.formVersion ?? null,
      demographics_submitted: s.demographics,
      briefing_acknowledged: s.briefing,
      withdrawn: s.withdrawn,
      reconnects: s.reconnects,
      rejections: s.rejections,
      pairing: final.labelPairing ? pairingName(final.labelPairing) : null,
      agent_policy: s.agent?.policy ?? null,
      fake_player: s.fake,
    }));
  csv("players.csv", players);

  /* actions.csv — walk the log so labels are taken as they were at action time */
  const acks = new Map<number, StoredTelemetry[]>();
  for (const t of telemetry) {
    if (t.type !== "state_received") continue;
    const list = acks.get(t.seat) ?? [];
    list.push(t);
    acks.set(t.seat, list);
  }
  for (const list of acks.values()) list.sort((a, b) => a.clientTs - b.clientTs);
  const lastAckBefore = (seat: number, ts: number): number | null =>
    acks.get(seat)?.findLast((t) => t.clientTs <= ts)?.clientTs ?? null;
  const revokedBy = new Map<number, number>();
  const revokeKind = new Map<number, "replaced" | "facilitator" | "unlock">();
  for (const e of events) {
    if (e.type === "ActionRevoked") {
      revokedBy.set(e.payload.targetSeq, e.seq);
      // older logs have no `by`: only the facilitator revoked proposals then
      revokeKind.set(e.payload.targetSeq, e.payload.by ?? "facilitator");
    }
    if (e.type === "SeatUnlocked")
      for (const seq of e.payload.revokedSeqs) {
        revokedBy.set(seq, e.seq);
        revokeKind.set(seq, "unlock");
      }
  }
  const skin = final.skin;
  const actions: Array<Record<string, unknown>> = [];
  const prevOwn = new Map<string, number>();
  const walk = initialState();
  for (const e of events) {
    let actionRow: Record<string, unknown> | null = null;
    if ((e.type === "ProposalMade" || e.type === "DecisionMade") && e.seat !== null) {
      const s = walk.seats[e.seat];
      const key = `${e.seat}:${e.round}`;
      const prev = prevOwn.get(key);
      const ack = lastAckBefore(e.seat, e.serverTs);
      const use = e.payload.use as Use;
      const decision = e.type === "DecisionMade";
      const res = resolutionOf(e.round);
      actionRow = {
        session_id: sessionId,
        seq: e.seq,
        ...stageCols(e.round),
        round: e.round,
        stage_round:
          res?.stageRound ?? (stageOf(e.round) ? e.round - stageOf(e.round)!.firstRound + 1 : null),
        seat: e.seat,
        participant_code: pid(e.participantCode),
        k_label: s?.k ?? null,
        p_label: s?.p ?? null,
        view: s?.view ?? null,
        kind: decision ? "decide" : "propose",
        power: decision ? (s?.p ?? null) : (e.payload as PayloadOf<"ProposalMade">).power,
        for_seat: decision ? e.seat : (e.payload as PayloadOf<"ProposalMade">).forSeat,
        region_id: e.payload.regionId,
        option: optionOfUse(use),
        region_name: skin ? describeUse(skin, use) : e.payload.regionId,
        use_json: use,
        slot: decision ? (e.payload as PayloadOf<"DecisionMade">).slot : null,
        server_ts: e.serverTs,
        server_wall: e.serverWall,
        client_ts: e.clientTs,
        client_seq: e.clientSeq,
        ms_since_round_start: e.payload.msSinceRoundStart,
        ms_since_prev_own_action: prev === undefined ? null : Math.round(e.serverTs - prev),
        reaction_ms: ack === null || e.clientTs === null ? null : Math.round(e.serverTs - ack),
        quota_used: e.payload.quotaUsed,
        quota_limit: e.payload.quotaLimit,
        prior_proposals: e.payload.priorProposals,
        locked_by: decision ? (e.payload as PayloadOf<"DecisionMade">).lockedBy : null,
        effect: decision && res && !revokedBy.has(e.seq) ? effectOf(res, { seq: e.seq, use }) : null,
        health_after: res ? Math.round(res.health * 10_000) / 10_000 : null,
        revoked: revokedBy.has(e.seq),
        revoked_by_seq: revokedBy.get(e.seq) ?? null,
        revoke_kind: revokeKind.get(e.seq) ?? null,
      };
      actions.push(actionRow);
      prevOwn.set(key, e.serverTs);
    }
    applyEvent(walk, e);
  }
  csv("actions.csv", actions);

  /* events.csv */
  csv(
    "events.csv",
    events.map((e) => ({
      session_id: sessionId,
      seq: e.seq,
      type: e.type,
      actor_kind: e.actorKind,
      seat: e.seat,
      participant_code: pid(e.participantCode),
      round: e.round,
      ...stageCols(e.round),
      server_ts: e.serverTs,
      server_wall: e.serverWall,
      client_ts: e.clientTs,
      client_seq: e.clientSeq,
      payload_json: e.type === "DemographicsSubmitted" ? { redacted: true } : e.payload,
    })),
  );

  /* telemetry.csv */
  csv(
    "telemetry.csv",
    telemetry.map((t) => ({
      id: t.id,
      session_id: sessionId,
      seat: t.seat,
      participant_code: pid(t.participantCode),
      round: t.round,
      ...stageCols(t.round),
      type: t.type,
      client_ts: t.clientTs,
      client_offset_ms: t.clientOffsetMs,
      server_ts: t.serverTs,
      server_wall: t.serverWall,
      payload_json: t.payload,
    })),
  );

  /* consent.csv / demographics.csv — dynamic columns from the answers actually given */
  const consentEvents = events.filter(isEvent("ConsentRecorded"));
  const consentItems = [...new Set(consentEvents.flatMap((e) => Object.keys(e.payload.answers)))];
  csv(
    "consent.csv",
    consentEvents.map((e) => ({
      session_id: sessionId,
      seq: e.seq,
      seat: e.seat,
      participant_code: pid(e.participantCode),
      form_version: e.payload.formVersion,
      text_sha256: e.payload.textSha256,
      consented: e.payload.consented,
      duration_ms: e.payload.durationMs,
      server_wall: e.serverWall,
      ...Object.fromEntries(consentItems.map((id) => [`answer_${id}`, e.payload.answers[id] ?? null])),
    })),
    { consentItems },
  );
  const demoEvents = events.filter(isEvent("DemographicsSubmitted"));
  const demographicQuestions = [...new Set(demoEvents.flatMap((e) => Object.keys(e.payload.answers)))];
  csv(
    "demographics.csv",
    demoEvents.map((e) => ({
      session_id: sessionId,
      seat: e.seat,
      participant_code: pid(e.participantCode),
      form_version: e.payload.formVersion,
      duration_ms: e.payload.durationMs,
      server_wall: e.serverWall,
      ...Object.fromEntries(demographicQuestions.map((id) => [`q_${id}`, e.payload.answers[id] ?? null])),
    })),
    { demographicQuestions },
  );

  /* audio_tracks.csv — the index only: no keys, no file names, no audio */
  const flag = (v: unknown) => (typeof v === "boolean" ? v : null);
  const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  csv(
    "audio_tracks.csv",
    tracks.map(({ row: t, summary }) => ({
      session_id: sessionId,
      seat: t.seat,
      participant_code: pid(t.participantCode),
      track_id: t.trackId,
      status: summary.status,
      start_reason: t.reason,
      stop_reason: t.stopReason,
      started_server_ts: t.startedServerTs,
      first_sample_ts: t.startedClientTs,
      closed_server_ts: t.closedServerTs,
      duration_ms: t.durationMs,
      samples: t.samples,
      chunks: t.chunks,
      dropped_chunks: t.droppedChunks,
      gaps: summary.gaps,
      sample_rate: t.sampleRate,
      capture_sample_rate: int(t.settings.sampleRate),
      echo_cancellation: flag(t.settings.echoCancellation),
      noise_suppression: flag(t.settings.noiseSuppression),
      auto_gain_control: flag(t.settings.autoGainControl),
      channel_count: int(t.settings.channelCount),
    })),
  );

  /* speech_segments.csv — who spoke when (timing only, never voice content) */
  csv(
    "speech_segments.csv",
    speech.map((g) => ({
      session_id: sessionId,
      seat: g.seat,
      participant_code: pid(g.participantCode),
      start_server_ts: g.startTs,
      end_server_ts: g.endTs,
      duration_ms: g.durationMs,
      round: g.round,
      ...stageCols(g.round),
      phase: g.phase,
      paused: g.paused,
      recording_paused: g.recordingPaused,
      mean_db: g.meanDb,
      confidence: g.confidence,
      overlap: g.overlap,
      overlap_ms: g.overlapMs,
      overlap_with: g.overlapWith,
      engine_version: g.engineVersion,
    })),
  );

  /* stages.csv */
  const stageRows = final.stages.map((st) => ({
    session_id: sessionId,
    stage: st.stage,
    condition: st.condition,
    position: STAGES.indexOf(st.stage),
    board: st.board,
    board_id: st.boardId,
    pairing: pairingName(st.pairing),
    first_round: st.firstRound,
    last_round: st.lastRound,
    rounds_resolved: final.resolutions.filter((r) => r.stage === st.stage).length,
    groundwater_end: st.result?.bars.groundwater ?? null,
    food_end: st.result?.bars.food ?? null,
    nature_end: st.result?.bars.nature ?? null,
    health_end: st.result?.health ?? null,
    collapse_line: st.result?.collapseLine ?? null,
    collapsed: st.result?.checked ? st.result.collapsed : null,
  }));
  csv("stages.csv", stageRows);

  /* rounds.csv */
  const conditionOf = (stage: StageId) => final.stages.find((st) => st.stage === stage)?.condition ?? null;
  const lineOf = (stage: StageId) =>
    final.stages.find((st) => st.stage === stage)?.result?.collapseLine ?? null;
  const rulesLine = rulesFor(final).numbers.collapseLine;
  // Part B of each round: when it began and how long Part A took (RoundPartChanged)
  const partChange = new Map<number, PayloadOf<"RoundPartChanged">>();
  for (const e of events) if (e.type === "RoundPartChanged") partChange.set(e.payload.round, e.payload);
  const partsOf = (round: number) => {
    const rec = final.rounds.find((x) => x.round === round);
    const change = partChange.get(round);
    const openedInAct = rec ? rec.openedIn === "act" : true;
    return {
      opened_in: rec?.openedIn ?? "act",
      part_b_ts: rec?.actStartedTs ?? null,
      propose_ms: openedInAct ? 0 : (change?.msSinceRoundStart ?? null),
      part_b_by: change?.reason ?? null,
    };
  };
  csv(
    "rounds.csv",
    final.resolutions.map((r) => ({
      session_id: sessionId,
      stage: r.stage,
      condition: conditionOf(r.stage),
      round: r.round,
      stage_round: r.stageRound,
      wetter: r.weather.wetter.join(" "),
      drier: r.weather.drier.join(" "),
      uses: final.actions.filter((a) => a.kind === "decide" && a.round === r.round && !a.revoked).length,
      ...partsOf(r.round),
      // rounds recorded before rule set 6 have no untended, protect or intensive records
      untended: (r.untended ?? []).join(" "),
      // rounds recorded before rule set 10 have no recharge
      recharged: (r.recharged ?? []).join(" "),
      losses: r.losses.join(" "),
      protected: (r.records.protect ?? []).map((x) => x.block).join(" "),
      intensive: (r.records.intensive ?? []).map((x) => x.block).join(" "),
      groundwater: r.bars.groundwater,
      food: r.bars.food,
      nature: r.bars.nature,
      health: r.health,
      below_line: r.health < (lineOf(r.stage) ?? rulesLine),
      changes_json: r.changes,
    })),
  );

  /* scores.csv */
  const scoreRows: Array<Record<string, unknown>> = [];
  for (const r of final.resolutions) {
    const st = final.stages.find((x) => x.stage === r.stage);
    for (const [seatKey, points] of Object.entries(r.seatPoints)) {
      const seat = Number(seatKey);
      const s = final.seats[seat];
      scoreRows.push({
        session_id: sessionId,
        stage: r.stage,
        condition: st?.condition ?? null,
        round: r.round,
        stage_round: r.stageRound,
        seat,
        participant_code: pid(s?.participantCode),
        p_label: s?.p ?? null,
        k_label: layerIn.get(`${seat}:${r.stage}`) ?? s?.k ?? null,
        points,
        total: r.seatTotals[seat] ?? null,
        final: st ? r.round === st.lastRound : false,
      });
    }
  }
  csv("scores.csv", scoreRows);

  /* cells.csv */
  const cellRows: Array<Record<string, unknown>> = [];
  for (const st of final.stages) {
    const board = final.boards?.[st.board];
    if (!board) continue;
    const snapshots = [
      { after: null as number | null, map: startMap(board) },
      ...final.resolutions.filter((r) => r.stage === st.stage).map((r) => ({ after: r.round, map: r.map })),
    ];
    for (const snap of snapshots)
      for (const cell of board.cells) {
        const c = snap.map.cells[cell]!;
        const province = provinceOf(board.size, cell);
        cellRows.push({
          session_id: sessionId,
          stage: st.stage,
          condition: st.condition,
          after_round: snap.after,
          cell,
          province,
          land: c.land,
          water: c.water,
          lost: c.lost,
          bought: c.bought,
          ground: board.ground[cell] ?? null,
          well_site: board.wellSites.includes(cell),
          habitat: board.habitat[cell] ?? null,
          yield: board.yields[blockOf(cell)] ? Number(board.yields[blockOf(cell)]) : null,
        });
      }
  }
  csv("cells.csv", cellRows);

  /* boards.json */
  const createdEv = events.find(isEvent("SessionCreated"));
  const boardsDoc = {
    scenario: createdEv?.payload.scenario ?? null,
    files: createdEv?.payload.boards ?? null,
    stages: Object.fromEntries(final.stages.map((st) => [st.stage, st.board])),
  };
  write("boards.json", `${JSON.stringify(boardsDoc, null, 2)}\n`, 1);

  /* session.json */
  const created = createdEv;
  const session = {
    exportId: id,
    kind,
    exportedWall: wall(now),
    sessionId,
    status: final.phase,
    createdWall: row.created_wall,
    scenario: created?.payload.scenario ?? null,
    config: parseSessionConfig(created?.payload.config ?? JSON.parse(row.config_json)),
    tags: JSON.parse(row.tags_json ?? "[]") as string[],
    notes: row.notes,
    harness: created?.payload.harness ?? { version: row.harness_version, gitCommit: row.git_commit },
    rounds: final.rounds.map((r) => {
      const done = events.filter(isEvent("RoundCompleted")).find((e) => e.payload.round === r.round);
      const st = stageOf(r.round);
      return {
        round: r.round,
        stage: st?.stage ?? null,
        stageRound: st ? r.round - st.firstRound + 1 : null,
        startedWall: wall(r.startedTs),
        endedWall: r.endedTs === null ? null : wall(r.endedTs),
        reason: r.reason,
        durationMs: done?.payload.durationMs ?? null,
        pausedMs: done?.payload.pausedMs ?? null,
        health: resolutionOf(r.round)?.health ?? null,
      };
    }),
    conditions: { ...final.config.game, skin: undefined },
    stages: final.stages.map((st) => ({
      stage: st.stage,
      condition: st.condition,
      board: st.board,
      boardId: st.boardId,
      pairing: pairingName(st.pairing),
      firstRound: st.firstRound,
      lastRound: st.lastRound,
      health: st.result?.health ?? null,
      collapsed: st.result?.checked ? st.result.collapsed : null,
    })),
    skin: final.skin ? { id: final.skin.id, name: final.skin.name } : null,
    rules: final.rules,
    labelPairing: final.labelPairing
      ? {
          ...final.labelPairing,
          name: pairingName(final.labelPairing),
          pairs: pairingText(final.labelPairing),
        }
      : null,
    fakeSeats: fakeSeats(final),
    counts: {
      events: events.length,
      telemetry: telemetry.length,
      actions: actions.length,
      players: players.length,
      rounds: final.resolutions.length,
      audioTracks: tracks.length,
      speechSegments: speech.length,
    },
  };
  write("session.json", `${JSON.stringify(session, null, 2)}\n`, 1);

  /* codebook.md */
  write(
    "codebook.md",
    renderCodebook({
      sessionId,
      exportId: id,
      kind,
      createdWall: wall(now),
      harness: session.harness,
      scenario: created?.payload.scenario,
      consentItems,
      demographicQuestions,
    }),
    1,
  );

  /* manifest.json (+ register in the DB) */
  const codeHashes = [...codes].map((c) => sha256(c)).sort();
  const manifest = {
    exportId: id,
    sessionId,
    kind,
    createdWall: wall(now),
    files: written,
    codeHashes: kind === "anonymised" ? [] : codeHashes,
  };
  writeFileSync(path.join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  // sanity: every defined file exists (before the register points to the folder)
  const present = new Set(readdirSync(dir));
  for (const f of EXPORT_FILES) if (!present.has(f.file)) throw new Error(`export is missing ${f.file}`);
  store.registerExport({
    id,
    sessionId,
    kind,
    createdWall: wall(now),
    path: dir,
    codeHashes,
    files: written,
  });

  return { exportId: id, kind, sessionId, dir, files: written, participants: codes.size };
}

/** Read back a manifest (used by tests and the CLI). */
export function readManifest(dir: string) {
  return JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
}
