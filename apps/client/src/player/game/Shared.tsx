import type { PlayerView } from "@wkwa/shared";
import { HealthBars } from "../../map/HealthBars";
import { MapLegend } from "../../map/MapView";
import { pct, powerName, skinOr } from "../../map/names";
import { Callout, Icon, StatusTag, type Tone } from "../../ui";
import { PullCard } from "./Card";
import { RoleBadge } from "./parts";
import { RoundResults } from "./Results";

/** A seat's state at the table, as a status tag. */
function seatState(view: PlayerView, o: PlayerView["others"][number]): { tone: Tone; text: string } {
  if (o.withdrawn) return { tone: "neutral", text: "left" };
  if (!o.connected) return { tone: "danger", text: "offline" };
  if (view.phase !== "round_active") return { tone: "neutral", text: "ready" };
  return o.lockedIn ? { tone: "live", text: "locked in" } : { tone: "warn", text: "planning" };
}

/**
 * What everyone at the table shares, along the top: system health, the other players, the round's
 * results, the facilitator's messages and the key to the board. Each is a tab; its card drops down
 * over the board. Results and a new message come down by themselves until put back.
 * docs/UI-RULES.md § 20.1.
 */
export function SharedCards({
  view,
  resultsPinned,
  onResultsDone,
  messagePinned,
  onMessageDone,
}: {
  view: PlayerView;
  resultsPinned: boolean;
  onResultsDone: () => void;
  messagePinned: boolean;
  onMessageDone: () => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const h = view.health;
  const below = h ? h.health < h.collapseLine : false;
  const summary = view.summary;
  const between = view.phase === "round_complete" && summary !== null && summary.round === view.round;
  const layers = view.map.layer ? [view.map.layer] : [];
  return (
    <div className="gm-shared">
      {h && (
        <PullCard
          edge="top"
          title={`${sk.bars.health}, shared`}
          tabLabel={`${sk.bars.health}: ${pct(h.health)} %${below ? `, below the ${sk.terms.collapse}` : ""}`}
          tab={
            <span className={`gm-count${below ? " t-danger" : ""}`}>
              <Icon name="health" size={20} />
              <span>{pct(h.health)} %</span>
            </span>
          }
        >
          <HealthBars skin={skin} bars={h.bars} health={h.health} line={h.collapseLine} stacked />
        </PullCard>
      )}
      <PullCard
        edge="top"
        title="The other players"
        tabLabel={`The other players: ${view.others.filter((o) => o.lockedIn).length} of ${view.others.length} locked in`}
        tab={
          <span className="gm-seats">
            {view.others.map((o) => (
              <span key={o.seat} className={`gm-seat${o.lockedIn ? " in" : ""}${o.connected ? "" : " off"}`}>
                <RoleBadge power={o.power} skin={skin} size="sm" />
              </span>
            ))}
          </span>
        }
      >
        <div className="col gap-2">
          {view.others.map((o) => {
            const state = seatState(view, o);
            return (
              <div key={o.seat} className="gm-line" data-testid={`seat-${o.seat}`}>
                <RoleBadge power={o.power} skin={skin} />
                <span className="grow">
                  {powerName(skin, o.power)} <span className="faint small">seat {o.seat}</span>
                </span>
                <StatusTag tone={state.tone} tip={`Seat ${o.seat}: ${state.text}`}>
                  {state.text}
                </StatusTag>
              </div>
            );
          })}
        </div>
      </PullCard>
      {between && summary && (
        <PullCard
          edge="top"
          title={`Round ${summary.stageRound} results`}
          pinned={resultsPinned}
          onUnpin={onResultsDone}
          className="gm-results"
          tab={<Icon name="results" size={20} />}
        >
          <RoundResults view={view} summary={summary} />
        </PullCard>
      )}
      {view.broadcasts.length > 0 && (
        <PullCard
          edge="top"
          title="Messages from the facilitator"
          pinned={messagePinned}
          onUnpin={onMessageDone}
          alert={messagePinned}
          tab={
            <span className="gm-count">
              <Icon name="broadcast" size={20} />
              <span>{view.broadcasts.length}</span>
            </span>
          }
        >
          <div className="col">
            {view.broadcasts
              .slice()
              .reverse()
              .map((b) => (
                <Callout key={b.seq} tone="warn" icon="broadcast">
                  {b.text}
                </Callout>
              ))}
          </div>
        </PullCard>
      )}
      <PullCard edge="top" title="Key to the board" className="gm-key" tab={<Icon name="legend" size={20} />}>
        <MapLegend skin={skin} layers={layers} effects={between ? null : view.me.power} />
      </PullCard>
    </div>
  );
}
