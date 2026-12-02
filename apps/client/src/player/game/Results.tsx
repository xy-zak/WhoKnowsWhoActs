import type { PlayerView, RoundSummary, StageResultView } from "@wkwa/shared";
import { pct, powerName, skinOr, stageName, textOfUse } from "../../map/names";
import { GridTable } from "../../ui";
import { RoleBadge } from "./parts";

/** What comes next, in words ("round 3", "Setup 2" …). */
export function nextText(view: PlayerView, summary: RoundSummary): string | null {
  const sk = skinOr(view.skin);
  if (view.stageResult === null) return `round ${summary.stageRound + 1}`;
  if (view.stage?.stage === "practice") return sk.stages.setup1;
  if (view.stage?.stage === "setup1") return sk.stages.setup2;
  return null;
}

/**
 * Between rounds, on the results card that comes down over the board (the board shows each cell's
 * change): the end of the part when it is over, health before → after, the player's points and
 * every use of the round.
 */
export function RoundResults({ view, summary }: { view: PlayerView; summary: RoundSummary }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const line = view.health?.collapseLine ?? 50;
  const up = summary.after.health - summary.before.health;
  return (
    <div className="col gap-3" data-testid="results-card">
      {view.stageResult && <StageResultBlock view={view} result={view.stageResult} />}
      <p className="m-0">
        {sk.bars.health} <span className="muted">{pct(summary.before.health)} % →</span>{" "}
        <strong className={summary.after.health < line ? "t-danger" : undefined}>
          {pct(summary.after.health)} %
        </strong>{" "}
        <span className={up > 0 ? "t-live" : up < 0 ? "t-danger" : "muted"}>
          {up > 0 ? `▲ ${pct(up)}` : up < 0 ? `▼ ${pct(-up)}` : "no change"}
        </span>
      </p>
      {summary.myPoints !== null && (
        <p className="m-0">
          Your points this round <strong>+{pct(summary.myPoints)}</strong>
          {view.me.score && <span className="muted"> · score {pct(view.me.score.total)}</span>}
        </p>
      )}
      <div className="col gap-1">
        <span className="label">Every use this round</span>
        {summary.uses.length === 0 && <span className="faint small">Nobody used their power.</span>}
        {summary.uses.map((u) => (
          <div key={`${u.power}-${u.slot}-${u.regionId}`} className="gm-line small">
            <RoleBadge power={u.power} skin={skin} size="sm" />
            <span className="grow">
              <span className="muted">
                {powerName(skin, u.power)}
                {u.mine ? " (you)" : ""}:
              </span>{" "}
              {textOfUse(skin, u.use)}
              {u.effect && <span className="muted"> · {u.effect}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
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
    <div className={`callout${result.collapsed ? " danger" : " live"}`} data-testid="stage-result">
      <p className="strong">
        {stageName(skin, result.stage)} is over:{" "}
        {result.collapsed
          ? `${sk.bars.health} ${pct(result.health)} % is below the ${sk.terms.collapse} (${result.collapseLine} %): everyone loses this part`
          : `${sk.bars.health} ${pct(result.health)} % stayed above the ${sk.terms.collapse} (${result.collapseLine} %)`}
      </p>
      <GridTable head={["Role", "Seat", "Score"]}>
        {seats.map((s) => (
          <tr key={s.seat}>
            <td>
              {powerName(skin, s.power)}
              {s.seat === view.me.seat ? " (you)" : ""}
            </td>
            <td className="muted">{s.seat}</td>
            <td className="num strong">{pct(result.totals[s.seat] ?? 0)}</td>
          </tr>
        ))}
      </GridTable>
    </div>
  );
}
