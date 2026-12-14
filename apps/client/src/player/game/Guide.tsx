import { isPracticeStage, type PLabel, type PlayerView, roleOf, WEATHER_ROUNDS_TEXT } from "@wkwa/shared";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { layerName, powerName, skinOr, stageName } from "../../map/names";
import { PointSquare, TileSample } from "../../map/roleLook";
import { safeStorage } from "../../net/storage";
import { Button, Icon, kColour } from "../../ui";
import type { PlayerConnection } from "../connection";
import { forecastOf, RoleBadge } from "./parts";
import { SAMPLE } from "./Rules";
import { hasProposePart, isSeparated, numbersOf } from "./tool";

/**
 * The guide: short notes, one at a time, that go once round the play screen in the practice rounds
 * and replace the long briefing. Each note points at one part of the table (its `data-tour` anchor)
 * and says what it is and what it means; none tells the player what to do. The notes follow the
 * round: the parts of the round the player meets for the first time (Part A, Part B, the results)
 * each bring their own, and a note already seen is not shown again by itself (seen per seat, per
 * session). The Guide button in the top bar brings back every note of the current part.
 * docs/UI-RULES.md § 20.7.
 */

/** The part of the round a note belongs to. */
export type GuideMoment = "propose" | "act" | "results";

export interface GuideStep {
  /** Stable id: what the player has seen, and the telemetry. */
  id: string;
  /** The `data-tour` anchor it points at (with `card`: the card it pulls up); null: the middle of the screen. */
  at: string | null;
  card?: boolean;
  title: string;
  body: ReactNode;
}

/** Where the round is, for the guide (null: no notes now, e.g. paused or before the round). */
export function guideMoment(view: PlayerView): GuideMoment | null {
  if (view.paused) return null;
  if (view.phase === "round_active") return view.roundPart === "propose" ? "propose" : "act";
  if (view.phase === "round_complete" && view.summary?.round === view.round) return "results";
  return null;
}

/** One note's face: a piece of the game at the left, one or two short lines beside it. */
function Pic({ pic, children }: { pic: ReactNode; children: ReactNode }) {
  return (
    <div className="gd-pic">
      <span className="gd-pic-img">{pic}</span>
      <span>{children}</span>
    </div>
  );
}

/** A point square, set in a line of text. */
const Sq = ({ colour, hollow }: { colour?: string; hollow?: boolean }) => (
  <PointSquare colour={colour} hollow={hollow} />
);

/**
 * Every note of a part of the round, in the order they go round the table (top, board, hand): at most
 * seven, each one piece of the game and one or two short lines.
 */
