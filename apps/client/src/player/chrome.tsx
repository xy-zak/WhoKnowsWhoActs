import { type PlayerView, STEP_LABEL } from "@wkwa/shared";
import type { ReactNode } from "react";
import { type IconName, Panel, rem, type StepDef, Stepper } from "../ui";

/** Onboarding wayfinding: the steps this session uses, plus READY. */
export function OnboardingStepper({ v, current }: { v: PlayerView; current: string }) {
  const steps: StepDef[] = [
    ...v.onboardingSteps.map((k) => ({ key: k, label: STEP_LABEL[k] })),
    { key: "ready", label: "Ready" },
  ];
  const idx = Math.max(
    0,
    steps.findIndex((s) => s.key === current),
  );
  return <Stepper steps={steps} current={idx} completed={(i) => i < idx} />;
}

/**
 * The parts of a session and how long each takes, shown while a participant waits for a seat and
 * for the session to start. Keep in step with the table in config/consent.md (About this study).
 */
const SESSION_PLAN: ReadonlyArray<readonly [part: string, minutes: number]> = [
  ["Onboarding", 5],
  ["Practice · game A", 5],
  ["Play · game A", 15],
  ["Practice · game B", 5],
  ["Play · game B", 15],
  ["Wrap-up", 5],
];

export function SessionPlan() {
  const total = SESSION_PLAN.reduce((t, [, m]) => t + m, 0);
  return (
    <table className="session-plan" aria-label="How long the session takes">
      <tbody>
        {SESSION_PLAN.map(([part, m]) => (
          <tr key={part}>
            <td>{part}</td>
            <td>{m} min</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total</td>
          <td>{total} min</td>
        </tr>
      </tfoot>
    </table>
  );
}

/**
 * READY: onboarding done, waiting for the other players and for `waitingFor` (round 1, or the
 * facilitator's calibration). `children` (e.g. what comes next) goes under the heading.
 */
export function ReadyScreen({
  view,
  waitingFor,
  width,
  children,
}: {
  view: PlayerView;
  waitingFor: string;
  width?: number;
  children?: ReactNode;
}) {
  const ready = view.others.filter((o) => o.ready).length + 1;
  const total = view.others.length + 1;
  return (
    <Centered title="Ready" icon="ok" width={width}>
      <OnboardingStepper v={view} current="ready" />
      <h1>You're all set</h1>
      {children}
      <p className="muted">
        Waiting for the other players ({ready}/{total} ready) and for {waitingFor}
      </p>
    </Centered>
  );
}

export function Centered({
  title,
  icon,
  children,
  width = 640,
}: {
  title: string;
  icon?: IconName;
  children: ReactNode;
  width?: number;
}) {
  return (
    <div className="screen-center">
      <Panel title={title} icon={icon} style={{ maxWidth: rem(width), width: "100%", padding: "var(--s5)" }}>
        <div className="col" style={{ alignItems: "center", textAlign: "center", gap: "var(--s3)" }}>
          {children}
        </div>
      </Panel>
    </div>
  );
}
