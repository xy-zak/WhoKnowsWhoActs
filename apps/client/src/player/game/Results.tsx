import {
  cellsOfUse,
  LET_IN,
  type PlayerView,
  PROVINCES,
  type Province,
  type RoundSummary,
  type StageResultView,
  tendedProvinces,
} from "@wkwa/shared";
import type { CSSProperties } from "react";
import { pct, powerName, provinceName, skinOr, stageName, textOfUse } from "../../map/names";
import { GridTable, Icon, kColour, LabelTag } from "../../ui";
import { RoleBadge } from "./parts";
import { numbersOf } from "./tool";

/** What comes next, in words ("round 3", "Setup 2" …). */
export function nextText(view: PlayerView, summary: RoundSummary): string | null {
  if (view.stageResult === null) return `round ${summary.stageRound + 1}`;
  const next = view.stage?.next ?? null;
  return next ? stageName(view.skin, next) : null;
}

/** The provinces no use of the round tended (reached 2 of their cells), which dried out (every use of the round is in the summary). */
export function untendedOf(view: PlayerView, summary: RoundSummary): Province[] {
  const tended = tendedProvinces(
    view.map.board,
    summary.uses.map((u) => u.use),
    numbersOf(view),
  );
  return PROVINCES.filter((p) => !tended.has(p));
}

/**
 * Between rounds, on the results card that comes down over the board (the board shows each cell's
 * change): the end of the part when it is over, health before → after, the player's points and
 * every use of the round. The uses the player's knowledge served (AR-73: a separated adviser's
 * advice) stand out: the power's colour, a bigger badge, the knowledge mark and what they earned
 * in strong ink.
 */
export function RoundResults({ view, summary }: { view: PlayerView; summary: RoundSummary }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const line = view.health?.collapseLine ?? LET_IN.collapseLine;
  const up = summary.after.health - summary.before.health;
  const dried = untendedOf(view, summary);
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
      {dried.length > 0 && (
        <p
          className="m-0 gm-dried"
          data-tip={`No single use reached at least ${numbersOf(view).tendCells} cells of these provinces this round: every cell in them lost 1`}
          data-testid="dried"
        >
          <Icon name="drying" size={20} />
          <span className="muted">{sk.terms.untended} −1:</span>{" "}
          {dried.map((p) => provinceName(skin, p)).join(", ")}
        </p>
      )}
      {summary.myPoints !== null && (
        <p
          className="m-0"
          data-tip="You are paid for what your own uses did: the others' uses change the map and health, never your points"
        >
          Your points this round <strong>+{pct(summary.myPoints)}</strong>
          {view.me.score && <span className="muted"> · score {pct(view.me.score.total)}</span>}
        </p>
      )}
      <div className="col gap-1">
        <span className="label">Every use this round</span>
        {summary.uses.length === 0 && <span className="faint small">Nobody used their power.</span>}
        {summary.uses.map((u) => (
          <div
            key={`${u.power}-${u.slot}-${u.regionId}`}
            className={`gm-line small gm-use${u.advised ? " advised" : ""}`}
            style={u.advised ? ({ "--k": kColour(u.power) } as CSSProperties) : undefined}
            data-testid={u.advised ? "advised-use" : undefined}
          >
            <RoleBadge power={u.power} skin={skin} size={u.advised ? "md" : "sm"} />
            <span className="grow">
              <span className="muted">
                {powerName(skin, u.power)}
                {u.mine ? " (you)" : ""}:
              </span>{" "}
              {textOfUse(skin, u.use)}
              {u.use.power === "well" &&
                ` reaching ${cellsOfUse(view.map.board, u.use, view.map.cells).join(", ")}`}
              {u.effect && <span className={u.advised ? "strong" : "muted"}> · {u.effect}</span>}
            </span>
            {u.advised && view.me.layer && (
              <span className="gm-served">
                <Icon name="knowledge" size={16} />
                <LabelTag
                  label={view.me.layer}
                  tip={`Your knowledge served this: the ${powerName(skin, u.power)}'s use and what it earned.`}
                  filled
                />
              </span>
            )}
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
        {!result.checked
          ? `${sk.bars.health} ${pct(result.health)} %. This part only practised: nothing is lost`
          : result.collapsed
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
