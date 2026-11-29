import type { PlayerView, RoundSummary, StageResultView } from "@wkwa/shared";
import { pct, powerName, skinOr, stageName, textOfUse } from "../../map/names";
import { Button, Icon, Popup } from "../../ui";
import { BarsBlock } from "./HealthCard";
import { RoleBadge } from "./parts";

/** What comes next, in words ("round 3", "Setup 2" …). */
function nextText(view: PlayerView, summary: RoundSummary): string | null {
  const sk = skinOr(view.skin);
  if (view.stageResult === null) return `round ${summary.stageRound + 1}`;
  if (view.stage?.stage === "practice") return sk.stages.setup1;
  if (view.stage?.stage === "setup1") return sk.stages.setup2;
  return null;
}

/** Health before → after, written large. */
function HealthChange({ view, summary }: { view: PlayerView; summary: RoundSummary }) {
  const sk = skinOr(view.skin);
  const line = view.health?.collapseLine ?? 50;
  const up = summary.after.health - summary.before.health;
  return (
    <div className="tt-change">
      <span className="small strong">{sk.bars.health}</span>
      <span className="tt-change-row">
        <span className="muted">{pct(summary.before.health)} %</span>
        <span aria-hidden>→</span>
        <span className={`tt-big${summary.after.health < line ? " danger" : ""}`}>
          {pct(summary.after.health)} %
        </span>
        <span className={`tt-pill ${up > 0 ? "live" : up < 0 ? "danger" : ""}`}>
          {up > 0 ? "▲ " : up < 0 ? "▼ " : ""}
          {up === 0 ? "no change" : `${pct(Math.abs(up))}`}
        </span>
      </span>
    </div>
  );
}

/** Every use of the round, with its role. */
function UseList({ view, summary }: { view: PlayerView; summary: RoundSummary }) {
  const skin = view.skin;
  if (summary.uses.length === 0) return <span className="faint small">Nobody used their power.</span>;
  return (
    <div className="tt-uselist">
      {summary.uses.map((u) => (
        <div key={`${u.power}-${u.slot}-${u.regionId}`} className="tt-useline">
          <RoleBadge power={u.power} skin={skin} size="sm" />
          <span>
            <span className="muted">
              {powerName(skin, u.power)}
              {u.mine ? " (you)" : ""}:
            </span>{" "}
            <strong>{textOfUse(skin, u.use)}</strong>
            {u.effect && <span className="small muted"> · {u.effect}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Between rounds, beside the board (which shows each cell's change): health before → after,
 * every use of the round, my points.
 */
export function ResultsCard({
  view,
  summary,
  onReopen,
}: {
  view: PlayerView;
  summary: RoundSummary;
  onReopen: () => void;
}) {
  const sk = skinOr(view.skin);
  const next = nextText(view, summary);
  return (
    <section className="tt-card tt-results" aria-label="Results of the round" data-testid="results-card">
      <span className="tt-title">
        <Icon name="done" size={20} /> Round {summary.stageRound} results
      </span>
      <HealthChange view={view} summary={summary} />
      {summary.myPoints !== null && (
        <div className="tt-score">
          <Icon name="score" /> Your points this round <strong>+{pct(summary.myPoints)}</strong>
          {view.me.score ? <span className="muted small"> · score {pct(view.me.score.total)}</span> : null}
        </div>
      )}
      <span className="small muted">
        On the board: each changed cell shows its level before → after. Weather this round:{" "}
        {summary.weather.wetter.length} {sk.terms.wetter}, {summary.weather.drier.length} {sk.terms.drier}.
      </span>
      <span className="small strong">Every use this round</span>
      <UseList view={view} summary={summary} />
      <span className="tt-hint">
        <Icon name="idle" />{" "}
        {next ? `Waiting for the facilitator to start ${next}` : "Waiting for the facilitator"}
      </span>
      <Button icon="review" onClick={onReopen} tip="Show the summary of the round again">
        Round summary
      </Button>
    </section>
  );
}

/** At the end of a round: a short summary (and, at the end of a part, its result), then the board. */
export function RoundSummaryPopup({
  view,
  summary,
  onClose,
}: {
  view: PlayerView;
  summary: RoundSummary;
  onClose: () => void;
}) {
  const next = nextText(view, summary);
  return (
    <Popup
      title={`${stageName(view.skin, view.stage?.stage)} · round ${summary.stageRound} complete`}
      icon="done"
      width={720}
      onClose={onClose}
      footer={
        <>
          <span className="muted cursor small">
            {next ? `Waiting for the facilitator to start ${next}` : "Waiting for the facilitator"}
          </span>
          <span className="spacer" />
          <Button
            variant="primary"
            icon="scenario"
            onClick={onClose}
            tip="Close this summary to see the changes on the board"
          >
            Look at the map
          </Button>
        </>
      }
    >
      <div className="col">
        {view.stageResult && <StageResultBlock view={view} result={view.stageResult} />}
        <HealthChange view={view} summary={summary} />
        {view.health && (
          <BarsBlock skin={view.skin} bars={summary.after.bars} line={view.health.collapseLine} />
        )}
        {summary.myPoints !== null && (
          <span>
            Your points this round: <strong>{pct(summary.myPoints)}</strong>
            {view.me.score ? ` · your score so far: ${pct(view.me.score.total)}` : ""}
          </span>
        )}
        <span className="small strong">Every use this round</span>
        <UseList view={view} summary={summary} />
      </div>
    </Popup>
  );
}

/** The end of a part of the game: the collapse check, then every player's score (revealed now). */
export function StageResultBlock({ view, result }: { view: PlayerView; result: StageResultView }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const seats = [
    { seat: view.me.seat, power: view.me.power },
    ...view.others.map((o) => ({ seat: o.seat, power: o.power })),
  ].sort((a, b) => a.seat - b.seat);
  return (
    <div className={`callout${result.collapsed ? " danger" : ""}`} data-testid="stage-result">
      <div className="strong">
        {stageName(skin, result.stage)} is over:{" "}
        {result.collapsed
          ? `${sk.bars.health} ${pct(result.health)} % is below the ${sk.terms.collapse} (${result.collapseLine} %): everyone loses this part`
          : `${sk.bars.health} ${pct(result.health)} % stayed above the ${sk.terms.collapse} (${result.collapseLine} %)`}
      </div>
      <table className="grid" style={{ marginTop: "var(--s2)" }}>
        <tbody>
          {seats.map((s) => (
            <tr key={s.seat}>
              <td className="nowrap">
                <RoleBadge power={s.power} skin={skin} size="sm" /> {powerName(skin, s.power)}
                {s.seat === view.me.seat ? " (you)" : ""}
              </td>
              <td className="muted">seat {s.seat}</td>
              <td className="strong" style={{ textAlign: "right" }}>
                {pct(result.totals[s.seat] ?? 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
