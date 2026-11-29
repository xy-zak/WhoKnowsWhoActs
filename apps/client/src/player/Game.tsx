import {
  type ActionKind,
  type Advice,
  areSideBySide,
  type Board,
  blockOf,
  cellsOfUse,
  checkUse,
  LET_IN,
  type MapState,
  type PLabel,
  type PlayerView,
  POWER_OF,
  PROVINCES,
  type ProvinceRule,
  parseCell,
  provinceOf,
  quotaLeft,
  type RoundSummary,
  roundActiveMs,
  type StageResultView,
  sideNeighbours,
  targetOfUse,
  type Use,
} from "@wkwa/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtDuration } from "../common/format";
import { HealthBars } from "../map/HealthBars";
import { MapLegend, type MapUse, MapView } from "../map/MapView";
import {
  adviceName,
  landLetter,
  layerName,
  levelName,
  lineText,
  pct,
  powerAction,
  powerName,
  provinceName,
  RULE_GLYPH,
  ruleName,
  skinOr,
  stageName,
  textOfUse,
} from "../map/names";
import {
  AsciiProgress,
  Button,
  Icon,
  LabelTag,
  Panel,
  Popup,
  SeatDot,
  StatusTag,
  useBusy,
  useNow,
} from "../ui";
import type { PlayerConnection } from "./connection";
import { RecordingProblem, RecordingTag } from "./RecordingIndicator";

const HOVER_MIN_MS = 150;

/** A use being drafted: picked cells plus the options of the power (rule, line, advice). */
interface Draft {
  /** propose: a use of the power the player's layer fits; decide: planning a use of their own power. */
  kind: ActionKind;
  power: PLabel;
  /** decide: the slot the use goes into. */
  slot: number | null;
  cells: string[];
  rule: ProvinceRule;
  axis: "row" | "col";
  advice: Advice;
}

/** The use a draft describes (null while cells are still to be picked). */
function draftToUse(board: Board, d: Draft): Use | null {
  const first = d.cells[0];
  if (!first) return null;
  switch (POWER_OF[d.power]) {
    case "rule":
      return { power: "rule", province: provinceOf(board, first), rule: d.rule };
    case "well":
      return { power: "well", cell: first };
    case "parcel":
      return d.cells.length === 2 ? { power: "parcel", cells: [d.cells[0]!, d.cells[1]!] } : null;
    case "campaign": {
      const c = parseCell(first)!;
      return {
        power: "campaign",
        line: { axis: d.axis, index: d.axis === "row" ? c.row : c.col },
        advice: d.advice,
      };
    }
  }
}

/** The public map as the rules' checks take it. */
function mapOf(view: PlayerView): MapState | null {
  if (!view.map.cells || !view.map.rules) return null;
  const rules = {} as MapState["rules"];
  for (const p of PROVINCES) rules[p] = { rule: view.map.rules[p], seq: null, seat: null };
  return { cells: view.map.cells, rules };
}

