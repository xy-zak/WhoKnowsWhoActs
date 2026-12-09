/*
 * Versions: one section per rule set, newest first. Each version is one line (what changed, the
 * four balance targets, what was run); its full notes and layer values open on request, and the
 * rule set's discarded tries are folded under it.
 */
import { table } from "../charts/figures.js";
import { caringRows, D, FAMILIES, VERS } from "../data.js";
import { h } from "../dom.js";
import { targets } from "../measures.js";
import { sections } from "../section.js";
import { S, save } from "../state.js";
import { esc, f0, f1, f2 } from "../stats.js";
import { POLICIES, POWERS } from "../traits.js";

function versionRow(host, v) {
  const bots = D.bots.filter((r) => r.v === v.key);
  const games = new Set(D.llm.filter((r) => r.v === v.key).map((r) => r.g)).size;
  const pols = POLICIES.filter((p) => bots.some((r) => r.pol === p.key));
  const runs = pols.length ? bots.filter((r) => r.pol === pols[0].key).length / 2 : 0;
  const marks = bots.length
    ? targets(bots, v, caringRows(v.key, "both"))
        .map(
          (t) =>
            `<span class="mark ${t.pass ? "pass" : "fail"}" title="target ${esc(t.target)}">${esc(t.label)} ${f0(t.value)} %</span>`,
        )
        .join("")
    : "";
  const row = h(
    "div",
    `vrow${v.current ? " current" : ""}`,
    `<div class="vname"><span>${esc(v.label)}</span>${v.current ? '<span class="tag-cur">current</span>' : ""}<span class="date">${esc(v.date)}</span></div>
     <div><div class="vshort">${esc(v.short ?? "")}</div>${marks ? `<div class="vmarks">${marks}</div>` : ""}</div>
     <div class="vmeta">${runs ? `${runs} runs × ${pols.length} policies` : "no bot runs"}${games ? `<br>${games} LLM games` : ""}<br><button class="quiet" type="button">Notes</button></div>`,
    host,
  );
  const notes = h("div", "vnotes", "", row);
  notes.hidden = true;
  notes.innerHTML = `<p>${esc(v.notes)}</p>`;
  const lv = D.layerValue[v.id]?.all;
  if (lv)
    table(
      notes,
      [
        { label: "Layer value" },
        { label: "Knows it", n: true },
        { label: "Guesses it", n: true },
        { label: "Ratio", n: true },
      ],
      POWERS.map((pw) => ({
        cells: [esc(pw.label), f1(lv[pw.key]?.greedy), f1(lv[pw.key]?.blind), `×${f2(lv[pw.key]?.ratio)}`],
      })),
    );
  const btn = row.querySelector("button");
  btn.onclick = () => {
    notes.hidden = !notes.hidden;
    btn.textContent = notes.hidden ? "Notes" : "Hide notes";
  };
}

export function versionsView(main) {
  const { add, list } = sections(main, "versions");
  for (const f of FAMILIES) {
    const mine = VERS.filter((v) => v.family === f).reverse();
    const kept = mine.filter((v) => !v.isTry);
    const tries = mine.filter((v) => v.isTry);
    const dates = [...new Set(mine.map((v) => v.date))].sort();
    add({
      id: f,
      title: `Rule set ${f}`,
      sub: `${dates[0]}${dates.length > 1 ? ` to ${dates[dates.length - 1]}` : ""} · ${kept.length} kept${tries.length ? `, ${tries.length} ${tries.length === 1 ? "try" : "tries"}` : ""}${mine.some((v) => v.current) ? " · in force" : ""}`,
      draw: (body) => {
        for (const v of kept) versionRow(body, v);
        if (!tries.length) return;
        const d = h(
          "details",
          "tries-box",
          `<summary>${tries.length} ${tries.length === 1 ? "try" : "tries"}, not kept</summary>`,
          body,
        );
        d.open = !!S.tOpen[`v-${f}`];
        d.ontoggle = () => {
          S.tOpen[`v-${f}`] = d.open;
          save();
        };
        for (const v of tries) versionRow(d, v);
      },
    });
  }
  return list;
}
