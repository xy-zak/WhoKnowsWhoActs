import { hasWeather, type PlayerView, roundActiveMs } from "@wkwa/shared";
import type { ReactNode } from "react";
import { fmtDuration } from "../../common/format";
import { stageName } from "../../map/names";
import { Icon, StatusTag, type StepDef, Stepper, useNow } from "../../ui";
import type { PlayerConnection } from "../connection";
import { RecordingTag } from "../RecordingIndicator";
import { hasProposePart, isSeparated, partOf } from "./tool";

/**
 * The steps of a round, as the top bar shows them: A: Propose (separated) or Announce (aligned, since
 * rule set 14), B: Act, C: Results. Words only: the role each part is played as is on the left of the
 * board (Role.tsx), its one place, so the bar does not repeat it.
 */
function stepsOf(view: PlayerView): StepDef[] {
  // the letters stay the same in both setups (an aligned round of an older rule set has no Part A, so it
  // starts at B)
  return [
    ...(hasProposePart(view)
      ? [{ key: "propose", num: "A:", label: isSeparated(view) ? "Propose" : "Announce" }]
      : []),
    { key: "act", num: "B:", label: "Act" },
    { key: "results", num: "C:", label: "Results" },
  ];
}

/** Where the player is in the round: the index of the current step of stepsOf. */
function stepOf(view: PlayerView, steps: readonly StepDef[]): number {
  const part = partOf(view);
  return steps.findIndex((s) => s.key === (part ?? "results"));
}

/**
 * The far side of the table, along the top: what everyone shares. The part and the round, where the
 * round is, the shared cards (health, the players, results, messages, the key), recording, the time left.
 */
export function TopBar({
  view,
  conn,
  shared,
  guide,
  moves,
}: {
  view: PlayerView;
  conn: PlayerConnection;
  shared: ReactNode;
  /** The moves to Part B so far (usePartMoves): each is marked once. */
  moves: number;
  /** The Guide button (the play screen's notes, Guide.tsx). */
  guide?: ReactNode;
}) {
  useNow(); // redraw the countdown each second
  const limit = view.roundSpec?.timeLimitSec;
  const left =
    limit && view.roundStartedTs && view.phase === "round_active"
      ? limit * 1000 - roundActiveMs(view, conn.clock.now())
      : null;
  const stage = view.stage;
  const steps = stepsOf(view);
  const step = stepOf(view, steps);
  const part = partOf(view);
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  return (
    <header className="gm-top" data-testid="round-track">
      <span className="gm-stage" data-testid="stage">
        {stage ? `${stageName(view.skin, stage.stage)} · round ${stage.round} of ${stage.rounds}` : "–"}
      </span>
      {stage && hasWeather(stage.stage, stage.round) && (
        <span
          className="gm-weather-round small muted"
          data-tip="Weather comes at the end of this round, after everyone's uses: a Shelter works only in such a round. Only the player who knows the ground types sees where it hits"
          data-testid="weather-round"
        >
          weather this round
        </span>
      )}
      {moves > 0 && <span key={moves} className="gm-top-wash" aria-hidden="true" />}
      <span
        key={`${part}-${moves}`}
        className={`gm-steps${moves > 0 ? " moved" : ""}`}
        data-tour="steps"
        data-testid="round-part"
      >
        <Stepper steps={steps} current={step} completed={(i) => i < step} />
      </span>
      {view.paused && <StatusTag tone="warn">paused</StatusTag>}
      {part === "act" && view.me.lockedIn && waiting > 0 && (
        <span className="small muted">
          waiting for {waiting} player{waiting === 1 ? "" : "s"}
        </span>
      )}
      <span className="spacer" />
      {shared}
      <span className="spacer" />
      {guide}
      <RecordingTag conn={conn} view={view} />
      {left !== null && (
        <span
          className={`gm-timer${left < 60_000 ? " t-warn" : ""}`}
          data-tip={
            part === "propose"
              ? "Time left in this round, for both parts. If it runs out before everyone has proposed, nobody acts this round"
              : "Time left in this round. When it runs out, everyone's plan counts as locked in"
          }
          data-testid="timer"
        >
          <Icon name="timeline" size={20} />
          {fmtDuration(Math.max(0, left))}
        </span>
      )}
    </header>
  );
}