export function Game({ conn, view }: { conn: PlayerConnection; view: PlayerView }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const board = view.map.board;
  const me = view.me;
  const [tool, setToolState] = useState<ActionKind | null>(null);
  const [slot, setSlot] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [lockAsk, setLockAsk] = useState(false);
  const [summaryHidden, setSummaryHidden] = useState<number | null>(null);
  const [busy, run] = useBusy((e) => conn.showToast(e.message));
  const inspectOpenedAt = useRef<number | null>(null);
  const hoverStart = useRef<{ id: string; t: number } | null>(null);

  const active = view.phase === "round_active" && !view.paused;
  const canPlan = active && !me.lockedIn && me.power !== null;
  const canPropose = active && me.proposesFor !== null && quotaLeft(me.quota.propose) > 0;
  const firstEmpty = me.plan.indexOf(null) + 1;
  const map = useMemo(() => mapOf(view), [view]);

  const setTool = useCallback(
    (t: ActionKind | null) => {
      setToolState(t);
      setDraft(null);
      if (t === "decide" && firstEmpty > 0) setSlot(firstEmpty);
      conn.track("tool_select", { tool: t });
    },
    [conn, firstEmpty],
  );

  // drop a tool that can no longer be used (round over, locked in, quota used)
  useEffect(() => {
    if ((tool === "decide" && !canPlan) || (tool === "propose" && !canPropose)) {
      setToolState(null);
      setDraft(null);
    }
  }, [tool, canPlan, canPropose]);
  // a new round starts with empty plans: the first slot again
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset whenever a new round starts
  useEffect(() => {
    setSlot(1);
    setDraft(null);
    setToolState(null);
  }, [view.round]);

  const draftUse = draft ? draftToUse(board, draft) : null;
  const othersOf = (d: Draft) =>
    d.kind === "decide" ? me.plan.filter((_, i) => i !== (d.slot ?? 0) - 1) : [];
  const draftProblem =
    draft && draftUse ? checkUse(board, map, draft.power, draftUse, othersOf(draft)) : null;

  const startDraft = (kind: ActionKind, cell: string) => {
    const power = kind === "decide" ? me.power : (me.proposesFor?.power ?? null);
    if (!power) return;
    const current = map?.rules[provinceOf(board, cell)]?.rule ?? "hold";
    setDraft({
      kind,
      power,
      slot: kind === "decide" ? slot : null,
      cells: [cell],
      rule: current === "drain" ? "letin" : "drain",
      axis: "row",
      advice: "irrigate",
    });
  };

  const onCellClick = (cell: string) => {
    selectCell(cell);
    if (!tool) return;
    if (draft && draft.kind === tool && POWER_OF[draft.power] === "parcel" && draft.cells.length === 1) {
      const [a] = draft.cells;
      if (cell === a) return setDraft(null);
      if (areSideBySide(a!, cell)) return setDraft({ ...draft, cells: [a!, cell] });
    }
    startDraft(tool, cell);
  };

  // telemetry: a draft is "opened" when its use is complete
  const openedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!draft || !draftUse) {
      openedKey.current = null;
      return;
    }
    const key = `${draft.kind}|${targetOfUse(draftUse)}`;
    if (openedKey.current === key) return;
    openedKey.current = key;
    conn.track("action_draft", { kind: draft.kind, regionId: targetOfUse(draftUse), outcome: "opened" });
  }, [draft, draftUse, conn]);

  const cancelDraft = () => {
    if (draft && draftUse)
      conn.track("action_draft", { kind: draft.kind, regionId: targetOfUse(draftUse), outcome: "cancelled" });
    setDraft(null);
  };

  const confirmDraft = async () => {
    if (!draft || !draftUse || draftProblem || busy) return;
    const d = draft;
    const use = draftUse;
    conn.track("action_draft", { kind: d.kind, regionId: targetOfUse(use), outcome: "confirmed" });
    await run(async () => {
      const ack = await conn.intent(
        d.kind === "propose" ? { kind: "propose", use } : { kind: "plan", slot: d.slot ?? 1, use },
      );
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
      else if (d.kind === "decide") {
        const next = me.plan.findIndex((u, i) => u === null && i !== (d.slot ?? 1) - 1) + 1;
        if (next > 0) setSlot(next);
        else setToolState(null);
      }
    });
    setDraft(null);
  };

  const clearSlot = (n: number) =>
    void run(async () => {
      const ack = await conn.intent({ kind: "plan", slot: n, use: null });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });

  const lockIn = () =>
    void run(async () => {
      const ack = await conn.intent({ kind: "lock" });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
      setLockAsk(false);
      setToolState(null);
      setDraft(null);
    });

  // keyboard: P propose, D plan, Enter confirm, Esc cancel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter" && draft) {
        e.preventDefault();
        void confirmDraft();
      } else if (e.key === "Escape") {
        if (lockAsk) setLockAsk(false);
        else if (draft) cancelDraft();
        else if (tool) setTool(null);
      } else if ((e.key === "p" || e.key === "P") && canPropose)
        setTool(tool === "propose" ? null : "propose");
      else if ((e.key === "d" || e.key === "D") && canPlan) setTool(tool === "decide" ? null : "decide");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const closeInspect = useCallback(() => {
    if (selected && inspectOpenedAt.current !== null) {
      conn.track("region_inspect", {
        regionId: selected,
        action: "close",
        durationMs: Math.round(performance.now() - inspectOpenedAt.current),
      });
    }
    inspectOpenedAt.current = null;
  }, [selected, conn]);

  const selectCell = (cell: string | null) => {
    if (cell === selected) return;
    closeInspect();
    setSelected(cell);
    if (cell) {
      inspectOpenedAt.current = performance.now();
      conn.track("region_inspect", { regionId: cell, action: "open", durationMs: null });
    }
  };

  const onEnter = (id: string) => {
    hoverStart.current = { id, t: performance.now() };
    setHover(id);
    conn.presence(id);
  };
  const onLeave = (id: string) => {
    const h = hoverStart.current;
    if (h && h.id === id) {
      const dur = performance.now() - h.t;
      if (dur >= HOVER_MIN_MS) conn.track("region_hover", { regionId: id, durationMs: Math.round(dur) });
    }
    hoverStart.current = null;
    setHover((x) => (x === id ? null : x));
    conn.presence(null);
  };
  // the pointer never "leaves" a cell when the game screen closes under it
  useEffect(() => () => conn.presence(null), [conn]);

  // what the map shows on top of the cells
  const uses: MapUse[] = [
    ...view.proposals.map(
      (p): MapUse => ({
        use: p.use,
        power: p.power,
        style: "proposal",
        label: p.seat ? `S${p.seat}` : "?",
        seat: p.seat,
      }),
    ),
    ...(me.power
      ? me.plan.flatMap((u, i): MapUse[] =>
          u
            ? [{ use: u, power: me.power!, style: me.lockedIn ? "locked" : "plan", label: String(i + 1) }]
            : [],
        )
      : []),
  ];
  const hoverDraft: Draft | null =
    tool && !draft && hover
      ? {
          kind: tool,
          power: (tool === "decide" ? me.power : me.proposesFor?.power) ?? "Pa",
          slot,
          cells: [hover],
          rule: "drain",
          axis: "row",
          advice: "irrigate",
        }
      : null;
  const previewUse = draftUse ?? (hoverDraft ? draftToUse(board, hoverDraft) : null);
  const preview = previewUse
    ? cellsOfUse(board, previewUse)
    : draft
      ? draft.cells
      : hover && tool
        ? [hover]
        : null;
  const pick =
    draft && POWER_OF[draft.power] === "parcel" && draft.cells.length === 1
      ? sideNeighbours(board, draft.cells[0]!).filter((c) => !view.map.cells?.[c]?.bought)
      : null;

  const toolHint = !tool
    ? "Click a cell to see what you know about it"
    : draft && pick
      ? "Now click a cell next to it (a parcel is two cells side by side) · Esc to cancel"
      : tool === "decide"
        ? `Click the map to plan use ${slot} of your power · Esc to cancel`
        : `Click the map to propose a use for the ${powerName(skin, me.proposesFor?.power)} · Esc to cancel`;

  const summary = view.summary;
  const showSummary =
    view.phase === "round_complete" &&
    summary !== null &&
    summary.round === view.round &&
    summaryHidden !== view.round;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: "auto auto 1fr",
        height: "100%",
        gap: "var(--s2)",
        padding: "var(--s2) var(--s3) var(--s3)",
      }}
    >
      <div className="col">
        <RecordingProblem conn={conn} view={view} />
        <StatusLine view={view} conn={conn} />
      </div>
      <div className="row panel" style={{ padding: "var(--s2) var(--s3)", marginTop: 0 }}>
        <span className="small upper muted">Tool</span>
        <Button
          icon="decide"
          kbd="D"
          active={tool === "decide"}
          disabled={!canPlan}
          onClick={() => setTool(tool === "decide" ? null : "decide")}
          tip={
            me.power
              ? `Plan a use of your power (${powerAction(skin, me.power)}). Planned uses only take effect once you lock in and the round ends`
              : "You have no power yet"
          }
        >
          Plan use{me.power ? ` · ${powerName(skin, me.power)}` : ""}
        </Button>
        <Button
          icon="propose"
          kbd="P"
          active={tool === "propose"}
          disabled={!canPropose}
          onClick={() => setTool(tool === "propose" ? null : "propose")}
          tip={
            me.proposesFor
              ? `Propose a use of the ${powerName(skin, me.proposesFor.power)}'s power${me.proposesFor.seat ? ` (seat ${me.proposesFor.seat})` : ""}: your knowledge layer fits that power. Everyone sees the proposal; it changes nothing`
              : "You cannot propose yet"
          }
        >
          Propose{me.proposesFor ? ` · for ${powerName(skin, me.proposesFor.power)}` : ""}
        </Button>
        <span className="hint cursor">{toolHint}</span>
        <span className="spacer" />
        {view.phase === "round_complete" && summary && summaryHidden === view.round && (
          <Button
            icon="review"
            onClick={() => setSummaryHidden(null)}
            tip="Show the summary of the round again"
          >
            Round summary
          </Button>
        )}
        <MapLegend skin={skin} layers={view.map.layer ? [view.map.layer] : []} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) max(380px, 29em)",
          gap: "var(--s3)",
          minHeight: 0,
        }}
      >
        <MapView
          board={board}
          skin={skin}
          cells={view.map.cells}
          rules={view.map.rules}
          weather={view.map.weather}
          layers={view.map.layer ? [view.map.layer] : []}
          uses={uses}
          preview={preview}
          pick={pick}
          selectedCell={selected}
          interactive
          zoomable
          onCellClick={onCellClick}
          onCellEnter={onEnter}
          onCellLeave={onLeave}
          onViewChange={(v) => conn.track("map_view_change", v)}
        />
        <aside className="col" style={{ minHeight: 0, overflow: "auto", gap: "var(--s2)" }}>
          {view.stage?.round === 1 && view.phase === "round_active" && me.layer && (
            <div className="callout small" data-testid="stage-notice">
              <strong>{stageName(skin, view.stage.stage)}</strong> starts on a new map. Your knowledge layer:{" "}
              <LabelTag label={me.layer} tip={sk.layers[me.layer].description} />{" "}
              <strong>{layerName(skin, me.layer)}</strong>
              {me.proposesFor && (
                <>
                  {" "}
                  — it fits the <strong>{powerName(skin, me.proposesFor.power)}</strong>
                  {me.proposesFor.seat === me.seat
                    ? " (you)"
                    : me.proposesFor.seat
                      ? ` (seat ${me.proposesFor.seat})`
                      : ""}
                </>
              )}
              .
            </div>
          )}
          {draft && (
            <DraftPanel
              view={view}
              draft={draft}
              use={draftUse}
              problem={draftProblem}
              busy={busy}
              onChange={setDraft}
              onConfirm={() => void confirmDraft()}
              onCancel={cancelDraft}
            />
          )}
          <PlanPanel
            view={view}
            slot={tool === "decide" ? slot : null}
            busy={busy}
            canPlan={canPlan}
            onPick={(n) => {
              setToolState("decide");
              setDraft(null);
              setSlot(n);
              conn.track("tool_select", { tool: "decide" });
            }}
            onClear={clearSlot}
            onLock={() => setLockAsk(true)}
          />
          <CellPanel view={view} cell={selected} onClose={() => selectCell(null)} />
          <ProposalsPanel view={view} />
          <OthersPanel view={view} />
          {view.broadcasts.length > 0 && (
            <Panel title="Messages" icon="broadcast">
              <div className="col">
                {view.broadcasts
                  .slice()
                  .reverse()
                  .map((b) => (
                    <div key={b.seq} className="callout warn small">
                      {b.text}
                    </div>
                  ))}
              </div>
            </Panel>
          )}
        </aside>
      </div>
      {lockAsk && (
        <Popup
          title="Lock in your uses?"
          icon="lock"
          width={560}
          onClose={() => setLockAsk(false)}
          footer={
            <>
              <span className="spacer" />
              <Button icon="close" kbd="Esc" onClick={() => setLockAsk(false)} tip="Go back; nothing is sent">
                Cancel
              </Button>
              <Button
                variant="primary"
                icon="lock"
                disabled={busy}
                onClick={lockIn}
                tip="Lock in: final for this round"
              >
                Lock in
              </Button>
            </>
          }
        >
          <ul className="col gap-1" style={{ margin: 0, paddingLeft: "1.2em" }}>
            {me.plan
              .map((u, i) => ({ u, n: i + 1 }))
              .map(({ u, n }) => (
                <li key={`slot-${n}`}>
                  Use {n}:{" "}
                  {u ? <strong>{textOfUse(skin, u)}</strong> : <span className="muted">empty (a pass)</span>}
                </li>
              ))}
          </ul>
          <p className="cursor">
            You cannot change them any more this round. They take effect when the round ends, together with
            everyone else's.
          </p>
        </Popup>
      )}
      {view.paused && (
        <Popup title="Game paused" icon="pause" closable={false} width={520}>
          <p className="cursor">
            {view.pauseReason === "disconnect"
              ? "A player lost their connection. The game continues when the facilitator resumes"
              : "The facilitator paused the game. Please wait"}
          </p>
        </Popup>
      )}
      {showSummary && (
        <RoundSummaryPopup view={view} summary={summary} onClose={() => setSummaryHidden(view.round)} />
      )}
    </div>
  );
}

