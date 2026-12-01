import { fakeSeats, isFinalPhase, isSimulated, roundCountOf } from "@wkwa/shared";
import { useState } from "react";
import { fmtDuration } from "../common/format";
import { useStore } from "../net/store";
import {
  Button,
  DisplaySettings,
  FONT_LABEL,
  facilitatorPrefs,
  GridTable,
  Icon,
  nextFont,
  nextScale,
  nextTheme,
  Popup,
  SCALE_LABEL,
  StatusTag,
  THEME_LABEL,
  ToastView,
  TooltipLayer,
  useDisplayPrefs,
  useNow,
  useShortcuts,
  useSignalClass,
} from "../ui";
import { micStatsOf, micsSummary } from "./audioLive";
import type { FacilitatorConnection } from "./connection";
import { Database } from "./Database";
import { LiveStage } from "./live/LiveStage";
import { Replay } from "./Replay";
import { SetupStage } from "./setup/SetupStage";
import { PHASE_LABEL, stageOf } from "./stage";

type Tab = "main" | "replay" | "database";

const setPrefs = facilitatorPrefs.set;
const TAB_LABEL = { setup: "Setup", live: "Live", replay: "Replay", database: "Database" } as const;

const SHORTCUTS_HELP: Array<[string, string]> = [
  ["1", "Setup / Live tab"],
  ["2", "Replay tab"],
  ["3", "Database tab"],
  ["N", "Next action (setup: resume the current step · live: the Next panel's action)"],
  ["P", "Pause / resume the round (live)"],
  ["D", "Display settings (colours, font, text size, animations)"],
  ["T", "Next colour theme: Light → Dark → High contrast"],
  ["F", "Next font: Allo → OpenDyslexic → System font"],
  ["S", "Text size: Small ↔ Large"],
  ["A", "Animations on/off (tab switches, popups, roundness on hover)"],
  ["?", "This help"],
  ["Enter", "Primary action in a popup"],
  ["Esc", "Close a popup (setup progress is kept)"],
];

