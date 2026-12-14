import {
  FORECAST_LAYER,
  LET_IN,
  type PLabel,
  type PlayerView,
  type ProposalMark,
  type Skin,
} from "@wkwa/shared";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ROLE_ICON } from "../../map/MapView";
import { powerName, skinOr } from "../../map/names";
import { PointSquare, SCORE_LOOK } from "../../map/roleLook";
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

/** The power of the seat that made a proposal (null: the session hides proposers, or it is unknown). */
export function proposerPower(view: PlayerView, p: ProposalMark): PLabel | null {
  if (p.mine) return view.me.power;
  return p.seat === null ? null : (view.others.find((o) => o.seat === p.seat)?.power ?? null);
}

/**
 * How a power scores, as a tiny worked example: what counts on a tile, then `→ +1`, with the
 * trophy in front for "points". No layer's values, no sentence; the words are the tip and the
 * accessible name. docs/UI-RULES.md § 20.4.
 */
export function ScoreSum({ power, skin }: { power: PLabel; skin: Skin | null }) {
  const look = SCORE_LOOK[power];
  const tip = look.tip(skin, LET_IN);
  return (
    <span className="gm-sum" role="img" aria-label={tip} data-tip={tip} data-testid={`score-sum-${power}`}>
      <PointSquare colour={kColour(power)} />
      {look.examples.map((ex) => (
        <span key={ex.pts} className="gm-sum-eq">
          {ex.earns(skin)}
          <span aria-hidden="true">→</span>
          <span className="gm-sum-pts">{ex.pts}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * Who holds the knowledge a power needs: the knowledge icon, then that seat's role badge (no seat
 * number: players know each other by role). Named after the role in its tip, so it is never colour alone. AR-76.
 */
export function LayerHolderPair({ view, seat }: { view: PlayerView; seat: number }) {
  const power =
    seat === view.me.seat ? view.me.power : (view.others.find((o) => o.seat === seat)?.power ?? null);
  const who = seat === view.me.seat ? "you" : `the ${power ? powerName(view.skin, power) : "another player"}`;
  const tip = `Your knowledge comes from ${who}`;
  return (
    <span className="gm-holder" role="img" aria-label={tip} data-tip={tip} data-testid="layer-holder">
      <Icon name="knowledge" size={16} />
      <RoleBadge power={power} skin={view.skin} size="sm" />
    </span>
  );
}

/**
 * The forecast: whether this player sees it (they hold the layer it comes with) and, when that layer
 * fits another seat's power (separated), whom they must pass it on to.
 */
export function forecastOf(view: PlayerView): { holder: boolean; passTo: PlayerView["me"]["proposesFor"] } {
  const holder = view.me.layer === FORECAST_LAYER;
  const fits = view.me.proposesFor;
  return { holder, passTo: holder && fits && fits.power !== view.me.power ? fits : null };
}

/**
 * Counts the moves from Part A to Part B while the screen is open, so the screen can mark the moment
 * once where it already shows the role (the top bar's wash, the role panel's card coming in, the
 * board's frame turning solid: docs/UI-RULES.md § 14). 0 until the first move.
 */
export function usePartMoves(view: PlayerView): number {
  const prev = useRef(view.roundPart);
  const [moves, setMoves] = useState(0);
  useEffect(() => {
    if (prev.current === "propose" && view.roundPart === "act") setMoves((n) => n + 1);
    prev.current = view.roundPart;
  }, [view.roundPart]);
  return moves;
}
