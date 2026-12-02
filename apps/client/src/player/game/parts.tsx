import { cellsOfUse, type PLabel, type PlayerView, type ProposalMark, type Skin } from "@wkwa/shared";
import type { CSSProperties, ReactNode } from "react";
import { ROLE_ICON } from "../../map/MapView";
import { powerName, skinOr, textOfUse } from "../../map/names";
import { Icon, kColour, kOnColour } from "../../ui";

/** A role's badge: a square in the power's colour with its icon (themed skins) or its letter (plain). */
export function RoleBadge({
  power,
  skin,
  size = "md",
  outline = false,
}: {
  power: PLabel | null;
  skin: Skin | null;
  size?: "sm" | "md" | "lg";
  outline?: boolean;
}) {
  if (!power)
    return (
      <span className={`role-badge ${size} none`} aria-hidden="true">
        ?
      </span>
    );
  const style = { "--k": kColour(power), "--k-on": kOnColour(power) } as CSSProperties;
  return (
    <span
      className={`role-badge ${size}${outline ? " outline" : ""}`}
      style={style}
      aria-label={powerName(skin, power)}
      role="img"
    >
      {skinOr(skin).mapIcons !== "plain" ? (
        <Icon name={ROLE_ICON[power]} size={size === "lg" ? 24 : size === "md" ? 20 : 16} />
      ) : (
        power.charAt(1)
      )}
    </span>
  );
}

/** Who a proposal is from, in words. */
function proposerText(view: PlayerView, p: ProposalMark): string {
  if (p.mine) return "You";
  if (p.seat === null) return "A player";
  const power = view.others.find((o) => o.seat === p.seat)?.power ?? null;
  return power ? `${powerName(view.skin, power)} (seat ${p.seat})` : `Seat ${p.seat}`;
}

/** One proposal as a line: the power it is for and what it does; pointing at it points out its cells. */
export function ProposalLine({
  view,
  p,
  onHighlight,
  showFrom = false,
  action,
}: {
  view: PlayerView;
  p: ProposalMark;
  onHighlight: (cells: string[] | null) => void;
  showFrom?: boolean;
  action?: ReactNode;
}) {
  const cells = cellsOfUse(view.map.board, p.use, view.map.cells);
  return (
    <div
      className="gm-line"
      data-testid="proposal"
      onPointerEnter={() => onHighlight(cells)}
      onPointerLeave={() => onHighlight(null)}
    >
      <RoleBadge power={p.power} skin={view.skin} size="sm" outline />
      <span className="grow">
        {showFrom && <span className="muted">{proposerText(view, p)}: </span>}
        {textOfUse(view.skin, p.use)}
        {p.forMe && (
          <>
            {" "}
            <span className="tag primary">for you</span>
          </>
        )}
      </span>
      {action}
    </div>
  );
}
