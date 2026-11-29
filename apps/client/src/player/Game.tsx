import {
  type ActionKind,
  areSideBySide,
  cellsOfUse,
  checkUse,
  forecastRound,
  type PlayerView,
  POWER_OF,
  type ProposalMark,
  parseCell,
  provinceOf,
  quotaLeft,
  sideNeighbours,
  targetOfUse,
  type Use,
} from "@wkwa/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapLegend, type MapUse, MapView } from "../map/MapView";
import { layerName, powerName, stageName, textOfUse } from "../map/names";
import { Button, LabelTag, Popup, useBusy } from "../ui";
import type { PlayerConnection } from "./connection";
import { CellCard } from "./game/CellCard";
import { type Draft, draftFromUse, draftToUse, mapOf, newDraft } from "./game/draft";
import { HealthCard } from "./game/HealthCard";
import { layerHow, PlayerMat, RoleCard } from "./game/PlayerMat";
import { RoleBadge } from "./game/parts";
import { ResultsCard, RoundSummaryPopup } from "./game/Results";
import { RoundTrack } from "./game/RoundTrack";
import { TableCards } from "./game/TableCards";
import { RecordingProblem } from "./RecordingIndicator";
import "./game/game.css";

export { StageResultBlock } from "./game/Results";

const HOVER_MIN_MS = 150;

/**
 * The game screen, laid out as a table: the round track across the top; the shared score and the
 * other players on the left; the board in the middle; the player's own mat (role, uses, lock in)
 * on the right. Clicking a cell opens its card on the board: what is on it, the sum for next round,
 * and the actions (plan a use / propose one).
 */
