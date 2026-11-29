import { type PlayerView, roundActiveMs } from "@wkwa/shared";
import { fmtDuration } from "../../common/format";
import { stageName } from "../../map/names";
import { Icon, useNow } from "../../ui";
import type { PlayerConnection } from "../connection";
import { RecordingTag } from "../RecordingIndicator";

/** One step of a round, as the track shows it. */
interface Step {
  id: string;
  label: string;
  state: "done" | "now" | "next" | "ongoing";
  tip: string;
}

/** The steps of a round and where the player is in them. */
export function roundSteps(view: PlayerView): Step[] {
  const me = view.me;
  const n = me.plan.length;
  const planned = me.plan.filter(Boolean).length;
  const active = view.phase === "round_active";
  const over = view.phase !== "round_active";
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  return [
    {
      id: "weather",
      label: "Weather",
      state: "done",
      tip: "The round starts with this round's weather on the map: rain (+1) and sun (−1)",
    },
    {
      id: "talk",
      label: "Talk & propose",
      state: active ? "ongoing" : "done",
      tip: "Talk with the others. Propose uses for the role your knowledge fits: everyone sees a proposal; it changes nothing",
    },
    {
      id: "plan",
      label: `Plan your uses ${planned}/${n}`,
      state: over || me.lockedIn ? "done" : "now",
      tip: "Click a cell on the map to plan a use of your power. Only you see your plan. An empty use is a pass",
    },
    {
      id: "lock",
      label: me.lockedIn && active ? `Locked in · waiting for ${waiting}` : "Lock in",
      state: over ? "done" : me.lockedIn ? "now" : "next",
      tip: "Lock in when your plan is final. The round ends when everyone has locked in, or when time runs out",
    },
    {
      id: "results",
      label: "Results",
      state: over ? "now" : "next",
      tip: "Every use takes effect at once; then you see what changed",
    },
  ];
}

/** The top of the table: which part and round this is, the steps of the round, the time left. */
export function RoundTrack({ view, conn }: { view: PlayerView; conn: PlayerConnection }) {
  useNow(); // redraw the countdown each second
  const limit = view.roundSpec?.timeLimitSec;
  let left: number | null = null;
  if (limit && view.roundStartedTs && view.phase === "round_active")
    left = limit * 1000 - roundActiveMs(view, conn.clock.now());
  const stage = view.stage;
  const steps = roundSteps(view);
  return (
    <header className="tt-card tt-track" data-testid="round-track">
      <div className="tt-track-stage">
        <span className="tt-track-name" data-testid="stage">
          {stage ? `${stageName(view.skin, stage.stage)} · round ${stage.round}/${stage.rounds}` : "–"}
        </span>
        {stage && (
          <span
            className="tt-pips"
            aria-hidden
            data-tip={`Round ${stage.round} of ${stage.rounds} in this part`}
          >
            {Array.from({ length: stage.rounds }, (_, i) => i + 1).map((n) => (
              <span
                key={`pip-${n}`}
                className={`tt-pip${n < stage.round ? " done" : n === stage.round ? " now" : ""}`}
              />
            ))}
          </span>
        )}
      </div>
      <ol className="tt-steps" aria-label="Steps of this round">
        {steps.map((s, i) => (
          <li key={s.id} className={`tt-step ${s.state}`} data-tip={s.tip} data-step={s.id}>
            <span className="tt-step-n">{s.state === "done" ? <Icon name="ok" /> : i + 1}</span>
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
      <div className="tt-track-right">
        <RecordingTag conn={conn} view={view} />
        {left !== null && (
          <span
            className={`tt-timer${left < 60_000 ? " low" : ""}`}
            data-tip="Time left in this round. When it runs out, everyone's plan counts as locked in"
            data-testid="timer"
          >
            <Icon name="timeline" size={20} />
            {fmtDuration(Math.max(0, left))}
          </span>
        )}
      </div>
    </header>
  );
}
