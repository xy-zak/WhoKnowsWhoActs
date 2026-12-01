import { useEffect, useRef } from "react";
import { Button, motionAllowed } from "../ui";

/** The title's two lines; it always breaks after the comma, so thinning never reflows it. */
const LINES = ["Who Knows,", "Who Acts?"];
/** Allo's weight at rest (heavy) and once the setup is reached (thin); roundness stays at 100. */
const REST = 900;
const THIN = 100;
/** Heavy letters get room, thin ones close up (as in the design log). */
const spacing = (w: number) => `${(-0.045 + (0.045 * (w - THIN)) / (REST - THIN)).toFixed(4)}em`;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => x * x * (3 - 2 * x);

/** Where the setup starts: the page scrolled so the title page has just left, under the top bar. */
function setupTop(hero: HTMLElement): number {
  const bar = document.querySelector<HTMLElement>(".topbar")?.offsetHeight ?? 0;
  return hero.getBoundingClientRect().bottom + window.scrollY - bar;
}

/**
 * The facilitator's title page, above the session setup: the design log's title page (docs/UI-RULES.md
 * § 11.1) without its research variables. The title rests heavy and round and thins in a wave, left
 * to right, as the page scrolls on to the setup; it moves only with the scroll. "Go to session setup"
 * or any scroll down from it goes to the setup.
 */
export function TitlePage() {
  const hero = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // the title thins with the scroll: each letter a little after the one before, following by time
  useEffect(() => {
    const h = hero.current;
    const letters = Array.from(title.current?.querySelectorAll<HTMLElement>(".ch") ?? []);
    if (!h || !letters.length) return;
    const state = letters.map(() => REST);
    const set = (el: HTMLElement, w: number) => {
      el.style.fontVariationSettings = `"wght" ${w.toFixed(1)}, "ROND" 100, "opsz" 32`;
      el.style.letterSpacing = spacing(w);
    };
    for (const el of letters) set(el, REST);
    if (!motionAllowed()) return;
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      const p = clamp(window.scrollY / (h.offsetHeight * 0.55));
      const f = 1 - Math.exp(-Math.min(100, last ? now - last : 16.7) / 90); // the same glide at any frame rate
      last = now;
      let moving = false;
      letters.forEach((el, i) => {
        const wave = ease(clamp((p - (0.4 * i) / Math.max(1, letters.length - 1)) / 0.6));
        const target = REST + (THIN - REST) * wave;
        state[i]! += (target - state[i]!) * f;
        if (Math.abs(target - state[i]!) > 0.5) moving = true;
        set(el, state[i]!);
      });
      raf = moving ? requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("scroll", kick, { passive: true });
    kick();
    return () => {
      window.removeEventListener("scroll", kick);
      cancelAnimationFrame(raf);
    };
  }, []);

  // a scroll down while the title page shows goes all the way to the setup
  useEffect(() => {
    const h = hero.current;
    if (!h) return;
    let going = false;
    let touchY: number | null = null;
    const onTitle = () => window.scrollY < setupTop(h) - 4;
    const go = (e: Event) => {
      if (!onTitle()) return;
      e.preventDefault();
      if (going) return;
      going = true;
      goToSetup(h);
      window.setTimeout(() => {
        going = false;
      }, 900);
    };
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 0 && !e.ctrlKey) go(e);
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (touchY !== null && y !== undefined && touchY - y > 8) go(e);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && t !== document.body && !h.contains(t)) return; // not while a field or another control has focus
      if (e.key === "PageDown" || e.key === "ArrowDown" || (e.key === " " && !e.shiftKey)) go(e);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <section ref={hero} className="title-page" aria-labelledby="title-page-h">
      <h1 ref={title} id="title-page-h" className="title-page-title" aria-label={LINES.join(" ")}>
        {LINES.map((line, l) => (
          <span key={line} className="title-page-line" aria-hidden="true">
            {Array.from(line).map((ch, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the letters of a fixed title
              <span key={`${l}-${i}`} className="ch">
                {ch}
              </span>
            ))}
          </span>
        ))}
      </h1>
      <p className="title-page-sub">Facilitator</p>
      <p className="title-page-intro">
        set up a session, run it live, then replay and export what was recorded
      </p>
      <div>
        <Button variant="quiet" icon="next" onClick={() => hero.current && goToSetup(hero.current)}>
          Go to session setup
        </Button>
      </div>
    </section>
  );
}

function goToSetup(hero: HTMLElement) {
  window.scrollTo({ top: setupTop(hero), behavior: motionAllowed() ? "smooth" : "auto" });
}
