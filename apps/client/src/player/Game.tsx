import {
  type ActionKind,
  cellsOfUse,
  checkUse,
  type PlayerView,
  type ProposalMark,
  quotaLeft,
  targetOfUse,
  type Use,
} from "@wkwa/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type CellEffect, describeCell, type MapReach, type MapUse, MapView, signed } from "../map/MapView";
import { skinOr, textOfUse } from "../map/names";
import { LineIcons, useBusy } from "../ui";
import type { PlayerConnection } from "./connection";
import { Hand, type Hint } from "./game/Hand";
import { Pool } from "./game/Pool";
import { nextText } from "./game/Results";
import { SharedCards } from "./game/Shared";
import { TopBar } from "./game/TopBar";
import {
  effectsOf,
  forecastWith,
  mapOf,
  NEW_TOOL,
  powerOfTool,
  problemOf,
  type Tool,
  toolUseAt,
} from "./game/tool";
import { RecordingProblem } from "./RecordingIndicator";
import "./game/game.css";

export { StageResultBlock } from "./game/Results";

const HOVER_MIN_MS = 150;

/**
 * The play screen, laid out as a board game on a table. Where a thing sits says what it is: what
 * everyone shares along the top (the round, health, the players, results, messages, the key); the
 * action pool at the left of the board (plan or propose, the power's options, the proposals on the
 * table); the player's own hand along the bottom (role, knowledge, score, what a click does, their
 * two uses, lock in). Everything round the board is a tab whose card pulls up over the board, so
 * the board takes the screen. Pointing at the board shows what the use would reach and do; a click
 * places it. docs/UI-RULES.md § 20.
 */
