/* Statistics and number formats. */

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : Number.NaN);
export const sd = (xs) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
};
export const quant = (xs, q) => {
  if (!xs.length) return Number.NaN;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
};

/** A mean with its 95 % interval: normal for a measure, Wilson for a rate (0/1 values, shown in %). */
export function summarise(xs, rate = false) {
  const n = xs.length;
  if (!n) return null;
  if (rate) {
    const p = mean(xs);
    const z = 1.96;
    const d = 1 + (z * z) / n;
    const c = (p + (z * z) / (2 * n)) / d;
    const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
    return { m: 100 * p, lo: 100 * Math.max(0, c - h), hi: 100 * Math.min(1, c + h), n };
  }
  const m = mean(xs);
  const e = n > 1 ? (1.96 * sd(xs)) / Math.sqrt(n) : 0;
  return { m, lo: m - e, hi: m + e, n };
}

export const f0 = (v) => (Number.isFinite(v) ? Math.round(v).toString() : "–");
export const f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString() : "–");
export const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : "–");
/** A signed number with a true minus sign. */
export const signed = (v, fmt = f1) => (Number.isFinite(v) ? `${v < 0 ? "−" : "+"}${fmt(Math.abs(v))}` : "–");
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