export function guideSteps(view: PlayerView, moment: GuideMoment): GuideStep[] {
  const skin = view.skin;
  const sk = skinOr(skin);
  const n = numbersOf(view);
  const me = view.me;
  const own = me.power;
  const ownName = powerName(skin, own);
  const fits = me.proposesFor;
  const separated = isSeparated(view);
  const announces = !separated && hasProposePart(view);
  const fitsName = fits ? powerName(skin, fits.power) : "";
  const practice = view.stage ? isPracticeStage(view.stage.stage) : false;
  const timed = (view.roundSpec?.timeLimitSec ?? null) !== null;
  const steps: GuideStep[] = [];
  const note = (
    id: string,
    at: string | null,
    title: string,
    pic: ReactNode,
    text: ReactNode,
    card = false,
  ) => steps.push({ id, at, card, title, body: <Pic pic={pic}>{text}</Pic> });
  const pair = (id: string, at: string, title: string, lines: [ReactNode, ReactNode][]) =>
    steps.push({
      id,
      at,
      title,
      body: (
        <>
          {lines.map(([pic, text], i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of lines
            <Pic key={i} pic={pic}>
              {text}
            </Pic>
          ))}
        </>
      ),
    });
  const badge = (p: PLabel | null, outline = false) =>
    p && <RoleBadge power={p} skin={skin} outline={outline} />;
  const icon = (name: Parameters<typeof Icon>[0]["name"]) => <Icon name={name} size={24} />;
  /** Who helps whom, as icons: what comes from, `→`, whom it serves. */
  const chain = (from: ReactNode, to: ReactNode) => (
    <span className="gd-chain">
      {from}
      <span aria-hidden="true">→</span>
      {to}
    </span>
  );
  const knows = <Icon name="knowledge" size={24} />;
  // the seat whose knowledge fits the player's own role: their adviser in a separated round
  const holderSeat = me.layerHolder?.seat ?? null;
  const adviser =
    holderSeat !== null && holderSeat !== me.seat
      ? (view.others.find((o) => o.seat === holderSeat)?.power ?? null)
      : null;

  if (moment === "results") {
    const next = view.stageResult ? (view.stage?.next ?? null) : null;
    note(
      "results",
      "results",
      "Results",
      icon("results"),
      <>
        At the right: {sk.bars.health.toLowerCase()} and your points this round; at a part's end, everyone's
        score. Each tile shows its change.
      </>,
    );
    note(
      next ? `next-${next}` : "next",
      null,
      "Next",
      icon("weather"),
      next && !isPracticeStage(next) ? (
        <>
          {stageName(skin, next)} counts: a clock runs, and ☁ weather comes in rounds{" "}
          {WEATHER_ROUNDS_TEXT.forecast}
          {forecastOf(view).holder
            ? "; you see where."
            : `; only the ${layerName(skin, "Ka").toLowerCase()} holder sees where.`}
        </>
      ) : (
        <>
          Next: {next ? stageName(skin, next) : "the next round"}. The Guide button brings these notes back.
        </>
      ),
    );
    return steps;
  }

  /* ── Part B after Part A: what is new, at the feed ── */
  if (moment === "act" && separated && own) {
    note(
      "part-b",
      "feed",
      "Part B",
      badge(own),
      <>
        Plan your own use, as the {ownName}. The proposal for you is here: <strong>Plan this</strong> takes
        it, or not.
      </>,
    );
  }

  /* ── the table, from the top down ── */
  note(
    "welcome",
    null,
    practice ? "Practice round" : "Guide",
    icon("help"),
    practice
      ? "Nothing counts and no clock runs. Nothing happens until you lock in, so try anything."
      : "Notes round the screen, one part at a time.",
  );
  if (separated && fits) {
    if (moment === "propose")
      note(
        "round-ab",
        "steps",
        "Two parts",
        icon("rounds"),
        <>
          <strong>A</strong> you advise, <strong>B</strong> you act, <strong>C</strong> the results.
        </>,
      );
  } else if (announces && moment === "propose")
    note(
      "round-ab",
      "steps",
      "Two parts",
      icon("rounds"),
      <>
        <strong>A</strong> you announce your plan, <strong>B</strong> you act, <strong>C</strong> the results.
      </>,
    );
  else note("round", "steps", "The round", icon("rounds"), <>Where the round is.</>);
  pair("board", "board", "The board", [
    [
      <TileSample key="t" level={3} land="farm" />,
      <>
        Water 0–5, {sk.terms.lost} at 0. {sk.land.farm} is good at {n.good.farm.min}–{n.good.farm.max},{" "}
        {sk.land.nature.toLowerCase()} at {n.good.nature.min}–{n.good.nature.max}.
      </>,
    ],
    [
      <Icon key="d" name="drying" size={24} />,
      <>A province dries −1 unless one use reaches {n.tendCells} of its cells.</>,
    ],
    [
      <Icon key="r" name="water" size={24} />,
      <>
        Reached that way and lowered by no use, its {sk.land.nature.toLowerCase()} recharges +{n.recharge}.
      </>,
    ],
  ]);
  note(
    "shared",
    "shared",
    "Shared",
    icon("health"),
    <>
      {sk.bars.health}, shared: the lowest of three bars. Below {n.collapseLine} % at a setup's end, everyone
      loses. Under it, your score; the others' show when a part ends.
    </>,
  );
  if (own && me.layer && fits) {
    const mine = fits.power === own;
    // who helps whom, once, as a chain of icons: what you know → the role you advise; your adviser →
    // you (a separated round). The role panel then shows only the role of the part now.
    pair(`mine-${me.layer}`, "role", "Your role", [
      ...(separated
        ? ([
            [
              chain(knows, badge(fits.power, true)),
              <>
                <strong>A</strong>: you advise the {fitsName}.
              </>,
            ],
            [
              chain(adviser ? badge(adviser, true) : knows, badge(own)),
              <>
                <strong>B</strong>: you are the {ownName}
                {adviser ? `, advised by the ${powerName(skin, adviser)}` : ""}.
              </>,
            ],
          ] as [ReactNode, ReactNode][])
        : ([[chain(knows, badge(own)), <>You are the {ownName}: how you score and act, here.</>]] as [
            ReactNode,
            ReactNode,
          ][])),
      [SAMPLE[fits.power](kColour(me.layer)), <>{layerName(skin, me.layer)}: only you see it.</>],
    ]);
  }

  const moving = moment === "propose" ? (fits?.power ?? null) : own;
  const moves = moving && roleOf(moving).options.length > 0 ? "Pick an action at the left, then click. " : "";
  if (moment === "propose" && fits) {
    const c = kColour(me.layer ?? fits.power);
    note(
      "propose-click",
      "hint",
      "Proposing",
      <TileSample level={2} squares={2} colour={c} hollow />,
      <>
        {moves}A new click replaces your proposal. <Sq colour={c} hollow /> = the {fitsName}'s points.
      </>,
    );
    note(
      "propose-feed",
      "feed",
      "Proposals",
      icon("propose"),
      "Everyone's proposals. Part B starts when every badge has filled.",
    );
    return steps;
  }

  if (own) {
    const c = kColour(own);
    note(
      `point-${own}`,
      "hint",
      "Point, then click",
      <TileSample level={2} end={3} squares={2} colour={c} />,
      <>
        {moves}Pointing greys in the change on each gauge, and shows <Sq colour={c} /> the points.
      </>,
    );
    note(
      "uses",
      "uses",
      "Your use",
      icon("lock"),
      <>
        ✕ clears it; empty is a pass. All uses happen once everyone locks in{timed ? " or time runs out" : ""}
        .
      </>,
    );
  }
  return steps;
}

