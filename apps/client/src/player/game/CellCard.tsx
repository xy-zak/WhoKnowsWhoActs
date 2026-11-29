import {
  blockOf,
  type CellForecast,
  cellsOfUse,
  LET_IN,
  type PLabel,
  type PlayerView,
  POWER_OF,
  parseCell,
  provinceOf,
  type Use,
} from "@wkwa/shared";
import { myChipText, powerReaches, signed } from "../../map/MapView";
import {
  adviceName,
  layerName,
  levelName,
  lineText,
  powerAction,
  powerName,
  provinceName,
  RULE_GLYPH,
  ruleName,
  skinOr,
  textOfUse,
} from "../../map/names";
import { Button, Icon, LabelTag } from "../../ui";
import type { Draft } from "./draft";
import { ProposalLine, RoleBadge } from "./parts";

const P_ORDER: PLabel[] = ["Pa", "Pb", "Pc", "Pd"];

/** One term of the next-round sum, as a badge. */
function Term({
  label,
  value,
  tone = "",
  tip,
  children,
}: {
  label: string;
  value: string;
  tone?: string;
  tip: string;
  children?: React.ReactNode;
}) {
  return (
    <span className={`tt-term ${tone}`} data-tip={tip}>
      <span className="tt-term-value">
        {children}
        {value}
      </span>
      <span className="tt-term-label">{label}</span>
    </span>
  );
}

/**
 * The card of a clicked cell: what is on it, the sum a player makes for next round
 * (level + weather + standing rule + your plan ± the others), what the player knows about it,
 * and the two actions (plan a use of your power here / propose a use for the role your
 * knowledge fits), with the use's options once one is chosen.
 */
