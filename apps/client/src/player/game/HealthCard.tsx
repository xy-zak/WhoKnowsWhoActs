import { BAR_IDS, type Bars, type PlayerView, type Skin } from "@wkwa/shared";
import { pct, skinOr } from "../../map/names";
import { Icon } from "../../ui";

/** The three bars, each against the collapse line; the lowest (which sets system health) marked. */
export function BarsBlock({ skin, bars, line }: { skin: Skin | null; bars: Bars; line: number }) {
  const sk = skinOr(skin);
  const lowest = BAR_IDS.reduce((a, b) => (bars[b] < bars[a] ? b : a), BAR_IDS[0]);
  const tips: Record<keyof Bars, string> = {
    groundwater: `${sk.bars.groundwater}: all the water on the map, as a share of the most it can hold`,
    food: `${sk.bars.food}: the share of ${sk.land.farm.toLowerCase()} cells at a good level (2–3)`,
    nature: `${sk.bars.nature}: the share of ${sk.land.nature.toLowerCase()} cells still alive (not ${sk.terms.lost})`,
  };
  return (
    <div className="tt-bars">
      {BAR_IDS.map((b) => {
        const v = bars[b];
        const under = v < line;
        return (
          <div
            key={b}
            className={`tt-bar${b === lowest ? " lowest" : ""}`}
            data-tip={`${tips[b]}${b === lowest ? `. The lowest bar: it sets ${sk.bars.health.toLowerCase()}` : ""}`}
            data-testid={`bar-${b}`}
          >
            <div className="tt-bar-label">
              <span>{sk.bars[b]}</span>
              {b === lowest && <span className="tt-bar-flag">lowest</span>}
              <span className="spacer" />
              <strong className={under ? "danger" : undefined}>{pct(v)} %</strong>
            </div>
            <div className="tt-bar-track" aria-hidden>
              <div
                className={`tt-bar-fill${under ? " under" : ""}`}
                style={{ width: `${Math.max(0, Math.min(100, v))}%` }}
              />
              <div className="tt-bar-line" style={{ left: `${line}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The shared score: system health (the lowest of three bars) against the collapse line, written
 * large, with what it means right now; then the three bars, the one setting health marked.
 */
export function HealthCard({ view }: { view: PlayerView }) {
  const h = view.health;
  const sk = skinOr(view.skin);
  if (!h) return null;
  const below = h.health < h.collapseLine;
  return (
    <section className="tt-card tt-health" data-testid="health" aria-label={sk.bars.health}>
      <div
        className="tt-health-head"
        data-tip={`${sk.bars.health} is the lowest of the three bars. If it ends a setup below the ${sk.terms.collapse} (${h.collapseLine} %), everyone loses that setup, whatever their own score`}
      >
        <span className="col" style={{ gap: 0 }}>
          <span className="tt-title">
            <Icon name="health" size={20} /> {sk.bars.health}
          </span>
          <span className="small muted">shared by everyone</span>
        </span>
        <span className={`tt-big${below ? " danger" : ""}`}>{pct(h.health)}&nbsp;%</span>
      </div>
      <div className={`tt-health-status${below ? " danger" : " ok"}`}>
        {below ? <Icon name="warning" /> : <Icon name="ok" />}
        <span>
          {below
            ? `Below the ${sk.terms.collapse} (${h.collapseLine} %): if a setup ends like this, everyone loses it`
            : `Above the ${sk.terms.collapse} (${h.collapseLine} %)`}
        </span>
      </div>
      <BarsBlock skin={view.skin} bars={h.bars} line={h.collapseLine} />
      {view.me.score && (
        <div
          className="tt-score"
          data-tip="Your own score in this part of the game: only you see it until the part ends"
          data-testid="my-score"
        >
          <Icon name="score" /> Your score <strong>{pct(view.me.score.total)}</strong>
          {view.me.score.lastRound !== null && (
            <span className="muted small"> (last round +{pct(view.me.score.lastRound)})</span>
          )}
        </div>
      )}
    </section>
  );
}