/* ─────────────────────────── State: which notes are open, which seen ─────────────────────────── */

const store = safeStorage(() => localStorage);

interface Open {
  /** The round and part the notes are for: they close when it changes. */
  key: string;
  moment: GuideMoment;
  ids: string[];
  i: number;
  source: "auto" | "button";
  shownAt: number;
}

export interface Guide {
  open: Open | null;
  /** The notes of the current part (for the Guide button: null when there are none now). */
  canOpen: boolean;
  openAll: () => void;
  go: (delta: 1 | -1) => void;
  close: (how: "done" | "hide") => void;
}

/**
 * The guide's state: it opens by itself on the notes of the current part the player has not seen yet,
 * in a practice round (untimed: game.practiceUntimed); the button opens all of them, in any round. Seen notes are kept per session and seat in the browser (never needed elsewhere: losing
 * them only shows a note again).
 */
export function useGuide(view: PlayerView, conn: PlayerConnection): Guide {
  const storeKey = `wkwa.guide.${view.sessionId}.${view.me.seat}`;
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => {
    try {
      return new Set(JSON.parse(store.getItem(storeKey) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });
  const [open, setOpen] = useState<Open | null>(null);
  const moment = guideMoment(view);
  const key = moment ? `${view.round}-${moment}` : null;
  const auto = view.stage !== null && isPracticeStage(view.stage.stage);

  const markSeen = useCallback(
    (ids: readonly string[]) =>
      setSeen((s) => {
        if (ids.every((id) => s.has(id))) return s;
        const next = new Set([...s, ...ids]);
        store.setItem(storeKey, JSON.stringify([...next]));
        return next;
      }),
    [storeKey],
  );
  const track = useCallback(
    (o: Open, action: "open" | "next" | "back" | "done" | "hide") =>
      conn.track("guide_step", {
        step: o.ids[o.i] ?? "",
        action,
        source: o.source,
        durationMs: action === "open" ? 0 : Math.round(performance.now() - o.shownAt),
      }),
    [conn],
  );

  // a new part of the round: the open notes close, and the unseen notes of this part open by themselves
  const lastKey = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the round or its part changes
  useEffect(() => {
    if (key === lastKey.current) return;
    lastKey.current = key;
    if (!key || !moment || !auto) return setOpen(null);
    const ids = guideSteps(view, moment)
      .map((s) => s.id)
      .filter((id) => !seen.has(id));
    if (!ids.length) return setOpen(null);
    const o: Open = { key, moment, ids, i: 0, source: "auto", shownAt: performance.now() };
    setOpen(o);
    track(o, "open");
  }, [key]);
  // the note on show counts as seen
  useEffect(() => {
    if (open) markSeen([open.ids[open.i]!]);
  }, [open, markSeen]);

  const openAll = () => {
    if (!key || !moment) return;
    const o: Open = {
      key,
      moment,
      ids: guideSteps(view, moment).map((s) => s.id),
      i: 0,
      source: "button",
      shownAt: performance.now(),
    };
    setOpen(o);
    track(o, "open");
  };
  const go = (delta: 1 | -1) => {
    if (!open) return;
    const i = open.i + delta;
    if (i < 0) return;
    if (i >= open.ids.length) return close("done");
    track(open, delta > 0 ? "next" : "back");
    setOpen({ ...open, i, shownAt: performance.now() });
  };
  const close = (how: "done" | "hide") => {
    if (!open) return;
    track(open, how);
    markSeen(open.ids);
    setOpen(null);
  };
  return { open: open && open.key === key ? open : null, canOpen: key !== null, openAll, go, close };
}

/* ─────────────────────────── The note on screen ─────────────────────────── */

const GAP = 12;
const MARGIN = 12;

/** Where the note sits: beside its anchor where it fits (below, above, right, left), else inside it. */
function placeNote(a: DOMRect | null, w: number, h: number): { left: number; top: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.min(Math.max(MARGIN, x), vw - w - MARGIN);
  const clampY = (y: number) => Math.min(Math.max(MARGIN, y), vh - h - MARGIN);
  if (!a) return { left: (vw - w) / 2, top: Math.max(MARGIN, (vh - h) / 2) };
  if (a.bottom + GAP + h <= vh - MARGIN && a.height < vh / 2)
    return { left: clampX(a.left + a.width / 2 - w / 2), top: a.bottom + GAP };
  if (a.top - GAP - h >= MARGIN && a.height < vh / 2)
    return { left: clampX(a.left + a.width / 2 - w / 2), top: a.top - GAP - h };
  if (a.right + GAP + w <= vw - MARGIN)
    return { left: a.right + GAP, top: clampY(a.top + a.height / 2 - h / 2) };
  if (a.left - GAP - w >= MARGIN)
    return { left: a.left - GAP - w, top: clampY(a.top + a.height / 2 - h / 2) };
  // a large anchor (the board): at the right of the window, over the feed, which is mostly empty then
  return { left: vw - w - MARGIN, top: clampY(a.top + GAP) };
}

/** The anchor's place on screen, kept up to date while cards open and the window changes. */
function useAnchor(at: string | null, card: boolean): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = at ? document.querySelector(`[data-tour="${at}"]${card ? " > .gm-card" : ""}`) : null;
      const r = el?.getBoundingClientRect() ?? null;
      setRect((old) =>
        old && r && old.x === r.x && old.y === r.y && old.width === r.width && old.height === r.height
          ? old
          : r,
      );
    };
    measure();
    const t = setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", measure);
    };
  }, [at, card]);
  return rect;
}

