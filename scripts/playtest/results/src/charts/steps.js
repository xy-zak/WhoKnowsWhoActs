/*
 * A value along an ordered set of steps (0 to 4 selfish seats, a sweep of weights): one line per
 * series through its mean at each step, a shaded band (the middle half of the setups) when given,
 * and dots for the things inside a step (one per table). A second line under each step's label can
 * carry a figure (the collapse rate). Pointing at a step reads every series there.
 */
import { h, hideTip, showTip, tipOn, tipRow } from "../dom.js";
import { f1 } from "../stats.js";
import { DANGER, INK } from "../traits.js";
import { box, el, hash01, scale, text, ticks } from "./svg.js";

/**
 * xs: [{ label, sub? }]; series: [{ key, label, color, dash?, hollow?, band?, pts: [{ y, lo?, hi?, n?, note? } | null] }]
 * (one entry per step); dots: [{ x: step index, y, color, hollow?, tip?, onClick? }]; domain [lo, hi];
 * line: the collapse line (%); refs: [{ y, label, color?, dash? }] (level lines with a label at the left).
 */
export function stepChart(
  host,
  {
    xs,
    series,
    dots = [],
    domain = [0, 100],
    fmt = f1,
    unit = "",
    xLabel,
    yLabel,
    line,
    refs = [],
    height = 320,
  },
) {
  const live = series.filter((s) => s.pts.some((p) => p && Number.isFinite(p.y)));
  if (!live.length) {
    h("p", "empty", "Nothing to show for this choice.", host);
    return;
  }
  const subbed = xs.some((x) => x.sub);
  const { svg, W, H } = box(host, height, yLabel ?? "chart");
  const narrow = W < 560;
  const L = 40;
  const R = narrow ? 56 : 150;
  const T = 14;
  const B = (subbed ? 46 : 30) + (xLabel ? 16 : 0);
  const step = (W - R - L - 20) / Math.max(1, xs.length - 1);
  const x = (i) => L + 10 + i * step;
  const y = scale(domain[0], domain[1], H - B, T);
  const clampY = (v) => Math.max(domain[0], Math.min(domain[1], v));

  const grid = el("g", { class: "grid" }, svg);
  for (const t of ticks(domain[0], domain[1])) {
    el("line", { x1: L, x2: W - R, y1: y(t), y2: y(t) }, grid);
    text(grid, L - 6, y(t) + 4, fmt(t), { "text-anchor": "end" });
  }
  // on a narrow chart, every other step is labelled and the figures under them move to the tooltip
  const thin = step < 44;
  xs.forEach((s, i) => {
    if (thin && i % 2 && i !== xs.length - 1) return;
    text(svg, x(i), H - B + 17, s.label, { "text-anchor": "middle", class: "ink" });
    if (s.sub && !thin) text(svg, x(i), H - B + 32, s.sub, { "text-anchor": "middle" });
  });
  if (xLabel)
    text(svg, (L + W - R) / 2, H - 4, thin ? xLabel.split(" · ")[0] : xLabel, {
      "text-anchor": "middle",
      class: "faint",
    });
  // the level lines' labels go on top of everything, with a white halo
  const later = [];

  for (const r of refs) {
    if (!Number.isFinite(r.y) || r.y < domain[0] || r.y > domain[1]) continue;
    el(
      "line",
      {
        x1: L,
        x2: W - R,
        y1: y(r.y),
        y2: y(r.y),
        stroke: r.color ?? INK,
        "stroke-width": 1.25,
        "stroke-dasharray": r.dash ?? "4 4",
        opacity: 0.7,
      },
      svg,
    );
    later.push([y(r.y) - 5, r.label, "ink"]);
  }
  if (Number.isFinite(line) && line >= domain[0] && line <= domain[1]) {
    el("line", { x1: L, x2: W - R, y1: y(line), y2: y(line), stroke: DANGER, "stroke-width": 1.5 }, svg);
    later.push([y(line) - 5, `collapse ${line} %`, "ref"]);
  }

  // bands under everything
  for (const s of live) {
    if (!s.band) continue;
    const ps = s.pts
      .map((p, i) => ({ ...p, i }))
      .filter((p) => p && Number.isFinite(p.lo) && Number.isFinite(p.hi));
    if (ps.length < 2) continue;
    const d = `M${ps.map((p) => `${x(p.i)},${y(clampY(p.hi))}`).join("L")}L${[...ps]
      .reverse()
      .map((p) => `${x(p.i)},${y(clampY(p.lo))}`)
      .join("L")}Z`;
    el("path", { d, fill: s.color, opacity: 0.1 }, svg);
  }

  // the crosshair (under the dots, so a dot keeps its own tooltip)
  const cross = el("line", { y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0 }, svg);
  const hit = el("rect", { class: "hit", x: L, y: T, width: W - R - L, height: H - B - T }, svg);
  hit.addEventListener("pointermove", (e) => {
    const bb = svg.getBoundingClientRect();
    const px = ((e.clientX - bb.left) / bb.width) * W;
    const i = Math.max(0, Math.min(xs.length - 1, Math.round((px - L - 10) / step)));
    cross.setAttribute("x1", x(i));
    cross.setAttribute("x2", x(i));
    cross.setAttribute("opacity", 0.3);
    const rows = live
      .map((s) => ({ s, p: s.pts[i] }))
      .filter((o) => o.p && Number.isFinite(o.p.y))
      .sort((a, b) => b.p.y - a.p.y)
      .map(({ s, p }) =>
        tipRow(
          s.color,
          `${fmt(p.y)}${unit}`,
          s.label,
          s.hollow,
          [p.note, Number.isFinite(p.lo) && p.hi > p.lo ? `half of them ${fmt(p.lo)}–${fmt(p.hi)}` : ""]
            .filter(Boolean)
            .join(" · "),
        ),
      )
      .join("");
    showTip(e, `<div class="faint">${xs[i].label}${xs[i].sub ? ` · ${xs[i].sub}` : ""}</div>${rows}`);
  });
  hit.addEventListener("pointerleave", () => {
    hideTip();
    cross.setAttribute("opacity", 0);
  });

  // the dots inside a step, spread a little sideways
  const g = el("g", {}, svg);
  dots.forEach((d, j) => {
    if (!Number.isFinite(d.y)) return;
    const jx = (hash01(j * 37 + d.x * 11) - 0.5) * Math.min(26, step * 0.35);
    const c = el(
      "circle",
      {
        class: "dot",
        cx: x(d.x) + jx,
        cy: y(clampY(d.y)),
        r: 4,
        fill: d.hollow ? "#fff" : d.color,
        "fill-opacity": d.hollow ? 1 : 0.55,
        stroke: d.color,
        "stroke-width": d.hollow ? 1.5 : 1,
        style: d.onClick ? "cursor:pointer" : null,
      },
      g,
    );
    if (d.tip) tipOn(c, d.tip);
    if (d.onClick) c.addEventListener("click", d.onClick);
  });

  // the lines, each with a white halo, and a label at its end
  const labels = [];
  const lines = el("g", { "pointer-events": "none" }, svg);
  for (const s of live) {
    const ps = s.pts.map((p, i) => (p && Number.isFinite(p.y) ? { ...p, i } : null)).filter(Boolean);
    const d = `M${ps.map((p) => `${x(p.i)},${y(clampY(p.y))}`).join("L")}`;
    el(
      "path",
      { d, fill: "none", stroke: "#fff", "stroke-width": 5, "stroke-linejoin": "round", opacity: 0.9 },
      lines,
    );
    el(
      "path",
      {
        d,
        fill: "none",
        stroke: s.color,
        "stroke-width": 2.25,
        "stroke-dasharray": s.dash ?? null,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      },
      lines,
    );
    for (const p of ps)
      el(
        "circle",
        {
          cx: x(p.i),
          cy: y(clampY(p.y)),
          r: 3.5,
          fill: s.hollow || s.dash ? "#fff" : s.color,
          stroke: s.hollow || s.dash ? s.color : "#fff",
          "stroke-width": 1.75,
        },
        lines,
      );
    const last = ps[ps.length - 1];
    labels.push({
      y0: y(clampY(last.y)),
      y: y(clampY(last.y)),
      x0: x(last.i),
      text: narrow ? fmt(last.y) : `${s.label} ${fmt(last.y)}${unit}`,
    });
  }
  for (const [ly, label, cls] of later)
    text(svg, L + 4, ly, label, {
      class: cls,
      stroke: "#fff",
      "stroke-width": 3,
      "stroke-linejoin": "round",
      "paint-order": "stroke",
      "pointer-events": "none",
    });
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++)
    if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
  const over = labels.length ? labels[labels.length - 1].y - (H - B) : 0;
  if (over > 0) for (const l of labels) l.y -= over;
  for (const l of labels) {
    const lx = W - R + 12;
    el(
      "path",
      { d: `M${l.x0 + 6},${l.y0}L${lx - 3},${l.y}`, fill: "none", stroke: "#c8c8c8", "stroke-width": 1 },
      svg,
    );
    text(svg, lx, l.y + 4, l.text, { class: "ink" });
  }
}
