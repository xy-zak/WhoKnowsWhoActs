import {
  activeSeats,
  calibrationNotReadySeats,
  calibrationWaitingSeats,
  canStartFirstRound,
  currentStage,
  effectOf,
  fakeSeats,
  hasParticipants,
  hasWeather,
  isOnboardingComplete,
  isPracticeStage,
  isSimulated,
  nextOnboardingStep,
  pairingName,
  pairingText,
  quotaUsed,
  type ReadonlyGameState,
  roundActiveMs,
  roundCountOf,
  roundRemainingMs,
  rulesFor,
  seatList,
  seatsYetToPropose,
  stageOfRound,
  stagePlan,
  type Use,
  weightsBars,
} from "@wkwa/shared";
import { useCallback, useState } from "react";
import { fmtDuration } from "../../common/format";
import { HealthBars } from "../../map/HealthBars";
import { pct, powerName, stageName, textOfUse } from "../../map/names";
import { useStore } from "../../net/store";
import {
  Button,
  Callout,
  Check,
  Panel,
  Popup,
  StatusTag,
  type StepDef,
  Stepper,
  TextSubmit,
  useBusy,
  useConfirm,
  useShortcuts,
} from "../../ui";
import { CompositeMap, PlayerMirrors } from "../Composite";
import type { FacilitatorConnection } from "../connection";
import { TakedownCardList } from "../Database";
import { EventLog, TelemetryFeed } from "../EventLog";
import { LabelsEditor, SeatsPanel } from "../seats";
import { paceText, policySummary } from "../simulation";
import { Timeline } from "../Timeline";
import { AudioNext } from "./AudioControls";
import { AudioCheckView, CalibrationCard, RecordingControl, useAudioCheck } from "./AudioPanels";

/* ─────────────────────────── lifecycle (order of events) ─────────────────────────── */

function lifecycle(st: ReadonlyGameState): {
  steps: StepDef[];
  current: number;
  done: (i: number) => boolean;
} {
  const steps: StepDef[] = [{ key: "onboarding", label: isSimulated(st) ? "Agents" : "Onboarding" }];
  for (const plan of stagePlan(st.config))
    for (let r = plan.firstRound; r <= plan.lastRound; r++)
      steps.push({
        key: `r${r}`,
        label:
          plan.stage === "practice"
            ? "Practice"
            : plan.stage === "practice2"
              ? "Practice 2"
              : `${plan.stage === "setup1" ? "S1" : "S2"} R${r - plan.firstRound + 1}`,
      });
  steps.push({ key: "wrapup", label: "Wrap-up" });
  const last = steps.length - 1;
  const current =
    st.phase === "round_active"
      ? st.round
      : st.phase === "round_complete"
        ? Math.min(st.round + 1, last) // round shown ✓, next is upcoming
        : st.phase === "game_complete"
          ? last
          : 0;
  const done = (i: number) => {
    if (i === 0) return st.round > 0 || st.phase === "game_complete";
    if (i === last) return false;
    const rec = st.rounds.find((x) => x.round === i);
    return Boolean(rec?.endedTs);
  };
  return { steps, current, done };
}

/** "Practice", "Setup 1 · round 2 of 3" (with the condition for the facilitator). */
function roundLabel(st: ReadonlyGameState, round: number): string {
  const plan = stageOfRound(st.config, round);
  if (!plan) return `round ${round}`;
  const name = stageName(st.skin, plan.stage);
  if (isPracticeStage(plan.stage)) return `${name} round (${plan.condition})`;
  const n = round - plan.firstRound + 1;
  return `${name} · round ${n} of ${plan.lastRound - plan.firstRound + 1}${hasWeather(plan.stage, n) ? ", weather" : ""} (${plan.condition})`;
}

/* ─────────────────────────── NEXT panel ─────────────────────────── */

