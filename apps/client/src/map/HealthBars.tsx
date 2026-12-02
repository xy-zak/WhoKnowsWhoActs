import { BAR_IDS, type Bars, type Skin } from "@wkwa/shared";
import { pct, skinOr } from "./names";

const CELLS = 10;

/** The filled and empty cells of a bar (drawn as dots). */
function Glyphs({ list }: { list: string[] }) {
  const on = list.filter((g) => g === "▰").length;
  return (
    <>
      <span className="on">
        {Array.from({ length: on }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical cells
          <i key={i}>▰</i>
        ))}
      </span>
      <span className="off">
        {Array.from({ length: list.length - on }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical cells
          <i key={i}>▱</i>
        ))}
      </span>
    </>
  );
}

/** One bar: `GROUNDWATER ●●●●●┃●○○○○ 52.8 %`, with a ┃ mark at the collapse line. */
function Bar({
  label,
  value,
  line,
  lowest,
  tip,
}: {
  label: string;
  value: number;
  line: number;
  lowest: boolean;
  tip: string;
}) {
  const filled = Math.round((Math.min(100, Math.max(0, value)) / 100) * CELLS);
  const at = Math.round((line / 100) * CELLS);
  const glyphs = Array.from({ length: CELLS }, (_, i) => (i < filled ? "▰" : "▱"));
  const below = value < line;
  return (
    <span className="health-bar" data-tip={tip} data-testid={`bar-${label}`}>
      <span className={`upper small${lowest ? " strong" : " muted"}`}>{label}</span>
      <span className="ascii-progress">
        <Glyphs list={glyphs.slice(0, at)} />
        <span className="faint">┃</span>
        <Glyphs list={glyphs.slice(at)} />{" "}
        <strong className={below ? "t-danger" : undefined}>{pct(value)} %</strong>
      </span>
    </span>
  );
}

/**
 * The shared score: the three bars and system health (the lowest bar), with the collapse line ┃.
 * Below the line at the end of a setup, everyone loses (checked once, at the end). In a row (the
 * facilitator), or `stacked` with health written large (the play screen).
 */
export function HealthBars({
  skin,
  bars,
  health,
  line,
  compact = false,
  stacked = false,
}: {
  skin: Skin | null;
  bars: Bars;
  health: number;
  line: number;
  compact?: boolean;
  stacked?: boolean;
}) {
  const sk = skinOr(skin);
  const lowest = BAR_IDS.reduce((a, b) => (bars[b] < bars[a] ? b : a), BAR_IDS[0]);
  const tips: Record<keyof Bars, string> = {
    groundwater: `${sk.bars.groundwater}: all the water on the map, as a share of the most it can hold`,
    food: `${sk.bars.food}: the share of ${sk.land.farm.toLowerCase()} cells at a good level (1–3, or their crop's)`,
    nature: `${sk.bars.nature}: the share of ${sk.land.nature.toLowerCase()} cells still alive (not ${sk.terms.lost})`,
  };
  const below = health < line;
  const tip = `${sk.bars.health} is the lowest of the three bars. If it ends a setup below the ${sk.terms.collapse} (${line} %), everyone loses that setup, whatever their own score`;
  return (
    <span
      className={`health-bars${stacked ? " stacked" : compact ? " row nowrap" : " row"}`}
      data-testid="health"
    >
      {stacked ? (
        <span className="col gap-0" data-tip={tip}>
          <span className={`health-big${below ? " t-danger" : ""}`}>{pct(health)} %</span>
          <span className={`small${below ? " t-danger" : " muted"}`}>
            {below ? "⚠ below" : "✓ above"} the {sk.terms.collapse} ({line} %)
          </span>
        </span>
      ) : (
        <span className="row nowrap gap-1" data-tip={tip}>
          <span className="strong upper">{sk.bars.health}</span>
          <strong className={below ? "t-danger" : undefined}>{pct(health)} %</strong>
          <span className="faint small">
            ┃ {sk.terms.collapse} {line} %
          </span>
        </span>
      )}
      {BAR_IDS.map((b) => (
        <Bar key={b} label={sk.bars[b]} value={bars[b]} line={line} lowest={b === lowest} tip={tips[b]} />
      ))}
    </span>
  );
}