/**
 * The open note: a ring round the part of the table it is about (the rest dimmed a little, and still
 * usable), the note beside it with Back, Next (or Done) and Hide. ← → step through.
 */
export function GuideNote({ view, guide }: { view: PlayerView; guide: Guide }) {
  const o = guide.open;
  const steps = o ? guideSteps(view, o.moment) : [];
  const step = o ? steps.find((s) => s.id === o.ids[o.i]) : undefined;
  const anchor = useAnchor(step?.at ?? null, step?.card ?? false);
  const card = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 352, h: 140 });
  const { go } = guide;

  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - size.w) > 1 || Math.abs(r.height - size.h) > 1)
      setSize({ w: r.width, h: r.height });
  });
  // the first note takes the focus, so the keys work at once; ← → step through
  // biome-ignore lint/correctness/useExhaustiveDependencies: when the guide opens
  useEffect(() => next.current?.focus(), [o?.source, o?.key]);
  useEffect(() => {
    if (!o) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.defaultPrevented || t?.closest("input, textarea, [role=radiogroup]")) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [o, go]);

  if (!o || !step) return null;
  const last = o.i === o.ids.length - 1;
  const pos = placeNote(step.at ? anchor : null, size.w, size.h);
  const ring = step.at && anchor ? anchor : null;
  return (
    <div className="gd" data-testid="guide">
      {ring ? (
        <div
          className="gd-ring"
          aria-hidden="true"
          style={{ left: ring.left - 4, top: ring.top - 4, width: ring.width + 8, height: ring.height + 8 }}
        />
      ) : (
        <div className="gd-veil" aria-hidden="true" />
      )}
      <section
        ref={card}
        className="gd-note"
        role="dialog"
        aria-modal="false"
        aria-labelledby="gd-title"
        data-step={step.id}
        style={{ left: pos.left, top: pos.top }}
      >
        <header className="gd-head">
          <span className="label grow" id="gd-title">
            {step.title}
          </span>
          <span className="faint small">
            {o.i + 1} / {o.ids.length}
          </span>
        </header>
        <div className="gd-body small">{step.body}</div>
        <footer className="gd-foot">
          <Button variant="quiet" size="sm" onClick={() => guide.close("hide")} tip="Close the guide">
            Hide
          </Button>
          <span className="spacer" />
          {o.i > 0 && (
            <Button variant="quiet" size="sm" icon="back" kbd="←" onClick={() => go(-1)}>
              Back
            </Button>
          )}
          <Button
            ref={next}
            variant="primary"
            size="sm"
            icon={last ? "ok" : "next"}
            kbd="→"
            onClick={() => go(1)}
          >
            {last ? "Done" : "Next"}
          </Button>
        </footer>
      </section>
    </div>
  );
}
