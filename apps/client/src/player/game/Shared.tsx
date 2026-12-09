import type { PlayerView } from "@wkwa/shared";
import { MapLegend } from "../../map/MapView";
import { Callout, Icon } from "../../ui";
import { PullCard } from "./Card";

/**
 * Along the top: the facilitator's messages and the key to the board. Each is a tab; its card drops
 * down over the board. A new message comes down by itself until put back. System health, the scores
 * and the round's results are in the side panel, always open (Side). docs/UI-RULES.md § 20.1.
 */
export function SharedCards({
  view,
  messagePinned,
  onMessageDone,
}: {
  view: PlayerView;
  messagePinned: boolean;
  onMessageDone: () => void;
}) {
  const skin = view.skin;
  const layers = view.map.layer ? [view.map.layer] : [];
  return (
    <div className="gm-shared">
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
        <MapLegend skin={skin} layers={layers} effects={view.me.power} />
      </PullCard>
    </div>
  );
}
