import { type PlayerView, roundActiveMs } from "@wkwa/shared";
import type { ReactNode } from "react";
import { fmtDuration } from "../../common/format";
import { stageName } from "../../map/names";
import { AsciiProgress, Icon, StatusTag, Stepper, useNow } from "../../ui";
import type { PlayerConnection } from "../connection";
import { RecordingTag } from "../RecordingIndicator";

/** The steps of a round, as the top bar shows them. */
const STEPS = [
  { key: "plan", label: "Talk and plan" },
  { key: "lock", label: "Lock in" },
  { key: "results", label: "Results" },
];

/** Where the player is in the round: 0 talk and plan, 1 locked in (waiting), 2 results. */
function stepOf(view: PlayerView): number {
  if (view.phase !== "round_active") return 2;
  return view.me.lockedIn ? 1 : 0;
}

/**
 * The far side of the table, along the top: what everyone shares. The part and the round, where the
 * round is, the shared cards (health, the players, results, messages, the key), recording, the time left.
 */
export function TopBar({
  view,
  conn,
  shared,
}: {
  view: PlayerView;
  conn: PlayerConnection;
  shared: ReactNode;
}) {
  useNow(); // redraw the countdown each second
  const limit = view.roundSpec?.timeLimitSec;
  const left =
    limit && view.roundStartedTs && view.phase === "round_active"
      ? limit * 1000 - roundActiveMs(view, conn.clock.now())
      : null;
  const stage = view.stage;
  const step = stepOf(view);
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  return (
    <header className="gm-top" data-testid="round-track">
      <span className="gm-stage" data-testid="stage">
        {stage ? `${stageName(view.skin, stage.stage)} · round ${stage.round} of ${stage.rounds}` : "–"}
      </span>
      {stage && <AsciiProgress used={stage.round} limit={stage.rounds} width={stage.rounds} text={null} />}
      <Stepper steps={STEPS} current={step} completed={(i) => i < step} />
      {view.paused && <StatusTag tone="warn">paused</StatusTag>}
      {step === 1 && waiting > 0 && (
        <span className="small muted">
          waiting for {waiting} player{waiting === 1 ? "" : "s"}
        </span>
      )}
      <span className="spacer" />
      {shared}
      <span className="spacer" />
      <RecordingTag conn={conn} view={view} />
      {left !== null && (
        <span
          className={`gm-timer${left < 60_000 ? " t-warn" : ""}`}
          data-tip="Time left in this round. When it runs out, everyone's plan counts as locked in"
          data-testid="timer"
        >
          <Icon name="timeline" size={20} />
          {fmtDuration(Math.max(0, left))}
        </span>
      )}
    </header>
  );
}
