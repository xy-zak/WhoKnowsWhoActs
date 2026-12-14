import {
  cellsOfUse,
  checkUse,
  type PLabel,
  type PlayerView,
  type ProposalMark,
  roleOfUse,
  sameUse,
  targetOfUse,
  type Use,
} from "@wkwa/shared";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { describeCell, type MapReach, type MapUse, MapView, signed } from "../map/MapView";
import { powerName, skinOr, textOfUse } from "../map/names";
import { Button, kColour, LineIcons, useBusy } from "../ui";
import type { PlayerConnection } from "./connection";
import { Feed } from "./game/Feed";
import { GuideNote, useGuide } from "./game/Guide";
import { Hand, type Hint } from "./game/Hand";
import { proposerPower, usePartMoves } from "./game/parts";
import { nextText } from "./game/Results";
import { RolePanel } from "./game/Role";
import { SharedCards } from "./game/Shared";
import { Side } from "./game/Side";
import { TopBar } from "./game/TopBar";
import {
  barsWith,
  cellPointsOf,
  forecastWith,
  fullText,
  isSeparated,
  kindOf,
  knownOf,
  mapOf,
  NEW_TOOL,
  numbersOf,
  partOf,
  powerOfTool,
  problemOf,
  reachNotes,
  roundInfoOf,
  type Tool,
  toolForRound,
  toolUseAt,
  valueWith,
  wellText,
} from "./game/tool";
import type { UseValue } from "./game/Value";
import { RecordingProblem } from "./RecordingIndicator";
import "./game/game.css";

export { StageResultBlock } from "./game/Results";

const HOVER_MIN_MS = 150;

/**
 * The play screen, laid out as a board game on a table. Where a thing sits says what it is: what
 * everyone shares along the top (the round and its part, health, the players, results, messages, the
 * key); the action pool at the left of the board (the piece in hand, the power's options); the
 * proposals in a feed at its right; the player's own hand along the bottom (role, knowledge, score,
 * what a click does, their use this round, lock in). The part of the round decides what a click does:
 * in Part A (separated rounds) it proposes a use of the power the player's knowledge fits, replacing
 * their proposal; in Part B it plans their own use. The pool, the feed and the hand have fixed sizes,
 * so the board never moves while the player points, plans or proposes. docs/UI-RULES.md § 20.
 */
