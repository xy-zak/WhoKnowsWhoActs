/*
 * Charts with one row per thing (a policy, a role, a version) along one value axis:
 *  - dotRows: a few marks per row (filled or hollow dots in their colour), joined by a line, so a
 *    row reads as a range or a before / after (a dumbbell when it has two);
 *  - barRows: one bar per row, with its 95 % interval, the value at its end.
 * Both can shade a target band, draw a red limit line (or one per row) and write a figure at the
 * right. Hovering a row gives every value in it.
 */
import { h, hideTip, showTip, textWidth, tipRow } from "../dom.js";
import { esc, f1 } from "../stats.js";
import { DANGER, INK } from "../traits.js";
import { barPath, box, el, scale, text, ticks } from "./svg.js";

function frame(host, rows, { domain, fmt, xLabel, band, zero, ref, refLabel, rowH, right }) {
  const labelW = Math.max(...rows.map((r) => textWidth(r.label, 12.5, r.strong ? 600 : 400))) + 14;
  const rightW = right
    ? Math.min(150, Math.max(0, ...rows.map((r) => textWidth(r.right ?? "", 12.5))) + 16)
    : 12;
  const T = refLabel ? 18 : 6;
  const B = xLabel ? 36 : 22;
  const height = T + B + rowH * rows.length;
  const { svg, W, H } = box(host, height, xLabel ?? "chart");
  const L = Math.min(labelW, W * 0.42);
  const x = scale(domain[0], domain[1], L, W - rightW);
  const grid = el("g", { class: "grid" }, svg);
  if (band)
    el(
      "rect",
      {
        x: x(band[0]),
        y: T,
        width: Math.max(0, x(band[1]) - x(band[0])),
        height: H - B - T,
        fill: "#f1efea",
      },
      svg,
    );
  for (const t of ticks(domain[0], domain[1])) {
    el("line", { x1: x(t), x2: x(t), y1: T, y2: H - B }, grid);
    text(grid, x(t), H - B + 15, fmt(t), { "text-anchor": "middle" });
  }
  if (xLabel) text(svg, (L + W - rightW) / 2, H - 4, xLabel, { "text-anchor": "middle", class: "faint" });
  const z = zero === true ? 0 : zero;
  if (Number.isFinite(z))
    el("line", { x1: x(z), x2: x(z), y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0.5 }, svg);
  if (Number.isFinite(ref)) {
    el("line", { x1: x(ref), x2: x(ref), y1: T - 2, y2: H - B, stroke: DANGER, "stroke-width": 1.5 }, svg);
    if (refLabel) text(svg, x(ref), T - 6, refLabel, { class: "ref", "text-anchor": "middle" });
  }
  const rowAt = (i) => T + rowH * i + rowH / 2;
  rows.forEach((r, i) => {
    const cy = rowAt(i);
    const hit = el("rect", { class: "rowhit", x: 0, y: cy - rowH / 2, width: W, height: rowH }, svg);
    if (r.tip) {
      hit.addEventListener("pointermove", (e) => showTip(e, r.tip));
      hit.addEventListener("pointerleave", hideTip);
    }
    r._hit = hit;
    text(svg, L - 12, cy + 4, r.label, { "text-anchor": "end", class: `ink${r.strong ? " strong" : ""}` });
    if (r.right) text(svg, W - rightW + 10, cy + 4, r.right, { class: "ink" });
  });
  return { svg, W, H, x, rowAt, T, B };
}

/** Pass hover from a mark to its row's tooltip (marks sit over the row's hit area). */
function passTip(node, r) {
  if (!r.tip) return;
  node.addEventListener("pointermove", (e) => showTip(e, r.tip));
  node.addEventListener("pointerleave", hideTip);
}

/**
 * rows: [{ label, strong?, marks: [{ x, color, hollow?, name }], ref?, right?, tip?, empty? }];
 * domain [min, max]; fmt for the ticks and the tooltip; band [lo, hi]; ref (a line for all rows) or
 * each row's own `ref` (a short red tick on its row); `zero` an ink baseline (true: at 0, or a value).
 */
