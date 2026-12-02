import { cellsOfUse, type PlayerView, type Use } from "@wkwa/shared";
import { useEffect, useState } from "react";
import { layerName, pct, powerAction, powerName, skinOr, stageName, textOfUse } from "../../map/names";
import { Button, Icon, LabelTag } from "../../ui";
import { PullCard } from "./Card";
import { RoleBadge } from "./parts";

/** The line in the hand: what a click on the board would do, or why it can't. */
export interface Hint {
  text: string;
  tone?: "danger" | "muted";
}

/** Who the player's knowledge is for, in a few words. */
function fitsText(view: PlayerView): string | null {
  const fits = view.me.proposesFor;
  if (!fits) return null;
  if (fits.seat === view.me.seat || fits.power === view.me.power) return "what your own role needs";
  return `what the ${powerName(view.skin, fits.power)}${fits.seat ? ` (seat ${fits.seat})` : ""} needs: tell them`;
}

/**
 * The player's own side of the table, along the bottom: their cards (role, knowledge, score; each
 * pulls up over the board), what a click on the board does now (or the proposal waiting to be
 * confirmed), their two uses this round and the lock-in. docs/UI-RULES.md § 20.4.
 */
export function Hand({
  view,
  canPlan,
  busy,
  hint,
  readout,
  pending,
  notice,
  onNoticeDone,
  onPropose,
  onCancel,
  onClear,
  onLock,
  onHighlight,
}: {
  view: PlayerView;
  canPlan: boolean;
  busy: boolean;
  hint: Hint;
  /** What is on the cell under the pointer, in words (in place of a tooltip over the board). */
  readout: string | null;
  pending: Use | null;
  /** Show the start-of-part note on the knowledge card. */
  notice: boolean;
  onNoticeDone: () => void;
  onPropose: () => void;
  onCancel: () => void;
  onClear: (slot: number) => void;
  onLock: () => void;
  onHighlight: (cells: string[] | null) => void;
}) {
  const me = view.me;
  const skin = view.skin;
  const sk = skinOr(skin);
  const [confirm, setConfirm] = useState(false);
  const between = view.phase === "round_complete" && view.summary?.round === view.round;
  const planned = me.plan.filter(Boolean).length;
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  const fits = fitsText(view);

  // while the lock-in asks: Enter locks in, Esc goes back
  useEffect(() => {
    if (!confirm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirm(false);
      else if (e.key === "Enter" && canPlan && !busy) {
        e.preventDefault();
        setConfirm(false);
        onLock();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm, canPlan, busy, onLock]);
  // the lock-in stops asking when planning ends (the round ends, a pause)
  useEffect(() => {
    if (!canPlan) setConfirm(false);
  }, [canPlan]);

  return (
    <section className="gm-hand" aria-label="Your hand">
      <div className="gm-mine">
        {me.power && (
          <PullCard
            edge="bottom"
            title="You"
            tabLabel={`You: ${powerName(skin, me.power)}`}
            tab={<RoleBadge power={me.power} skin={skin} size="lg" />}
          >
            <div className="gm-you" data-testid="role-card">
              <RoleBadge power={me.power} skin={skin} size="lg" />
              <span className="col gap-0">
                <span className="gm-you-name">{powerName(skin, me.power)}</span>
                <span className="muted small">{powerAction(skin, me.power)}</span>
              </span>
            </div>
            <p className="small gm-know">{sk.powers[me.power].description}</p>
          </PullCard>
        )}
        {me.layer && (
          <PullCard
            edge="bottom"
            title="What you know"
            tabLabel={`What you know: ${layerName(skin, me.layer)}`}
            pinned={notice}
            onUnpin={onNoticeDone}
            alert={notice}
            tab={
              <span className="gm-count">
                <Icon name="knowledge" size={20} />
                <LabelTag label={me.layer} />
              </span>
            }
          >
            {notice && view.stage && (
              <div className="callout live gm-notice" data-testid="stage-notice">
                <p>
                  <strong>{stageName(skin, view.stage.stage)}</strong> starts on a new map. You now know{" "}
                  <strong>{layerName(skin, me.layer)}</strong>: {fits}.
                </p>
                <Button variant="quiet" onClick={onNoticeDone} tip="Put this card back">
                  Got it
                </Button>
              </div>
            )}
            <p className="small m-0">
              <LabelTag label={me.layer} /> <strong>{layerName(skin, me.layer)}</strong>
              {fits && <span className="muted">: {fits}</span>}
            </p>
            <p className="small muted gm-know">{sk.layers[me.layer].description}</p>
          </PullCard>
        )}
        {me.score && (
          <PullCard
            edge="bottom"
            title="Your score"
            tabLabel={`Your score: ${pct(me.score.total)}`}
            tab={
              <span className="gm-count" data-testid="my-score">
                <Icon name="score" size={20} />
                <span>{pct(me.score.total)}</span>
              </span>
            }
          >
            <p className="small m-0">
              <strong>{pct(me.score.total)}</strong> in this part of the game
              {me.score.lastRound !== null && (
                <span className="muted"> · +{pct(me.score.lastRound)} last round</span>
              )}
            </p>
            <p className="small muted gm-know">Only you see it until the part ends.</p>
          </PullCard>
        )}
      </div>

      {pending ? (
        <div className="gm-say pending" data-testid="pending-proposal">
          <span className="grow">
            Propose <strong>{textOfUse(skin, pending)}</strong> to everyone? It changes nothing on the board.
          </span>
          <Button variant="quiet" kbd="Esc" disabled={busy} onClick={onCancel} tip="Nothing is sent">
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="propose"
            kbd="Enter"
            disabled={busy}
            onClick={onPropose}
            tip="Show this proposal to everyone"
          >
            Propose
          </Button>
        </div>
      ) : (
        <div className="gm-say gm-hint" aria-live="polite">
          <span className={hint.tone === "danger" ? "t-danger" : hint.tone === "muted" ? "muted" : undefined}>
            {hint.tone === "danger" && <Icon name="warning" />} {hint.text}
          </span>
          <span className="gm-readout small faint">{readout}</span>
        </div>
      )}

      <div className="gm-uses">
        <ol className="gm-slots" aria-label={`Your uses this round: ${planned} of ${me.plan.length}`}>
          {me.plan.map((u, i) => {
            const n = i + 1;
            return (
              <li
                key={`slot-${n}`}
                className={`gm-slot${u ? " filled" : ""}${me.lockedIn ? " locked" : ""}`}
                data-testid={`slot-${n}`}
                onPointerEnter={() => u && onHighlight(cellsOfUse(view.map.board, u, view.map.cells))}
                onPointerLeave={() => onHighlight(null)}
              >
                <span className="gm-slot-n">{me.lockedIn ? <Icon name="lock" /> : n}</span>
                {u ? (
                  <span key={textOfUse(skin, u)} className="grow gm-slot-use">
                    {textOfUse(skin, u)}
                  </span>
                ) : (
                  <span className="grow faint">{canPlan ? "Empty" : "A pass"}</span>
                )}
                {canPlan && u && (
                  <Button
                    variant="quiet"
                    iconOnly
                    icon="close"
                    size="sm"
                    title={`Clear use ${n}`}
                    tip={`Clear use ${n} (an empty use is a pass)`}
                    disabled={busy}
                    onClick={() => onClear(n)}
                  />
                )}
              </li>
            );
          })}
        </ol>
        {me.lockedIn ? (
          <p className="small muted gm-locked">
            <Icon name="lock" /> Locked in
            {waiting > 0 ? `. Waiting for ${waiting} player${waiting === 1 ? "" : "s"}` : ""}
          </p>
        ) : between ? null : (
          <div className={`gm-pull from-bottom align-end${confirm ? " open pinned" : ""}`}>
            <Button
              variant="primary"
              size="lg"
              icon="lock"
              className="gm-lock"
              disabled={!canPlan || busy}
              onClick={() => setConfirm((c) => !c)}
              tip={
                planned < me.plan.length
                  ? "Lock in your uses for this round. An empty use is a pass"
                  : "Lock in your uses for this round (final)"
              }
            >
              Lock in
            </Button>
            {confirm && (
              <section className="gm-card gm-confirm" aria-label="Lock in">
                <p className="small m-0">
                  Final for this round: your uses take effect when the round ends, with everyone else's.
                </p>
                <div className="row">
                  <Button
                    variant="quiet"
                    kbd="Esc"
                    onClick={() => setConfirm(false)}
                    tip="Go back; nothing is sent"
                  >
                    Back
                  </Button>
                  <span className="spacer" />
                  <Button
                    variant="primary"
                    icon="lock"
                    kbd="Enter"
                    disabled={!canPlan || busy}
                    onClick={() => {
                      setConfirm(false);
                      onLock();
                    }}
                    tip="Lock in: final for this round"
                  >
                    Lock in now
                  </Button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