function NextPanel({
  conn,
  st,
  now,
  onWrapUp,
}: {
  conn: FacilitatorConnection;
  st: ReadonlyGameState;
  now: number;
  onWrapUp: () => void;
}) {
  const confirm = useConfirm();
  const active = activeSeats(st);

  let prompt: React.ReactNode;
  let primary: React.ReactNode = null;
  let secondary: React.ReactNode = null;
  let action: (() => void) | null = null;

  // sessions that record audio: the calibration runs after the mic checks, before round 1; it
  // starts by itself once every recorded seat has said it is ready
  const calStatus = st.audio.calibration.status;
  const calWaiting =
    st.phase === "onboarding" &&
    !canStartFirstRound(st) &&
    calStatus === "pending" &&
    !st.audio.recordingPaused &&
    calibrationWaitingSeats(st).length === 0;
  const showAudio = st.audio.enabled && (st.phase === "onboarding" || st.phase === "round_complete");

  if (st.phase === "onboarding") {
    const waiting = active.filter((s) => !isOnboardingComplete(st, s));
    const declined = waiting.filter((s) => s.consent === "declined");
    if (calWaiting) {
      const notReady = calibrationNotReadySeats(st);
      prompt = notReady.length
        ? `Every mic check is done. Waiting for seat ${notReady.join(", ")} to say they are ready for the calibration; it then starts by itself.`
        : "Everyone is ready: the calibration is starting.";
    } else if (waiting.length === 0 && calStatus === "running") {
      prompt = "Calibration running: each seat reads its sentence in turn. Keep the room quiet.";
    } else if (waiting.length === 0 && !canStartFirstRound(st)) {
      // round 1 waits for the calibration, which cannot run while recording is paused
      prompt = "Everyone is ready. Resume recording, then run the calibration (or skip it).";
    } else if (waiting.length === 0) {
      prompt = "Everyone is ready.";
      action = () => conn.run("round:start", {}, "Round 1 started");
      primary = (
        <Button
          variant="primary"
          size="lg"
          icon="start"
          kbd="N"
          onClick={action}
          tip="Start the first round: the first part of the game begins on its own board. Players plan and lock in; the round resolves once everyone has locked in or time runs out"
        >
          Start {roundLabel(st, 1)}
        </Button>
      );
    } else {
      prompt = `Waiting for onboarding: ${waiting.map((s) => `seat ${s.seat} (${s.consent === "declined" ? "declined" : nextOnboardingStep(st, s)})`).join(", ")}`;
      if (declined.length) {
        secondary = (
          <Callout tone="danger" icon="warning">
            Seat {declined.map((s) => s.seat).join(", ")} declined consent. Withdraw the seat in the Seats
            panel to continue with fewer players, or abort and set up a new session.
          </Callout>
        );
      }
    }
  } else if (st.phase === "round_active") {
    const proposals = active.reduce((n, s) => n + quotaUsed(st, s.seat, "propose"), 0);
    const locked = active.filter((s) => s.lockedIn).length;
    const left = roundRemainingMs(st, now);
    const partA = st.roundPart === "propose";
    const yet = seatsYetToPropose(st);
    const progress = partA
      ? `Part A (propose) · ${active.length - yet.length}/${active.length} proposed${yet.length ? ` · waiting for seat ${yet.join(", ")}` : ""}`
      : `${st.rounds.at(-1)?.openedIn === "propose" ? "Part B (act) · " : ""}${locked}/${active.length} locked in · ${proposals} proposal${proposals === 1 ? "" : "s"}`;
    prompt = st.paused
      ? `Round ${st.round} paused${st.pauseReason === "disconnect" ? " — a player disconnected" : ""}.`
      : `${roundLabel(st, st.round)} in progress · ${progress} · ${fmtDuration(roundActiveMs(st, now))}${left !== null ? ` · ${fmtDuration(left)} left` : ""}`;
    action = () => conn.run(st.paused ? "game:resume" : "game:pause", {}, st.paused ? "Resumed" : "Paused");
    primary = st.paused ? (
      <Button
        variant="primary"
        size="lg"
        icon="start"
        kbd="P"
        onClick={action}
        tip="Let players act again; the round clock carries on"
      >
        Resume
      </Button>
    ) : (
      <Button
        size="lg"
        icon="pause"
        kbd="P"
        onClick={action}
        tip="Freeze the game: players cannot act and the round clock stops"
      >
        Pause
      </Button>
    );
    const moveOn = partA ? (
      <Button
        icon="next"
        tip="Move the round to Part B now, without waiting for the seats that have not proposed (e.g. a stalled seat). The clock runs on"
        onClick={async () => {
          if (
            await confirm({
              title: `Move round ${st.round} to Part B now?`,
              message: `Proposals close and every seat plans its own use and locks in.${yet.length ? ` Seat ${yet.join(", ")} has not proposed yet (logged).` : ""}`,
              confirmLabel: "Move to Part B",
              icon: "next",
            })
          )
            conn.run("round:act", { reason: "facilitator" }, "Round moved to Part B");
        }}
      >
        Move to Part B
      </Button>
    ) : null;
    secondary = (
      <>
        {moveOn}
        <Button
          icon="endRound"
          tip="End this round now: every seat that has not locked in is locked in with what it planned, and the round resolves"
          onClick={async () => {
            if (
              await confirm({
                title: `End round ${st.round} now?`,
                message:
                  "Every seat that has not locked in yet is locked in with what it planned (an empty use is a pass), and the round resolves now.",
                confirmLabel: "End round",
                danger: true,
                icon: "endRound",
              })
            )
              conn.run("round:end", {}, "Round ended");
          }}
        >
          End round now
        </Button>
      </>
    );
  } else if (st.phase === "round_complete" && calStatus === "running") {
    prompt = `Round ${st.round} complete. Calibration running again: keep the room quiet.`;
  } else if (st.phase === "round_complete") {
    const newStage = stageOfRound(st.config, st.round + 1)?.stage !== currentStage(st)?.stage;
    prompt = `${roundLabel(st, st.round)} complete.${st.config.roundAdvance === "auto" ? ` The next round starts automatically in ${st.config.autoAdvanceDelaySec} s.` : ""}`;
    action = () => conn.run("round:start", {}, `Round ${st.round + 1} started`);
    primary = (
      <Button
        variant="primary"
        size="lg"
        icon="start"
        kbd="N"
        onClick={action}
        tip={
          newStage
            ? "Start the next part of the game: a fresh board, and every seat gets the layer of the next condition"
            : "Start the next round: the map carries over, plans start empty"
        }
      >
        Start {roundLabel(st, st.round + 1)}
      </Button>
    );
  } else if (st.phase === "game_complete") {
    prompt = isSimulated(st)
      ? "Simulation complete. Wrap up: export → close."
      : hasParticipants(st)
        ? "Game complete. Players see their participant code. Wrap up: takedown cards → export → close."
        : "Game complete (fake players only). Wrap up: export → close.";
    action = onWrapUp;
    primary = (
      <Button
        variant="primary"
        size="lg"
        icon="next"
        kbd="N"
        onClick={onWrapUp}
        tip="Go to wrap-up: payout cards, export and close"
      >
        Wrap up session
      </Button>
    );
  }

  useShortcuts([
    {
      key: "n",
      label: "next",
      run: () => action?.(),
      enabled: () => Boolean(action) && st.phase !== "round_active",
    },
    {
      key: "p",
      label: "pause/resume",
      run: () => action?.(),
      enabled: () => st.phase === "round_active",
    },
  ]);

  return (
    <Panel title="Next" icon="next">
      <div className="col">
        <div className="next-action">
          <span className="prompt">{prompt}</span>
          <span className="spacer" />
          {primary}
        </div>
        {secondary && <div className="row">{secondary}</div>}
        {showAudio && <AudioNext conn={conn} st={st} />}
      </div>
    </Panel>
  );
}

