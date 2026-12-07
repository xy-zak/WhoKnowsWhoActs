import { FORECAST_LAYER, hasWeather, type PlayerView, roleOf, roundActiveMs, roundsText } from "@wkwa/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { fmtDuration } from "../../common/format";
import { layerName, powerName, stageName } from "../../map/names";
import { Icon, StatusTag, type StepDef, Stepper, useNow } from "../../ui";
import type { PlayerConnection } from "../connection";
import { RecordingTag } from "../RecordingIndicator";
import { forecastOf, RoleBadge } from "./parts";
import { hasProposePart, partOf, type RoleMode, rolesOf } from "./tool";

/**
 * The steps of a round, as the top bar shows them: Part A (separated rounds only), Part B, the results.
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
  return hasProposePart(view)
    ? [
        roleStep("propose", "A", "Propose", "for"),
        roleStep("act", "B", "Act", "as"),
        { key: "results", num: "", label: "Results" },
      ]
    : [roleStep("act", "", "Act", "as"), { key: "results", num: "", label: "Results" }];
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
 * The rounds of the part as dots (done and current filled), with the weather icon on the rounds that
 * have weather (a setup's rounds 2 to 5: it hits at their end, the start of rounds 3 to 6), so everyone
 * knows when a Shelter can be used. Only the forecast's holder sees where it hits: everyone else gets a grey ? beside each
 * weather icon; a holder whose knowledge fits another power (separated) gets, in a weather round, →
 * and that power's badge: the forecast is theirs to pass on. The words are the tip.
 */
function RoundTrack({ view }: { view: PlayerView }) {
  const st = view.stage;
  if (!st) return null;
  const skin = view.skin;
  const { holder, passTo } = forecastOf(view);
  const rounds = Array.from({ length: st.rounds }, (_, i) => i + 1);
  const wx = rounds.filter((r) => hasWeather(st.stage, r));
  // the seat that holds the forecast, when it is the layer this player's own power needs (and the session says)
  const ask =
    view.me.power && roleOf(view.me.power).layer.k === FORECAST_LAYER ? view.me.layerHolder?.seat : null;
  const where = holder
    ? passTo
      ? `You see where it hits: tell the ${powerName(skin, passTo.power)}${passTo.seat ? ` (seat ${passTo.seat})` : ""}, who can shelter a province`
      : "You see where it hits, on the board"
    : `Only the player who knows ${layerName(skin, FORECAST_LAYER).toLowerCase()} sees where it hits${ask ? `: ask seat ${ask}` : ""}`;
  const tip = wx.length
    ? `Round ${st.round} of ${st.rounds}. Weather in round${wx.length === 1 ? "" : "s"} ${roundsText(wx)}: it hits at the end of the round, so the next round starts with it. A Shelter works only in these rounds. ${where}`
    : `Round ${st.round} of ${st.rounds}. No weather in this part`;
  return (
    <span
      className="ascii-progress gm-rounds"
      role="img"
      aria-label={tip}
      data-tip={tip}
      data-testid="round-dots"
    >
      {rounds.map((r) => (
        <span
          key={r}
          className={`gm-round ${r <= st.round ? "on" : "off"}`}
          data-weather={wx.includes(r) || undefined}
        >
          {wx.includes(r) ? (
            <>
              <Icon name="weather" size={16} />
              {!holder && <span className="gm-round-q">?</span>}
            </>
          ) : (
            <i />
          )}
        </span>
      ))}
      {passTo && wx.includes(st.round) && (
        <span className="gm-pass">
          <span aria-hidden="true">→</span>
          <RoleBadge power={passTo.power} skin={skin} size="sm" />
        </span>
      )}
    </span>
  );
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
      <RoundTrack view={view} />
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