export function dotRows(
  host,
  { rows, domain, fmt = f1, unit = "", xLabel, band, zero, ref, refLabel, right = true, connect = true },
) {
  if (!rows.length) {
    h("p", "empty", "Nothing to show for this choice.", host);
    return;
  }
  for (const r of rows)
    r.tip ??= `<div class="faint">${esc(r.label)}</div>${r.marks
      .filter((m) => Number.isFinite(m.x))
      .map((m) => tipRow(m.color, `${fmt(m.x)}${unit}`, m.name, m.hollow))
      .join("")}${r.right ? `<div class="faint">${esc(r.right)}</div>` : ""}`;
  const f = frame(host, rows, { domain, fmt, xLabel, band, zero, ref, refLabel, rowH: 30, right });
  const clamp = (v) => Math.max(domain[0], Math.min(domain[1], v));
  rows.forEach((r, i) => {
    const cy = f.rowAt(i);
    const ms = r.marks.filter((m) => Number.isFinite(m.x));
    if (Number.isFinite(r.ref))
      el(
        "line",
        { x1: f.x(r.ref), x2: f.x(r.ref), y1: cy - 10, y2: cy + 10, stroke: DANGER, "stroke-width": 2 },
        f.svg,
      );
    if (!ms.length) {
      text(f.svg, f.x(domain[0]) + 4, cy + 4, r.empty ?? "no setups", { class: "faint" });
      return;
    }
    if (connect && ms.length > 1) {
      const xs = ms.map((m) => f.x(clamp(m.x)));
      const one = ms.every((m) => m.color === ms[0].color);
      el(
        "line",
        {
          x1: Math.min(...xs),
          x2: Math.max(...xs),
          y1: cy,
          y2: cy,
          stroke: one ? ms[0].color : "#cfcfcf",
          "stroke-width": 2,
          opacity: one ? 0.55 : 1,
        },
        f.svg,
      );
    }
    // filled marks first, hollow ones over them, so a ring stays visible where they meet
    for (const m of [...ms.filter((m) => !m.hollow), ...ms.filter((m) => m.hollow)]) {
      const c = el(
        "circle",
        {
          cx: f.x(clamp(m.x)),
          cy,
          r: m.hollow ? 5 : 5.5,
          fill: m.hollow ? "#fff" : m.color,
          stroke: m.hollow ? m.color : "#fff",
          "stroke-width": 2,
        },
        f.svg,
      );
      passTip(c, r);
    }
  });
}

/**
 * rows: [{ label, strong?, color, v: { m, lo, hi, n } | number, sub?, right?, tip? }]; max of the
 * axis; band [lo, hi]; ref a red limit line; `mid` an ink line (the mean the band is set around).
 */
export function barRows(
  host,
  { rows, max, fmt = f1, unit = "", xLabel, band, ref, refLabel, mid, right = true },
) {
  if (!rows.length) {
    h("p", "empty", "Nothing to show for this choice.", host);
    return;
  }
  const val = (v) => (v && typeof v === "object" ? v : { m: v, lo: v, hi: v, n: 1 });
  for (const r of rows) {
    const v = val(r.v);
    r.tip ??= `<div class="faint">${esc(r.label)}</div>${tipRow(r.color, `${fmt(v.m)}${unit}`, "mean", false, v.n > 1 ? `95 % interval ${fmt(v.lo)}–${fmt(v.hi)}${unit} · n ${v.n}` : "")}${r.sub ? `<div class="faint">${esc(r.sub)}</div>` : ""}`;
  }
  const subbed = rows.some((r) => r.sub);
  const rowH = subbed ? 44 : 30;
  const f = frame(host, rows, { domain: [0, max], fmt, xLabel, band, ref, refLabel, rowH, right });
  if (Number.isFinite(mid))
    el(
      "line",
      { x1: f.x(mid), x2: f.x(mid), y1: f.T, y2: f.H - f.B, stroke: INK, "stroke-width": 1, opacity: 0.6 },
      f.svg,
    );
  const clamp = (v) => Math.max(0, Math.min(max, v));
  rows.forEach((r, i) => {
    const cy = f.rowAt(i) - (subbed ? 7 : 0);
    const v = val(r.v);
    if (!v || !Number.isFinite(v.m)) {
      text(f.svg, f.x(0) + 4, cy + 4, "no setups", { class: "faint" });
      return;
    }
    const bh = 12;
    const p = el("path", { d: barPath(f.x(0), f.x(clamp(v.m)), cy - bh / 2, bh), fill: r.color }, f.svg);
    passTip(p, r);
    let end = f.x(clamp(v.m));
    if (v.n > 1 && v.hi > v.lo) {
      const x0 = f.x(clamp(v.lo));
      const x1 = f.x(clamp(v.hi));
      el(
        "path",
        {
          d: `M${x0},${cy - 4}v8M${x0},${cy}H${x1}M${x1},${cy - 4}v8`,
          fill: "none",
          stroke: INK,
          "stroke-width": 1.25,
          opacity: 0.75,
        },
        f.svg,
      );
      end = Math.max(end, x1);
    }
    text(f.svg, end + 6, cy + 4, `${fmt(v.m)}${unit}`, { class: "ink strong" });
    if (r.sub) text(f.svg, f.x(0), cy + 21, r.sub, { class: "faint" });
  });
}
