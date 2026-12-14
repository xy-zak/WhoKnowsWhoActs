/*
 * Playtest results: the page. Tabs along the top (bots, LLM games, traits, the raw table, the
 * versions); under them a second bar with the tab's sub-tabs and filters on one row and its
 * sections below (the wayfinder); then the sections.
 */
import { BOT_VERSIONS, D, FAMILIES, LLM_VERSIONS } from "./data.js";
import { $, h, hideTip, segmented } from "./dom.js";
import { strip } from "./section.js";
import { S, save } from "./state.js";
import { esc } from "./stats.js";
import { BOARDS } from "./traits.js";
import { botsAcross, botsOne } from "./views/bots.js";
import { llmAcross, llmOne } from "./views/llm.js";
import { tableFilters, tableView } from "./views/table.js";
import { traitsView } from "./views/traits.js";
import { versionsView } from "./views/versions.js";

const TABS = [
  ["bots", "Bots"],
  ["llm", "LLM games"],
  ["traits", "Traits"],
  ["table", "Raw table"],
  ["versions", "Versions"],
];
const SUBS = [
  { key: "one", label: "Individual version" },
  { key: "across", label: "Across versions" },
];

/** The version dropdown: grouped by rule set, newest first, its tries after its kept versions. */
function versionSelect(host, versions, value, onChange) {
  const g = h("span", "fgroup", `<span class="label">Version</span>`, host);
  const s = h("select", "", "", g);
  s.setAttribute("aria-label", "Version");
  for (const f of FAMILIES) {
    const mine = versions.filter((v) => v.family === f);
    for (const [tries, list] of [
      [false, mine.filter((v) => !v.isTry)],
      [true, mine.filter((v) => v.isTry)],
    ]) {
      if (!list.length) continue;
      const og = h("optgroup", "", "", s);
      og.label = `Rule set ${f}${tries ? " · tries" : ""}`;
      for (const v of list) {
        const o = h("option", "", esc(v.current ? `${v.label} (current)` : v.label), og);
        o.value = v.key;
        o.selected = v.key === value;
      }
    }
  }
  s.onchange = () => onChange(Number(s.value));
}

/** The versions to compare: a chip each, newest first; the tries only when asked for. */
function versionChips(host, src, versions) {
  const g = h("span", "fgroup", `<span class="label">Versions</span>`, host);
  const hasTries = versions.some((v) => v.isTry);
  const list = versions.filter((v) => S.tries || !v.isTry);
  for (const v of list) {
    const on = S.across[src].includes(v.key);
    const b = h("button", `chip${on ? " on" : ""}${v.current ? " current" : ""}`, esc(v.label), g);
    b.type = "button";
    b.title = "Click: compare or not · double-click: only this";
    b.onclick = () => {
      S.across[src] = on ? S.across[src].filter((k) => k !== v.key) : [...S.across[src], v.key];
      save();
      rerender();
    };
    b.ondblclick = () => {
      S.across[src] = [v.key];
      save();
      rerender();
    };
  }
  const all = h("button", "quiet", "All", g);
  all.type = "button";
  all.onclick = () => {
    S.across[src] = list.map((v) => v.key);
    save();
    rerender();
  };
  if (hasTries) {
    const t = h("button", "quiet", S.tries ? "Hide tries" : "Show tries", g);
    t.type = "button";
    t.onclick = () => {
      S.tries = !S.tries;
      save();
      rerender();
    };
  }
}

function playBar(bar, src) {
  const row = h("div", "bar-row", "", bar);
  const subs = h("span", "subtabs", "", row);
  for (const s of SUBS) {
    const b = h("button", `seg${S.sub[src] === s.key ? " on" : ""}`, esc(s.label), subs);
    b.type = "button";
    b.onclick = () => {
      S.sub[src] = s.key;
      save();
      render();
      scrollTo(0, 0);
    };
  }
  const versions = src === "bot" ? BOT_VERSIONS : LLM_VERSIONS;
  if (S.sub[src] === "one")
    versionSelect(row, versions, S.one[src], (k) => {
      S.one[src] = k;
      save();
      rerender();
    });
  else versionChips(row, src, versions);
  segmented(row, {
    label: "Board",
    options: BOARDS,
    value: S.board[src],
    onChange: (k) => {
      S.board[src] = k;
      save();
      rerender();
    },
  });
}

export function render() {
  hideTip();
  const tabs = $("tabs");
  tabs.innerHTML = "";
  for (const [k, label] of TABS) {
    const b = h("button", `tab${S.tab === k ? " on" : ""}`, esc(label), tabs);
    b.type = "button";
    b.onclick = () => {
      S.tab = k;
      save();
      render();
      scrollTo(0, 0);
    };
  }
  const bar = $("bar");
  const main = $("main");
  bar.innerHTML = "";
  main.innerHTML = "";
  let list = [];
  if (S.tab === "bots" || S.tab === "llm") {
    const src = S.tab === "bots" ? "bot" : "llm";
    playBar(bar, src);
    const view =
      src === "bot" ? (S.sub.bot === "one" ? botsOne : botsAcross) : S.sub.llm === "one" ? llmOne : llmAcross;
    list = view(main);
  } else if (S.tab === "table") {
    tableFilters(bar, rerender);
    tableView(main, rerender);
  } else list = (S.tab === "traits" ? traitsView : versionsView)(main);
  strip(bar, list);
  document.documentElement.style.setProperty("--bar-h", `${bar.offsetHeight}px`);
}

/** Render again, keeping the page where it is. */
export function rerender() {
  const y = scrollY;
  render();
  scrollTo(0, y);
}

$("built").textContent =
  `built ${D.built} · ${D.scope === "latest" ? `latest only (${D.versions[0].label}) · ` : ""}${D.bots.length} bot setups · ${D.games.length} LLM games`;
if (D.scope === "latest") document.title = "Latest playtest results";
let lastW = innerWidth;
let rt;
addEventListener("resize", () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (Math.abs(innerWidth - lastW) < 8) return;
    lastW = innerWidth;
    rerender();
  }, 200);
});
render();
