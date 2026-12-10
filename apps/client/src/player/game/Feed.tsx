import type { PlayerView, ProposalMark } from "@wkwa/shared";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { powerName, textOfUse } from "../../map/names";
import { dirOf, PowerChip, targetText } from "../../map/roleLook";
import { Button, kColour } from "../../ui";
import { proposerPower, RoleBadge } from "./parts";
import { fullText } from "./tool";
import { type UseValue, ValueChip } from "./Value";

/** A proposal of the proposer's own power: an aligned player's announced plan (rule set 14). */
const isOwnPlan = (view: PlayerView, p: ProposalMark) => proposerPower(view, p) === p.power;

/** A proposal in words: who proposes what, for whom (the entry's tip and accessible name). */
function proposalText(view: PlayerView, p: ProposalMark): string {
  const skin = view.skin;
  const from = proposerPower(view, p);
  if (isOwnPlan(view, p))
    return `${p.mine ? "You plan" : `The ${powerName(skin, p.power)} plans`}: ${textOfUse(skin, p.use)}. An announced plan binds nobody and changes nothing on the board`;
  const who = p.mine
    ? "You propose"
    : p.seat === null
      ? "A player proposes"
      : `The ${from ? powerName(skin, from) : "player"} proposes`;
  const forWhom = p.forMe ? "for you" : `for the ${powerName(skin, p.power)}`;
  return `${who} ${forWhom}: ${textOfUse(skin, p.use)}. A proposal changes nothing on the board`;
}

/**
 * Who has proposed so far in Part A: every seat's role badge, filled once it has proposed, hollow
 * while it has not; then the count. The round moves on to Part B when every seat has proposed.
 */
function Proposers({ view }: { view: PlayerView }) {
  const seats = [
    { seat: view.me.seat, power: view.me.power, proposed: view.me.proposed, me: true },
    ...view.others
      .filter((o) => !o.withdrawn)
      .map((o) => ({ seat: o.seat, power: o.power, proposed: o.proposed, me: false })),
  ].sort((a, b) => a.seat - b.seat);
  const done = seats.filter((s) => s.proposed);
  const waiting = seats
    .filter((s) => !s.proposed)
    .map((s) => (s.me ? "you" : `the ${s.power ? powerName(view.skin, s.power) : "other player"}`));
  const tip = `Proposed: ${done.length} of ${seats.length}${waiting.length ? `. Waiting for ${waiting.join(", ")}` : ""}. Part B starts when everyone has proposed`;
  return (
    <span className="gm-proposers" role="img" aria-label={tip} data-tip={tip} data-testid="proposers">
      {seats.map((s) => (
        <span key={s.seat} className={`gm-proposer${s.proposed ? " in" : ""}${s.me ? " me" : ""}`}>
          <RoleBadge power={s.power} skin={view.skin} size="sm" outline={!s.proposed} />
        </span>
      ))}
      <span className="gm-count faint">
        {done.length}/{seats.length}
      </span>
    </span>
  );
}

/**
 * One proposal in the feed: the proposer's badge → the badge of the power it is for, then the use as
 * its piece (a hollow speech bubble with its mark) and where it acts. The player's own proposal also
 * shows what it is worth to them (AR-75: their own number, never sent). Pointing at it lifts its tiles.
 */
function Entry({
  view,
  p,
  value,
  fresh,
  action,
  onPoint,
}: {
  view: PlayerView;
  p: ProposalMark;
  value: UseValue | null;
  /** It just arrived: it comes in once, in the player's colour. */
  fresh: boolean;
  action?: ReactNode;
  onPoint: (p: ProposalMark | null) => void;
}) {
  const skin = view.skin;
  const says = proposalText(view, p);
  const style = (view.me.power ? { "--k": kColour(view.me.power) } : undefined) as CSSProperties | undefined;
  return (
    <li
      className={`gm-entry${p.forMe ? " for-me" : ""}${p.mine ? " mine" : ""}${fresh ? " fresh" : ""}`}
      style={p.forMe ? style : undefined}
      data-testid="proposal"
      data-for-me={p.forMe || undefined}
      onPointerEnter={() => onPoint(p)}
      onPointerLeave={() => onPoint(null)}
      onFocus={() => onPoint(p)}
      onBlur={() => onPoint(null)}
    >
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: focus points the proposal out on the board, like the pointer */}
      <span className="gm-entry-says" role="img" aria-label={says} data-tip={says} tabIndex={0}>
        <RoleBadge power={proposerPower(view, p)} skin={skin} size="sm" />
        {/* an announced plan (aligned): the player's own power, so no arrow to another role */}
        {!isOwnPlan(view, p) && (
          <>
            <span className="gm-entry-to" aria-hidden="true">
              →
            </span>
            <RoleBadge power={p.power} skin={skin} size="sm" outline />
          </>
        )}
        <span className="gm-entry-use">
          <PowerChip p={p.power} dir={dirOf(p.use)} proposal />
          <span className="gm-entry-at">{targetText(skin, p.use)}</span>
        </span>
      </span>
      {value && <ValueChip value={value} />}
      {action}
    </li>
  );
}

