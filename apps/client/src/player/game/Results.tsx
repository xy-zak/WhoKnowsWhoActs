import type { PlayerView, RoundSummary, StageResultView } from "@wkwa/shared";
import { pct, powerName, skinOr, stageName } from "../../map/names";
import { GridTable } from "../../ui";

/** What comes next, in words ("round 3", "Setup 2" …). */
export function nextText(view: PlayerView, summary: RoundSummary): string | null {
  if (view.stageResult === null) return `round ${summary.stageRound + 1}`;
  const next = view.stage?.next ?? null;
  return next ? stageName(view.skin, next) : null;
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
        {!result.checked
          ? `${sk.bars.health} ${pct(result.health)} %. This part only practised: nothing is lost`
          : result.collapsed
            ? `${sk.bars.health} ${pct(result.health)} % is below the ${sk.terms.collapse} (${result.collapseLine} %): everyone loses this part`
            : `${sk.bars.health} ${pct(result.health)} % stayed above the ${sk.terms.collapse} (${result.collapseLine} %)`}
      </p>
      <GridTable head={["Role", "Score"]}>
        {seats.map((s) => (
          <tr key={s.seat}>
            <td>
              {powerName(skin, s.power)}
              {s.seat === view.me.seat ? " (you)" : ""}
            </td>
            <td className="num strong">{pct(result.totals[s.seat] ?? 0)}</td>
          </tr>
        ))}
      </GridTable>
    </div>
  );
}
