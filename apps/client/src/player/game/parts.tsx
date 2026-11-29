import { cellsOfUse, type PLabel, type PlayerView, type ProposalMark, type Skin } from "@wkwa/shared";
import { ROLE_ICON } from "../../map/MapView";
import { powerName, skinOr, textOfUse } from "../../map/names";
import { Icon, kColour, kOnColour } from "../../ui";

/** A role's badge: the power's colour with its icon (themed skins) or its letter (plain skins). */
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
  if (!power) return <span className={`tt-role ${size} none`}>?</span>;
  const themed = skinOr(skin).mapIcons !== "plain";
  return (
    <span
      className={`tt-role ${size}${outline ? " outline" : ""}`}
      style={
        outline
          ? { borderColor: kColour(power), color: kColour(power) }
          : { background: kColour(power), borderColor: kColour(power), color: kOnColour(power) }
      }
      aria-label={powerName(skin, power)}
      role="img"
    >
      {themed ? (
        <Icon name={ROLE_ICON[power]} size={size === "lg" ? 24 : size === "md" ? 20 : 16} />
      ) : (
        power.charAt(1)
      )}
    </span>
  );
}

/** Who a proposal is from, in words. */
export function proposerText(view: PlayerView, p: ProposalMark): string {
  if (p.mine) return "You";
  if (p.seat === null) return "A player";
  const power = view.others.find((o) => o.seat === p.seat)?.power ?? null;
  return power ? `${powerName(view.skin, power)} (seat ${p.seat})` : `Seat ${p.seat}`;
}

/** One proposal as a line: the power it is for, what it does; pointing at it points out its cells. */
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
  action?: React.ReactNode;
}) {
  const cells = cellsOfUse(view.map.board, p.use);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pointing at a proposal only highlights its cells
    <div
      className={`tt-proposal${p.forMe ? " for-me" : ""}`}
      data-testid="proposal"
      onPointerEnter={() => onHighlight(cells)}
      onPointerLeave={() => onHighlight(null)}
    >
      <RoleBadge power={p.power} skin={view.skin} size="sm" outline />
      <span className="tt-proposal-text">
        {showFrom && <span className="muted">{proposerText(view, p)}: </span>}
        <strong>{textOfUse(view.skin, p.use)}</strong>
        {p.forMe && <span className="tt-pill primary">for you</span>}
      </span>
      {action}
    </div>
  );
}

/** "propose" or "decide" as a short word. */
export const kindWord = { propose: "Propose", decide: "Plan" } as const;

export { Icon };
