import {
  AUDIO_START_REASON_DEFS,
  AUDIO_STOP_REASON_DEFS,
  EVENT_TYPES,
  formatPercent,
  type ReadonlyGameState,
  SEATS,
  type StoredEvent,
  type StoredTelemetry,
  samplesToMs,
} from "@wkwa/shared";
import { Fragment, memo, useMemo, useState } from "react";
import { fmtDuration, fmtSigned, plural } from "../common/format";
import { Button, formatDb, GridTable, Panel, SeatDot } from "../ui";
import { shortTrack } from "./audioLive";

function ms(ts: number) {
  const d = new Date(ts);
  return `${d.toLocaleTimeString([], { hour12: false })}.${String(d.getMilliseconds()).padStart(3, "0")}`;
}

/** One-line human summary of an event payload. */
export function summarise(ev: StoredEvent, regionName: (id: string) => string): string {
  switch (ev.type) {
    case "ProposalMade": {
      const p = ev.payload;
      const option = "rule" in p.use ? ` ${p.use.rule}` : "advice" in p.use ? ` ${p.use.advice}` : "";
      return `${p.use.power} ${regionName(p.regionId)}${option} → ${p.power} (seat ${p.forSeat ?? "–"}) · ${p.quotaUsed}/${p.quotaLimit ?? "∞"}${p.priorProposals.length ? ` — proposed before by ${p.priorProposals.join(",")}` : ""}`;
    }
    case "DecisionMade": {
      const p = ev.payload;
      const option = "rule" in p.use ? ` ${p.use.rule}` : "advice" in p.use ? ` ${p.use.advice}` : "";
      return `use ${p.slot}: ${p.use.power} ${regionName(p.regionId)}${option} (${p.lockedBy})${p.priorProposals.length ? ` — proposed by ${p.priorProposals.join(",")}` : ""}`;
    }
    case "UsePlanned":
      return ev.payload.use
        ? `use ${ev.payload.slot}: ${ev.payload.use.power} ${ev.payload.regionId}`
        : `use ${ev.payload.slot} cleared`;
    case "SeatLockedIn":
      return `locked in: ${plural(ev.payload.uses, "use")}${ev.payload.passes ? `, ${`${ev.payload.passes} pass${ev.payload.passes === 1 ? "" : "es"}`}` : ""} (${ev.payload.by})`;
    case "SeatUnlocked":
      return `seat ${ev.payload.seat} unlocked; undone #${ev.payload.revokedSeqs.join(", #") || "–"}${ev.payload.reason ? ` (${ev.payload.reason})` : ""}`;
    case "IntentRejected":
      return `${ev.payload.kind} ${regionName(ev.payload.regionId)}: ${ev.payload.reason}`;
    case "ActionRevoked":
      return `proposal #${ev.payload.targetSeq} by seat ${ev.payload.targetSeat} on ${regionName(ev.payload.regionId)} withdrawn${ev.payload.reason ? ` (${ev.payload.reason})` : ""}`;
    case "StageStarted":
      return `${ev.payload.stage} (${ev.payload.condition}, board ${ev.payload.board}, ${ev.payload.pairing.mode === "aligned" ? "aligned" : `D${ev.payload.pairing.id}`}) rounds ${ev.payload.firstRound}–${ev.payload.lastRound}`;
    case "RoundStarted":
      return `round ${ev.payload.round} = ${ev.payload.stage} R${ev.payload.stageRound} (${ev.payload.startedBy}) · weather ▲${ev.payload.weather.wetter.length} ▼${ev.payload.weather.drier.length}`;
    case "RoundResolved": {
      const p = ev.payload;
      return `round ${p.round}: ${p.changes.length} changes, health ${formatPercent(p.health)} · points ${Object.entries(
        p.seatPoints,
      )
        .map(([s, v]) => `${s}:${Math.round(v * 10) / 10}`)
        .join(" ")}${p.losses.length ? ` · lost ${p.losses.join(" ")}` : ""}`;
    }
    case "StageCompleted":
      return `${ev.payload.stage} (${ev.payload.condition}) over: health ${formatPercent(ev.payload.health)} ${ev.payload.collapsed ? "BELOW" : "above"} the line (${ev.payload.collapseLine} %) · scores ${Object.entries(
        ev.payload.totals,
      )
        .map(([s, v]) => `${s}:${Math.round(v * 10) / 10}`)
        .join(" ")}`;
    case "RoundCompleted":
      return `round ${ev.payload.round}: ${ev.payload.reason}, ${Math.round(ev.payload.durationMs / 1000)} s`;
    case "LabelsAssigned":
      return `${ev.payload.assignments.map((a) => `${a.seat}:${a.p}/${a.k}`).join(" ")} (${ev.payload.method}${ev.payload.stage ? `, ${ev.payload.stage}` : ""})`;
    case "SeatBound":
      return `client ${ev.payload.terminal} → seat ${ev.payload.seat}${ev.payload.fake ? ` (FAKE player, ${ev.payload.fakePace ?? "normal"} pace)` : ""}`;
    case "AgentBound":
      return `agent ${ev.payload.policy} v${ev.payload.policyVersion} → seat ${ev.payload.seat} (seed ${ev.payload.seed})`;
    case "ConsentRecorded":
      return ev.payload.consented ? "consent given" : "consent DECLINED";
    case "DemographicsSubmitted":
      return "submitted (answers hidden)";
    case "GamePaused":
      return ev.payload.reason === "disconnect"
        ? `auto-pause: seat ${ev.payload.seat} disconnected`
        : "paused";
    case "GameResumed":
      return `after ${Math.round(ev.payload.pausedMs / 1000)} s`;
    case "PlayerDisconnected":
      return ev.payload.reason;
    case "PlayerConnected":
      return ev.payload.reconnect ? "reconnected" : "connected";
    case "FacilitatorBroadcast":
    case "SessionNote":
      return `“${ev.payload.text}”`;
    case "ParticipantWithdrawn":
      return `seat ${ev.payload.seat} (${ev.payload.by})`;
    case "GameCompleted":
      return `${ev.payload.roundsPlayed} rounds, ${ev.payload.reason}`;
    case "MicCheckCompleted": {
      const p = ev.payload;
      const tries = plural(p.attempts, "attempt");
      return `mic check ${p.passed ? "passed" : "NOT passed"} (${tries}) · speech ${formatDb(p.speechDb)} for ${(p.speechMs / 1000).toFixed(1)} s, background ${formatDb(p.noiseFloorDb)}`;
    }
    case "MicCheckSkipped":
      return `mic check of seat ${ev.payload.seat} skipped${ev.payload.reason ? `: “${ev.payload.reason}”` : ""} · not recorded`;
    case "AudioTrackStarted":
      return `track ${shortTrack(ev.payload.trackId)} started (${AUDIO_START_REASON_DEFS[ev.payload.reason].label})`;
    case "AudioTrackStopped": {
      const p = ev.payload;
      const dropped = p.droppedChunks ? `, ${p.droppedChunks} DROPPED (audio missing)` : "";
      return `track ${shortTrack(p.trackId)} stopped (${AUDIO_STOP_REASON_DEFS[p.reason].label}) · ${fmtDuration(samplesToMs(p.samples))} stored in ${plural(p.chunks, "chunk")}${dropped}`;
    }
    case "CalibrationStarted":
      return `calibration started · order seat ${ev.payload.order.join(" → ")} · ${ev.payload.turnMs / 1000} s turns, ${ev.payload.gapMs / 1000} s gaps`;
    case "CalibrationTurn":
      return `turn ${ev.payload.index + 1}: seat ${ev.payload.seat} reads sentence ${ev.payload.sentenceId}`;
    case "CalibrationCompleted":
      return `calibration complete · ${plural(ev.payload.turns.length, "turn")} · checking the quality…`;
    case "CalibrationChecked": {
      const seats = ev.payload.perSeat
        .map(
          (r) =>
            `seat ${r.seat} ${r.marginDb === null ? "no audio" : fmtSigned(r.marginDb, "dB")} ${r.ok ? "✓" : "✗"}`,
        )
        .join(", ");
      return `calibration ${ev.payload.ok ? "OK" : "NOT OK"} · own voice over the loudest other mic: ${seats}`;
    }
    case "CalibrationSkipped":
      return ev.payload.cancelled
        ? `calibration cancelled${ev.payload.reason ? ` (${ev.payload.reason})` : ""} · it has to be run again`
        : `calibration skipped${ev.payload.reason ? `: “${ev.payload.reason}”` : ""}`;
    case "RecordingPaused":
      return `recording paused for everyone${ev.payload.reason ? `: “${ev.payload.reason}”` : ""}`;
    case "RecordingResumed":
      return "recording resumed for everyone";
    default:
      return "";
  }
}