/** The use being drafted: what it is, its options (rule, line, advice), and confirm / cancel. */
function DraftPanel({
  view,
  draft,
  use,
  problem,
  busy,
  onChange,
  onConfirm,
  onCancel,
}: {
  view: PlayerView;
  draft: Draft;
  use: Use | null;
  problem: string | null;
  busy: boolean;
  onChange: (d: Draft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const skin = view.skin;
  const board = view.map.board;
  const power = POWER_OF[draft.power];
  const first = draft.cells[0] ? parseCell(draft.cells[0]) : null;
  const what =
    draft.kind === "propose" ? `Propose for the ${powerName(skin, draft.power)}` : `Use ${draft.slot}`;
  return (
    <Panel title={what} icon={draft.kind === "propose" ? "propose" : "decide"}>
      <div className="col">
        {power === "rule" && first && (
          <div className="row">
            {(["drain", "hold", "letin"] as const).map((r) => (
              <Button
                key={r}
                size="sm"
                active={draft.rule === r}
                onClick={() => onChange({ ...draft, rule: r })}
                tip={`${ruleName(skin, r)}: ${LET_IN.rule[r] > 0 ? "+" : ""}${LET_IN.rule[r]} per cell of ${provinceName(skin, provinceOf(board, draft.cells[0]!))} every round, until changed${r === "drain" ? " (not bought cells)" : ""}`}
              >
                {RULE_GLYPH[r]} {ruleName(skin, r)}
              </Button>
            ))}
          </div>
        )}
        {power === "campaign" && first && (
          <>
            <div className="row">
              {(["row", "col"] as const).map((axis) => (
                <Button
                  key={axis}
                  size="sm"
                  active={draft.axis === axis}
                  onClick={() => onChange({ ...draft, axis })}
                  tip="The campaign reaches every farm along this line"
                >
                  {lineText(skin, { axis, index: axis === "row" ? first.row : first.col })}
                </Button>
              ))}
            </div>
            <div className="row">
              {(["irrigate", "drain"] as const).map((a) => (
                <Button
                  key={a}
                  size="sm"
                  active={draft.advice === a}
                  onClick={() => onChange({ ...draft, advice: a })}
                  tip={`Farms that follow move ${LET_IN.campaign[a] > 0 ? "up" : "down"} one level`}
                >
                  {adviceName(skin, a)}
                </Button>
              ))}
            </div>
          </>
        )}
        {power === "parcel" && draft.cells.length === 1 && (
          <span className="small muted cursor">
            Click a cell next to {draft.cells[0]} to finish the parcel
          </span>
        )}
        {use && (
          <div className="callout" style={{ borderLeftColor: "var(--primary)" }}>
            <strong>{textOfUse(skin, use)}</strong>
            {problem && (
              <div className="small" style={{ color: "var(--danger)" }}>
                <Icon name="warning" /> {problem}
              </div>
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
          <Button icon="close" kbd="Esc" disabled={busy} onClick={onCancel} tip="Cancel; nothing is sent">
            Cancel
          </Button>
        </div>
      </div>
    </Panel>
  );
}

/** This round's uses (one per slot) and the lock-in. */
function PlanPanel({
  view,
  slot,
  busy,
  canPlan,
  onPick,
  onClear,
  onLock,
}: {
  view: PlayerView;
  slot: number | null;
  busy: boolean;
  canPlan: boolean;
  onPick: (n: number) => void;
  onClear: (n: number) => void;
  onLock: () => void;
}) {
  const skin = view.skin;
  const me = view.me;
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  return (
    <Panel title="Your uses this round" icon="decide">
      <div className="col">
        {me.plan.map((u, i) => {
          const n = i + 1;
          return (
            <div key={`slot-${n}`} className="row nowrap" data-testid={`slot-${n}`}>
              <span
                className="strong"
                style={{ color: slot === n ? "var(--primary)" : undefined }}
                data-tip={slot === n ? "The plan tool fills this slot" : undefined}
              >
                {slot === n ? "›" : " "} {n}
              </span>
              {u ? <span>{textOfUse(skin, u)}</span> : <span className="faint">empty (a pass)</span>}
              <span className="spacer" />
              {canPlan && (
                <>
                  <Button size="sm" icon="decide" onClick={() => onPick(n)} tip={`Plan use ${n} on the map`}>
                    {u ? "Change" : "Plan"}
                  </Button>
                  {u && (
                    <Button
                      size="sm"
                      iconOnly
                      icon="close"
                      title={`Clear use ${n}`}
                      tip={`Clear use ${n} (an empty use is a pass)`}
                      disabled={busy}
                      onClick={() => onClear(n)}
                    />
                  )}
                </>
              )}
            </div>
          );
        })}
        {me.lockedIn ? (
          <StatusTag tone="live" icon="lock" title="Your uses are locked in for this round">
            locked in{waiting > 0 ? ` · waiting for ${waiting} player${waiting === 1 ? "" : "s"}` : ""}
          </StatusTag>
        ) : (
          <Button
            variant="primary"
            icon="lock"
            disabled={!canPlan || busy}
            onClick={onLock}
            tip="Lock in your uses for this round (final). The round ends when everyone has locked in, or when time runs out: then what you planned counts as locked in"
          >
            Lock in
          </Button>
        )}
      </div>
    </Panel>
  );
}

/** What the player knows about the selected cell: its state, its province's rule, the weather, their layer. */
function CellPanel({ view, cell, onClose }: { view: PlayerView; cell: string | null; onClose: () => void }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const c = cell ? view.map.cells?.[cell] : undefined;
  const layer = view.map.layer;
  return (
    <Panel
      title={cell ? `Cell ${cell}` : "Cell"}
      icon="scenario"
      actions={
        cell ? (
          <Button
            iconOnly
            variant="ghost"
            icon="close"
            title="Close"
            tip="Close this cell's panel"
            onClick={onClose}
          />
        ) : undefined
      }
    >
      {!cell || !c ? (
        <p className="muted cursor">Select a cell on the map</p>
      ) : (
        <table className="grid">
          <tbody>
            <tr>
              <th>Land</th>
              <td>
                <span className="map-sw" style={{ background: `var(--land-${c.land})` }}>
                  {landLetter(skin, c.land)}
                </span>{" "}
                {sk.land[c.land]}
                {c.lost && ` · ${sk.terms.lost}`}
                {c.bought && ` · ◆ ${sk.terms.bought}`}
              </td>
            </tr>
            <tr>
              <th>{sk.terms.water}</th>
              <td className="strong">
                {c.water} · {levelName(skin, c.water)}
              </td>
            </tr>
            <tr>
              <th>Province</th>
              <td>
                {provinceOf(view.map.board, cell)} {provinceName(skin, provinceOf(view.map.board, cell))}
                {view.map.rules && (
                  <>
                    {" "}
                    · {RULE_GLYPH[view.map.rules[provinceOf(view.map.board, cell)]]}{" "}
                    {ruleName(skin, view.map.rules[provinceOf(view.map.board, cell)])}
                  </>
                )}
              </td>
            </tr>
            <tr>
              <th>Weather</th>
              <td>
                {view.map.weather?.wetter.includes(cell)
                  ? `▲ ${sk.terms.wetter} (+1)`
                  : view.map.weather?.drier.includes(cell)
                    ? `▼ ${sk.terms.drier} (−1)`
                    : "–"}
              </td>
            </tr>
            {layer && (
              <tr>
                <th>
                  <LabelTag label={layer.k} tip={sk.layers[layer.k].description} /> {layerName(skin, layer.k)}
                </th>
                <td className="strong">
                  {layer.layer === "ground" &&
                    `${sk.ground[layer.ground[cell]!]} · ideal ${layer.ideals[layer.ground[cell]!]}`}
                  {layer.layer === "sites" && (layer.sites.includes(cell) ? `◎ ${sk.terms.wellSite}` : "–")}
                  {layer.layer === "habitat" && `${layer.habitat[cell] ?? 0} / 3`}
                  {layer.layer === "trust" &&
                    `${sk.trust[layer.trust[blockOf(cell)] ?? "low"]} (block ${blockOf(cell)})`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

/** Proposals on the map this round: who proposed what, for whom. */
function ProposalsPanel({ view }: { view: PlayerView }) {
  if (view.proposals.length === 0) return null;
  const skin = view.skin;
  return (
    <Panel title="Proposals" icon="propose">
      <div className="col gap-1">
        {view.proposals.map((p) => (
          <div key={p.seq} className="row small" data-testid="proposal">
            {p.seat ? <SeatDot seat={p.seat} /> : <span className="faint">?</span>}
            <span>{p.mine ? "you" : p.seat ? `seat ${p.seat}` : "a player"}</span>
            <span className="faint">→</span>
            <LabelTag label={p.power} filled tip={powerName(skin, p.power)} />
            <span className="strong">{textOfUse(skin, p.use)}</span>
            {p.forMe && (
              <StatusTag tone="primary" title="A proposal for your power">
                for you
              </StatusTag>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

function StatusLine({ view, conn }: { view: PlayerView; conn: PlayerConnection }) {
  useNow(); // redraw the countdown each second
  const skin = view.skin;
  const limit = view.roundSpec?.timeLimitSec;
  let left: number | null = null;
  if (limit && view.roundStartedTs && view.phase === "round_active")
    left = limit * 1000 - roundActiveMs(view, conn.clock.now());
  const me = view.me;
  return (
    <div className="row panel" style={{ padding: "var(--s2) var(--s3)", marginTop: 0 }}>
      <strong className="upper" style={{ fontSize: "var(--fs-title)" }} data-testid="stage">
        {view.stage
          ? `${stageName(skin, view.stage.stage)} · round ${view.stage.round}/${view.stage.rounds}`
          : "–"}
      </strong>
      <span className="faint">│</span>
      <span className="row nowrap gap-1">
        <SeatDot seat={me.seat} /> <strong>SEAT {me.seat}</strong>
      </span>
      <RecordingTag conn={conn} view={view} />
      {me.power && (
        <span
          className="row nowrap gap-1"
          data-tip={`Your power: ${skinOr(skin).powers[me.power].description}`}
        >
          <LabelTag label={me.power} filled /> <strong>{powerName(skin, me.power)}</strong>
        </span>
      )}
      {me.layer && (
        <span
          className="row nowrap gap-1"
          data-tip={`Your knowledge layer: ${skinOr(skin).layers[me.layer].description}`}
        >
          <LabelTag label={me.layer} /> {layerName(skin, me.layer)}
        </span>
      )}
      <span className="spacer" />
      {view.health && (
        <HealthBars
          skin={skin}
          bars={view.health.bars}
          health={view.health.health}
          line={view.health.collapseLine}
          compact
        />
      )}
      <span className="faint">│</span>
      {me.score && (
        <span
          className="row nowrap"
          style={{ gap: 6 }}
          data-tip="Your own score in this part of the game (only you see it until the part ends)"
          data-testid="my-score"
        >
          <span className="strong upper">Your score</span> <strong>{pct(me.score.total)}</strong>
        </span>
      )}
      <span className="row nowrap" style={{ gap: 6 }} data-tip="Proposals you have made this round">
        <span className="strong upper">Proposals</span>{" "}
        <AsciiProgress used={me.quota.propose.used} limit={me.quota.propose.limit} />
      </span>
      {left !== null && (
        <StatusTag
          tone={left < 60_000 ? "danger" : "neutral"}
          icon="timeline"
          title="Time left in this round"
        >
          {fmtDuration(Math.max(0, left))}
        </StatusTag>
      )}
    </div>
  );
}

function OthersPanel({ view }: { view: PlayerView }) {
  if (view.others.length === 0) return null;
  const skin = view.skin;
  return (
    <Panel title="Other players" icon="seats">
      <div className="col gap-1">
        {view.others.map((o) => (
          <div key={o.seat} className="row nowrap small">
            <SeatDot seat={o.seat} />
            <span>SEAT {o.seat}</span>
            {o.power && <LabelTag label={o.power} filled tip={`Seat ${o.seat}'s power`} />}
            <span>{powerName(skin, o.power)}</span>
            {o.layer && (
              <LabelTag label={o.layer} tip={`Seat ${o.seat}'s layer: ${layerName(skin, o.layer)}`} />
            )}
            <span className="spacer" />
            {o.withdrawn ? (
              <StatusTag>left</StatusTag>
            ) : !o.connected ? (
              <StatusTag tone="danger" icon="disconnected">
                offline
              </StatusTag>
            ) : view.phase === "round_active" ? (
              o.lockedIn ? (
                <StatusTag tone="live" icon="lock" title={`Seat ${o.seat} has locked in`}>
                  locked in
                </StatusTag>
              ) : (
                <StatusTag tone="warn" icon="idle" title={`Seat ${o.seat} is still planning`}>
                  planning
                </StatusTag>
              )
            ) : (
              <Icon name="connected" />
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Between rounds: what happened (every use, the map's changes, the bars) and, at the end of a part, its result. */
function RoundSummaryPopup({
  view,
  summary,
  onClose,
}: {
  view: PlayerView;
  summary: RoundSummary;
  onClose: () => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const next =
    view.stageResult === null
      ? `round ${summary.stageRound + 1}`
      : view.stage?.stage === "practice"
        ? sk.stages.setup1
        : view.stage?.stage === "setup1"
          ? sk.stages.setup2
          : null;
  return (
    <Popup
      title={`${stageName(skin, view.stage?.stage)} · round ${summary.stageRound} complete`}
      icon="done"
      width={780}
      onClose={onClose}
      footer={
        <>
          <span className="muted cursor small">
            {next ? `Waiting for the facilitator to start ${next}` : "Waiting for the facilitator"}
          </span>
          <span className="spacer" />
          <Button icon="scenario" onClick={onClose} tip="Close this summary to look at the map">
            Look at the map
          </Button>
        </>
      }
    >
      <div className="col">
        {view.stageResult && <StageResultBlock view={view} result={view.stageResult} />}
        <span className="small upper muted">Every use this round</span>
        {summary.uses.length === 0 ? (
          <span className="faint small">Nobody used their power.</span>
        ) : (
          <table className="grid">
            <tbody>
              {summary.uses.map((u) => (
                <tr key={`${u.power}-${u.slot}`}>
                  <td className="nowrap">
                    {u.seat ? <SeatDot seat={u.seat} /> : null} <LabelTag label={u.power} filled />{" "}
                    {powerName(skin, u.power)}
                    {u.mine ? " (you)" : ""}
                  </td>
                  <td className="strong">{textOfUse(skin, u.use)}</td>
                  <td className="small muted">{u.effect ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <span className="small upper muted">
          The map: {summary.cells.length} cell{summary.cells.length === 1 ? "" : "s"} changed (weather: ▲{" "}
          {summary.weather.wetter.length} {sk.terms.wetter}, ▼ {summary.weather.drier.length} {sk.terms.drier}
          )
        </span>
        <div className="small" style={{ columns: 3 }}>
          {summary.cells.map((c) => (
            <div key={c.cell}>
              <strong>{c.cell}</strong> {c.from.water}→{c.to.water}
              {c.to.lost && !c.from.lost ? ` ✕ ${sk.terms.lost}` : ""}
              {c.to.bought && !c.from.bought ? ` ◆ ${sk.terms.bought}` : ""}
            </div>
          ))}
        </div>
        <span className="small upper muted">
          {sk.bars.health}: {pct(summary.before.health)} % → <strong>{pct(summary.after.health)} %</strong>
        </span>
        {view.health && (
          <HealthBars
            skin={skin}
            bars={summary.after.bars}
            health={summary.after.health}
            line={view.health.collapseLine}
          />
        )}
        {summary.myPoints !== null && (
          <span>
            Your points this round: <strong>{pct(summary.myPoints)}</strong>
            {view.me.score ? ` · your score so far: ${pct(view.me.score.total)}` : ""}
          </span>
        )}
      </div>
    </Popup>
  );
}

/** The end of a part of the game: the collapse check, then every player's score (revealed now). */
export function StageResultBlock({ view, result }: { view: PlayerView; result: StageResultView }) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const seats = [
    { seat: view.me.seat, power: view.me.power },
    ...view.others.map((o) => ({ seat: o.seat, power: o.power })),
  ].sort((a, b) => a.seat - b.seat);
  return (
    <div className={`callout${result.collapsed ? " danger" : ""}`} data-testid="stage-result">
      <div className="strong upper">
        {stageName(skin, result.stage)} is over:{" "}
        {result.collapsed
          ? `${sk.bars.health} ${pct(result.health)} % is below the ${sk.terms.collapse} (${result.collapseLine} %): everyone loses this part`
          : `${sk.bars.health} ${pct(result.health)} % stayed above the ${sk.terms.collapse} (${result.collapseLine} %)`}
      </div>
      <table className="grid" style={{ marginTop: "var(--s2)" }}>
        <tbody>
          {seats.map((s) => (
            <tr key={s.seat}>
              <td className="nowrap">
                <SeatDot seat={s.seat} /> seat {s.seat}
                {s.seat === view.me.seat ? " (you)" : ""}
              </td>
              <td>{powerName(skin, s.power)}</td>
              <td className="strong" style={{ textAlign: "right" }}>
                {pct(result.totals[s.seat] ?? 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
