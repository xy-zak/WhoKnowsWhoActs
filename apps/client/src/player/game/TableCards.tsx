import type { PlayerView } from "@wkwa/shared";
import { layerName, powerName } from "../../map/names";
import { Icon, LabelTag } from "../../ui";
import { ProposalLine, RoleBadge } from "./parts";

/**
 * The other players around the table: their role (one colour each: their power's), whether they
 * are still planning or have locked in, and what they proposed this round.
 */
export function TableCards({
  view,
  onHighlight,
}: {
  view: PlayerView;
  onHighlight: (cells: string[] | null) => void;
}) {
  const skin = view.skin;
  const hidden = view.proposals.filter((p) => !p.mine && p.seat === null);
  return (
    <section className="tt-card tt-table" aria-label="Other players">
      <span className="tt-title">
        <Icon name="seats" size={20} /> Around the table
      </span>
      {view.others.map((o) => {
        const theirs = view.proposals.filter((p) => p.seat === o.seat && !p.mine);
        const status = o.withdrawn
          ? { cls: "", text: "left" }
          : !o.connected
            ? { cls: "danger", text: "offline" }
            : view.phase === "round_active"
              ? o.lockedIn
                ? { cls: "live", text: "locked in" }
                : { cls: "warn", text: "planning" }
              : { cls: "", text: "ready" };
        return (
          <div key={o.seat} className="tt-seat" data-testid={`seat-${o.seat}`}>
            <div className="tt-seat-head">
              <RoleBadge power={o.power} skin={skin} />
              <span className="tt-seat-name">
                <strong>{powerName(skin, o.power)}</strong>
                <span className="muted small">seat {o.seat}</span>
              </span>
              <span className="spacer" />
              <span className={`tt-pill ${status.cls}`} data-tip={`Seat ${o.seat}: ${status.text}`}>
                {status.cls === "live" && <Icon name="lock" />}
                {status.cls === "warn" && <Icon name="idle" />}
                {status.cls === "danger" && <Icon name="disconnected" />}
                {status.text}
              </span>
            </div>
            {o.layer && (
              <div className="small muted">
                knows <LabelTag label={o.layer} /> {layerName(skin, o.layer)}
              </div>
            )}
            {theirs.length > 0 && (
              <div className="tt-seat-proposals">
                {theirs.map((p) => (
                  <ProposalLine key={p.seq} view={view} p={p} onHighlight={onHighlight} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {hidden.length > 0 && (
        <div className="tt-seat">
          <span className="small muted">Proposals (who made them is not shown)</span>
          {hidden.map((p) => (
            <ProposalLine key={p.seq} view={view} p={p} onHighlight={onHighlight} />
          ))}
        </div>
      )}
    </section>
  );
}
