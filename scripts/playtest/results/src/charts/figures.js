/* Figures that are numbers more than charts: stat tiles, and tables whose cells carry a thin bar. */
import { h } from "../dom.js";
import { esc } from "../stats.js";

/**
 * A row of stat tiles. Each: { label, value, unit?, sub? (HTML), status?: "pass" | "fail" }; a tile
 * with a status is ruled in its colour and says whether it meets its target in words.
 */
export function tiles(host, items) {
  const row = h("div", "tiles", "", host);
  for (const it of items) {
    const st = it.status
      ? `<span class="mark ${it.status}">${it.status === "pass" ? "met" : "missed"}</span>`
      : "";
    h(
      "div",
      `tile${it.status ? ` ${it.status}` : ""}`,
      `<div class="label">${esc(it.label)}</div><div class="tile-v">${esc(it.value)}${it.unit ? `<span class="unit">${esc(it.unit)}</span>` : ""}</div><div class="tile-s">${it.sub ?? ""}${st ? ` · ${st}` : ""}</div>`,
      row,
    );
  }
}

/** A value with a thin bar under it, scaled to `max` (a table cell's content). */
export function barCell(text, v, max, color = "#171717") {
  const w = Number.isFinite(v) && max > 0 ? Math.max(0, Math.min(100, (100 * v) / max)) : 0;
  return `<span class="cell"><span>${text}</span><span class="track"><span class="bar-in" style="width:${w}%;background:${color}"></span></span></span>`;
}
/** A value with whether it meets its target. */
export const passCell = (text, pass) =>
  pass === null || pass === undefined
    ? `<span class="faint">${text}</span>`
    : `${text} <span class="mark ${pass ? "pass" : "fail"}"></span>`;

/** A plain table: cols [{ label, n? }], rows [[cell HTML, …]] with an optional `strong` flag per row. */
export function table(host, cols, rows) {
  const wrap = h("div", "tablewrap", "", host);
  const t = h("table", "grid", "", wrap);
  t.innerHTML = `<thead><tr>${cols.map((c) => `<th class="${c.n ? "n" : ""}">${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr${r.strong ? ' style="font-weight:600"' : ""}>${r.cells.map((c, i) => `<td class="${cols[i]?.n ? "n" : ""}">${c}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody>`;
  return t;
}