export function Game({ conn, view }: { conn: PlayerConnection; view: PlayerView }) {
  const skin = view.skin;
  const board = view.map.board;
  const me = view.me;
  const [chosen, setTool] = useState<Tool>(NEW_TOOL);
  const [hover, setHover] = useState<string | null>(null);
  /** Where in the hovered cell the pointer is (by quarter): a 2 × 2 area follows the nearest corner. */
  const [pointAt, setPointAt] = useState<{ cell: string; x: number; y: number } | null>(null);
  const within = pointAt && pointAt.cell === hover ? { x: pointAt.x, y: pointAt.y } : null;
  /** A proposal in the feed under the pointer, or one of the player's uses in the hand: its tiles lift. */
  const [pointed, setPointed] = useState<ProposalMark | null>(null);
  const [highlight, setHighlight] = useState<string[] | null>(null);
  const [noticeSeen, setNoticeSeen] = useState<string | null>(null);
  const [messageSeen, setMessageSeen] = useState(0);
  const [busy, run] = useBusy((e) => conn.showToast(e.message));
  const hoverStart = useRef<{ id: string; t: number } | null>(null);
  const guide = useGuide(view, conn);

  const active = view.phase === "round_active" && !view.paused;
  const between =
    view.phase === "round_complete" && view.summary !== null && view.summary.round === view.round;
  // the part decides what a click does: Part A proposes, Part B plans
  const part = partOf(view);
  const kind = kindOf(view);
  const moves = usePartMoves(view);
  const canPlan = active && part === "act" && !me.lockedIn && me.power !== null;
  const canPropose = active && part === "propose" && me.proposesFor !== null;
  const power = powerOfTool(view, kind);
  // the chosen options, where each can be used this round (a Shelter only with weather)
  const tool = toolForRound(view, power, chosen);
  const can = kind === "decide" ? canPlan : canPropose;
  const myProposal = view.proposals.find((p) => p.mine) ?? null;
  // the board's frame: the colour of the role a click plays as now, hollow while advising (Part A),
  // solid while acting (Part B); none between rounds
  const frame: { mode: "propose" | "act"; power: PLabel } | null =
    view.phase === "round_active" && power && part ? { mode: part, power } : null;

  /* ── the use under the pointer: what it reaches, and why it can't go there ── */
  const hoverUse = hover && power && can ? toolUseAt(board, power, tool, hover, within) : null;
  const problem = hoverUse && power ? problemOf(view, kind, power, hoverUse) : null;
  /* ── what the player's uses do: the plan (filled badges) and the use under the pointer (outlined) ── */
  const myUses = useMemo(() => me.plan.filter((u): u is Use => u !== null), [me.plan]);
  const base = useMemo(() => (between ? null : forecastWith(view, null, [])), [view, between]);
  const planned = useMemo(
    () => (between || !me.power ? null : forecastWith(view, me.power, myUses)),
    [view, between, me.power, myUses],
  );
  // the use under the pointer that can go there: the forecast without it (the plan when it joins the
  // player's own uses, else nothing) and with it
  const shownUse = hoverUse && !problem ? hoverUse : null;
  const shown = useMemo(() => {
    if (!shownUse || !power || !base) return null;
    const mine = power === me.power && kind === "decide";
    const without = mine ? planned : base;
    const withIt = forecastWith(view, power, mine ? [...myUses, shownUse] : [shownUse]);
    return without && withIt ? { use: shownUse, power, mine, without, withIt } : null;
  }, [shownUse, power, base, planned, me.power, kind, view, myUses]);
  // the reached cells it does nothing to (a well on a dead cell, a +1 at 5)
  const notes = useMemo(
    () => (shown ? reachNotes(view, shown.use, shown.without, shown.withIt) : null),
    [shown, view],
  );
  // the tiles that lift: the use under the pointer (a proposal hollow, a use solid), else a proposal
  // pointed at in the feed (hollow), else one of the player's uses pointed at in the hand (solid)
  const reach: MapReach | null =
    hoverUse && power
      ? {
          cells: cellsOfUse(board, hoverUse, knownOf(view)),
          power,
          proposal: kind === "propose",
          blocked: problem !== null,
          notes: notes ?? undefined,
        }
      : pointed
        ? {
            cells: cellsOfUse(board, pointed.use, knownOf(view)),
            power: pointed.power,
            proposal: true,
            blocked: false,
          }
        : highlight && me.power
          ? { cells: highlight, power: me.power, proposal: false, blocked: false }
          : null;

  // where each tile is heading: the plan, with the player's own use under the pointer added
  const projection = shown?.mine ? shown.withIt : (planned ?? base);
  // the change of water the player's uses would make, greyed on each gauge: the use under the pointer
  // (with the plan in Part B; alone, a proposal, in Part A), else the plan
  const ghost = useMemo(() => {
    const from = shown ? shown.withIt : planned;
    if (!from) return null;
    return Object.fromEntries(
      Object.entries(from)
        .filter(([, f]) => f.mine !== 0)
        .map(([id, f]) => [id, f.mine]),
    );
  }, [shown, planned]);
  // the squares of the use under the pointer: what it earns on each cell it reaches, from the player's knowledge
  const hoverPoints = useMemo(
    () => (between || !shownUse ? null : cellPointsOf(view, shownUse, kind === "decide" ? myUses : [])),
    [between, shownUse, view, kind, myUses],
  );

  /* ── the health after the round with the plan, and the use under the pointer (AR-74) ── */
  const previewUse = hoverUse && !problem && kind === "decide" ? hoverUse : null;
  const healthForecast = useMemo(
    () =>
      between || view.phase !== "round_active" || !me.power
        ? null
        : barsWith(view, me.power, previewUse ? [...myUses, previewUse] : myUses),
    [view, between, me.power, myUses, previewUse],
  );

  /* ── what a use is worth to the player's own layer (AR-75): a use of the power the layer fits, never sent ── */
  const worthOf = useCallback(
    (use: Use, alongside: readonly Use[]): UseValue | null => {
      const points = valueWith(view, use, alongside);
      if (points === null) return null;
      const who = powerName(skin, roleOfUse(use).p);
      return {
        points,
        colour: kColour(roleOfUse(use).p),
        theirs: roleOfUse(use).p !== me.power,
        tip: `With what you know, this ${who} use is worth ${signed(points)} points to the ${who}, if only it acts. Only you see this`,
      };
    },
    [view, skin, me.power],
  );
  const hoverValue = useMemo(
    () => (!between && shownUse ? worthOf(shownUse, kind === "decide" ? myUses : []) : null),
    [between, shownUse, worthOf, kind, myUses],
  );
  const slotValues = useMemo(
    () =>
      between
        ? []
        : me.plan.map((u) =>
            u
              ? worthOf(
                  u,
                  myUses.filter((o) => o !== u),
                )
              : null,
          ),
    [between, me.plan, myUses, worthOf],
  );

  /* ── placing: straight from the click. A use goes into the next empty slot; a proposal is sent at
     once and replaces the player's earlier one (Part A), so there is nothing to confirm ── */
  const place = (cell: string) => {
    if (!power || !can) return;
    const use = toolUseAt(board, power, tool, cell, cell === hover ? within : null);
    if (!use) return;
    const bad = problemOf(view, kind, power, use);
    if (bad) return conn.showToast(bad);
    const regionId = targetOfUse(use);
    conn.track("action_draft", { kind, regionId, outcome: "opened" });
    conn.track("action_draft", { kind, regionId, outcome: "confirmed" });
    void run(async () => {
      const ack = await conn.intent(
        kind === "propose"
          ? { kind: "propose", use }
          : { kind: "plan", slot: me.plan.indexOf(null) + 1, use },
      );
      if (!ack.ok && ack.reason !== "duplicate") conn.showToast(ack.detail || "Not possible");
    });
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
      const bad = checkUse(board, mapOf(view), me.power, p.use, me.plan, roundInfoOf(view));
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset whenever a new round starts
  useEffect(() => {
    setPointed(null);
    setHighlight(null);
  }, [view.round]);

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
        // proposals stay off the board (they live in the feed): only the player's own while they place it
        // in Part A, and the one pointed at in the feed
        ...view.proposals
          .filter((p) => (p.mine && part === "propose") || (pointed !== null && p.seq === pointed.seq))
          .map(
            (p): MapUse => ({
              use: p.use,
              power: p.power,
              style: "proposal",
              label: p.mine ? "you" : p.seat ? `S${p.seat}` : "?",
              seat: p.seat,
              from: proposerPower(view, p),
              standing: p.mine ? "mine" : p.forMe ? "forViewer" : undefined,
            }),
          ),
        ...(me.power
          ? me.plan.flatMap((u, i): MapUse[] =>
              u
                ? [{ use: u, power: me.power!, style: me.lockedIn ? "locked" : "plan", label: String(i + 1) }]
                : [],
            )
          : []),
        // the use under the pointer, as the piece a click would place (unless it is placed already)
        ...(shown &&
        !myUses.some((u) => sameUse(u, shown.use)) &&
        !(kind === "propose" && myProposal && sameUse(myProposal.use, shown.use))
          ? [
              {
                use: shown.use,
                power: shown.power,
                style: kind === "propose" ? ("proposal" as const) : ("plan" as const),
                standing: kind === "propose" ? ("mine" as const) : undefined,
              },
            ]
          : []),
      ];
  const changes = between ? Object.fromEntries(summary!.cells.map((c) => [c.cell, c])) : null;
  // between rounds: the provinces no use tended last round, which dried out, as the server resolved
  // the round (absent before rule set 6, when nothing dried)
  const dried = between ? (summary?.untended ?? null) : null;

  // the readout of a cell: where its level is heading, from what the player can know: their uses act,
  // a province none of them tends dries unless someone's use does, a cell at 0 then dies, and the
  // weather forecast (if the player sees it) opens the next round, and nature recharges where the player's
  // own use tends the province and lowers nothing (unless another use lowers it)
  const tip = (cell: string) => {
    const f = projection?.[cell] ?? base?.[cell];
    if (!f) return undefined;
    const sk = skinOr(view.skin);
    const terms: string[] = [];
    if (f.touched) terms.push(`your use ${signed(f.mine)}`);
    if (f.untended && f.dry)
      terms.push(
        `${sk.terms.untended} ${signed(f.dry)} unless one use reaches ${numbersOf(view).tendCells} of its cells`,
      );
    const dies = f.lost ? `: it dies (${sk.terms.lost})` : "";
    const weather = f.sheltered
      ? "; sheltered from the weather"
      : f.weather
        ? `; then the weather ${signed(f.weather)}`
        : "";
    const recharge = f.recharge
      ? `; then it recharges ${signed(f.recharge)} unless another use lowers its province`
      : "";
    const next = f.weather || f.recharge ? `: ${f.next} next round` : "";
    return `after the uses ${f.acted}${terms.length ? ` (${terms.join(", ")})` : ""}${dies}${weather}${recharge}${next}, before the others act`;
  };

  /** The use under the pointer in words; a well also names the cells it pumps and the water that makes (wellText). */
  const wordsOf = (u: Use): string =>
    u.power === "well" ? wellText(view, u, notes ?? {}, hoverValue?.points ?? null) : textOfUse(skin, u);

  // what a click would do, or why it can't
  const hint: Hint = (() => {
    if (between)
      return {
        text: `Each changed cell shows its change. Waiting for the facilitator to start ${nextText(view, summary!) ?? "the next part"}`,
        tone: "muted",
      };
    if (!active) return { text: "Wait for the round to start", tone: "muted" };
    if (part === "propose") {
      const fits = me.proposesFor ? powerName(skin, me.proposesFor.power) : null;
      if (!power || !can || !fits)
        return { text: "Part A: the others propose. Wait for Part B", tone: "muted" };
      // aligned (rule set 14): the proposal is the player's own plan, announced to the table
      const own = !isSeparated(view);
      const verb = own ? "announce" : "propose";
      if (problem) return { text: problem, tone: "danger" };
      if (hoverUse && myProposal && sameUse(hoverUse, myProposal.use))
        return {
          value: hoverValue,
          text: `${own ? "Your announced plan" : "Your proposal"}: ${wordsOf(hoverUse)}`,
          tone: "muted",
        };
      if (hoverUse)
        return {
          value: hoverValue,
          text: `${myProposal ? `Click to ${verb} this instead` : `Click to ${verb}`}: ${wordsOf(hoverUse)}`,
        };
      const waiting = [me.proposed, ...view.others.filter((o) => !o.withdrawn).map((o) => o.proposed)].filter(
        (x) => !x,
      ).length;
      return {
        text: myProposal
          ? `You ${verb} ${textOfUse(skin, myProposal.use)}. ${waiting ? `Waiting for ${waiting} more` : "Part B is next"}; click the board to change it`
          : own
            ? "Point at the board, click to announce your plan (it binds nobody)"
            : "Point at the board, click to propose (no pass)",
        tone: "muted",
      };
    }
    if (me.lockedIn) return { text: "You have locked in. Waiting for the others", tone: "muted" };
    if (!power || !can) return { text: "Nothing to place now", tone: "muted" };
    if (problem) return { text: problem, tone: "danger" };
    if (hoverUse)
      return {
        value: hoverValue,
        text: `Click to plan use ${me.plan.indexOf(null) + 1}: ${wordsOf(hoverUse)}`,
      };
    return {
      text: me.plan.includes(null)
        ? view.proposals.some((p) => p.forMe)
          ? "Point at the board and click to plan your use, or Plan this on the proposal for you"
          : "Point at the board: what your use would reach lights up. Click to place it"
        : `${fullText(view)}. Lock in, or clear ${me.plan.length === 1 ? "it" : "one"} to place another`,
      tone: "muted",
    };
  })();

  const stageKey = view.stage ? `${view.stage.stage}` : null;
  // the start-of-part note waits while the guide is open (the guide says the same, and more)
  const notice =
    view.stage?.round === 1 &&
    view.phase === "round_active" &&
    me.layer !== null &&
    noticeSeen !== stageKey &&
    guide.open === null;
  // a new message comes down over the board by itself, until put back
  const lastMessage = view.broadcasts.reduce((m, b) => Math.max(m, b.seq), 0);

  const readout = hover
    ? [
        describeCell(skin, hover, {
          board,
          cells: view.map.cells,
          weather: between ? summary!.weather : view.map.weather,
          layers: view.map.layer ? [view.map.layer] : [],
          changes,
        }),
        notes?.[hover]?.why,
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
          moves={moves}
          guide={
            <Button
              variant="quiet"
              size="sm"
              icon="help"
              disabled={!guide.canOpen}
              onClick={guide.openAll}
              tip="Notes round the screen: what each part is and what it means"
              data-testid="guide-open"
            >
              Guide
            </Button>
          }
          shared={
            <SharedCards
              view={view}
              messagePinned={lastMessage > messageSeen}
              onMessageDone={() => setMessageSeen(lastMessage)}
            />
          }
        />
        <div className="gm-main">
          <RolePanel
            view={view}
            tool={tool}
            power={between ? null : power}
            onTool={setTool}
            moves={moves}
            proposals={
              between ? null : (
                <Feed
                  view={view}
                  part={part}
                  canPlan={canPlan}
                  busy={busy}
                  worthOf={(p) => worthOf(p.use, [])}
                  onAdopt={adopt}
                  onPoint={setPointed}
                />
              )
            }
          />
          <main className="gm-board">
            <RecordingProblem conn={conn} view={view} />
            <div className="gm-map" data-tour="board">
              {frame && (
                <span
                  key={`${frame.mode}-${moves}`}
                  className={`gm-frame ${frame.mode}${moves > 0 && frame.mode === "act" ? " moved" : ""}`}
                  style={{ "--k": kColour(frame.power) } as CSSProperties}
                  aria-hidden="true"
                  data-testid="board-frame"
                  data-mode={frame.mode}
                />
              )}
              <MapView
                board={board}
                skin={skin}
                cells={view.map.cells}
                untended={dried}
                weather={between ? summary!.weather : view.map.weather}
                layers={view.map.layer ? [view.map.layer] : []}
                uses={uses}
                reach={reach}
                points={hoverPoints}
                pointsTheirs={me.proposesFor !== null && me.proposesFor.power !== me.power}
                ghost={ghost}
                play
                projection={projection}
                viewer={me.power}
                changes={changes}
                interactive
                blocked={!hoverUse || problem !== null}
                zoomable
                cellTips={false}
                onCellClick={place}
                onCellEnter={onEnter}
                onCellLeave={onLeave}
                onCellPoint={(cell, w) => setPointAt({ cell, ...w })}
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
          <Side view={view} healthForecast={healthForecast} />
        </div>
        <GuideNote view={view} guide={guide} />
        <Hand
          view={view}
          canPlan={canPlan}
          busy={busy}
          hint={hint}
          readout={readout}
          slotValues={slotValues}
          notice={notice}
          onNoticeDone={() => setNoticeSeen(stageKey)}
          onClear={clearSlot}
          onLock={lockIn}
          onHighlight={setHighlight}
        />
      </div>
    </LineIcons>
  );
}