export function App({ conn }: { conn: FacilitatorConnection }) {
  const fs = useStore(conn.store);
  const prefs = useDisplayPrefs(facilitatorPrefs);
  const [tab, setTab] = useState<Tab>("main");
  const [replayId, setReplayId] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [display, setDisplay] = useState(false);
  const now = useNow();
  const st = fs.dashboard?.state ?? null;
  const stage = stageOf(st);
  const isLive = stage === "live";
  const signal = useSignalClass(fs.connected);

  useShortcuts([
    { key: "1", label: "Setup/Live", run: () => setTab("main") },
    { key: "2", label: "Replay", run: () => setTab("replay") },
    { key: "3", label: "Database", run: () => setTab("database") },
    { key: "t", label: "theme", run: () => setPrefs({ theme: nextTheme(prefs.theme) }) },
    { key: "f", label: "font", run: () => setPrefs({ font: nextFont(prefs.font) }) },
    { key: "s", label: "text size", run: () => setPrefs({ scale: nextScale(prefs.scale) }) },
    { key: "a", label: "animations", run: () => setPrefs({ animations: !prefs.animations }) },
    { key: "d", label: "display", run: () => setDisplay(true) },
    { key: "?", label: "help", run: () => setHelp(true) },
  ]);

  if (fs.authError) {
    return (
      <div className="screen-center">
        <div className="panel col" style={{ maxWidth: "40rem" }}>
          <span className="panel-title">
            <Icon name="warning" /> Access denied
          </span>
          <p>
            The facilitator manager only opens on the server computer itself (
            <code>{`${location.protocol}//localhost:PORT/facilitator`}</code>), or from another device when
            the server was started with <code>ADMIN_TOKEN</code> and you open{" "}
            <code>/facilitator?token=…</code>.
          </p>
        </div>
      </div>
    );
  }

  const online = st ? Object.values(st.seats).filter((s) => s.connected).length : 0;
  const bound = st ? Object.values(st.seats).filter((s) => s.bound).length : 0;
  const simulated = st ? isSimulated(st) : false;
  const agents = st ? Object.values(st.seats).filter((s) => s.agent && !s.withdrawn).length : 0;
  const fakes = st ? fakeSeats(st).length : 0;
  const mics = st ? micsSummary(st, micStatsOf(fs.dashboard?.stats)) : null;

  return (
    <div className="app-shell col">
      <header className="topbar">
        <span className="brand">
          <span className="brand-long">Who Knows, Who Acts?</span>
          <span className="brand-short" aria-hidden="true">
            WKWA
          </span>
          <span className="faint"> Facilitator</span>
        </span>
        {isLive && st && (
          <button
            type="button"
            className="live-indicator"
            onClick={() => setTab("main")}
            data-tip="Go to the live session"
          >
            <span className="live-dot" /> Live <span className="mono">{st.sessionId}</span>
          </button>
        )}
        {simulated && (
          <StatusTag
            icon="simulation"
            title="Simulated players: agents play every seat (simulation database)"
          >
            Simulation
          </StatusTag>
        )}
        {fakes > 0 && st && !isFinalPhase(st.phase) && (
          <StatusTag
            icon="fake"
            title="This session has fake players: test clients the server created (marked fake in the log and exports)"
          >
            Fake players ×{fakes}
          </StatusTag>
        )}
        <span className="spacer" />
        <nav className="tabs" aria-label="Sections">
          {(
            [
              ["main", isLive ? "live" : "setup", isLive ? "Run the live session" : "Set up a new session"],
              ["replay", "replay", "Step through a recorded session event by event"],
              ["database", "database", "Stored sessions, exports and erasure requests"],
            ] as const
          ).map(([id, icon, tip], i) => (
            <button
              key={id}
              type="button"
              className={`tab${tab === id ? " active" : ""}`}
              onClick={() => setTab(id)}
              data-tip={`${tip} (${i + 1})`}
            >
              <kbd>{i + 1}</kbd>
              <Icon name={icon} />
              {TAB_LABEL[icon]}
            </button>
          ))}
        </nav>
      </header>

      {/* key → remount on tab/stage change, which plays the CRT screen-switch animation */}
      <main key={`${tab}-${stage}`} className={`screen-switch ${signal}`}>
        {tab === "main" &&
          (stage === "live" ? <LiveStage conn={conn} now={now} /> : <SetupStage conn={conn} />)}
        {tab === "replay" && (
          <Replay conn={conn} sessionId={replayId} onPick={(id) => setReplayId(id || null)} />
        )}
        {tab === "database" && (
          <Database
            conn={conn}
            attachedId={st?.sessionId ?? null}
            onResumed={() => setTab("main")}
            onReplay={(id) => {
              setReplayId(id);
              setTab("replay");
            }}
          />
        )}
      </main>

      <footer className="statusbar">
        <span className="seg conn-flicker" key={fs.connected ? "on" : "off"}>
          <strong className={fs.connected ? "t-live" : "t-danger"}>
            <Icon name={fs.connected ? "connected" : "disconnected"} />{" "}
            {fs.connected ? "Online" : "Offline, reconnecting"}
          </strong>
        </span>
        <span className="seg">
          Session <strong className="mono">{st?.sessionId ?? "—"}</strong>
        </span>
        {st && (
          <span className="seg">
            <strong>{PHASE_LABEL[st.phase]}</strong>
            {st.round > 0 && ` ${st.round}/${roundCountOf(st.config)}`}
            {st.paused && <strong className="t-warn"> paused</strong>}
          </span>
        )}
        {st?.createdTs && (
          <span className="seg">
            <Icon name="clock" /> {fmtDuration(now - st.createdTs)}
          </span>
        )}
        {st && simulated && (
          <span className="seg">
            <Icon name="agent" /> {agents}/{st.config.seatCount} agents
          </span>
        )}
        {st && !simulated && (
          <span className="seg">
            <Icon name="seats" /> {online}/{st.config.seatCount} online
            {bound < st.config.seatCount ? ` · ${bound} bound` : ""}
          </span>
        )}
        {mics?.show &&
          (mics.paused ? (
            <span className="seg" data-tip="Recording is paused for every seat (Tools → Resume recording)">
              <Icon name="microphoneOff" /> <span className="strong t-warn">Recording paused</span>
            </span>
          ) : mics.expected > 0 ? (
            <span
              className="seg"
              data-tip={
                mics.missing.length
                  ? `Seats recording / seats that should record. Not recording: seat ${mics.missing.join(", ")} (see the Mic column)`
                  : "Seats recording / seats that should record"
              }
            >
              <Icon name={mics.missing.length ? "microphoneWarning" : "microphone"} />{" "}
              <span className={mics.missing.length ? "strong t-warn" : undefined}>
                mics {mics.recording}/{mics.expected}
              </span>
            </span>
          ) : null)}
        {st && st.config.tags.length > 0 && (
          <span className="seg">
            <Icon name="tag" /> {st.config.tags.join(", ")}
          </span>
        )}
        <span className="spacer" />
        <button
          type="button"
          className="seg"
          onClick={() => setDisplay(true)}
          data-tip="Display settings (D): colours T · font F · text size S · animations A"
        >
          <Icon name="display" /> <kbd>D</kbd> {THEME_LABEL[prefs.theme]} · {FONT_LABEL[prefs.font]} ·{" "}
          {SCALE_LABEL[prefs.scale]}
          {prefs.animations ? "" : " · no animations"}
        </button>
        <button type="button" className="seg" onClick={() => setHelp(true)} data-tip="Keyboard shortcuts (?)">
          <Icon name="help" /> <kbd>?</kbd> Help
        </button>
      </footer>

      {help && (
        <Popup
          title="Keyboard shortcuts"
          icon="help"
          width={560}
          onClose={() => setHelp(false)}
          footer={
            <>
              <span className="spacer" />
              <Button variant="quiet" kbd="Esc" onClick={() => setHelp(false)}>
                Done
              </Button>
            </>
          }
          onPrimary={() => setHelp(false)}
        >
          <GridTable>
            {SHORTCUTS_HELP.map(([k, d]) => (
              <tr key={k}>
                <td style={{ width: "5rem" }}>
                  <kbd>{k}</kbd>
                </td>
                <td>{d}</td>
              </tr>
            ))}
          </GridTable>
          <p className="small muted">
            Single-key shortcuts are ignored while you type in a field or while a popup is open.
          </p>
        </Popup>
      )}
      {display && (
        <Popup
          title="Display settings"
          icon="display"
          width={560}
          onClose={() => setDisplay(false)}
          footer={
            <>
              <span className="hint">Only in this browser. Shortcuts: T · F · S · A</span>
              <span className="spacer" />
              <Button variant="quiet" kbd="Esc" onClick={() => setDisplay(false)}>
                Done
              </Button>
            </>
          }
          onPrimary={() => setDisplay(false)}
        >
          <DisplaySettings prefs={prefs} onChange={setPrefs} />
          <p className="small muted">
            Each player chooses their own display settings on their screen (the <strong>Display</strong>{" "}
            button, bottom right). They are never sent to the server or recorded.
          </p>
        </Popup>
      )}
      <ToastView toast={fs.toast} />
      <TooltipLayer />
    </div>
  );
}
