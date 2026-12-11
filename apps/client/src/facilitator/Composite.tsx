import {
  barsIn,
  cellsOfUse,
  currentBoard,
  currentStage,
  K_LABELS,
  type KLabel,
  type LayerView,
  LET_IN,
  layerView,
  type PLabel,
  PROVINCES,
  type Province,
  playerView,
  provinceOf,
  type ReadonlyGameState,
  roleOfLayer,
  rulesFor,
  type Scenario,
  seatList,
  stagePlan,
  startMap,
  tendedProvinces,
  type Use,
  weightsBars,
} from "@wkwa/shared";
import { useMemo, useState } from "react";
import { HealthBars } from "../map/HealthBars";
import { MapLegend, type MapUse, MapView } from "../map/MapView";
import {
  layerName,
  levelName,
  pct,
  powerName,
  provinceName,
  skinOr,
  stageName,
  textOfUse,
} from "../map/names";
import { Button, Check, LabelTag, Panel, SeatDot, StatusTag } from "../ui";
import { OccupantTags } from "./seats";

/** The board shown for a session: the current stage's, or the first stage's before the game starts. */
function boardFor(state: ReadonlyGameState, scenario: Scenario) {
  const now = currentBoard(state);
  if (now) return now;
  const first = stagePlan(state.config)[0]!;
  return state.boards?.[first.board] ?? scenario.boards[first.board];
}

