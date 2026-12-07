import { cellsOfUse, type PLabel, type PlayerView, WEATHER_SETUP_ROUNDS } from "@wkwa/shared";
import { useEffect, useState } from "react";
import { layerName, pct, powerName, skinOr, stageName, textOfUse } from "../../map/names";
import { PointSquare } from "../../map/roleLook";
import { Button, Icon, kColour, LabelTag } from "../../ui";
import { PullCard } from "./Card";
import { forecastOf, RoleBadge } from "./parts";
import { RulesPopup } from "./Rules";
import { type RoleMode, rolesOf } from "./tool";
import { type UseValue, ValueChip } from "./Value";

/** The line in the hand: what a click on the board would do, or why it can't. */
export interface Hint {
  text: string;
  tone?: "danger" | "muted";
  /** What the use under the pointer is worth to the player (AR-75). */
  value?: UseValue | null;
}

/**
 * The weather forecast comes with this player's knowledge: the weather icon (the rounds it comes in)
 * and, when the knowledge fits another seat's power (separated), → that seat's role badge: the
 * forecast is theirs to pass on, so the other one can shelter a province. The words are the tip.
 */
function ForecastPair({ view }: { view: PlayerView }) {
  const { passTo } = forecastOf(view);
  const rounds = WEATHER_SETUP_ROUNDS.join(" and ");
  const tip = `You also see the weather forecast (rounds ${rounds} of a setup)${
    passTo
      ? `: tell the ${powerName(view.skin, passTo.power)}${passTo.seat ? ` (seat ${passTo.seat})` : ""}, who can shelter a province from it`
      : ""
  }`;
  return (
    <span className="gm-holder" role="img" aria-label={tip} data-tip={tip} data-testid="forecast-holder">
      <Icon name="weather" size={20} />
      {passTo && (
        <>
          <span aria-hidden="true">→</span>
          <RoleBadge power={passTo.power} skin={view.skin} size="sm" />
          {passTo.seat && <span className="faint small">seat {passTo.seat}</span>}
        </>
      )}
    </span>
  );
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
 * pulls up over the board), what a click on the board does now (one line, its full text in its tip,
 * so the hand never changes height and the board never moves), their use(s) this round and the
 * lock-in. docs/UI-RULES.md § 20.4.
 */
export function Hand({
  view,
  canPlan,
  busy,
  hint,
  readout,
  slotValues = [],
  notice,
  onNoticeDone,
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
  /** What each planned use is worth to the player when their layer fits their own power (AR-75). */
  slotValues?: readonly (UseValue | null)[];
  /** Show the start-of-part note on the knowledge card. */
  notice: boolean;
  onNoticeDone: () => void;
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
  const forecast = forecastOf(view);
  const roles = rolesOf(view);
  // the role of this part: the one a click on the board uses
  const now: RoleMode = view.roundPart === "propose" && view.phase === "round_active" ? "propose" : "act";
  const [rules, setRules] = useState<{ mode: RoleMode; power: PLabel } | null>(null);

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
      {rules && (
        <RulesPopup view={view} power={rules.power} mode={rules.mode} onClose={() => setRules(null)} />
      )}
      <div className="gm-mine" data-tour="mine">
        {roles.length > 0 && (
          <nav className="gm-roles" aria-label="Your roles: their rules and points">
            {roles.map((r) => {
              const name = powerName(skin, r.power);
              const cap = r.mode === "propose" ? "You propose for" : "You act as";
              return (
                <button
                  key={r.mode}
                  type="button"
                  className={`gm-role${r.mode === now ? " on" : ""}`}
                  aria-label={`${cap} the ${name}: its rules and points`}
                  data-tip={`${cap} the ${name}. Click for its rules and what scores points`}
                  data-testid={`role-${r.mode}`}
                  onClick={() => setRules(r)}
                >
                  <RoleBadge power={r.power} skin={skin} outline={r.mode === "propose"} />
                  <span className="gm-role-words">
                    <span className="gm-role-cap">{cap}</span>
                    <span className="gm-role-name">{name}</span>
                  </span>
                  <Icon name="info" size={16} />
                </button>
              );
            })}
          </nav>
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
                {forecast.holder && <Icon name="weather" size={20} />}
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
            {forecast.holder && <ForecastPair view={view} />}
          </PullCard>
        )}
        {me.score && (
          <PullCard
            edge="bottom"
            title="Your score"
            tabLabel={`Your score: ${pct(me.score.total)}`}
            tab={
              <span className="gm-count" data-testid="my-score">
                <PointSquare colour={me.power ? kColour(me.power) : undefined} />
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

      <div className="gm-say gm-hint" data-tour="hint" aria-live="polite">
        <span
          className={`gm-hint-line${hint.tone === "danger" ? " t-danger" : hint.tone === "muted" ? " muted" : ""}`}
          data-tip={hint.text}
          data-testid="hint"
        >
          <span className="gm-hint-text">
            {hint.tone === "danger" && <Icon name="warning" />} {hint.text}
          </span>
          {hint.value && <ValueChip value={hint.value} preview />}
        </span>
        <span className="gm-readout small faint" data-tip={readout ?? undefined}>
          {readout}
        </span>
      </div>

      <div className="gm-uses" data-tour="uses">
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
                  <span className="grow faint">{me.lockedIn || between ? "A pass" : "Empty"}</span>
                )}
                {u && slotValues[i] && <ValueChip value={slotValues[i]} />}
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
                view.roundPart === "propose"
                  ? "Part B: plan your use, then lock it in"
                  : planned < me.plan.length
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
