import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../../ui";

/** The edge of the table a card is pulled from: it opens towards the board. */
export type Edge = "top" | "left" | "bottom";

/**
 * A card at the edge of the table: only its tab shows (an icon, sometimes a number). Pointing at
 * the tab, or focusing it, pulls the card up over the board, as if picking up an information card;
 * a click pins it open until it is clicked again or closed (✕, Esc). `pinned` holds it open from
 * outside (a new part's note, a round's results, a new message) until `onUnpin`.
 * docs/UI-RULES.md § 20.1.
 */
export function PullCard({
  tab,
  title,
  edge,
  align = "start",
  pinned = false,
  onUnpin,
  onTab,
  selected,
  disabled = false,
  alert = false,
  tabLabel,
  tip,
  className = "",
  testid,
  children,
}: {
  /** What the tab shows (an icon, a badge, a number). */
  tab: ReactNode;
  /** The card's title, also the tab's name for screen readers. */
  title: string;
  edge: Edge;
  /** Which end of the tab the card lines up with (top and bottom edges). */
  align?: "start" | "end";
  pinned?: boolean;
  onUnpin?: () => void;
  /** A click on the tab does this instead of pinning the card (a choice in the action pool). */
  onTab?: () => void;
  /** The tab is a choice (a radio) and this is its state. */
  selected?: boolean;
  disabled?: boolean;
  /** A dot on the tab: something new on the card. */
  alert?: boolean;
  /** The tab's accessible name, when it differs from the title. */
  tabLabel?: string;
  tip?: string;
  className?: string;
  testid?: string;
  children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  const leave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isChoice = selected !== undefined;
  const stuck = held || pinned;
  const open = stuck || hover;

  // a choice's card waits a moment, so running the pointer along the pool does not flash every card
  const enter = () => {
    if (leave.current) clearTimeout(leave.current);
    if (isChoice) leave.current = setTimeout(() => setHover(true), 350);
    else setHover(true);
  };
  // a short grace, so the pointer can cross from the tab onto the card
  const exit = () => {
    if (leave.current) clearTimeout(leave.current);
    leave.current = setTimeout(() => setHover(false), isChoice ? 0 : 140);
  };
  useEffect(() => () => void (leave.current && clearTimeout(leave.current)), []);

  const unpin = () => {
    setHeld(false);
    setHover(false);
    onUnpin?.();
  };
  // Esc puts a pinned card back
  useEffect(() => {
    if (!stuck) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".popup")) return;
      setHeld(false);
      setHover(false);
      onUnpin?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stuck, onUnpin]);

  return (
    <div
      className={`gm-pull from-${edge} align-${align}${open ? " open" : ""}${stuck ? " pinned" : ""} ${className}`}
      onPointerEnter={enter}
      onPointerLeave={exit}
      onFocus={enter}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) exit();
      }}
    >
      {isChoice ? (
        // biome-ignore lint/a11y/useSemanticElements: a tile that pulls up its card, chosen like a radio
        <button
          type="button"
          className={`gm-tab${selected ? " on" : ""}`}
          role="radio"
          aria-checked={selected}
          aria-label={tabLabel ?? title}
          data-tip={tip}
          disabled={disabled}
          tabIndex={selected ? 0 : -1}
          onClick={onTab}
        >
          {tab}
          {alert && <span className="gm-dot" aria-hidden="true" />}
        </button>
      ) : (
        <button
          type="button"
          className="gm-tab"
          aria-expanded={open}
          aria-label={tabLabel ?? title}
          data-tip={tip}
          disabled={disabled}
          onClick={() => {
            if (onTab) return onTab();
            if (stuck) unpin();
            else setHeld(true);
          }}
        >
          {tab}
          {alert && <span className="gm-dot" aria-hidden="true" />}
        </button>
      )}
      <section className="gm-card" aria-label={title} inert={!open} data-testid={testid}>
        <header className="gm-card-head">
          <span className="label grow">{title}</span>
          {stuck && (
            <Button
              variant="quiet"
              iconOnly
              icon="close"
              size="sm"
              title="Put the card back"
              onClick={unpin}
            />
          )}
        </header>
        {children}
      </section>
    </div>
  );
}