/* ─────────────────────────── tools ─────────────────────────── */

function ToolsPanel({
  conn,
  st,
  onLabels,
}: {
  conn: FacilitatorConnection;
  st: ReadonlyGameState;
  onLabels: () => void;
}) {
  const confirm = useConfirm();
  const [broadcast, setBroadcast] = useState("");
  const [note, setNote] = useState("");
  const [abortReason, setAbortReason] = useState("");
  // a person keeps their power for the whole session: it can only change before round 1
  const canLabels = st.phase === "onboarding" && st.round === 0;
  return (
    <Panel title="Tools" icon="setup">
      <div className="col">
        <TextSubmit
          aria-label="Message to all players"
          value={broadcast}
          maxLength={300}
          onChange={(e) => setBroadcast(e.target.value)}
          placeholder="Message to all players…"
          icon="broadcast"
          disabled={!broadcast.trim()}
          tip="Show this message on every player's screen (it is also logged)"
          onSubmit={() =>
            void conn.cmd("broadcast", { text: broadcast.trim() }, "Message sent").then(
              () => setBroadcast(""),
              () => {},
            )
          }
        >
          Broadcast
        </TextSubmit>
        <TextSubmit
          aria-label="Facilitator note"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note for the log — never type names"
          icon="notes"
          variant="add"
          disabled={!note.trim()}
          tip="Add a timestamped facilitator note to the event log; it is exported, so never type names"
          onSubmit={() =>
            void conn.cmd("note", { text: note.trim() }, "Note added").then(
              () => setNote(""),
              () => {},
            )
          }
        >
          Add note
        </TextSubmit>
        <RecordingControl conn={conn} st={st} />
        <div className="row">
          <Button
            icon="labels"
            disabled={!canLabels}
            onClick={onLabels}
            tip="Change which seat holds which power; possible until round 1 starts (each person keeps their power for the whole session)"
          >
            Edit powers
          </Button>
          <span className="spacer" />
          {["onboarding", "round_active", "round_complete"].includes(st.phase) && (
            <Button
              variant="danger"
              icon="stop"
              tip="End the current round without resolving it and mark the game complete; everything so far is kept"
              onClick={async () => {
                if (
                  await confirm({
                    title: "End the game early?",
                    message:
                      "The current round ends without resolving and the game is marked complete. Players see their end screen.",
                    confirmLabel: "End game",
                    danger: true,
                    icon: "stop",
                  })
                )
                  conn.run("game:end", {}, "Game ended");
              }}
            >
              End game early
            </Button>
          )}
        </div>
        <details>
          <summary className="label">Abort session…</summary>
          <div className="row nowrap" style={{ marginTop: "var(--s2)" }}>
            <input
              type="text"
              aria-label="Abort reason"
              value={abortReason}
              maxLength={200}
              onChange={(e) => setAbortReason(e.target.value)}
              placeholder="Reason (no names)"
              className="grow"
            />
            <Button
              variant="danger"
              icon="stop"
              tip="Mark the session aborted (data is kept); players see their end screen"
              onClick={async () => {
                if (
                  await confirm({
                    title: "Abort the session?",
                    message:
                      "The session is marked aborted. Its data is kept; players see the end screen with their code.",
                    confirmLabel: "Abort session",
                    danger: true,
                    icon: "stop",
                  })
                )
                  conn.run("session:abort", { reason: abortReason }, "Session aborted");
              }}
            >
              Abort
            </Button>
          </div>
        </details>
      </div>
    </Panel>
  );
}

