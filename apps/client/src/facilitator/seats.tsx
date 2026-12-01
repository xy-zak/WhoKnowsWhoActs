import {
  AUDIO_CHUNK_SECONDS,
  type DashboardMsg,
  fakeSeats,
  isFinalPhase,
  isOnboardingComplete,
  isSimulated,
  micHasLevel,
  nextOnboardingStep,
  P_LABELS,
  type PLabel,
  pairedK,
  quotaUsed,
  type ReadonlyGameState,
  type ReadonlySeatState,
  type Scenario,
  type SeatMicStats,
  seatList,
  stagePlan,
} from "@wkwa/shared";
import { useMemo, useRef } from "react";
import { fmtDuration, fmtMinutes, plural } from "../common/format";
import { layerName, powerName, stageName } from "../map/names";
import {
  AsciiProgress,
  Button,
  Callout,
  ConnTag,
  GridTable,
  Icon,
  LabelTag,
  LevelMeter,
  Panel,
  RecTag,
  SeatDot,
  StatusTag,
  useBusy,
  useConfirm,
} from "../ui";
import {
  type BacklogTrend,
  backlogTone,
  chunkAge,
  micCell,
  micCheckStatus,
  nextBacklogTrend,
  STALE_CHUNK_MS,
} from "./audioLive";
import type { FacilitatorConnection } from "./connection";
import { policyLabel } from "./simulation";

/* ─────────────────────────── Who holds a seat ─────────────────────────── */

/** Status tags of a seat's occupant: an agent, or a client (connection state) that may be a fake player. */
export function OccupantTags({ seat: s }: { seat: ReadonlySeatState }) {
  if (s.agent) {
    return (
      <StatusTag icon="agent" title={`Agent: ${policyLabel(s.agent.policy)}`}>
        {s.withdrawn ? "withdrawn" : "agent"}
      </StatusTag>
    );
  }
  return (
    <>
      <ConnTag connected={s.connected} withdrawn={s.withdrawn} />
      {s.fake && (
        <StatusTag icon="fake" title="Fake player: a test client the server created">
          fake
        </StatusTag>
      )}
    </>
  );
}

/* ─────────────────────────── Bind clients → seats (setup step 08) ─────────────────────────── */