/** Memoised: the live stage re-renders every second, and that must not rescan up to 1,000 rows. */
export const EventLog = memo(function EventLog({
  events,
  state,
  regionName,
  onRevoke,
  highlightSeq,
}: {
  events: StoredEvent[];
  state: ReadonlyGameState | null;
  regionName: (id: string) => string;
  onRevoke?: (seq: number) => void;
  highlightSeq?: number;
}) {
  const [type, setType] = useState("");
  const [seat, setSeat] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const rows = useMemo(
    () =>
      events
        .filter((e) => (!type || e.type === type) && (!seat || String(e.seat) === seat))
        .slice(-1000)
        .reverse(),
    [events, type, seat],
  );
  const revoked = new Set(state?.actions.filter((a) => a.revoked).map((a) => a.seq));
  const revocable = (e: StoredEvent) =>
    onRevoke &&
    state?.phase === "round_active" &&
    e.type === "ProposalMade" &&
    e.round === state.round &&
    !revoked.has(e.seq);

  return (
    <Panel title={`Event log · ${events.length}`} icon="review">
      <div className="col">
        <div className="row">
          <span className="hint">Newest first · click a row for the full event</span>
          <span className="spacer" />
          <select aria-label="Filter by event type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">all types</option>
            {EVENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select aria-label="Filter by seat" value={seat} onChange={(e) => setSeat(e.target.value)}>
            <option value="">all seats</option>
            {SEATS.map((s) => (
              <option key={s} value={s}>
                seat {s}
              </option>
            ))}
          </select>
        </div>
        <GridTable head={["#", "time", "R", "type", "seat", "details", ""]} scroll={360}>
          {rows.map((e) => (
            <Fragment key={e.seq}>
              <tr
                onClick={() => setOpen(open === e.seq ? null : e.seq)}
                className={e.seq === highlightSeq ? "selected" : ""}
                style={{ cursor: "pointer" }}
              >
                <td className="faint">{e.seq}</td>
                <td className="mono small">{ms(e.serverTs)}</td>
                <td>{e.round || ""}</td>
                <td>{e.type}</td>
                <td>
                  {e.seat && (
                    <span className="row nowrap gap-1">
                      <SeatDot seat={e.seat} /> {e.seat}
                    </span>
                  )}
                </td>
                <td className="small">{summarise(e, regionName)}</td>
                <td>
                  {revocable(e) && (
                    <Button
                      size="sm"
                      icon="revoke"
                      onClick={(x) => {
                        x.stopPropagation();
                        onRevoke!(e.seq);
                      }}
                      tip="Withdraw this proposal for everyone (e.g. a misclick): it leaves the map and the seat gets it back; the event stays in the log. A locked-in use is undone with Unlock in the Seats panel"
                    >
                      Withdraw
                    </Button>
                  )}
                </td>
              </tr>
              {open === e.seq && (
                <tr>
                  <td colSpan={7}>
                    <pre className="mono small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                      {JSON.stringify(e, null, 2)}
                    </pre>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </GridTable>
      </div>
    </Panel>
  );
});

export function TelemetryFeed({
  items,
  regionName,
}: {
  items: StoredTelemetry[];
  regionName: (id: string) => string;
}) {
  const rows = items.slice(-150).reverse();
  return (
    <Panel title="Live telemetry" icon="telemetry">
      <div className="col">
        <span className="hint">Last {rows.length} items · state acks and clock syncs hidden</span>
        <GridTable scroll={340}>
          {rows.map((t) => {
            const p = t.payload as Record<string, unknown>;
            const detail = Object.entries(p)
              .map(([k, v]) =>
                k === "regionId"
                  ? regionName(String(v))
                  : `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`,
              )
              .join(" ");
            return (
              <tr key={t.id}>
                <td className="mono small">{ms(t.clientTs)}</td>
                <td>
                  <span className="row nowrap gap-1">
                    <SeatDot seat={t.seat} /> {t.seat}
                  </span>
                </td>
                <td>{t.type}</td>
                <td className="small">{detail}</td>
              </tr>
            );
          })}
        </GridTable>
      </div>
    </Panel>
  );
}