export function Game({ conn, view }: { conn: PlayerConnection; view: PlayerView }) {
  const skin = view.skin;
  const board = view.map.board;
  const me = view.me;
  const [tool, setTool] = useState<Tool>(NEW_TOOL);
  const [hover, setHover] = useState<string | null>(null);
  const [pending, setPending] = useState<Use | null>(null);
  const [highlight, setHighlight] = useState<string[] | null>(null);
  const [noticeSeen, setNoticeSeen] = useState<string | null>(null);
  const [resultsSeen, setResultsSeen] = useState<string | null>(null);
  const [messageSeen, setMessageSeen] = useState(0);
  const [busy, run] = useBusy((e) => conn.showToast(e.message));
  const hoverStart = useRef<{ id: string; t: number } | null>(null);

  const active = view.phase === "round_active" && !view.paused;
  const between =
    view.phase === "round_complete" && view.summary !== null && view.summary.round === view.round;
  const canPlan = active && !me.lockedIn && me.power !== null;
  const canPropose = active && me.proposesFor !== null && quotaLeft(me.quota.propose) > 0;
  const kind: ActionKind = tool.kind === "propose" && me.proposesFor ? "propose" : "decide";
  const power = powerOfTool(view, kind);
  const can = kind === "decide" ? canPlan : canPropose;

  /* ── the use under the pointer: what it reaches, and why it can't go there ── */
  const hoverUse = hover && power && can && !pending ? toolUseAt(board, power, tool, hover) : null;
  const problem = hoverUse && power ? problemOf(view, kind, power, hoverUse) : null;
  const reach: MapReach | null =
    hoverUse && power
      ? {
          cells: cellsOfUse(board, hoverUse, view.map.cells),
          power,
          proposal: kind === "propose",
          blocked: problem !== null,
        }
      : pending && me.proposesFor
        ? {
            cells: cellsOfUse(board, pending, view.map.cells),
            power: me.proposesFor.power,
            proposal: true,
            blocked: false,
          }
        : null;

  /* ── what the player's uses do: the plan (filled badges) and the use under the pointer (outlined) ── */
  const myUses = useMemo(() => me.plan.filter((u): u is Use => u !== null), [me.plan]);
  const base = useMemo(() => (between ? null : forecastWith(view, null, [])), [view, between]);
  const planned = useMemo(
    () => (between || !me.power ? null : forecastWith(view, me.power, myUses)),
    [view, between, me.power, myUses],
  );
  // what the strip of each tile shows: the plan, with the player's own use under the pointer added
  const [effects, projection] = useMemo((): [Record<string, CellEffect> | null, typeof base] => {
    if (!base || !planned || !me.power) return [null, planned ?? base];
    let projected = planned;
    const out: Record<string, CellEffect> = effectsOf(
      me.power,
      myUses.flatMap((u) => cellsOfUse(board, u, view.map.cells)),
      base,
      planned,
      false,
    );
    const shown = (hoverUse && !problem ? hoverUse : null) ?? pending;
    const shownPower = hoverUse && !problem ? power : pending ? (me.proposesFor?.power ?? null) : null;
    if (shown && shownPower) {
      const mine = shownPower === me.power && kind === "decide";
      const without = mine ? planned : base;
      const withIt = forecastWith(view, shownPower, mine ? [...myUses, shown] : [shown]);
      if (withIt) {
        Object.assign(
          out,
          effectsOf(shownPower, cellsOfUse(board, shown, view.map.cells), without, withIt, true),
        );
        if (mine) projected = withIt;
      }
    }
    return [out, projected];
  }, [base, planned, me.power, me.proposesFor, myUses, hoverUse, problem, pending, power, kind, view, board]);

  /* ── placing: a plan goes straight into the next empty use; a proposal waits to be confirmed ── */
  const place = (cell: string) => {
    if (!power || !can || pending) return;
    const use = toolUseAt(board, power, tool, cell);
    if (!use || problemOf(view, kind, power, use)) return;
    const regionId = targetOfUse(use);
    conn.track("action_draft", { kind, regionId, outcome: "opened" });
    if (kind === "propose") return setPending(use);
    conn.track("action_draft", { kind, regionId, outcome: "confirmed" });
    void run(async () => {
      const ack = await conn.intent({ kind: "plan", slot: me.plan.indexOf(null) + 1, use });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });
  };

  const propose = () => {
    const use = pending;
    if (!use || busy) return;
    conn.track("action_draft", { kind: "propose", regionId: targetOfUse(use), outcome: "confirmed" });
    void run(async () => {
      const ack = await conn.intent({ kind: "propose", use });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });
    setPending(null);
  };

  const cancelPending = useCallback(() => {
    if (pending)
      conn.track("action_draft", { kind: "propose", regionId: targetOfUse(pending), outcome: "cancelled" });
    setPending(null);
  }, [pending, conn]);

  const changeTool = (t: Tool) => {
    if (t.kind !== tool.kind) conn.track("tool_select", { tool: t.kind });
    cancelPending();
    setTool(t);
  };

  const clearSlot = (n: number) =>
    void run(async () => {
      const ack = await conn.intent({ kind: "plan", slot: n, use: null });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });

  /** "Plan this" on a proposal for me: plan it as the next empty use. */
  const adopt = (p: ProposalMark) =>
    void run(async () => {
      const slot = me.plan.indexOf(null) + 1;
      if (slot <= 0 || !me.power) return;
      const bad = checkUse(board, mapOf(view), me.power, p.use, me.plan);
      if (bad) return conn.showToast(bad);
      const regionId = targetOfUse(p.use);
      conn.track("action_draft", { kind: "decide", regionId, outcome: "opened" });
      conn.track("action_draft", { kind: "decide", regionId, outcome: "confirmed" });
      const ack = await conn.intent({ kind: "plan", slot, use: p.use });
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });

  const lockIn = useCallback(
    () =>
      void run(async () => {
        const ack = await conn.intent({ kind: "lock" });
        if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
      }),
    [run, conn],
  );

  // a proposal waiting to be confirmed goes when proposing is no longer possible, and with a new round
  useEffect(() => {
    if (!canPropose) setPending(null);
  }, [canPropose]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset whenever a new round starts
  useEffect(() => {
    setPending(null);
    setHighlight(null);
  }, [view.round]);

  // keyboard: D plan · P propose · Enter confirms a proposal · Esc cancels it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== "radio") return;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".popup")) return;
      if (pending && e.key === "Enter") {
        e.preventDefault();
        propose();
      } else if (pending && e.key === "Escape") cancelPending();
      else if ((e.key === "p" || e.key === "P") && me.proposesFor) changeTool({ ...tool, kind: "propose" });
      else if (e.key === "d" || e.key === "D") changeTool({ ...tool, kind: "decide" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ── telemetry: hovering a cell (and the facilitator's live "who is pointing where") ── */
  const onEnter = (id: string) => {
    setHover(id);
    hoverStart.current = { id, t: performance.now() };
    conn.presence(id);
  };
  const onLeave = (id: string) => {
    setHover((h) => (h === id ? null : h));
    const h = hoverStart.current;
    if (h && h.id === id) {
      const dur = performance.now() - h.t;
      if (dur >= HOVER_MIN_MS) conn.track("region_hover", { regionId: id, durationMs: Math.round(dur) });
    }
    hoverStart.current = null;
    conn.presence(null);
  };
  // the pointer never "leaves" a cell when the play screen closes under it
  useEffect(() => () => conn.presence(null), [conn]);

  /* ── what the board shows ── */
  const summary = view.summary;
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
              u
                ? [{ use: u, power: me.power!, style: me.lockedIn ? "locked" : "plan", label: String(i + 1) }]
                : [],
            )
          : []),
        ...(pending && me.proposesFor
          ? [{ use: pending, power: me.proposesFor.power, style: "proposal" as const, label: "you" }]
          : []),
      ];
  const changes = between ? Object.fromEntries(summary!.cells.map((c) => [c.cell, c])) : null;

  // the hover text of a cell: where its level is heading, from what the player can know: the uses act,
  // a cell at 0 then dies, and the weather forecast opens the next round
  const tip = (cell: string) => {
    const f = planned?.[cell] ?? base?.[cell];
    if (!f) return undefined;
    const terms = [`rule ${signed(f.rule)}`];
    if (f.touched) terms.push(`your uses ${signed(f.mine)}`);
    const crop = f.crop
      ? `; on a ${skinOr(view.skin).crops[f.crop].toLowerCase()} it ${f.good ? "does" : "does not do"} well`
      : "";
    const dies = f.lost ? `: it dies (${skinOr(view.skin).terms.lost})` : "";
    const weather = f.weather ? `; then the weather ${signed(f.weather)}: ${f.next} next round` : "";
    return `after the uses ${f.acted} (${terms.join(", ")})${dies}${crop}${weather}, before the others act`;
  };

  // what a click would do, or why it can't
  const hint: Hint = (() => {
    if (between)
      return {
        text: `Each changed cell shows its change. Waiting for the facilitator to start ${nextText(view, summary!) ?? "the next part"}`,
        tone: "muted",
      };
    if (!active) return { text: "Wait for the round to start", tone: "muted" };
    if (kind === "decide" && me.lockedIn)
      return {
        text: me.proposesFor
          ? "You have locked in. You can still propose: choose Propose"
          : "You have locked in. Waiting for the others",
        tone: "muted",
      };
    if (!power || !can) return { text: "Nothing to place now", tone: "muted" };
    if (problem) return { text: problem, tone: "danger" };
    if (hoverUse)
      return {
        text:
          kind === "decide"
            ? `Click to plan use ${me.plan.indexOf(null) + 1}: ${textOfUse(skin, hoverUse)}`
            : `Click to propose: ${textOfUse(skin, hoverUse)}`,
      };
    return {
      text:
        kind === "decide"
          ? me.plan.includes(null)
            ? "Point at the board: what your use would reach lights up. Click to place it"
            : "Both uses are planned. Lock in, or clear one to place another"
          : "Point at the board to see the proposal. Click to propose it",
      tone: "muted",
    };
  })();

  const stageKey = view.stage ? `${view.stage.stage}` : null;
  const notice =
    view.stage?.round === 1 && view.phase === "round_active" && me.layer !== null && noticeSeen !== stageKey;
  // the round's results and a new message come down over the board by themselves, until put back
  const resultsKey = between ? `${view.stage?.stage}-${summary!.round}` : null;
  const lastMessage = view.broadcasts.reduce((m, b) => Math.max(m, b.seq), 0);

  const readout = hover
    ? [
        describeCell(skin, hover, {
          board,
          rules: view.map.rules,
          cells: view.map.cells,
          weather: between ? summary!.weather : view.map.weather,
          layers: view.map.layer ? [view.map.layer] : [],
          changes,
        }),
        tip(hover),
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <LineIcons>
      <div className="gm">
        <TopBar
          view={view}
          conn={conn}
          shared={
            <SharedCards
              view={view}
              resultsPinned={resultsKey !== null && resultsSeen !== resultsKey}
              onResultsDone={() => setResultsSeen(resultsKey)}
              messagePinned={lastMessage > messageSeen}
              onMessageDone={() => setMessageSeen(lastMessage)}
            />
          }
        />
        <div className="gm-main">
          <Pool
            view={view}
            tool={{ ...tool, kind }}
            power={between ? null : power}
            canPlan={canPlan}
            canPropose={canPropose}
            busy={busy}
            onTool={changeTool}
            onAdopt={adopt}
            onHighlight={setHighlight}
          />
          <main className="gm-board">
            <RecordingProblem conn={conn} view={view} />
            <div className="gm-map">
              <MapView
                board={board}
                skin={skin}
                cells={view.map.cells}
                rules={view.map.rules}
                weather={between ? summary!.weather : view.map.weather}
                layers={view.map.layer ? [view.map.layer] : []}
                uses={uses}
                reach={reach}
                effects={effects}
                play
                projection={projection}
                viewer={me.power}
                highlight={highlight}
                changes={changes}
                interactive
                blocked={!hoverUse || problem !== null}
                zoomable
                cellTips={false}
                onCellClick={place}
                onCellEnter={onEnter}
                onCellLeave={onLeave}
                onViewChange={(v) => conn.track("map_view_change", v)}
              />
              {view.paused && (
                <div className="gm-veil" role="status">
                  <h2>Game paused</h2>
                  <p className="muted">
                    {view.pauseReason === "disconnect"
                      ? "A player lost their connection. The game goes on when the facilitator resumes it"
                      : "The facilitator paused the game. Please wait"}
                  </p>
                </div>
              )}
            </div>
          </main>
        </div>
        <Hand
          view={view}
          canPlan={canPlan}
          busy={busy}
          hint={hint}
          readout={readout}
          pending={pending}
          notice={notice}
          onNoticeDone={() => setNoticeSeen(stageKey)}
          onPropose={propose}
          onCancel={cancelPending}
          onClear={clearSlot}
          onLock={lockIn}
          onHighlight={setHighlight}
        />
      </div>
    </LineIcons>
  );
}