/* ─────────────────────────── wrap-up (3 popups) ─────────────────────────── */

const WRAP_STEPS: StepDef[] = [
  { key: "cards", label: "Takedown cards" },
  { key: "export", label: "Export" },
  { key: "close", label: "Close" },
];

function WrapUp({
  conn,
  st,
  onClose,
}: {
  conn: FacilitatorConnection;
  st: ReadonlyGameState;
  onClose: () => void;
}) {
  const simulated = isSimulated(st);
  // no participants (agents or fake players only): no takedown cards
  const steps = hasParticipants(st) ? WRAP_STEPS : WRAP_STEPS.filter((s) => s.key !== "cards");
  const [step, setStep] = useState(0);
  const [cardsDone, setCardsDone] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const id = st.sessionId!;
  const key = steps[step]!.key;
  const last = steps.length - 1;
  const audio = useAudioCheck(conn, st);
  const uploading = audio?.lines.some((l) => l.kind === "upload") ?? false;
  const doExport = () =>
    run(async () => {
      const r = await conn.api<{ dir: string }>(`/api/sessions/${id}/export`, { method: "POST" });
      setExported(r.dir);
      conn.toast(simulated ? "Simulation export written" : "Standard export written");
    });
  const canNext = key === "cards" ? cardsDone : key === "export" ? Boolean(exported) : true;
  const next = () => {
    if (!canNext) return;
    if (step < last) setStep(step + 1);
    else void conn.cmd("session:close", {}, "Session closed").then(onClose, () => {});
  };
  return (
    <Popup
      title={steps[step]!.label}
      icon={key === "cards" ? "cards" : key === "export" ? "export" : "archive"}
      step={{ index: step, total: steps.length }}
      stepper={
        <Stepper steps={steps} current={step} completed={(i) => i < step} onSelect={(i) => setStep(i)} />
      }
      onClose={onClose}
      onPrimary={canNext && !busy ? next : undefined}
      footer={
        <>
          <Button
            variant="quiet"
            icon="back"
            disabled={step === 0}
            onClick={() => setStep(step - 1)}
            tip="Previous wrap-up step"
          >
            Back
          </Button>
          <span className="spacer" />
          <Button
            variant="primary"
            icon={key === "close" ? "archive" : "next"}
            kbd="Enter"
            disabled={!canNext || busy}
            onClick={next}
            tip={
              key === "close"
                ? `Archive the session: no further events; it can still be replayed and exported${uploading ? ". Audio is still uploading: what has not arrived is lost" : ""}`
                : "Next wrap-up step"
            }
          >
            {key === "close" ? (uploading ? "Close anyway" : "Close session") : "Next"}
          </Button>
        </>
      }
    >
      {audio && <AudioCheckView check={audio} />}
      {key === "cards" && (
        <div className="col">
          <p>
            Each player's screen now shows their participant code. Hand every participant the takedown card of
            their seat.
          </p>
          <TakedownCardList
            conn={conn}
            sessionId={id}
            seats={seatList(st)
              .filter((x) => x.participantCode)
              .map((x) => x.seat)}
          />
          <p className="hint">
            One PDF per participant; delete the downloaded files after printing (they contain the codes).
          </p>
          <Check label="Cards are handed out." checked={cardsDone} onChange={setCardsDone} />
        </div>
      )}
      {key === "export" && (
        <div className="col">
          <p>
            {simulated
              ? "Write the export of this simulation (no personal data) to exports/simulations/."
              : "Write the standard (pseudonymised) export of this session for analysis."}
          </p>
          <div className="row">
            <Button
              variant="primary"
              icon="export"
              disabled={busy}
              onClick={() => void doExport()}
              tip="Write this session's CSV and JSON export files to the exports folder"
            >
              Export session
            </Button>
          </div>
          {exported && (
            <Callout tone="live" icon="ok">
              Written to <code>{exported}</code>.
              {simulated ? "" : " Move it to institutional storage and delete the local copy."}
            </Callout>
          )}
        </div>
      )}
      {key === "close" && (
        <div className="col">
          {simulated ? (
            <p>
              Closing archives the simulation. It stays in the simulation database (DATABASE → Simulations).
            </p>
          ) : (
            <>
              <p>
                Closing archives the session: no further events except erasure markers. Players keep their end
                screen until the next session.
              </p>
              <Callout icon="keysheet">Lock the key sheet away, separate from the data.</Callout>
            </>
          )}
        </div>
      )}
    </Popup>
  );
}