export function BindEditor({ conn, dash }: { conn: FacilitatorConnection; dash: DashboardMsg }) {
  const st = dash.state!;
  const seats = seatList(st);
  const free = dash.terminals.filter((t) => t.connected && t.seat === null);
  const bound = seats.filter((s) => s.bound).length;
  const fakes = fakeSeats(st).length;
  const [busy, run] = useBusy();
  /** A fake player (test client) for one seat, at the normal pace. */
  const addFake = (seat: number) =>
    run(async () => {
      const r = await conn.cmd("fake:add", { seats: [seat], pace: "normal" });
      conn.toast(`Fake player in seat ${r.seats.join(", ")}`);
    });
  return (
    <div className="col">
      <div className="row">
        <StatusTag tone={bound === seats.length ? "live" : "warn"} icon="seats">
          {bound}/{seats.length} seats bound
        </StatusTag>
        <StatusTag tone={free.length ? "primary" : "neutral"} icon="client">
          {free.length} unassigned client{free.length === 1 ? "" : "s"}
        </StatusTag>
        {fakes > 0 && (
          <StatusTag
            icon="fake"
            title="Test clients the server created: no participant, no code, no onboarding"
          >
            {fakes} fake player{fakes === 1 ? "" : "s"}
          </StatusTag>
        )}
      </div>
      <GridTable head={["Seat", "Client", "Participant code", ""]}>
        {seats.map((s) => (
          <tr key={s.seat}>
            <td>
              <span className="row nowrap">
                <SeatDot seat={s.seat} /> <strong>SEAT {s.seat}</strong>
              </span>
            </td>
            <td>
              {s.bound ? (
                <span className="row nowrap">
                  <Icon name="client" /> C{s.terminal} <OccupantTags seat={s} />
                </span>
              ) : (
                <span className="row nowrap">
                  <select
                    aria-label={`Bind a client to seat ${s.seat}`}
                    value=""
                    disabled={free.length === 0}
                    onChange={(e) =>
                      e.target.value &&
                      conn.run(
                        "seat:bind",
                        { terminal: Number(e.target.value), seat: s.seat },
                        `Seat ${s.seat} bound`,
                      )
                    }
                  >
                    <option value="">{free.length ? "bind client…" : "waiting for clients…"}</option>
                    {free.map((t) => (
                      <option key={t.terminal} value={t.terminal}>
                        Client {t.terminal}
                        {t.fake ? " (fake)" : ""}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    icon="fake"
                    disabled={busy}
                    tip={`Let the server create a fake player for seat ${s.seat}: a test client that connects like a browser, skips consent and the questionnaire, gets no participant code and proposes/decides at random.`}
                    onClick={() => addFake(s.seat)}
                  >
                    Fake player
                  </Button>
                </span>
              )}
            </td>
            <td className="mono">
              {s.fake ? (
                <span className="faint">none (fake player)</span>
              ) : (
                (s.participantCode ?? <span className="faint">—</span>)
              )}
            </td>
            <td style={{ textAlign: "right" }}>
              {s.bound && (
                <Button
                  size="sm"
                  icon="withdraw"
                  tip="Free this seat so another client can be bound to it"
                  onClick={() => conn.run("seat:unbind", { seat: s.seat, reason: "facilitator" }, "Unbound")}
                >
                  Unbind
                </Button>
              )}
            </td>
          </tr>
        ))}
      </GridTable>
      {free.length === 0 && bound < seats.length && (
        <Callout icon="client">
          Open the player URL on each PC. Each screen shows its <strong>client number</strong> in large type,
          then appears here.
        </Callout>
      )}
    </div>
  );
}

/* ─────────────────────────── Agents (setup step 08 of a simulated session) ─────────────────────────── */

export function AgentsTable({ st }: { st: ReadonlyGameState }) {
  return (
    <GridTable head={["Seat", "Agent policy", "Seed", "Client / code"]}>
      {seatList(st).map((s) => (
        <tr key={s.seat}>
          <td>
            <span className="row nowrap">
              <SeatDot seat={s.seat} /> <strong>SEAT {s.seat}</strong>
            </span>
          </td>
          <td>
            {s.agent ? (
              <span className="row nowrap">
                <Icon name="agent" /> {policyLabel(s.agent.policy)}
              </span>
            ) : (
              <span className="faint">—</span>
            )}
          </td>
          <td className="mono small">{s.agent?.seed ?? "—"}</td>
          <td className="faint small">none (simulated)</td>
        </tr>
      ))}
    </GridTable>
  );
}

/* ─────────────────────────── Powers (setup step 09, and in LIVE before round 1) ─────────────────────────── */

export function labelsComplete(st: ReadonlyGameState): boolean {
  return seatList(st).every((s) => s.k && s.p && s.view) && st.labelPairing !== null;
}

/** The power a seat holds by default: seat 1 → Pa, seat 2 → Pb, … (seat order). */
function defaultP(seat: number): PLabel {
  return P_LABELS[(seat - 1) % P_LABELS.length]!;
}

/**
 * Who holds which power, and the layer each seat gets in every part of the game: a person keeps
 * their power for the whole session; each stage's pairing (aligned, or the separated 4-cycle)
 * gives them a layer. `powers` is the power per seat to show.
 */
export function StagesMatrix({ st, powers }: { st: ReadonlyGameState; powers: Record<number, PLabel> }) {
  const skin = st.skin;
  const plan = stagePlan(st.config);
  return (
    <table className="grid" style={{ width: "auto" }} aria-label="Powers and layers per stage">
      <thead>
        <tr>
          <th>Seat · power (whole session)</th>
          {plan.map((p) => (
            <th key={p.stage}>
              {stageName(skin, p.stage)}{" "}
              <span className="muted small">
                {p.condition === "practice" ? "aligned" : p.condition}
                {p.pairing.mode === "dissociated" ? ` · D${p.pairing.id}` : ""}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {seatList(st).map((seat) => {
          const p = powers[seat.seat];
          return (
            <tr key={seat.seat}>
              <td className="strong">
                <span className="row nowrap">
                  <SeatDot seat={seat.seat} /> SEAT {seat.seat}
                  {p && (
                    <>
                      <LabelTag label={p} filled /> {powerName(skin, p)}
                    </>
                  )}
                </span>
              </td>
              {plan.map((stage) => {
                const k = p ? pairedK(p, stage.pairing) : null;
                return (
                  <td key={stage.stage} className="small">
                    {k ? (
                      <span
                        className="row nowrap gap-1"
                        data-tip={`In ${stageName(skin, stage.stage)} seat ${seat.seat} sees ${layerName(skin, k)}${k[1] === p![1] ? " (the layer of its own power)" : ""}`}
                      >
                        <LabelTag label={k} /> {layerName(skin, k)}
                      </span>
                    ) : (
                      <span className="faint">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Which seat holds which power (setup step 09 and, before round 1, LIVE): seat order or shuffled
 * (seed logged), or set per seat. Every choice is saved at once (LabelsAssigned): there is no save
 * button.
 */
export function LabelsEditor({
  conn,
  st,
}: {
  conn: FacilitatorConnection;
  st: ReadonlyGameState;
  scenario?: Scenario | null;
}) {
  const skin = st.skin;
  const seats = seatList(st);
  const powers: Record<number, PLabel> = Object.fromEntries(
    seats.map((s) => [s.seat, s.p ?? defaultP(s.seat)]),
  );
  const set = (seat: number, p: PLabel) => {
    // swap with the seat that holds p now, so every power stays held once
    const other = seats.find((s) => (powers[s.seat] ?? null) === p && s.seat !== seat);
    const next = { ...powers, [seat]: p, ...(other ? { [other.seat]: powers[seat]! } : {}) };
    conn.run(
      "labels:set",
      { assignments: seats.map((s) => ({ seat: s.seat, p: next[s.seat]! })) },
      `Seat ${seat}: ${powerName(skin, p)}`,
    );
  };
  return (
    <div className="col">
      <div className="row">
        <Button
          icon="labels"
          onClick={() =>
            conn.run(
              "labels:set",
              { assignments: seats.map((s) => ({ seat: s.seat, p: defaultP(s.seat) })) },
              "Powers in seat order",
            )
          }
          tip="Seat 1 holds the first power, seat 2 the second, …"
        >
          Seat order
        </Button>
        <Button
          icon="randomise"
          onClick={() => conn.run("labels:randomise", { shufflePowers: true }, "Powers shuffled")}
          tip="Shuffle which seat holds which power (the seed is logged)"
        >
          Shuffle
        </Button>
        <span className="spacer" />
        {st.labelPairing && (
          <span className="hint">
            Saved; logged as <code>LabelsAssigned</code>.
          </span>
        )}
      </div>
      <GridTable head={["Seat", "Power"]}>
        {seats.map((s) => (
          <tr key={s.seat}>
            <td>
              <SeatDot seat={s.seat} /> SEAT {s.seat}
            </td>
            <td>
              <select
                aria-label={`Power of seat ${s.seat}`}
                value={s.p ?? ""}
                onChange={(e) => set(s.seat, e.target.value as PLabel)}
              >
                {!s.p && <option value="">–</option>}
                {P_LABELS.map((p) => (
                  <option key={p} value={p}>
                    {p} · {powerName(skin, p)}
                  </option>
                ))}
              </select>
            </td>
          </tr>
        ))}
      </GridTable>
      <span className="small upper muted">The layer each seat sees, per part of the game</span>
      <StagesMatrix st={st} powers={powers} />
      <span className="hint">
        Players see only the parts' names, never the conditions. The order of the conditions, the separated
        pairing and the boards are set in step 01.
      </span>
    </div>
  );
}

/* ─────────────────────────── Mic column (sessions that record audio) ─────────────────────────── */

/**
 * A seat's microphone in the seats table: recording state, level, upload backlog (`↑ n`), age of
 * the last stored chunk (warn when stale while recording), audio stored so far and, during
 * onboarding, the mic check status. Static: nothing animates (AESTHETIC-RULES § 8.1).
 */
function MicColumn({
  st,
  seat,
  mic,
  trend,
  serverNow,
}: {
  st: ReadonlyGameState;
  seat: ReadonlySeatState;
  mic: SeatMicStats | undefined;
  trend: BacklogTrend | undefined;
  serverNow: number;
}) {
  const cell = micCell(st, seat, mic);
  const check = st.phase === "onboarding" ? micCheckStatus(st, seat) : null;
  const meter = cell.state !== "off" && cell.state !== "skipped";
  if (!meter && !check) return <RecTag compact state={cell.state} tip={cell.tip} />;
  const pending = mic?.pendingChunks ?? 0;
  const pendingWarn = backlogTone(pending, trend?.growing ?? false) === "warn";
  const live = micHasLevel(cell.state);
  const age = live ? chunkAge(mic, serverNow) : { ageMs: null, stale: false };
  return (
    <span className="col" style={{ gap: 2 }}>
      <span className="row nowrap" style={{ gap: 6 }}>
        <RecTag compact state={cell.state} tip={cell.tip} />
        {meter && (
          <LevelMeter
            compact
            quietDb={null}
            db={cell.db}
            peakDb={cell.peakDb}
            label={`Microphone level of seat ${seat.seat}`}
          />
        )}
      </span>
      <span className="row nowrap small">
        {pending > 0 && (
          <span
            className={`row nowrap ${pendingWarn ? "t-warn" : "muted"}`}
            style={{ gap: 2 }}
            data-tip={`Upload backlog: ${plural(pending, "chunk")} (about ${pending * AUDIO_CHUNK_SECONDS} s of audio) recorded but not yet on the server${pendingWarn ? ". Growing or large: check this browser's network connection" : ""}`}
          >
            <Icon name="upload" /> ↑ {pending}
          </span>
        )}
        {age.ageMs !== null && (
          <span
            className={age.stale ? "row nowrap t-warn" : "faint"}
            style={{ gap: 2 }}
            data-tip={
              age.stale
                ? `No audio stored from this seat for more than ${STALE_CHUNK_MS / 1000} s although it says it records: check its browser and network`
                : `Time since the server last stored audio from this seat (chunks arrive every ${AUDIO_CHUNK_SECONDS} s)`
            }
          >
            {age.stale && <Icon name="clock" />}
            {fmtDuration(age.ageMs)} ago
          </span>
        )}
        {mic && mic.tracks > 0 && (
          <span
            className="faint"
            data-tip={`Audio stored for this seat so far, in ${plural(mic.tracks, "track")}`}
          >
            {fmtMinutes(mic.recordedMs)}
          </span>
        )}
        {check && (
          <span
            className={check === "pending" ? "muted" : "faint"}
            data-tip="The seat's own mic check (onboarding step after consent)"
          >
            check {check}
          </span>
        )}
      </span>
    </span>
  );
}

/* ─────────────────────────── Seats overview (setup page + live) ─────────────────────────── */

export function SeatsPanel({
  conn,
  dash,
  scenario,
  now,
}: {
  conn: FacilitatorConnection;
  dash: DashboardMsg;
  scenario: Scenario | null;
  now: number;
}) {
  const st = dash.state!;
  const confirm = useConfirm();
  const seats = seatList(st);
  const pLim = st.roundSpec?.quota.propose ?? null;
  const final = isFinalPhase(st.phase);
  const skin = st.skin;
  const simulated = isSimulated(st);
  const audio = st.audio.enabled;
  // the server's clock now, for the age of the last stored chunk (the dashboard carries serverTs)
  const offset = useMemo(() => Date.now() - dash.serverTs, [dash.serverTs]);
  const trends = useRef({ sessionId: st.sessionId, bySeat: new Map<number, BacklogTrend>() });
  if (trends.current.sessionId !== st.sessionId)
    trends.current = { sessionId: st.sessionId, bySeat: new Map() };

  const withdraw = async (seat: number) => {
    if (
      await confirm({
        title: `Withdraw seat ${seat}`,
        message: simulated ? (
          <p>The agent stops playing. Rounds complete without this seat from now on (logged).</p>
        ) : (
          <>
            <p>
              The participant stops taking part. Their intents are rejected from now on and rounds complete
              without them.
            </p>
            <p className="muted">
              Data collected so far is kept unless you erase it later (DATABASE → Takedown).
            </p>
          </>
        ),
        confirmLabel: "Withdraw",
        danger: true,
        icon: "withdraw",
      })
    ) {
      conn.run("participant:withdraw", { seat }, `Seat ${seat} withdrawn`);
    }
  };

  const unlock = async (seat: number) => {
    if (
      await confirm({
        title: `Unlock seat ${seat}?`,
        message:
          "The seat's locked-in uses are undone (the events stay in the log) and the player can plan and lock in again this round.",
        confirmLabel: "Unlock",
        icon: "lock",
      })
    )
      conn.run("seat:unlock", { seat, reason: "facilitator" }, `Seat ${seat} unlocked`);
  };

  return (
    <Panel title="Seats" icon="seats">
      <GridTable
        head={[
          "Seat",
          simulated ? "Agent" : "Client",
          "Code",
          "Power",
          "Layer",
          "Onboarding",
          ...(audio ? ["Mic"] : []),
          "This round",
          "Activity",
          "",
        ]}
        scroll
      >
        {seats.map((s) => {
          const stats = dash.stats[s.seat];
          const step = st.phase === "onboarding" ? nextOnboardingStep(st, s) : null;
          const mic = stats?.mic;
          const trend = nextBacklogTrend(trends.current.bySeat.get(s.seat), mic?.pendingChunks ?? 0);
          trends.current.bySeat.set(s.seat, trend);
          return (
            <tr key={s.seat}>
              <td>
                <span className="row nowrap">
                  <SeatDot seat={s.seat} /> <strong>{s.seat}</strong>
                </span>
              </td>
              <td>
                {s.bound ? (
                  <span className="row nowrap">
                    {s.agent ? (
                      <>
                        <Icon name="agent" /> {s.agent.policy}
                      </>
                    ) : (
                      `C${s.terminal}`
                    )}
                    <OccupantTags seat={s} />
                  </span>
                ) : (
                  <span className="faint">unbound</span>
                )}
              </td>
              <td className="mono small">{s.participantCode ?? <span className="faint">—</span>}</td>
              <td className="small">
                {s.p ? (
                  <span className="row nowrap gap-1">
                    <LabelTag label={s.p} filled tip={`Power of seat ${s.seat} (the whole session)`} />{" "}
                    {powerName(skin, s.p)}
                  </span>
                ) : (
                  <span className="faint">–</span>
                )}
              </td>
              <td className="small">
                {s.k ? (
                  <span className="row nowrap gap-1">
                    <LabelTag label={s.k} tip={`Layer of seat ${s.seat} in this part of the game`} />{" "}
                    {layerName(skin, s.k)}
                  </span>
                ) : (
                  <span className="faint">–</span>
                )}
              </td>
              <td className="small">
                {st.phase === "lobby" || !s.bound || s.agent ? (
                  <span className="faint">—</span>
                ) : s.fake ? (
                  <StatusTag icon="fake">skipped (fake)</StatusTag>
                ) : s.consent === "declined" ? (
                  <StatusTag tone="danger" icon="warning">
                    declined
                  </StatusTag>
                ) : isOnboardingComplete(st, s) ? (
                  <StatusTag tone="live" icon="ok">
                    ready
                  </StatusTag>
                ) : (
                  <StatusTag tone="warn">{step ?? "…"}</StatusTag>
                )}
              </td>
              {audio && (
                <td className="small">
                  <MicColumn st={st} seat={s} mic={mic} trend={trend} serverNow={now - offset} />
                </td>
              )}
              <td className="small">
                {st.round > 0 && s.bound ? (
                  <span className="col" style={{ gap: 0 }}>
                    <span className="row nowrap gap-1" data-tip="Proposals made this round">
                      proposals <AsciiProgress used={quotaUsed(st, s.seat, "propose")} limit={pLim} />
                    </span>
                    <span
                      className="row nowrap gap-1"
                      data-tip="Uses planned this round, and whether the seat locked in"
                    >
                      planned {(st.plans[s.seat] ?? []).filter(Boolean).length}
                      {st.phase === "round_active" &&
                        (s.lockedIn ? (
                          <StatusTag tone="live" icon="lock">
                            locked
                            {s.lockedBy && s.lockedBy !== "player"
                              ? ` (${s.lockedBy.replace("_", " ")})`
                              : ""}
                          </StatusTag>
                        ) : (
                          <StatusTag tone="warn">planning</StatusTag>
                        ))}
                    </span>
                  </span>
                ) : (
                  <span className="faint">—</span>
                )}
              </td>
              <td className="small">
                {stats && s.bound && !s.withdrawn ? (
                  <span className="row gap-1">
                    {stats.focused === false && (
                      <StatusTag tone="warn" title="Game window lost focus">
                        unfocused
                      </StatusTag>
                    )}
                    {stats.visible === false && (
                      <StatusTag tone="danger" icon="hidden">
                        tab hidden
                      </StatusTag>
                    )}
                    {stats.idle && (
                      <StatusTag tone="warn" icon="idle">
                        idle
                      </StatusTag>
                    )}
                    {s.lastActionTs && (
                      <span className="muted">last {fmtDuration(now - s.lastActionTs)}</span>
                    )}
                    {stats.rttMs !== null && <span className="faint">{stats.rttMs}ms</span>}
                    {s.reconnects > 0 && <span className="faint">↻{s.reconnects}</span>}
                    {s.rejections > 0 && <span className="faint">✗{s.rejections}</span>}
                  </span>
                ) : (
                  <span className="faint">—</span>
                )}
              </td>
              <td style={{ textAlign: "right" }}>
                {st.phase === "round_active" && s.lockedIn && !s.withdrawn && (
                  <Button
                    size="sm"
                    icon="lock"
                    onClick={() => void unlock(s.seat)}
                    tip="Undo this seat's lock-in (e.g. a misclick): it can plan and lock in again this round"
                  >
                    Unlock
                  </Button>
                )}
                {st.phase !== "lobby" && s.bound && !s.withdrawn && !final && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon="withdraw"
                    onClick={() => void withdraw(s.seat)}
                    tip="Stop this seat taking part; rounds complete without it from now on"
                  >
                    Withdraw
                  </Button>
                )}
              </td>
            </tr>
          );
        })}
      </GridTable>
    </Panel>
  );
}