/**
 * The proposals on the table, at the foot of the side panel (Side; docs/UI-RULES.md § 20.1), only in a
 * round that has them. Its head shows, in Part A, who has proposed so far; the proposal for the player
 * is pinned at the top in their colour (in Part B with Plan this, AR-36), then theirs, then the others'.
 */
export function Feed({
  view,
  part,
  canPlan,
  busy,
  worthOf,
  onAdopt,
  onPoint,
}: {
  view: PlayerView;
  part: "propose" | "act" | null;
  canPlan: boolean;
  busy: boolean;
  /** What a proposal is worth to the player, from their own layer (AR-75; computed here, never sent). */
  worthOf: (p: ProposalMark) => UseValue | null;
  onAdopt: (p: ProposalMark) => void;
  onPoint: (p: ProposalMark | null) => void;
}) {
  const all = view.proposals;
  const forMe = all.filter((p) => p.forMe);
  const rest = all
    .filter((p) => !p.forMe)
    .sort((a, b) => Number(b.mine) - Number(a.mine) || (a.seat ?? 99) - (b.seat ?? 99) || a.seq - b.seq);
  const full = !view.me.plan.includes(null);

  // a proposal for the player that arrives while they play comes in once, in their colour
  const seen = useRef<Set<number> | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const forMeKey = forMe.map((p) => p.seq).join(",");
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the proposals for the player change
  useEffect(() => {
    const ids = forMe.map((p) => p.seq);
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const arrived = ids.find((id) => !seen.current!.has(id));
    for (const id of ids) seen.current.add(id);
    if (arrived !== undefined) setFresh(arrived);
  }, [forMeKey]);

  const entry = (p: ProposalMark) => (
    <Entry
      key={p.seq}
      view={view}
      p={p}
      value={p.mine ? worthOf(p) : null}
      fresh={p.seq === fresh}
      onPoint={onPoint}
      action={
        p.forMe && part === "act" && canPlan ? (
          <Button
            size="sm"
            icon="decide"
            disabled={busy || full}
            onClick={() => onAdopt(p)}
            tip={full ? `${fullText(view)}: clear it first` : "Plan this as your use"}
          >
            Plan this
          </Button>
        ) : null
      }
    />
  );

  // a round with no proposals (an aligned round of an older rule set, or Part B with none made) shows none
  if (all.length === 0 && part !== "propose") return null;
  return (
    <section className="gm-side-sec gm-feed" aria-label="Proposals" data-testid="feed" data-tour="feed">
      <header className="gm-feed-head">
        <span
          className="gm-count"
          data-tip="Proposals: each player puts one use on the table every round, for the role their knowledge fits (their own role when it fits it: the use they plan). A proposal changes nothing on the board; point at one to see it there"
        >
          <span className="label">Proposals</span>
          {part !== "propose" && all.length > 0 && <span>{all.length}</span>}
        </span>
        {part === "propose" && <Proposers view={view} />}
      </header>
      {forMe.length > 0 && (
        <ol className="gm-feed-list for-me" aria-label="For you" aria-live="polite">
          {forMe.map(entry)}
        </ol>
      )}
      {rest.length > 0 && (
        <ol className="gm-feed-list" aria-label="On the table">
          {rest.map(entry)}
        </ol>
      )}
    </section>
  );
}
