/*
 * Page sections, as the facilitator's setup steps: a number, a title with a subtitle under it, the
 * section's own switches at the right, a hairline above. The second bar's strip lists them (the
 * wayfinder): click to go there; the one in view is set in ink.
 */
import { h, segmented } from "./dom.js";
import { S, save } from "./state.js";
import { esc } from "./stats.js";

/**
 * Start a page of sections in `host`, their switches kept under `scope`. `add` takes
 * { id, title, sub, controls: [{ name, label?, options: [{ key, label }], def }], draw(body, ctl) }:
 * a switch redraws only its own section's body, so the page stays where it is.
 */
export function sections(host, scope) {
  const list = [];
  const add = ({ id, title, sub, controls = [], draw }) => {
    const n = String(list.length + 1).padStart(2, "0");
    const sec = h("section", "sec", "", host);
    sec.id = `s-${scope}-${id}`;
    const head = h(
      "header",
      "sec-head",
      `<span class="n">${n}</span><div><h2>${esc(title)}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}</div>`,
      sec,
    );
    const actions = h("div", "sec-actions", "", head);
    const body = h("div", "sec-body", "", sec);
    const key = `${scope}.${id}`;
    if (!S.ctl[key]) S.ctl[key] = {};
    const ctl = S.ctl[key];
    const draw1 = () => {
      // hold the height while redrawing, so the page does not jump
      if (body.offsetHeight) body.style.minHeight = `${body.offsetHeight}px`;
      actions.innerHTML = "";
      for (const c of controls) {
        if (!c || c.options.length < 2) continue;
        if (!c.options.some((o) => String(o.key) === String(ctl[c.name])))
          ctl[c.name] = c.def ?? c.options[0].key;
        segmented(actions, {
          label: c.label,
          options: c.options,
          value: ctl[c.name],
          onChange: (k) => {
            ctl[c.name] = k;
            save();
            draw1();
          },
        });
      }
      body.innerHTML = "";
      draw(body, ctl, draw1);
      body.style.minHeight = "";
    };
    draw1();
    list.push({ n, title, el: sec });
  };
  return { add, list };
}

/** The strip of sections in the second bar. */
export function strip(host, list) {
  if (list.length < 2) return;
  const s = h("nav", "wayfinder-strip", "", host);
  s.setAttribute("aria-label", "Sections");
  for (const it of list) {
    const b = h("button", "", `<span class="n">${it.n}</span>${esc(it.title)}`, s);
    b.type = "button";
    b.title = it.title;
    b.onclick = () => it.el.scrollIntoView({ behavior: "smooth", block: "start" });
    it.btn = b;
  }
  spy(list);
}

/** Mark the section in view: the last one whose top has passed under the bars. */
let current = [];
function spy(list) {
  current = list;
  mark();
}
function mark() {
  if (!current.length) return;
  const edge = (document.getElementById("bar")?.getBoundingClientRect().bottom ?? 0) + 24;
  let on = current[0];
  for (const it of current) if (it.el.getBoundingClientRect().top <= edge) on = it;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) on = current[current.length - 1];
  for (const it of current) it.btn?.classList.toggle("current", it === on);
}
addEventListener("scroll", mark, { passive: true });
