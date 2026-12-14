import { BAR_IDS, type Bars, type PLabel, type PlayerView, weightsBars } from "@wkwa/shared";
import type { CSSProperties, ReactNode } from "react";
import { Trend } from "../../map/HealthBars";
import { pct, powerName, skinOr } from "../../map/names";
import { PointSquare } from "../../map/roleLook";
import { kColour } from "../../ui";
import { RoleBadge } from "./parts";
import { partOf } from "./tool";

/** What each bar measures, after its name (the share it is of). */
const BAR_WHAT: Record<keyof Bars, string> = {
  groundwater: "average",
  food: "at a good level",
  nature: "alive",
};

/**
 * One bar of the shared health, as a row: its name and what it measures, a horizontal bar with the
 * collapse line marked on it, its value, and (in a round) where it is heading with the player's own
 * plan. The lowest bar is the one that sets system health: it is ringed and named so.
 */
function BarRow({
  name,
  what,
  value,
  line,
  lowest,
  after,
  tip,
}: {
  name: string;
  what: string;
  value: number;
  line: number;
  lowest: boolean;
  after?: number;
  tip: string;
}) {
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  const ghost = after === undefined ? null : clamp(after);
  return (
    <div
      className={`gm-bar${lowest ? " lowest" : ""}${value < line ? " below" : ""}`}
      data-tip={tip}
      data-testid={`bar-${name}`}
    >
      <span className="gm-bar-name">
        {name} <span className="faint">({what})</span>
      </span>
      <span className="gm-bar-value">
        {pct(value)} %{after !== undefined && <Trend from={value} to={after} what={name} />}
      </span>
      <span className="gm-bar-track" aria-hidden="true">
        {ghost !== null && <span className="gm-bar-ghost" style={{ width: `${ghost}%` }} />}
        <span className="gm-bar-fill" style={{ width: `${clamp(value)}%` }} />
        <span className="gm-bar-line" style={{ left: `${line}%` }} />
      </span>
    </div>
  );
}

/** A titled part of the side panel. */
function Section({
  title,
  tour,
  testid,
  off = false,
  children,
}: {
  title: string;
  tour?: string;
  testid?: string;
  /** Not in play now: greyed (your score while you advise another role in Part A). */
  off?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`gm-side-sec${off ? " off" : ""}`}
      data-tour={tour}
      data-testid={testid}
      aria-disabled={off || undefined}
    >
      <h3 className="label m-0">{title}</h3>
      {children}
    </section>
  );
}

/**
 * The right side of the table, always open: what the round comes to. System health (shared: the
 * lowest of the three bars, each drawn as a bar with the collapse line), then the player's own score,
 * then every player's score (the others' stay hidden until a part ends, when they are revealed here);
 * between rounds what the round did to health and to the player's points.
 * docs/UI-RULES.md § 20.1.
 */