/** Everything about one cell: its state, every layer, and the proposals and plans that touch it. */
function CellDetail({
  state,
  scenario,
  cell,
  untended,
  onRevoke,
}: {
  state: ReadonlyGameState;
  scenario: Scenario;
  cell: string;
  /** Provinces no planned use reaches this round. */
  untended: readonly Province[] | null;
  onRevoke?: (seq: number) => void;
}) {
  const skin = state.skin;
  const sk = skinOr(skin);
  const board = boardFor(state, scenario);
  const map = state.map ?? startMap(board);
  const c = map.cells[cell];
  const numbers = rulesFor(state).numbers;
  const province = provinceOf(board.size, cell);
  const touches = (use: Use) => cellsOfUse(board.size, use, null, board).includes(cell);
  const proposals = state.actions.filter(
    (a) => a.kind === "propose" && a.round === state.round && touches(a.use as Use),
  );
  const plans = seatList(state).flatMap((s) =>
    (state.plans[s.seat] ?? []).flatMap((u, i) =>
      u && touches(u as Use) ? [{ seat: s.seat, slot: i + 1, use: u as Use }] : [],
    ),
  );
  if (!c) return null;
  return (
    <div className="col">
      <h3 className="m-0">Cell {cell}</h3>
      <table className="grid">
        <tbody>
          <tr>
            <th>Land</th>
            <td>
              {sk.land[c.land]}
              {c.lost && ` · ✕ ${sk.terms.lost}`}
              {c.land !== board.land[cell] && (
                <span className="muted"> (was {sk.land[board.land[cell]!]})</span>
              )}
            </td>
          </tr>
          <tr>
            <th>{sk.terms.water}</th>
            <td>
              <strong>
                {c.water} · {levelName(skin, c.water)}
              </strong>{" "}
              <span className="muted" data-tip="Water level at the start of this part">
                (start {board.water[cell]})
              </span>
            </td>
          </tr>
          <tr>
            <th>Province</th>
            <td>
              {province} {provinceName(skin, province)}
              {untended?.includes(province) && (
                <span
                  className="muted"
                  data-tip={`No planned use reaches ${numbers.tendCells} cells of this province: it dries out (−1 on every cell) unless someone plans a use that does`}
                >
                  {" "}
                  · {sk.terms.untended}, dries −1
                </span>
              )}
            </td>
          </tr>
          {K_LABELS.map((k) => (
            <tr key={k}>
              <th>
                <LabelTag label={k} /> {layerName(skin, k)}
              </th>
              <td>{roleOfLayer(k).layer.textAt(sk, layerView(board, k, numbers), cell) ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <span className="label">Proposals touching this cell (this round)</span>
      {proposals.length === 0 && <span className="small faint">none</span>}
      {proposals.map((a) => (
        <div key={a.seq} className="row small">
          <span className="mono faint">#{a.seq}</span>
          <SeatDot seat={a.seat} /> seat {a.seat} → <LabelTag label={a.power} filled />
          <span className="strong">{textOfUse(skin, a.use as Use)}</span>
          {a.revoked && <StatusTag>withdrawn</StatusTag>}
          {onRevoke && !a.revoked && state.phase === "round_active" && (
            <Button
              size="sm"
              icon="revoke"
              onClick={() => onRevoke(a.seq)}
              tip={`Withdraw seat ${a.seat}'s proposal for everyone (e.g. a misclick); the seat gets its proposal back. The original event stays in the log`}
            >
              Withdraw
            </Button>
          )}
        </div>
      ))}
      <span className="label">Planned uses touching this cell</span>
      {plans.length === 0 && <span className="small faint">none</span>}
      {plans.map((p) => (
        <div key={`${p.seat}-${p.slot}`} className="row small">
          <SeatDot seat={p.seat} /> seat {p.seat} · use {p.slot}:{" "}
          <span className="strong">{textOfUse(skin, p.use)}</span>
          {state.seats[p.seat]?.lockedIn && <StatusTag tone="live">locked in</StatusTag>}
        </div>
      ))}
    </div>
  );
}

/** The facilitator's map: every layer (what no single player sees), every seat's plan, every proposal. */
export function CompositeMap({
  scenario,
  state,
  presence,
  onRevoke,
}: {
  scenario: Scenario;
  state: ReadonlyGameState;
  presence: Record<number, string | null>;
  onRevoke?: (seq: number) => void;
}) {
  const [shown, setShown] = useState<Record<KLabel, boolean>>({ Ka: true, Kb: true, Kc: true, Kd: true });
  const [plansOn, setPlansOn] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const skin = state.skin;
  const board = boardFor(state, scenario);
  const map = state.map ?? startMap(board);
  const rules = rulesFor(state);
  const { bars, health } = barsIn(state, map, board);
  const st = currentStage(state);

  const layers: LayerView[] = useMemo(
    () => K_LABELS.filter((k) => shown[k]).map((k) => layerView(board, k, rules.numbers)),
    [board, shown, rules],
  );
  const uses: MapUse[] = [
    ...state.actions
      .filter(
        (a) =>
          a.kind === "propose" && !a.revoked && a.round === state.round && state.phase === "round_active",
      )
      .map(
        (a): MapUse => ({
          use: a.use as Use,
          power: a.power,
          style: "proposal",
          label: `S${a.seat}`,
          seat: a.seat,
        }),
      ),
    ...(plansOn && state.phase === "round_active"
      ? seatList(state).flatMap((s) =>
          s.p
            ? (state.plans[s.seat] ?? []).flatMap((u, i): MapUse[] =>
                u
                  ? [
                      {
                        use: u as Use,
                        power: s.p as PLabel,
                        style: s.lockedIn ? "locked" : "plan",
                        label: `${s.seat}·${i + 1}`,
                      },
                    ]
                  : [],
              )
            : [],
        )
      : []),
  ];
  // while a round runs: the provinces no seat's planned use reaches, which dry out unless someone plans there
  const untended = useMemo(() => {
    if (!plansOn || state.phase !== "round_active") return null;
    const planned = seatList(state).flatMap((s) => (state.plans[s.seat] ?? []).filter((u) => u !== null));
    const tended = tendedProvinces(board.size, planned as Use[], rules.numbers, board);
    return PROVINCES.filter((p) => !tended.has(p));
  }, [state, board, plansOn, rules]);
  const hoverMarkers = Object.entries(presence)
    .filter(([, r]) => r)
    .map(([seat, regionId]) => ({ seat: Number(seat), regionId: regionId! }));

  return (
    <Panel
      title={
        st
          ? `Composite map · ${stageName(skin, st.stage)} (${st.condition})`
          : "Composite map · start of the game"
      }
      icon="scenario"
      actions={
        <span className="row nowrap small" style={{ gap: "var(--s2)" }}>
          {K_LABELS.map((k) => (
            <span key={k} data-tip={`Draw the ${layerName(skin, k)} layer on the map`}>
              <Check
                label={
                  <>
                    <LabelTag label={k} /> {layerName(skin, k)}
                  </>
                }
                checked={shown[k]}
                onChange={(v) => setShown({ ...shown, [k]: v })}
              />
            </span>
          ))}
          <span data-tip="Draw every seat's planned uses (filled) and locked-in uses (filled, ink ring), what they shield and the provinces nobody reaches (grey, they dry out)">
            <Check label="plans" checked={plansOn} onChange={setPlansOn} />
          </span>
        </span>
      }
    >
      <div className="col">
        <div className="row">
          <HealthBars
            skin={skin}
            bars={bars}
            health={health}
            line={rules.numbers.collapseLine}
            weighted={weightsBars(rules)}
          />
          <span className="spacer" />
          <MapLegend skin={skin} layers={layers} />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: selected ? "minmax(0,1fr) 440px" : "1fr",
            gap: "var(--s2)",
          }}
        >
          <div style={{ height: "38.75rem" }}>
            <MapView
              board={board.size}
              skin={skin}
              cells={map.cells}
              weather={state.weather}
              untended={untended}
              layers={layers}
              known={board}
              uses={uses}
              hoverMarkers={hoverMarkers}
              selectedCell={selected}
              interactive
              zoomable
              onCellClick={(c) => setSelected(c === selected ? null : c)}
            />
          </div>
          {selected && (
            <Panel
              nested
              title="Cell"
              icon="review"
              actions={
                <Button
                  iconOnly
                  variant="quiet"
                  icon="close"
                  title="Close"
                  tip="Close the cell panel"
                  onClick={() => setSelected(null)}
                />
              }
            >
              <div className="scroll-area" style={{ maxHeight: "36.25rem" }}>
                <CellDetail
                  state={state}
                  scenario={scenario}
                  cell={selected}
                  untended={untended}
                  onRevoke={onRevoke}
                />
              </div>
            </Panel>
          )}
        </div>
        <span className="hint">
          Outlines = the cell a seat is hovering now. Labels: proposals S‹seat›, plans ‹seat›·‹use›. Grey −1 =
          a province in which no planned use reaches {rules.numbers.tendCells} cells: it dries out. The
          weather forecast is drawn on every map here; among the players only the ground-types holder sees it.
          Click a cell to see every layer there. Rules: {rules.name} v{state.rules?.version ?? rules.version},
          collapse line {LET_IN.collapseLine} %.
        </span>
      </div>
    </Panel>
  );
}

/** Each player's map exactly as their projection shows it (same shared function as the server). */
export function PlayerMirrors({
  state,
  presence,
  now,
}: {
  state: ReadonlyGameState;
  presence: Record<number, string | null>;
  now: number;
}) {
  const seats = seatList(state).filter((s) => s.bound || s.withdrawn);
  if (seats.length === 0) return null;
  const skin = state.skin;
  return (
    <Panel title="Player views" icon="visibility">
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "var(--s2)",
        }}
      >
        {seats.map((s) => {
          let pv: ReturnType<typeof playerView> | null = null;
          try {
            pv = s.bound ? playerView(state, s.seat, null, now) : null;
          } catch {}
          const hover = presence[s.seat];
          const plan: MapUse[] = pv?.me.power
            ? pv.me.plan.flatMap((u, i): MapUse[] =>
                u
                  ? [
                      {
                        use: u,
                        power: pv!.me.power!,
                        style: pv!.me.lockedIn ? "locked" : "plan",
                        label: String(i + 1),
                      },
                    ]
                  : [],
              )
            : [];
          return (
            <div key={s.seat} className="col gap-1">
              <div className="row nowrap small">
                <SeatDot seat={s.seat} />
                <strong>Seat {s.seat}</strong>
                {s.p && <LabelTag label={s.p} filled tip={`Power: ${powerName(skin, s.p)}`} />}
                {s.k && <LabelTag label={s.k} tip={`Layer: ${layerName(skin, s.k)}`} />}
                <span className="spacer" />
                {s.lockedIn && state.phase === "round_active" && <StatusTag tone="live">locked</StatusTag>}
                <OccupantTags seat={s} />
              </div>
              <div style={{ height: "14.375rem" }}>
                <MapView
                  board={pv?.map.board ?? state.board ?? { cols: 6, rows: 6 }}
                  skin={skin}
                  cells={pv?.map.cells ?? null}
                  weather={pv?.map.weather ?? null}
                  layers={pv?.map.layer ? [pv.map.layer] : []}
                  uses={[
                    ...(pv?.proposals ?? []).map(
                      (p): MapUse => ({ use: p.use, power: p.power, style: "proposal" }),
                    ),
                    ...plan,
                  ]}
                  hoverMarkers={hover ? [{ seat: s.seat, regionId: hover }] : []}
                  showAxes={false}
                  compact
                />
              </div>
              <span className="micro faint">
                {powerName(skin, s.p)} · sees {layerName(skin, s.k)}
                {pv?.me.score ? ` · score ${pct(pv.me.score.total)}` : ""}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