export function CellCard({
  view,
  cell,
  forecast,
  draft,
  use,
  problem,
  busy,
  canPlan,
  canPropose,
  side,
  onClose,
  onMode,
  onChange,
  onConfirm,
  onBack,
  onHighlight,
}: {
  view: PlayerView;
  cell: string;
  forecast: CellForecast | null;
  draft: Draft | null;
  use: Use | null;
  problem: string | null;
  busy: boolean;
  canPlan: boolean;
  canPropose: boolean;
  side: "left" | "right";
  onClose: () => void;
  onMode: (kind: "decide" | "propose") => void;
  onChange: (d: Draft) => void;
  onConfirm: () => void;
  onBack: () => void;
  onHighlight: (cells: string[] | null) => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const me = view.me;
  const board = view.map.board;
  const c = view.map.cells?.[cell];
  const province = provinceOf(board, cell);
  const rule = view.map.rules?.[province] ?? "hold";
  const layer = view.map.layer;
  const f = forecast;
  const wet = view.map.weather?.wetter.includes(cell);
  const dry = view.map.weather?.drier.includes(cell);
  const here = view.proposals.filter((p) => cellsOfUse(board, p.use).includes(cell));
  const mineText = me.power && f ? myChipText(me.power, f) : null;
  const unknown = c ? P_ORDER.filter((p) => p !== me.power && powerReaches(p, c)) : [];
  const themed = sk.mapIcons !== "plain";
  const waterIcon = themed ? <Icon name="water" /> : null;

  return (
    <div
      className={`tt-cellcard tt-card ${side}`}
      data-testid="cell-card"
      role="dialog"
      aria-label={`Cell ${cell}`}
    >
      <div className="tt-cellcard-head">
        <span className="tt-cellcard-id">{cell}</span>
        {c && (
          <span className="col" style={{ gap: 0 }}>
            <strong>
              {sk.land[c.land]}
              {c.lost && ` · ${sk.terms.lost}`}
              {c.bought && ` · ◆ ${sk.terms.bought}`}
            </strong>
            <span className="small muted">
              {provinceName(skin, province)} · {RULE_GLYPH[rule]} {ruleName(skin, rule)}
            </span>
          </span>
        )}
        <span className="spacer" />
        <Button
          iconOnly
          variant="ghost"
          icon="close"
          title="Close"
          tip="Close this card (Esc)"
          onClick={onClose}
        />
      </div>

      {c && f && (
        <div className="tt-sum" data-testid="cell-sum">
          <span className="small strong">Next round</span>
          <div className="tt-terms">
            <Term
              label="now"
              value={String(c.water)}
              tip={`${sk.terms.water}: ${c.water} · ${levelName(skin, c.water)}`}
            >
              {waterIcon}
            </Term>
            <span className="tt-op">+</span>
            <Term
              label="weather"
              value={signed(f.weather)}
              tone={f.weather ? "known" : "zero"}
              tip={
                wet
                  ? `${sk.terms.wetter} this round (+1)${f.weather === 0 ? ", but the level is already at the top" : ""}`
                  : dry
                    ? `${sk.terms.drier} this round (−1)${f.weather === 0 ? ", but the level is already at the bottom" : ""}`
                    : "No weather on this cell this round"
              }
            >
              {wet ? (
                themed ? (
                  <Icon name="wetter" />
                ) : (
                  "▲ "
                )
              ) : dry ? (
                themed ? (
                  <Icon name="drier" />
                ) : (
                  "▼ "
                )
              ) : null}
            </Term>
            <span className="tt-op">+</span>
            <Term
              label={f.ruleMine ? "your rule" : "rule"}
              value={signed(f.rule)}
              tone={f.ruleMine ? "mine" : f.rule ? "known" : "zero"}
              tip={
                f.ruleMine
                  ? "Your planned rule for this province"
                  : `${provinceName(skin, province)}'s standing rule: ${ruleName(skin, rule)} (${LET_IN.rule[rule] > 0 ? "+" : ""}${LET_IN.rule[rule]} every round${rule === "drain" ? ", not bought cells" : ""}) — unless the ${powerName(skin, "Pa")} changes it`
              }
            >
              {RULE_GLYPH[rule]}{" "}
            </Term>
            {me.power && POWER_OF[me.power] !== "rule" && (
              <>
                <span className="tt-op">+</span>
                <Term
                  label="your plan"
                  value={mineText ?? "–"}
                  tone="mine"
                  tip={
                    mineText ? "What your planned uses do to this cell" : "Your plan does not reach this cell"
                  }
                >
                  <RoleBadge power={me.power} skin={skin} size="sm" />
                </Term>
              </>
            )}
            {unknown.length > 0 && (
              <>
                <span className="tt-op">±</span>
                <Term
                  label="others"
                  value="?"
                  tone="unknown"
                  tip={`Unknown until the round ends: what ${unknown.map((p) => `the ${powerName(skin, p)}`).join(", ")} will do here, if anything`}
                >
                  {unknown.map((p) => (
                    <RoleBadge key={p} power={p} skin={skin} size="sm" outline />
                  ))}
                </Term>
              </>
            )}
            <span className="tt-op">=</span>
            <Term
              label="heading for"
              value={`${f.next}${unknown.length ? " ± ?" : ""}`}
              tone="result"
              tip="Where the level is heading by the end of this round, before anything the others do"
            >
              {waterIcon}
            </Term>
          </div>
          {f.lost && (
            <span className="small danger">
              <Icon name="warning" /> This {sk.land.nature.toLowerCase()} would end Parched: {sk.terms.lost}{" "}
              for good
            </span>
          )}
        </div>
      )}

      {layer && c && (
        <div className="tt-cellknow small">
          <LabelTag label={layer.k} /> <span className="muted">{layerName(skin, layer.k)}:</span>{" "}
          <strong>
            {layer.layer === "ground" &&
              `${sk.ground[layer.ground[cell]!]} · ideal level ${layer.ideals[layer.ground[cell]!]}`}
            {layer.layer === "sites" &&
              (layer.sites.includes(cell) ? `◎ a ${sk.terms.wellSite}` : "no site here")}
            {layer.layer === "habitat" && `${layer.habitat[cell] ?? 0} of 3`}
            {layer.layer === "trust" &&
              `${sk.trust[layer.trust[blockOf(cell)] ?? "low"]} (block ${blockOf(cell)})`}
          </strong>
        </div>
      )}

      {!draft ? (
        <div className="tt-actions">
          <Button
            icon="decide"
            kbd="D"
            size="lg"
            disabled={!canPlan}
            onClick={() => onMode("decide")}
            tip={
              me.power
                ? canPlan
                  ? `Plan a use of your power here (${powerAction(skin, me.power)}). It only counts once you lock in`
                  : me.lockedIn
                    ? "You have locked in for this round"
                    : "You cannot plan now"
                : "You have no power yet"
            }
          >
            Plan here · {me.power ? powerAction(skin, me.power) : ""}
          </Button>
          {me.proposesFor && (
            <Button
              icon="propose"
              kbd="P"
              disabled={!canPropose}
              onClick={() => onMode("propose")}
              tip={`Propose a use of the ${powerName(skin, me.proposesFor.power)}'s power here: your knowledge fits that role. Everyone sees the proposal; it changes nothing`}
            >
              Propose for the {powerName(skin, me.proposesFor.power)}
            </Button>
          )}
          {here.length > 0 && (
            <div className="tt-here">
              <span className="small strong">Proposed here</span>
              {here.map((p) => (
                <ProposalLine key={p.seq} view={view} p={p} showFrom onHighlight={onHighlight} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <DraftOptions
          view={view}
          draft={draft}
          use={use}
          problem={problem}
          busy={busy}
          onChange={onChange}
          onConfirm={onConfirm}
          onBack={onBack}
        />
      )}
    </div>
  );
}

/** The options of the use being drafted (slot, rule, line, advice, second cell), and confirm / back. */
function DraftOptions({
  view,
  draft,
  use,
  problem,
  busy,
  onChange,
  onConfirm,
  onBack,
}: {
  view: PlayerView;
  draft: Draft;
  use: Use | null;
  problem: string | null;
  busy: boolean;
  onChange: (d: Draft) => void;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const skin = view.skin;
  const board = view.map.board;
  const power = POWER_OF[draft.power];
  const first = draft.cells[0] ? parseCell(draft.cells[0]) : null;
  const plan = view.me.plan;
  return (
    <div className="tt-draft" data-testid="draft">
      <div className="tt-draft-head">
        <RoleBadge power={draft.power} skin={skin} size="sm" />
        <strong>
          {draft.kind === "propose"
            ? `Propose for the ${powerName(skin, draft.power)}`
            : `Plan a use of your power`}
        </strong>
      </div>
      {draft.kind === "decide" && plan.length > 1 && (
        <fieldset className="tt-seg" aria-label="Which use">
          {plan
            .map((u, i) => ({ u, n: i + 1 }))
            .map(({ u, n }) => (
              <button
                key={`slot-${n}`}
                type="button"
                aria-pressed={draft.slot === n}
                className={`tt-seg-btn${draft.slot === n ? " on" : ""}`}
                onClick={() => onChange({ ...draft, slot: n })}
                data-tip={u ? `Replace use ${n}: ${textOfUse(skin, u)}` : `Use ${n} is empty`}
              >
                <span className="strong">Use {n}</span>
                <span className="small muted">{u ? textOfUse(skin, u) : "empty"}</span>
              </button>
            ))}
        </fieldset>
      )}
      {power === "rule" && first && (
        <fieldset className="tt-seg" aria-label="Rule">
          {(["drain", "hold", "letin"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={draft.rule === r}
              className={`tt-seg-btn${draft.rule === r ? " on" : ""}`}
              onClick={() => onChange({ ...draft, rule: r })}
              data-tip={`${ruleName(skin, r)}: ${LET_IN.rule[r] > 0 ? "+" : ""}${LET_IN.rule[r]} per cell of ${provinceName(skin, provinceOf(board, draft.cells[0]!))} every round, until changed${r === "drain" ? " (not bought cells)" : ""}`}
            >
              <span className="strong">
                {RULE_GLYPH[r]} {ruleName(skin, r)}
              </span>
              <span className="small muted">
                {LET_IN.rule[r] > 0 ? "+1" : LET_IN.rule[r] < 0 ? "−1" : "±0"} / round
              </span>
            </button>
          ))}
        </fieldset>
      )}
      {power === "campaign" && first && (
        <>
          <fieldset className="tt-seg" aria-label="Line">
            {(["row", "col"] as const).map((axis) => (
              <button
                key={axis}
                type="button"
                aria-pressed={draft.axis === axis}
                className={`tt-seg-btn${draft.axis === axis ? " on" : ""}`}
                onClick={() => onChange({ ...draft, axis })}
                data-tip="The campaign reaches every farm along this line"
              >
                <span className="strong">
                  {lineText(skin, { axis, index: axis === "row" ? first.row : first.col })}
                </span>
              </button>
            ))}
          </fieldset>
          <fieldset className="tt-seg" aria-label="Advice">
            {(["irrigate", "drain"] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={draft.advice === a}
                className={`tt-seg-btn${draft.advice === a ? " on" : ""}`}
                onClick={() => onChange({ ...draft, advice: a })}
                data-tip={`Farms that follow move ${LET_IN.campaign[a] > 0 ? "up" : "down"} one level`}
              >
                <span className="strong">
                  {a === "irrigate" ? "▲" : "▼"} {adviceName(skin, a)}
                </span>
              </button>
            ))}
          </fieldset>
        </>
      )}
      {power === "parcel" && draft.cells.length === 1 && (
        <span className="tt-hint">
          <Icon name="info" /> Now click a cell next to {draft.cells[0]}: a parcel is two cells side by side
        </span>
      )}
      {use && (
        <div className={`tt-usebox${problem ? " problem" : ""}`}>
          <strong>{textOfUse(skin, use)}</strong>
          {problem && (
            <span className="small danger">
              <Icon name="warning" /> {problem}
            </span>
          )}
        </div>
      )}
      <div className="row">
        <Button
          variant="primary"
          icon="ok"
          kbd="Enter"
          disabled={busy || !use || problem !== null}
          onClick={onConfirm}
          tip={
            draft.kind === "propose"
              ? "Show this proposal to everyone. It changes nothing on the map"
              : `Put this into use ${draft.slot}. It only counts once you lock in`
          }
        >
          {draft.kind === "propose" ? "Propose" : `Plan as use ${draft.slot}`}
        </Button>
        <Button icon="back" kbd="Esc" disabled={busy} onClick={onBack} tip="Back; nothing is sent">
          Back
        </Button>
      </div>
    </div>
  );
}
