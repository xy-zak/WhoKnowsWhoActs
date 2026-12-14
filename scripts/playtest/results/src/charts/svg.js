/* SVG helpers shared by the charts: elements, scales and ticks. */

const NS = "http://www.w3.org/2000/svg";

export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
export function text(parent, x, y, content, attrs = {}) {
  const t = el("text", { x, y, ...attrs }, parent);
  t.textContent = content;
  return t;
}

/** A chart's svg at the width of its host (drawn in pixels, so text keeps its size). */
export function box(host, height, label) {
  const wrap = document.createElement("div");
  wrap.className = "chartbox";
  host.appendChild(wrap);
  const W = Math.max(280, Math.floor(wrap.clientWidth || host.clientWidth || 640));
  const svg = el(
    "svg",
    { class: "chart", viewBox: `0 0 ${W} ${height}`, width: W, height, role: "img", "aria-label": label },
    wrap,
  );
  return { svg, W, H: height };
}

export const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

export function niceStep(span, count = 5) {
  const raw = span / count;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
export function ticks(min, max, count = 5) {
  const step = niceStep(max - min, count);
  const out = [];
  for (let t = Math.ceil(min / step - 1e-9) * step; t <= max + 1e-9; t += step)
    out.push(Math.round(t * 1000) / 1000);
  return out;
}
/** A round upper bound for values up to `v`. */
export function niceMax(v) {
  if (!(v > 0)) return 1;
  const step = niceStep(v, 4);
  return Math.ceil(v / step - 1e-9) * step;
}

/** A bar's path: square at the baseline, a 4 px rounded data end. */
export function barPath(x0, x1, y, hgt, r = 4) {
  const w = x1 - x0;
  if (w <= 0) return "";
  const rr = Math.min(r, w, hgt / 2);
  return `M${x0},${y}h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${hgt - 2 * rr}a${rr},${rr} 0 0 1 ${-rr},${rr}h${-(w - rr)}z`;
}

/** A stable pseudo-random number in [0, 1) from an integer (for jitter that does not move on redraw). */
export const hash01 = (n) => ((((n * 9301 + 49297) % 233280) + 233280) % 233280) / 233280;