/* ─────────────────────────── the last round's result ─────────────────────────── */

/** Between rounds: what the last round did (every use and its effect, points, the bars) and, at the end of a stage, its result. */
function RoundResult({ st }: { st: ReadonlyGameState }) {
  const res = st.resolutions.at(-1);
  if (!res || st.phase === "round_active") return null;
  const skin = st.skin;
  const stage = st.stages.find((x) => x.stage === res.stage);
  const decisions = st.actions.filter((a) => a.kind === "decide" && a.round === res.round && !a.revoked);
  return (
    <Panel title={`Result of ${roundLabel(st, res.round)}`} icon="review">
      <div className="col">
        {stage?.result && (
          <Callout
            tone={stage.result.collapsed ? "danger" : undefined}
            icon={stage.result.collapsed ? "warning" : "done"}
          >
            {stageName(skin, stage.stage)} ({stage.condition}) is over: health {pct(stage.result.health)} %{" "}
            {stage.result.collapsed
              ? `— below the collapse line (${stage.result.collapseLine} %): everyone lost this part.`
              : `— above the collapse line (${stage.result.collapseLine} %).`}{" "}
            Scores:{" "}
            {Object.entries(stage.result.totals)
              .map(([seat, v]) => `seat ${seat} ${pct(v)}`)
              .join(" · ")}
          </Callout>
        )}
        <HealthBars
          skin={skin}
          bars={res.bars}
          health={res.health}
          line={rulesFor(st).numbers.collapseLine}
          weighted={weightsBars(rulesFor(st))}
        />
        <table className="grid">
          <thead>
            <tr>
              <th>Seat</th>
              <th>Use</th>
              <th>Effect</th>
              <th className="num">Points</th>
            </tr>
          </thead>
          <tbody>
            {seatList(st)
              .filter((s) => s.bound)
              .map((s) => {
                const mine = decisions.filter((d) => d.seat === s.seat);
                return (
                  <tr key={s.seat}>
                    <td className="nowrap">
                      seat {s.seat} · {powerName(skin, s.p)}
                    </td>
                    <td>
                      {mine.length ? (
                        mine.map((d) => textOfUse(skin, d.use as Use)).join(" · ")
                      ) : (
                        <span className="faint">pass</span>
                      )}
                    </td>
                    <td className="small muted">{mine.map((d) => effectOf(res, d)).join(" · ")}</td>
                    <td className="num">
                      +{pct(res.seatPoints[s.seat] ?? 0)} ={" "}
                      <strong>{pct(res.seatTotals[s.seat] ?? 0)}</strong>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        <span className="hint">
          Weather: ▲ {res.weather.wetter.length} wetter, ▼ {res.weather.drier.length} drier
          {res.records.rule.some((r) => r.rule === "shelter")
            ? ` (sheltered: ${res.records.rule
                .filter((r) => r.rule === "shelter")
                .map((r) => r.province)
                .join(" ")})`
            : ""}{" "}
          · dried out (no use tended): {res.untended?.join(" ") || "none"} · recharged:{" "}
          {res.recharged?.join(" ") || "none"} · {res.changes.length} changes · lost:{" "}
          {res.losses.join(" ") || "none"} · {roundCountOf(st.config) - st.round} round
          {roundCountOf(st.config) - st.round === 1 ? "" : "s"} left
        </span>
      </div>
    </Panel>
  );
}

/* ─────────────────────────── stage ─────────────────────────── */

/** `now` comes from the App's clock, so one timer drives every live readout. */
export function LiveStage({ conn, now }: { conn: FacilitatorConnection; now: number }) {
  const fs = useStore(conn.store);
  const [wrapUp, setWrapUp] = useState(false);
  const [labels, setLabels] = useState(false);
  const confirm = useConfirm();
  const dash = fs.dashboard;
  const st = dash?.state;
  const scenario = fs.scenario;
  // region ids are the same in every skin (cells "C3", targets "NW", "C3+C4", "row 3"): shown as they are
  const regionName = useCallback((id: string) => id, []);
  const confirmRevoke = useCallback(
    async (seq: number) => {
      const a = st?.actions.find((x) => x.seq === seq);
      if (
        await confirm({
          title: `Withdraw proposal #${seq}?`,
          message: a
            ? `Seat ${a.seat}'s proposal “${textOfUse(st?.skin, a.use as Use)}” disappears for everyone and the seat gets its proposal back. The original event stays in the log.`
            : "The proposal disappears for everyone; the original event stays in the log.",
          confirmLabel: "Withdraw",
          icon: "revoke",
        })
      )
        conn.run("action:revoke", { seq, reason: "facilitator" }, `Proposal #${seq} withdrawn`);
    },
    [st, confirm, conn],
  );
  if (!dash || !st) return null;
  const seats = seatList(st)
    .filter((s) => s.bound || s.withdrawn)
    .map((s) => s.seat);
  const lc = lifecycle(st);

  return (
    <div className="col gap-3">
      <Panel title="Session" icon="live">
        <div className="row">
          <Stepper steps={lc.steps} current={lc.current} completed={lc.done} />
          <span className="spacer" />
          {st.paused && (
            <StatusTag tone="warn" icon="pause">
              paused
            </StatusTag>
          )}
          {isSimulated(st) && (
            <StatusTag
              icon="simulation"
              title={`Agents: ${policySummary(st.config.simulation, st.config.seatCount)} · pause ${paceText(st.config.simulation)} · seed ${st.config.simulation.seed}`}
            >
              simulation · {policySummary(st.config.simulation, st.config.seatCount)} · seed{" "}
              {st.config.simulation.seed}
            </StatusTag>
          )}
          {fakeSeats(st).length > 0 && (
            <StatusTag
              icon="fake"
              title="Fake players: test clients the server created (no participant, no code, no onboarding)"
            >
              fake players · seat {fakeSeats(st).join(", ")}
            </StatusTag>
          )}
          {st.labelPairing && (
            <StatusTag icon="labels" title={pairingText(st.labelPairing)}>
              pairing {pairingName(st.labelPairing)}
            </StatusTag>
          )}
          {st.config.tags.map((t) => (
            <StatusTag key={t} icon="tag">
              {t}
            </StatusTag>
          ))}
        </div>
      </Panel>
      <div className="split-3-2" style={{ gridTemplateColumns: "minmax(0, 3fr) minmax(320px, 2fr)" }}>
        <NextPanel conn={conn} st={st} now={now} onWrapUp={() => setWrapUp(true)} />
        <ToolsPanel conn={conn} st={st} onLabels={() => setLabels(true)} />
      </div>
      <CalibrationCard st={st} />
      <RoundResult st={st} />
      <SeatsPanel conn={conn} dash={dash} scenario={scenario} now={now} />
      {scenario && (
        <div className="split-3-2">
          <CompositeMap scenario={scenario} state={st} presence={fs.presence} onRevoke={confirmRevoke} />
          <PlayerMirrors state={st} presence={fs.presence} now={now} />
        </div>
      )}
      <Timeline events={fs.events} seats={seats} now={now} />
      <div className="split-3-2">
        <EventLog events={fs.events} state={st} regionName={regionName} onRevoke={confirmRevoke} />
        <TelemetryFeed items={fs.telemetry} regionName={regionName} />
      </div>
      {wrapUp && st.phase === "game_complete" && (
        <WrapUp conn={conn} st={st} onClose={() => setWrapUp(false)} />
      )}
      {labels && (
        <Popup title="Edit powers" icon="labels" width={820} onClose={() => setLabels(false)} done>
          <Callout tone="warn" icon="warning">
            Each change is saved at once and logged (<code>LabelsAssigned</code>). Each person keeps their
            power for the whole session; every part of the game gives them the layer of its condition.
          </Callout>
          <LabelsEditor conn={conn} st={st} scenario={scenario} />
        </Popup>
      )}
    </div>
  );
}
