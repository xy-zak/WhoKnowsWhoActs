/* DOM helpers: elements, the tooltip, swatches, switches and legends. */
import { S, save } from "./state.js";
import { esc } from "./stats.js";

export const $ = (id) => document.getElementById(id);

/** A new element with a class and (trusted, already escaped) HTML, appended to `host` when given. */
export function h(tag, cls, html, host) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined && html !== null) e.innerHTML = html;
  if (host) host.appendChild(e);
  return e;
}

/* ── the tooltip: one ink box, following the pointer ── */
const tip = () => $("tip");
export function showTip(e, html) {
  const t = tip();
  t.innerHTML = html;
  t.style.display = "block";
  const r = t.getBoundingClientRect();
  let x = e.clientX + 14;
  let y = e.clientY + 14;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
  if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
  t.style.left = `${Math.max(8, x)}px`;
  t.style.top = `${Math.max(8, y)}px`;
}
export const hideTip = () => {
  tip().style.display = "none";
};
/** Give `node` a tooltip built when the pointer is on it. */
export function tipOn(node, html) {
  node.addEventListener("pointermove", (e) => showTip(e, typeof html === "function" ? html(e) : html));
  node.addEventListener("pointerleave", hideTip);
}

/** A swatch: a dot of the colour, or a ring for a hollow mark. */
export const swatch = (color, hollow = false) =>
  `<span class="sw${hollow ? " ring" : ""}" style="background:${hollow ? "#fff" : color};--c:${color}"></span>`;
/** A tooltip row's key: a short stroke of the series colour (or a ring for a hollow mark). */
export const lineKey = (color, hollow = false) =>
  `<span class="lk${hollow ? " ring" : ""}" style="--c:${color}"></span>`;
/** One tooltip row: the key, the value first and strong, then its name. */
export const tipRow = (color, value, name, hollow = false, extra = "") =>
  `<div class="row">${lineKey(color, hollow)}<b>${value}</b> <span>${esc(name)}</span>${extra ? ` <span class="faint">${extra}</span>` : ""}</div>`;

/** Words set like tabs, one chosen (the app's segmented options). */
export function segmented(host, { label, options, value, onChange }) {
  const g = h("span", "fgroup", label ? `<span class="label">${esc(label)}</span>` : "", host);
  for (const o of options) {
    const b = h("button", `seg${String(o.key) === String(value) ? " on" : ""}`, esc(o.label), g);
    b.type = "button";
    b.onclick = () => onChange(o.key);
  }
  return g;
}

/**
 * A legend that also filters: click shows only that item (click again: all), shift-click hides or
 * shows one. Returns whether a key is shown. Items: { key, label, color, hollow }.
 */
export function legend(host, id, items, redraw) {
  const hidden = new Set(S.hidden[id] ?? []);
  const row = h("div", "legend", "", host);
  for (const it of items) {
    const b = h(
      "button",
      `chip${hidden.has(String(it.key)) ? "" : " on"}`,
      `${swatch(it.color, it.hollow)}${esc(it.label)}`,
      row,
    );
    b.type = "button";
    b.title = "Click: only this · click again: all · shift-click: hide or show this one";
    b.onclick = (e) => {
      const k = String(it.key);
      const shown = items.filter((x) => !hidden.has(String(x.key)));
      if (e.shiftKey) {
        if (hidden.has(k)) hidden.delete(k);
        else hidden.add(k);
      } else if (shown.length === 1 && String(shown[0].key) === k) hidden.clear();
      else {
        hidden.clear();
        for (const x of items) if (String(x.key) !== k) hidden.add(String(x.key));
      }
      S.hidden[id] = [...hidden];
      save();
      redraw();
    };
  }
  return (key) => !hidden.has(String(key));
}

/** A legend that only names (no filtering): keys of the marks a chart uses. */
export function keys(host, items) {
  h(
    "div",
    "legend",
    items.map((it) => `<span class="key">${swatch(it.color, it.hollow)}${esc(it.label)}</span>`).join(""),
    host,
  );
}

/** Text width in px at a font size, for laying out chart labels. */
const ctx = document.createElement("canvas").getContext("2d");
export function textWidth(text, size = 12.5, weight = 400) {
  ctx.font = `${weight} ${size}px Allo, system-ui, sans-serif`;
  return ctx.measureText(String(text)).width;
}
