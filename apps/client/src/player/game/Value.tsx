import { signed } from "../../map/MapView";
import { PointSquare } from "../../map/roleLook";

/** What a use is worth to the player, worked out on their own screen (AR-75). */
export interface UseValue {
  points: number;
  /** In words, for the tip and the accessible name. */
  tip: string;
  /** The colour of the power it scores for (its point square). */
  colour?: string;
  /** It scores for another role (the one the player advises): its square is hollow. */
  theirs?: boolean;
}

/**
 * A use's value as a compact chip: the score icon and its signed points (`+6`). It is the player's
 * own number, from their own layer, so a proposal's chip is never sent to the others. The sentence is
 * the tip and the accessible name. docs/UI-RULES.md § 20.4.
 */
export function ValueChip({ value, preview = false }: { value: UseValue; preview?: boolean }) {
  return (
    <span
      className={`gm-value${preview ? " preview" : ""}${value.points < 0 ? " neg" : ""}`}
      role="img"
      aria-label={value.tip}
      data-tip={value.tip}
      data-testid="use-value"
    >
      <PointSquare colour={value.colour} hollow={value.theirs} />
      <span>{signed(value.points)}</span>
    </span>
  );
}
