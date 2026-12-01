import { Store } from "../net/store";

/**
 * Which look a screen uses (docs/AESTHETIC-RULES.md): "log", the harness look, on every screen but
 * the play screen, which uses "game", the terminal look. Set as data-ui on <html>; the pages start
 * as "log" (their HTML), and the player app switches to "game" while the play screen shows.
 */
export type UiLook = "log" | "game";
export const uiLook = new Store<UiLook>("log");
export function setUiLook(look: UiLook) {
  if (typeof document !== "undefined") document.documentElement.dataset.ui = look;
  if (uiLook.get() !== look) uiLook.set(look);
}

/**
 * The one display every screen uses: light colours, the look's own font (Allo, or JetBrains Mono on
 * the play screen), small text, animations on. There are no display options to choose from.
 */
export const DISPLAY = { theme: "latte", font: "standard", scale: "small", animations: true } as const;

/** Apply the display to <html> (every page, once at start). */
export function applyAppearance() {
  const root = document.documentElement;
  root.dataset.theme = DISPLAY.theme;
  root.dataset.font = DISPLAY.font;
  root.dataset.scale = DISPLAY.scale;
  root.dataset.crt = DISPLAY.animations ? "on" : "off"; // animations (CRT-style on the play screen)
}

/** Whether things may move: animations are on and the OS does not ask for reduced motion. */
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return (
    document.documentElement.dataset.crt === "on" &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}
