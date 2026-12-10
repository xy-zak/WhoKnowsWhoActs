/*
 * System health over the rounds: every setup as a dot after each round (the series side by side
 * within a round), each series' mean as a line through its dots, labelled at its end. A crosshair
 * reads every series at a round; a dot names its setup and opens it on click.
 */
import { h, hideTip, showTip, tipRow } from "../dom.js";
import { f0, f1, mean, quant } from "../stats.js";
import { DANGER, INK } from "../traits.js";
import { box, el, hash01, scale, text } from "./svg.js";

const CAP = 250; // dots per series at most (a fixed sample beyond it; the lines use every setup)

/**
 * series: [{ key, label, end?, tag?, color, hollow?, dash?, pts? }] (pts: the values at start, round 1, … when
 * the caller has them); rows and keyOf: the setups and the series each belongs to; line: the
 * collapse line (%). Without dots the lines are not spread apart within a round; on a narrow chart a
 * line's end label is its `tag` (else its value) instead of its label (or `end`) and value.
 */
export function roundsChart(
  host,
  { series, rows = [], keyOf = () => null, line, height = 340, dots = true, onDot, dotTip },
) {
  const stats = series
    .map((s) => {
      if (s.pts) return { ...s, mine: [], pts: s.pts.map((v, i) => ({ x: i, y: v })) };
      const mine = rows.filter((r) => keyOf(r) === s.key);
      const nR = Math.max(0, ...mine.map((r) => r.hr.length));
      const pts = [];
      for (let i = 0; i <= nR; i++) {
        const vs = mine.map((r) => (i === 0 ? r.h0 : r.hr[i - 1])).filter((v) => Number.isFinite(v));
        pts.push({ x: i, y: mean(vs), lo: quant(vs, 0.25), hi: quant(vs, 0.75), n: vs.length });
      }
      return { ...s, mine, pts };
    })
    .filter((s) => s.pts.length > 1);
  if (!stats.length) {
    h("p", "empty", "No setups.", host);
    return;
  }
  const { svg, W, H } = box(host, height, "System health over the rounds");
  const narrow = W < 560;
  const nR = Math.max(...stats.map((s) => s.pts.length - 1));
  const L = 34;
  const R = narrow ? 62 : 128;
  const T = 14;
  const B = 30;
  const x = scale(0, nR + 0.45, L + 10, W - R);
  const y = scale(0, 100, H - B, T);

  const grid = el("g", { class: "grid" }, svg);
  for (const t of [0, 20, 40, 60, 80, 100]) {
    el("line", { x1: L, x2: W - R, y1: y(t), y2: y(t) }, grid);
    text(grid, L - 6, y(t) + 4, t, { "text-anchor": "end" });
  }
  for (let i = 0; i <= nR; i++)
    text(svg, x(i), H - B + 17, i === 0 ? "start" : i === 1 && !narrow ? "round 1" : i, {
      "text-anchor": "middle",
    });
  if (Number.isFinite(line)) {
    el("line", { x1: L, x2: W - R, y1: y(line), y2: y(line), stroke: DANGER, "stroke-width": 1.5 }, svg);
    text(svg, L + 4, y(line) - 5, `collapse ${line} %`, { class: "ref" });
  }

  // each series its own column within a round
  const n = stats.length;
  const step = x(1) - x(0);
  const colW = (step * 0.72) / n;
  const off = (k) => (dots && n > 1 ? (k - (n - 1) / 2) * colW : 0);
  const at = (p, k) => (p.x === 0 ? x(0) : x(p.x) + off(k));

  const cross = el("line", { y1: T, y2: H - B, stroke: INK, "stroke-width": 1, opacity: 0 }, svg);
  const hit = el("rect", { class: "hit", x: L, y: T, width: W - R - L, height: H - B - T }, svg);
  hit.addEventListener("pointermove", (e) => {
    const bb = svg.getBoundingClientRect();
    const px = ((e.clientX - bb.left) / bb.width) * W;
    let xv = 0;
    for (let i = 0; i <= nR; i++) if (Math.abs(x(i) - px) < Math.abs(x(xv) - px)) xv = i;
    cross.setAttribute("x1", x(xv));
    cross.setAttribute("x2", x(xv));
    cross.setAttribute("opacity", 0.35);
    const lines = stats
      .map((s) => ({ s, p: s.pts[xv] }))
      .filter((o) => o.p && Number.isFinite(o.p.y))
      .sort((a, b) => b.p.y - a.p.y)
      .map(({ s, p }) =>
        tipRow(
          s.color,
          `${f1(p.y)} %`,
          s.label,
          s.hollow,
          p.n > 1 ? `half of them ${f0(p.lo)}–${f0(p.hi)}` : "",
        ),
      )
      .join("");
    showTip(e, `<div class="faint">${xv === 0 ? "Start" : `After round ${xv}`} · mean health</div>${lines}`);
  });
  hit.addEventListener("pointerleave", () => {
    hideTip();
    cross.setAttribute("opacity", 0);
  });

  let sampled = 0;
  let total = 0;
  if (dots) {
    const g = el("g", {}, svg);
    stats.forEach((s, k) => {
      const every = Math.max(1, Math.ceil(s.mine.length / CAP));
      const kept = s.mine.filter((_, i) => i % every === 0);
      sampled += kept.length;
      total += s.mine.length;
      kept.forEach((r, j) => {
        r.hr.forEach((v, i) => {
          const jx = (hash01(j * 31 + i * 7 + k) - 0.5) * colW * 0.7;
          const c = el(
            "circle",
            {
              class: "dot",
              cx: x(i + 1) + off(k) + jx,
              cy: y(v),
              r: 2.4,
              fill: s.hollow ? "none" : s.color,
              "fill-opacity": s.hollow ? null : 0.28,
              stroke: s.hollow ? s.color : null,
              "stroke-opacity": s.hollow ? 0.5 : null,
              "stroke-width": s.hollow ? 1 : null,
            },
            g,
          );
          c.addEventListener("pointermove", (e) =>
            showTip(e, `<b>${f1(v)} %</b> after round ${i + 1}<br>${dotTip ? dotTip(r) : ""}`),
          );
          c.addEventListener("pointerleave", hideTip);
          if (onDot) c.addEventListener("click", () => onDot(r));
        });
      });
    });
  }

  const labels = [];
  stats.forEach((s, k) => {
    const pts = s.pts.filter((p) => Number.isFinite(p.y));
    if (!pts.length) return;
    const d = `M${pts.map((p) => `${at(p, k)},${y(p.y)}`).join("L")}`;
    el(
      "path",
      { d, fill: "none", stroke: "#fff", "stroke-width": 5, "stroke-linejoin": "round", opacity: 0.9 },
      svg,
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
      svg,
    );
    const last = pts[pts.length - 1];
    el(
      "circle",
      {
        cx: at(last, k),
        cy: y(last.y),
        r: 4,
        fill: s.hollow ? "#fff" : s.color,
        stroke: s.hollow ? s.color : "#fff",
        "stroke-width": 2,
      },
      svg,
    );
    labels.push({
      y0: y(last.y),
      y: y(last.y),
      x0: at(last, k),
      text: narrow ? (s.tag ?? f1(last.y)) : `${s.end ?? s.label} · ${f1(last.y)} %`,
    });
  });
  // end labels, spread apart; a leader line joins a label that had to move to its line
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++)
    if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
  const over = labels.length ? labels[labels.length - 1].y - (H - B) : 0;
  if (over > 0) for (const l of labels) l.y -= over;
  for (const l of labels) {
    const lx = W - R + 10;
    el(
      "path",
      { d: `M${l.x0 + 6},${l.y0}L${lx - 3},${l.y}`, fill: "none", stroke: "#c8c8c8", "stroke-width": 1 },
      svg,
    );
    text(svg, lx, l.y + 4, l.text, { class: "ink" });
  }
  if (dots && sampled < total)
    h("p", "note", `Dots: a fixed sample of ${sampled} of ${total} setups; the lines use all of them.`, host);
}
