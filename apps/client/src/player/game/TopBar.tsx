import { hasWeather, type PlayerView, roundActiveMs } from "@wkwa/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { fmtDuration } from "../../common/format";
import { powerName, stageName } from "../../map/names";
import { Icon, StatusTag, type StepDef, Stepper, useNow } from "../../ui";
import type { PlayerConnection } from "../connection";
import { RecordingTag } from "../RecordingIndicator";
import { RoleBadge } from "./parts";
import { hasProposePart, isSeparated, partOf, type RoleMode, rolesOf } from "./tool";

/**
 * The steps of a round, as the top bar shows them: Part A (every round since rule set 14: separated,
 * "Propose for" the power the player's knowledge fits; aligned, "Announce" their own plan), Part B, the
 * results.
 * Each part carries the badge of the role it is played as (rolesOf): hollow, the power the player
 * proposes for; filled, their own. The current part also names it ("Propose for … Farm advisory"), so
 * the player always knows whose use a click makes.
 */
function stepsOf(view: PlayerView): StepDef[] {
  const part = partOf(view);
  const roles = rolesOf(view);
  const roleStep = (mode: RoleMode, num: string, label: string, as: string): StepDef => {
    const r = roles.find((x) => x.mode === mode);
    const on = part === mode;
    return {
      key: mode,
      num,
      label: on && r ? `${label} ${as}` : label,
      extra: r ? (
        <span className="gm-step-role" data-testid={on ? "role-now" : undefined}>
          <RoleBadge power={r.power} skin={view.skin} size="sm" outline={mode === "propose"} />
          {on && <strong>{powerName(view.skin, r.power)}</strong>}
        </span>
      ) : undefined,
    };
  };
  // the letters stay the same in both setups (an aligned round of an older rule set has no Part A, so it
  // starts at B)
  const own = view.me.power;
  const announce: StepDef = {
    key: "propose",
    num: "A:",
    label: part === "propose" ? "Announce your plan" : "Announce",
    extra: own ? (
      <span className="gm-step-role">
        <RoleBadge power={own} skin={view.skin} size="sm" />
      </span>
    ) : undefined,
  };
  return [
    ...(hasProposePart(view)
      ? [isSeparated(view) ? roleStep("propose", "A:", "Propose", "for") : announce]
      : []),
    roleStep("act", "B:", "Act", "as"),
    { key: "results", num: "C:", label: "Results" },
  ];
}

/** Where the player is in the round: the index of the current step of stepsOf. */
function stepOf(view: PlayerView, steps: readonly StepDef[]): number {
  const part = partOf(view);
  return steps.findIndex((s) => s.key === (part ?? "results"));
}

/**
 * Counts the moves from Part A to Part B while the screen is open, so the top bar can mark the moment
 * once (a calm wash over the bar, the new step rising in: docs/UI-RULES.md § 14).
 */
function usePartMoves(view: PlayerView): number {
  const prev = useRef(view.roundPart);
  const [moves, setMoves] = useState(0);
  useEffect(() => {
    if (prev.current === "propose" && view.roundPart === "act") setMoves((n) => n + 1);
    prev.current = view.roundPart;
  }, [view.roundPart]);
  return moves;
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
}: {
  view: PlayerView;
  conn: PlayerConnection;
  shared: ReactNode;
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
  const moves = usePartMoves(view);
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
