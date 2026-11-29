import { cellsOfUse, type LayerView, type PlayerView, type ProposalMark } from "@wkwa/shared";
import { layerName, powerAction, powerName, skinOr, textOfUse } from "../../map/names";
import { Button, Icon, kColour, LabelTag } from "../../ui";
import { ProposalLine, RoleBadge } from "./parts";

/** How the player's knowledge layer is drawn on the board, in a few words. */
export function layerHow(layer: LayerView["layer"] | null): string {
  switch (layer) {
    case "ground":
      return "a letter on every cell, and ▲ under the droplet of its ideal level";
    case "sites":
      return "◎ on the few cells where it is";
    case "habitat":
      return "● to ●●● on cells with a value";
    case "trust":
      return "H / M / L in every block of 2 × 2 cells";
    default:
      return "";
  }
}

/** Who am I: my role, what one use does, what I know and whom it helps. */
export function RoleCard({ view }: { view: PlayerView }) {
  const me = view.me;
  const skin = view.skin;
  const sk = skinOr(skin);
  if (!me.power) return null;
  const fits = me.proposesFor;
  const own = fits?.seat === me.seat || fits?.power === me.power;
  return (
    <section
      className="tt-card tt-rolecard"
      style={{ borderTopColor: kColour(me.power) }}
      data-testid="role-card"
    >
      <div className="tt-rolecard-head">
        <RoleBadge power={me.power} skin={skin} size="lg" />
        <div className="col" style={{ gap: 2 }}>
          <span className="muted small">You are the</span>
          <strong className="tt-rolecard-name">{powerName(skin, me.power)}</strong>
        </div>
      </div>
      <p className="tt-rolecard-what" data-tip={sk.powers[me.power].description}>
        <strong>{powerAction(skin, me.power)}</strong> · {sk.powers[me.power].description}
      </p>
      {me.layer && (
        <div className="tt-know" data-tip={sk.layers[me.layer].description}>
          <span className="muted small">You know</span>
          <span>
            <LabelTag label={me.layer} /> <strong>{layerName(skin, me.layer)}</strong>
          </span>
          <span className="small muted">On the board: {layerHow(view.map.layer?.layer ?? null)}</span>
          {fits && (
            <span className={`tt-fits${own ? "" : " other"}`}>
              {own ? (
                <>It is what your own role needs.</>
              ) : (
                <>
                  It is what the <RoleBadge power={fits.power} skin={skin} size="sm" />{" "}
                  <strong>{powerName(skin, fits.power)}</strong>
                  {fits.seat ? ` (seat ${fits.seat})` : ""} needs: tell them, and propose uses for them.
                </>
              )}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

/** This round's uses (one card per slot), the lock-in, and proposals made for my power. */
export function PlayerMat({
  view,
  canPlan,
  busy,
  editingSlot,
  onEdit,
  onClear,
  onLock,
  onAdopt,
  onHighlight,
}: {
  view: PlayerView;
  canPlan: boolean;
  busy: boolean;
  /** The slot being drafted in the cell card. */
  editingSlot: number | null;
  onEdit: (slot: number) => void;
  onClear: (slot: number) => void;
  onLock: () => void;
  onAdopt: (p: ProposalMark) => void;
  onHighlight: (cells: string[] | null) => void;
}) {
  const skin = view.skin;
  const me = view.me;
  const waiting = view.others.filter((o) => !o.withdrawn && !o.lockedIn).length;
  const forMe = view.proposals.filter((p) => p.forMe);
  const mineElse = view.proposals.filter((p) => p.mine && !p.forMe);
  const full = me.plan.every(Boolean);
  return (
    <section className="tt-card tt-mat" aria-label="Your uses this round">
      <span className="tt-title">
        <Icon name="decide" size={20} /> Your uses this round
      </span>
      <div className="tt-slots">
        {me.plan.map((u, i) => {
          const n = i + 1;
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: pointing at a use only highlights its cells
            <div
              key={`slot-${n}`}
              className={`tt-slot${u ? " filled" : ""}${me.lockedIn ? " locked" : ""}${editingSlot === n ? " editing" : ""}`}
              data-testid={`slot-${n}`}
              style={u && me.power ? { borderColor: kColour(me.power) } : undefined}
              onPointerEnter={() => u && onHighlight(cellsOfUse(view.map.board, u))}
              onPointerLeave={() => onHighlight(null)}
            >
              <span className="tt-slot-n">{me.lockedIn ? <Icon name="lock" /> : n}</span>
              {u ? (
                <span className="tt-slot-text">
                  <strong>{textOfUse(skin, u)}</strong>
                </span>
              ) : (
                <span className="tt-slot-text muted">
                  {canPlan ? "Empty: click a cell on the map" : "Empty (a pass)"}
                </span>
              )}
              {canPlan && u && (
                <span className="tt-slot-actions">
                  <Button
                    size="sm"
                    icon="decide"
                    onClick={() => onEdit(n)}
                    tip={`Change use ${n} on the map`}
                  >
                    Change
                  </Button>
                  <Button
                    size="sm"
                    iconOnly
                    icon="close"
                    title={`Clear use ${n}`}
                    tip={`Clear use ${n} (an empty use is a pass)`}
                    disabled={busy}
                    onClick={() => onClear(n)}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
      {me.lockedIn ? (
        <div className="tt-locked" data-tip="Your uses are locked in for this round">
          <Icon name="lock" /> Locked in
          {waiting > 0 ? ` · waiting for ${waiting} player${waiting === 1 ? "" : "s"}` : ""}
        </div>
      ) : (
        <Button
          variant="primary"
          size="lg"
          icon="lock"
          className="tt-lock"
          disabled={!canPlan || busy}
          onClick={onLock}
          tip="Lock in your uses for this round (final). The round ends when everyone has locked in, or when time runs out: then what you planned counts as locked in"
        >
          Lock in
        </Button>
      )}
      {forMe.length > 0 && (
        <div className="tt-forme">
          <span className="small strong">Proposed for you</span>
          {forMe.map((p) => (
            <ProposalLine
              key={p.seq}
              view={view}
              p={p}
              showFrom
              onHighlight={onHighlight}
              action={
                canPlan ? (
                  <Button
                    size="sm"
                    icon="decide"
                    disabled={busy || full}
                    onClick={() => onAdopt(p)}
                    tip={
                      full
                        ? "Both uses are planned: clear one first"
                        : "Plan this proposal as your next empty use"
                    }
                  >
                    Plan this
                  </Button>
                ) : null
              }
            />
          ))}
        </div>
      )}
      {mineElse.length > 0 && (
        <div className="tt-forme">
          <span className="small strong">Your proposals</span>
          {mineElse.map((p) => (
            <ProposalLine key={p.seq} view={view} p={p} onHighlight={onHighlight} />
          ))}
        </div>
      )}
    </section>
  );
}