export function Side({
  view,
  healthForecast = null,
}: {
  view: PlayerView;
  /** The bars after this round with only the player's own plan, and the use under the pointer (AR-74). */
  healthForecast?: { bars: Bars; health: number } | null;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const h = view.health;
  const summary = view.summary;
  const between = view.phase === "round_complete" && summary !== null && summary.round === view.round;
  const result = view.stageResult;
  const below = h ? h.health < h.collapseLine : false;
  const lowest = h ? BAR_IDS.reduce((a, b) => (h.bars[b] < h.bars[a] ? b : a), BAR_IDS[0]) : null;
  const forecast = between ? null : healthForecast;
  const healthTip = h
    ? `${sk.bars.health} is the lowest of the three bars, shared by everyone. If it ends a setup below the ${sk.terms.collapse} (${h.collapseLine} %), everyone loses that setup, whatever their own score`
    : "";
  // rule set 15 weighs the farms bar by crop yield and the nature bar by habitat value (the same words
  // for every player: they say what weighs, never how much a cell does)
  const weighted = weightsBars(view.rules);
  const barTips: Record<keyof Bars, string> = {
    groundwater: `${sk.bars.groundwater}: all the water on the map, as a share of the most it can hold (every cell at level 4)`,
    food: weighted
      ? `${sk.bars.food}: the share of ${sk.land.farm.toLowerCase()} cells alive and at a good level, each counted by its ${sk.terms.block}'s ${sk.layers.Kd.name.toLowerCase()} (a high-yield ${sk.land.farm.toLowerCase()} counts more)`
      : `${sk.bars.food}: the share of ${sk.land.farm.toLowerCase()} cells alive and at a good level`,
    nature: weighted
      ? `${sk.bars.nature}: the share of ${sk.land.nature.toLowerCase()} cells still alive (not ${sk.terms.lost}), each counted by its ${sk.layers.Kc.name.toLowerCase()} (a cell worth nothing does not count)`
      : `${sk.bars.nature}: the share of ${sk.land.nature.toLowerCase()} cells still alive (not ${sk.terms.lost})`,
  };
  const healthUp = between && summary ? summary.after.health - summary.before.health : 0;

  // every seat at the table, by seat; the others' scores only once the part is over
  const seats: { seat: number; power: PLabel | null; me: boolean }[] = [
    { seat: view.me.seat, power: view.me.power, me: true },
    ...view.others.filter((o) => !o.withdrawn).map((o) => ({ seat: o.seat, power: o.power, me: false })),
  ].sort((a, b) => a.seat - b.seat);

  return (
    <aside className="gm-side" aria-label="Health and scores" data-testid="side">
      {between && summary && (
        <p className="gm-side-round m-0" data-testid="results-card">
          Round {summary.stageRound} results
        </p>
      )}
      {h && (
        <Section title={`${sk.bars.health}, shared`} tour="shared" testid="health">
          <div className="gm-health" data-tip={healthTip}>
            <span className={`gm-health-big${below ? " t-danger" : ""}`}>{pct(h.health)} %</span>
            {forecast && (
              <Trend
                from={h.health}
                to={forecast.health}
                warn={forecast.health < h.collapseLine}
                what={sk.bars.health}
              />
            )}
            {between && healthUp !== 0 && (
              <span
                className={`small ${healthUp > 0 ? "t-live" : "t-danger"}`}
                data-tip={`${sk.bars.health} this round: ${pct(summary?.before.health ?? 0)} % → ${pct(summary?.after.health ?? 0)} %`}
              >
                {healthUp > 0 ? "▲" : "▼"} {pct(Math.abs(healthUp))} this round
              </span>
            )}
          </div>
          <p className={`small m-0${below ? " t-danger" : " muted"}`}>
            {below ? "⚠ below" : "✓ above"} the {sk.terms.collapse} ({h.collapseLine} %). It is the lowest of:
          </p>
          <div className="gm-bars">
            {BAR_IDS.map((b) => (
              <BarRow
                key={b}
                name={sk.bars[b]}
                what={BAR_WHAT[b]}
                value={h.bars[b]}
                line={h.collapseLine}
                lowest={b === lowest}
                after={forecast?.bars[b]}
                tip={barTips[b]}
              />
            ))}
          </div>
        </Section>
      )}

      {view.me.score && (
        <Section title="Your score" tour="score" testid="my-score" off={partOf(view) === "propose"}>
          <div
            className="gm-myscore"
            data-tip="Your points in this part of the game: only you see them until the part ends"
          >
            <PointSquare colour={view.me.power ? kColour(view.me.power) : undefined} />
            <span className="gm-myscore-n">{pct(view.me.score.total)}</span>
            {between && summary?.myPoints !== null && summary?.myPoints !== undefined ? (
              <span className="small t-live">+{pct(summary.myPoints)} this round</span>
            ) : (
              view.me.score.lastRound !== null && (
                <span className="small muted">+{pct(view.me.score.lastRound)} last round</span>
              )
            )}
          </div>
          <p className="small muted m-0">Only you see it until the part ends.</p>
        </Section>
      )}

      <Section
        title={result ? "Everyone's score" : "Everyone's score, at the end of the part"}
        tour="results"
      >
        <ul className="gm-scores" data-testid="scores">
          {seats.map((s) => {
            const total = result
              ? (result.totals[s.seat] ?? 0)
              : s.me
                ? (view.me.score?.total ?? null)
                : null;
            return (
              <li
                key={s.seat}
                className={s.me ? "me" : undefined}
                style={s.power ? ({ "--k": kColour(s.power) } as CSSProperties) : undefined}
              >
                <RoleBadge power={s.power} skin={skin} size="sm" />
                <span className="grow">
                  {s.power ? powerName(skin, s.power) : "Player"}
                  {s.me && <span className="faint"> (you)</span>}
                </span>
                <span
                  className="gm-scores-n"
                  data-tip={total === null ? "Revealed when this part of the game ends" : undefined}
                >
                  {total === null ? "?" : pct(total)}
                </span>
              </li>
            );
          })}
        </ul>
      </Section>
    </aside>
  );
}