export function Game({ conn, view }: { conn: PlayerConnection; view: PlayerView }) {
  const skin = view.skin;
  const board = view.map.board;
  const me = view.me;
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [highlight, setHighlight] = useState<string[] | null>(null);
  const [lockAsk, setLockAsk] = useState(false);
  const [summaryHidden, setSummaryHidden] = useState<number | null>(null);
  const [introSeen, setIntroSeen] = useState<string | null>(null);
  const [busy, run] = useBusy((e) => conn.showToast(e.message));
  const inspectOpenedAt = useRef<number | null>(null);
  const hoverStart = useRef<{ id: string; t: number } | null>(null);

  const active = view.phase === "round_active" && !view.paused;
  const canPlan = active && !me.lockedIn && me.power !== null;
  const canPropose = active && me.proposesFor !== null && quotaLeft(me.quota.propose) > 0;
  const map = useMemo(() => mapOf(view), [view]);
  const firstEmpty = () => {
    const i = me.plan.indexOf(null);
    return i >= 0 ? i + 1 : 1;
  };

  // the game screen restyles popups too (they live outside it)
  useEffect(() => {
    document.documentElement.dataset.screen = "game";
    return () => {
      delete document.documentElement.dataset.screen;
    };
  }, []);

  /* ── the cell card: open (inspect) and close ── */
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

  const draftUse = draft ? draftToUse(board, draft) : null;
  const othersOf = (d: Draft) =>
    d.kind === "decide" ? me.plan.filter((_, i) => i !== (d.slot ?? 0) - 1) : [];
  const draftProblem =
    draft && draftUse ? checkUse(board, map, draft.power, draftUse, othersOf(draft)) : null;

  /** Choose plan / propose in the card (logged as a tool selection), drafting at the selected cell. */
  const chooseMode = (kind: ActionKind, at: string | null = selected, slot?: number) => {
    const power = kind === "decide" ? me.power : (me.proposesFor?.power ?? null);
    if (!power || !at) return;
    if ((kind === "decide" && !canPlan) || (kind === "propose" && !canPropose)) return;
    conn.track("tool_select", { tool: kind });
    const current = map?.rules[provinceOf(board, at)]?.rule;
    setDraft(newDraft(kind, power, at, kind === "decide" ? (slot ?? firstEmpty()) : null, current));
  };

  const cancelDraft = () => {
    if (draft && draftUse)
      conn.track("action_draft", { kind: draft.kind, regionId: targetOfUse(draftUse), outcome: "cancelled" });
    if (draft) conn.track("tool_select", { tool: null });
    setDraft(null);
  };

  const closeCard = () => {
    if (draft) cancelDraft();
    selectCell(null);
  };

  const onCellClick = (cell: string) => {
    // finishing a parcel: the second cell, next to the first
    if (draft && POWER_OF[draft.power] === "parcel" && draft.cells.length === 1) {
      const [a] = draft.cells;
      if (cell === a) return;
      if (areSideBySide(a!, cell)) return setDraft({ ...draft, cells: [a!, cell] });
    }
    if (draft) {
      // move the draft to the clicked cell (same kind, same slot, same options)
      selectCell(cell);
      setDraft({ ...draft, cells: [cell] });
      return;
    }
    selectCell(cell === selected ? null : cell);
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
    });
    setDraft(null);
    selectCell(null);
  };

  const clearSlot = (n: number) =>
    void run(async () => {
      const ack = await conn.intent({ kind: "plan", slot: n, use: null });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });

  /** "Change" on a use card: its card opens on the board with the use loaded. */
  const editSlot = (n: number) => {
    const u = me.plan[n - 1];
    if (!u || !me.power || !canPlan) return;
    const d = draftFromUse(board, "decide", me.power, u, n);
    selectCell(d.cells[0]!);
    conn.track("tool_select", { tool: "decide" });
    setDraft(d);
  };

  /** "Plan this" on a proposal for me: plan it as the next empty use. */
  const adopt = (p: ProposalMark) =>
    void run(async () => {
      const slot = me.plan.indexOf(null) + 1;
      if (slot <= 0 || !me.power) return;
      const problem = checkUse(board, map, me.power, p.use, me.plan.filter(Boolean) as Use[]);
      if (problem) return conn.showToast(problem);
      conn.track("tool_select", { tool: "decide" });
      conn.track("action_draft", { kind: "decide", regionId: targetOfUse(p.use), outcome: "opened" });
      conn.track("action_draft", { kind: "decide", regionId: targetOfUse(p.use), outcome: "confirmed" });
      const ack = await conn.intent({ kind: "plan", slot, use: p.use });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });

  const lockIn = () =>
    void run(async () => {
      const ack = await conn.intent({ kind: "lock" });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
      setLockAsk(false);
      setDraft(null);
      selectCell(null);
    });

  // drop a draft that can no longer be used (round over, locked in, quota used)
  useEffect(() => {
    if ((draft?.kind === "decide" && !canPlan) || (draft?.kind === "propose" && !canPropose)) setDraft(null);
  }, [draft, canPlan, canPropose]);
  // a new round: nothing selected, no draft
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset whenever a new round starts
  useEffect(() => {
    setDraft(null);
    setHighlight(null);
  }, [view.round]);

  // keyboard: D plan / P propose (in an open card), Enter confirm, Esc back / close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector(".popup")) return;
      if (e.key === "Enter" && draft) {
        e.preventDefault();
        void confirmDraft();
      } else if (e.key === "Escape") {
        if (draft) cancelDraft();
        else if (selected) selectCell(null);
      } else if ((e.key === "p" || e.key === "P") && selected && !draft && canPropose) chooseMode("propose");
      else if ((e.key === "d" || e.key === "D") && selected && !draft && canPlan) chooseMode("decide");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onEnter = (id: string) => {
    hoverStart.current = { id, t: performance.now() };
    conn.presence(id);
  };
  const onLeave = (id: string) => {
    const h = hoverStart.current;
    if (h && h.id === id) {
      const dur = performance.now() - h.t;
      if (dur >= HOVER_MIN_MS) conn.track("region_hover", { regionId: id, durationMs: Math.round(dur) });
    }
    hoverStart.current = null;
    conn.presence(null);
  };
  // the pointer never "leaves" a cell when the game screen closes under it
  useEffect(() => () => conn.presence(null), [conn]);

  /* ── what the board shows ── */
  const summary = view.summary;
  const between = view.phase === "round_complete" && summary !== null && summary.round === view.round;
  const showSummary = between && summaryHidden !== view.round;

  // my plan, with the draft in its slot (so the forecast shows what the draft would do)
  const myUses: Use[] = useMemo(() => {
    const plan = [...me.plan];
    if (draft?.kind === "decide" && draftUse && !draftProblem) plan[(draft.slot ?? 1) - 1] = draftUse;
    return plan.filter((u): u is Use => u !== null);
  }, [me.plan, draft, draftUse, draftProblem]);
  const forecast = useMemo(() => {
    if (!view.map.cells || !view.map.rules || between) return null;
    return forecastRound({
      size: board,
      cells: view.map.cells,
      rules: view.map.rules,
      weather: view.map.weather,
      mine: me.power ? { power: me.power, uses: myUses } : null,
      trust: view.map.layer?.layer === "trust" ? view.map.layer.trust : null,
    });
  }, [view.map, board, me.power, myUses, between]);

  const uses: MapUse[] = between
    ? summary!.uses.map((u) => ({
        use: u.use,
        power: u.power,
        style: "locked" as const,
        label: u.mine ? String(u.slot) : u.seat ? `S${u.seat}` : undefined,
      }))
    : [
        ...view.proposals.map(
          (p): MapUse => ({
            use: p.use,
            power: p.power,
            style: "proposal",
            label: p.mine ? "you" : p.seat ? `S${p.seat}` : "?",
            seat: p.seat,
          }),
        ),
        ...(me.power
          ? me.plan.flatMap((u, i): MapUse[] =>
              u && !(draft?.kind === "decide" && draft.slot === i + 1)
                ? [{ use: u, power: me.power!, style: me.lockedIn ? "locked" : "plan", label: String(i + 1) }]
                : [],
            )
          : []),
      ];
  // the round is over: the card closes (its sum no longer applies)
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the round ends
  useEffect(() => {
    if (between && selected) {
      setDraft(null);
      selectCell(null);
    }
  }, [between]);
  const changes = between ? Object.fromEntries(summary!.cells.map((c) => [c.cell, c])) : null;

  const preview = draftUse ? cellsOfUse(board, draftUse) : draft ? draft.cells : null;
  const pick =
    draft && POWER_OF[draft.power] === "parcel" && draft.cells.length === 1
      ? sideNeighbours(board, draft.cells[0]!).filter((c) => !view.map.cells?.[c]?.bought)
      : null;

  const selCol = selected ? (parseCell(selected)?.col ?? 0) : 0;
  const cardSide: "left" | "right" = selCol >= board.cols / 2 ? "left" : "right";

  const stageKey = view.stage ? `${view.stage.stage}` : null;
  const showIntro =
    view.stage?.round === 1 && view.phase === "round_active" && me.layer !== null && introSeen !== stageKey;

  return (
    <div className="tabletop">
      <RecordingProblem conn={conn} view={view} />
      <RoundTrack view={view} conn={conn} />
      <div className="tt-main">
        <aside className="tt-left" aria-label="The table">
          <HealthCard view={view} />
          <TableCards view={view} onHighlight={setHighlight} />
          {view.broadcasts.length > 0 && (
            <section className="tt-card" aria-label="Messages">
              <span className="tt-title">Messages</span>
              {view.broadcasts
                .slice()
                .reverse()
                .map((b) => (
                  <div key={b.seq} className="callout warn small">
                    {b.text}
                  </div>
                ))}
            </section>
          )}
        </aside>
        <main className="tt-board">
          <div className="tt-board-map">
            <MapView
              board={board}
              skin={skin}
              cells={view.map.cells}
              rules={view.map.rules}
              weather={between ? summary!.weather : view.map.weather}
              layers={view.map.layer ? [view.map.layer] : []}
              uses={uses}
              preview={preview}
              pick={pick}
              highlight={highlight}
              selectedCell={selected}
              forecast={forecast}
              chipsFor={between ? null : me.power}
              changes={changes}
              interactive
              zoomable
              onCellClick={onCellClick}
              onCellEnter={onEnter}
              onCellLeave={onLeave}
              onViewChange={(v) => conn.track("map_view_change", v)}
            />
            {selected && !between && (
              <CellCard
                view={view}
                cell={selected}
                forecast={forecast?.[selected] ?? null}
                draft={draft}
                use={draftUse}
                problem={draftProblem}
                busy={busy}
                canPlan={canPlan}
                canPropose={canPropose}
                side={cardSide}
                onClose={closeCard}
                onMode={(k) => chooseMode(k)}
                onChange={setDraft}
                onConfirm={() => void confirmDraft()}
                onBack={cancelDraft}
                onHighlight={setHighlight}
              />
            )}
          </div>
          <div className="tt-legend">
            <MapLegend
              skin={skin}
              layers={view.map.layer ? [view.map.layer] : []}
              chips={between ? null : me.power}
            />
          </div>
        </main>
        <aside className="tt-right" aria-label="Your mat">
          <RoleCard view={view} />
          {between ? (
            <ResultsCard view={view} summary={summary!} onReopen={() => setSummaryHidden(null)} />
          ) : (
            <PlayerMat
              view={view}
              canPlan={canPlan}
              busy={busy}
              editingSlot={draft?.kind === "decide" ? draft.slot : null}
              onEdit={editSlot}
              onClear={clearSlot}
              onLock={() => setLockAsk(true)}
              onAdopt={adopt}
              onHighlight={setHighlight}
            />
          )}
        </aside>
      </div>
      {showIntro && view.stage && me.layer && (
        <Popup
          title={`${stageName(skin, view.stage.stage)} begins`}
          icon="scenario"
          width={560}
          onClose={() => setIntroSeen(stageKey)}
          onPrimary={() => setIntroSeen(stageKey)}
          footer={
            <>
              <span className="spacer" />
              <Button
                variant="primary"
                icon="ok"
                kbd="Enter"
                onClick={() => setIntroSeen(stageKey)}
                tip="Start playing"
              >
                Got it
              </Button>
            </>
          }
        >
          <div className="col tt-intro" data-testid="stage-notice">
            <p>
              <strong>{stageName(skin, view.stage.stage)}</strong> starts on a new map.
            </p>
            {me.power && (
              <p className="row">
                <RoleBadge power={me.power} skin={skin} /> You are the{" "}
                <strong>{powerName(skin, me.power)}</strong>.
              </p>
            )}
            <p>
              Your knowledge layer: <LabelTag label={me.layer} /> <strong>{layerName(skin, me.layer)}</strong>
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
            </p>
            <p className="small muted">On the board: {layerHow(view.map.layer?.layer ?? null)}.</p>
            {me.proposesFor && me.proposesFor.seat !== me.seat && (
              <p className="small">
                The {powerName(skin, me.proposesFor.power)} cannot see it: tell them what you know, and
                propose uses for them.
              </p>
            )}
          </div>
        </Popup>
      )}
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
        <RoundSummaryPopup view={view} summary={summary!} onClose={() => setSummaryHidden(view.round)} />
      )}
    </div>
  );
}
