/**
 * Whether things may move: the OS does not ask for reduced motion. Scripted motion (a smooth scroll,
 * a closing popup, the title page, the board's pieces) asks this, never matchMedia directly.
 */
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
