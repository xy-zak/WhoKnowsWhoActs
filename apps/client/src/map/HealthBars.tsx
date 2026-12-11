import { BAR_IDS, type Bars, type Skin } from "@wkwa/shared";
import { pct, skinOr } from "./names";

const CELLS = 10;

/** How a dot of a bar reads: filled now, empty now, or (a forecast) about to be filled / emptied. */
type Dot = "on" | "off" | "gain" | "loss";

/** The dots of a bar. */
function Glyphs({ list }: { list: Dot[] }) {
  return (
    <>
      {list.map((d, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical cells
        <span key={i} className={d}>
          <i>{d === "on" || d === "loss" ? "▰" : "▱"}</i>
        </span>
      ))}
    </>
  );
}

/** The change from `from` to `to` in points of a share, with ▲ / ▼ (nothing when it rounds to none). */
export function Trend({
  from,
  to,
  warn = false,
  what,
}: {
  from: number;
  to: number;
  /** The forecast ends below the collapse line. */
  warn?: boolean;
  /** What changes, for the tip. */
  what: string;
}) {
  const d = Math.round((to - from) * 10) / 10;
  if (d === 0 && !warn) return null;
  const tip = `${what} after this round: ${pct(to)} % (${d > 0 ? "up" : d < 0 ? "down" : "no change"}${d ? ` ${pct(Math.abs(d))}` : ""}), with only your own plan (every province none of its uses tends dries out); the others are not known${warn ? ". Below the collapse line" : ""}`;
  return (
    <span
      className={`health-trend ${d > 0 ? "up" : d < 0 ? "down" : "flat"}`}
      role="img"
      aria-label={tip}
      data-tip={tip}
      data-testid="health-trend"
    >
      {d > 0 ? "▲" : d < 0 ? "▼" : ""}
      {d !== 0 && pct(Math.abs(d))}
      {warn && "⚠"}
    </span>
  );
}

/** One bar: `GROUNDWATER ●●●●●┃●○○○○ 52.8 %`, with a ┃ mark at the collapse line. */
function Bar({
  label,
  value,
  line,
  lowest,
  tip,
  after,
}: {
  label: string;
  value: number;
  line: number;
  lowest: boolean;
  tip: string;
  /** The value after this round, with the player's own plan (AR-74): drawn as ghost dots and a ▲ / ▼. */
  after?: number;
}) {
  const dots = (v: number) => Math.round((Math.min(100, Math.max(0, v)) / 100) * CELLS);
  const filled = dots(value);
  const to = after === undefined ? filled : dots(after);
  const at = Math.round((line / 100) * CELLS);
  const glyphs = Array.from({ length: CELLS }, (_, i): Dot => {
    if (i < Math.min(filled, to)) return "on";
    if (i < filled) return "loss";
    if (i < to) return "gain";
    return "off";
  });
  const below = value < line;
  return (
    <span className="health-bar" data-tip={tip} data-testid={`bar-${label}`}>
      <span className={`upper small${lowest ? " strong" : " muted"}`}>{label}</span>
      <span className="ascii-progress">
        <Glyphs list={glyphs.slice(0, at)} />
        <span className="faint">┃</span>
        <Glyphs list={glyphs.slice(at)} />{" "}
        <strong className={below ? "t-danger" : undefined}>{pct(value)} %</strong>
        {after !== undefined && <Trend from={value} to={after} what={label} />}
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
  forecast = null,
  weighted = false,
}: {
  skin: Skin | null;
  bars: Bars;
  health: number;
  line: number;
  compact?: boolean;
  stacked?: boolean;
  /** The bars after this round with only the player's own plan (the others unknown), the play screen's. */
  forecast?: { bars: Bars; health: number } | null;
  /** Rule set 15: the farms bar counts each farm by its crop yield, the nature bar each cell by its habitat value. */
  weighted?: boolean;
}) {
  const sk = skinOr(skin);
  const lowest = BAR_IDS.reduce((a, b) => (bars[b] < bars[a] ? b : a), BAR_IDS[0]);
  const tips: Record<keyof Bars, string> = {
    groundwater: `${sk.bars.groundwater}: all the water on the map, as a share of the most it can hold`,
    food: `${sk.bars.food}: the share of ${sk.land.farm.toLowerCase()} cells alive and at a good level${weighted ? `, each counted by its ${sk.terms.block}'s ${sk.layers.Kd.name.toLowerCase()}` : ""}`,
    nature: `${sk.bars.nature}: the share of ${sk.land.nature.toLowerCase()} cells still alive (not ${sk.terms.lost})${weighted ? `, each counted by its ${sk.layers.Kc.name.toLowerCase()}` : ""}`,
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
          <span className="row nowrap gap-2">
            <span className={`health-big${below ? " t-danger" : ""}`}>{pct(health)} %</span>
            {forecast && (
              <Trend from={health} to={forecast.health} warn={forecast.health < line} what={sk.bars.health} />
            )}
          </span>
          <span className={`small${below ? " t-danger" : " muted"}`}>
            {below ? "⚠ below" : "✓ above"} the {sk.terms.collapse} ({line} %)
          </span>
        </span>
      ) : (
        <span className="row nowrap gap-1" data-tip={tip}>
          <span className="strong upper">{sk.bars.health}</span>
          <strong className={below ? "t-danger" : undefined}>{pct(health)} %</strong>
          {forecast && (
            <Trend from={health} to={forecast.health} warn={forecast.health < line} what={sk.bars.health} />
          )}
          <span className="faint small">
            ┃ {sk.terms.collapse} {line} %
          </span>
        </span>
      )}
      {BAR_IDS.map((b) => (
        <Bar
          key={b}
          label={sk.bars[b]}
          value={bars[b]}
          line={line}
          lowest={b === lowest}
          tip={tips[b]}
          after={forecast?.bars[b]}
        />
      ))}
    </span>
  );
}
