/*
 * The raw table, as before the redesign: one row per bot setup or LLM game part, after its own
 * filters (version, board, part, policy, condition, player type). Click a header to sort, a row to
 * open it round by round; the CSV holds what the filters leave.
 */
import { CURRENT, D, FAMILIES, VERS } from "../data.js";
import { h } from "../dom.js";
import { openSetup } from "../drawer.js";
import { reset, S, save } from "../state.js";
import { esc, f1, sum } from "../stats.js";
import { ARCH, ARCHS, COND, CONDS, POL, POLICIES } from "../traits.js";

const BOARDS = [
  { key: "A", label: "Board A" },
  { key: "B", label: "Board B" },
  { key: "P", label: "Practice" },
];
const SETUPS = [
  { key: 1, label: "Setup 1" },
  { key: 2, label: "Setup 2" },
  { key: 0, label: "Practice" },
];

const pass = (r) =>
  S.v.includes(r.v) &&
  S.b.includes(r.b) &&
  S.st.includes(r.st) &&
  (r.src === "bot" ? S.pol.includes(r.pol) : S.cond.includes(r.cond) && S.arch.includes(r.arch));

/* ── the filters, in the second bar ── */
function chip(it, key, rerender) {
  const on = S[key].includes(it.key);
  const b = h(
    "button",
    `chip${on ? " on" : ""}${it.current ? " current" : ""}`,
    `${esc(it.label)}${it.current ? ' <span class="tag-cur">current</span>' : ""}${it.count !== undefined ? ` <span class="faint micro">${it.count}</span>` : ""}`,
  );
  b.type = "button";
  b.title = "Click: on or off · double-click: only this";
  b.onclick = () => {
    S[key] = on ? S[key].filter((k) => k !== it.key) : [...S[key], it.key];
    S.table.page = 0;
    save();
    rerender();
  };
  b.ondblclick = () => {
    S[key] = [it.key];
    save();
    rerender();
  };
  return b;
}
function chipGroup(host, label, items, key, rerender) {
  const g = h("div", "fgroup", `<span class="label">${esc(label)}</span>`, host);
  for (const it of items) g.appendChild(chip(it, key, rerender));
}
function versionFilter(host, items, rerender) {
  const g = h("div", "fgroup", `<span class="label">Versions</span>`, host);
  const on = items.filter((it) => S.v.includes(it.key));
  const toggle = h(
    "button",
    "chip on",
    `${on.length === 1 ? esc(on[0].label) : `${on.length} of ${items.length}`} ${S.vOpen ? "▴" : "▾"}`,
    g,
  );
  toggle.type = "button";
  toggle.onclick = () => {
    S.vOpen = !S.vOpen;
    save();
    rerender();
  };
  const quick = (label, keys) => {
    const b = h("button", "quiet", label, g);
    b.type = "button";
    b.onclick = () => {
      S.v = keys;
      S.table.page = 0;
      save();
      rerender();
    };
  };
  if (items.some((it) => it.key === CURRENT)) quick("Current only", [CURRENT]);
  quick(
    "All",
    items.map((it) => it.key),
  );
  if (!S.vOpen) return;
  const box = h("div", "vbox", "", host);
  for (const f of FAMILIES) {
    const mine = items.filter((it) => VERS[it.key].family === f);
    if (!mine.length) continue;
    const row = h("div", "vfam", `<span class="label">Rule set ${esc(f)}</span>`, box);
    for (const it of mine.filter((x) => !VERS[x.key].isTry))
      row.appendChild(chip({ ...it, current: it.key === CURRENT }, "v", rerender));
    const tries = mine.filter((x) => VERS[x.key].isTry);
    if (!tries.length) continue;
    const nOn = tries.filter((x) => S.v.includes(x.key)).length;
    const d = h(
      "details",
      "tries",
      `<summary>${tries.length} ${tries.length === 1 ? "try" : "tries"}${nOn ? ` · ${nOn} shown` : ""}</summary>`,
      row,
    );
    d.open = !!S.tOpen[f];
    d.ontoggle = () => {
      S.tOpen[f] = d.open;
      save();
    };
    const chips = h("div", "chips", "", d);
    for (const it of tries) chips.appendChild(chip(it, "v", rerender));
  }
}

export function tableFilters(bar, rerender) {
  const row = h("div", "bar-row", "", bar);
  const src = S.table.src;
  const rows = src === "llm" ? D.llm : D.bots;
  const count = (get) => (k) => rows.filter((r) => get(r) === k).length;
  const vc = count((r) => r.v);
  versionFilter(
    row,
    VERS.filter((v) => vc(v.key)).map((v) => ({
      key: v.key,
      label: v.label,
      count:
        src === "llm"
          ? `${new Set(D.llm.filter((r) => r.v === v.key).map((r) => r.g)).size} games`
          : vc(v.key),
    })),
    rerender,
  );
  chipGroup(
    row,
    "Board",
    BOARDS.filter((b) => count((r) => r.b)(b.key)),
    "b",
    rerender,
  );
  chipGroup(
    row,
    "Part",
    SETUPS.filter((s) => count((r) => r.st)(s.key)),
    "st",
    rerender,
  );
  if (src === "bot")
    chipGroup(
      row,
      "Policy",
      POLICIES.filter((p) => count((r) => r.pol)(p.key)),
      "pol",
      rerender,
    );
  else {
    chipGroup(row, "Condition", CONDS, "cond", rerender);
    chipGroup(
      row,
      "Player type",
      ARCHS.map((a) => ({ ...a, label: a.short ?? a.label })),
      "arch",
      rerender,
    );
  }
  const rs = h("button", "quiet", "Reset filters", row);
  rs.type = "button";
  rs.onclick = () => {
    reset();
    location.reload();
  };
}

/* ── the table ── */
const COLS = {
  bot: [
    ["Version", (r) => VERS[r.v].label],
    ["Policy", (r) => POL[r.pol].label],
    ["Run", (r) => r.run, 1],
    ["Setup", (r) => r.st, 1],
    ["Board", (r) => r.b],
    ["Start %", (r) => r.h0, 1],
    ["Final %", (r) => r.h, 1],
    ["Collapsed", (r) => (r.col ? "yes" : ""), 0],
    ["Lowest %", (r) => Math.min(r.h0, ...r.hr), 1],
    ["Ground­water", (r) => r.bars[0], 1],
    ["Farms", (r) => r.bars[1], 1],
    ["Nature", (r) => r.bars[2], 1],
    ["Dead", (r) => r.dead, 1],
    ["Water board", (r) => r.pts[0], 1],
    ["Water co.", (r) => r.pts[1], 1],
    ["Nature fund", (r) => r.pts[2], 1],
    ["Farm adv.", (r) => r.pts[3], 1],
    ["Total", (r) => r.total, 1],
    ["Untended", (r) => sum(r.dry), 1],
    ["Lost", (r) => sum(r.lost), 1],
  ],
  llm: [
    ["Version", (r) => VERS[r.v].label],
    ["Game", (r) => r.game],
    ["Player type", (r) => ARCH[r.arch]?.label ?? r.arch],
    ["Special seats", (r) => (r.special === "none" ? "" : r.special)],
    ["Part", (r) => (r.st === 0 ? "practice" : `setup ${r.st}`)],
    ["Condition", (r) => COND[r.cond]?.label],
    ["Board", (r) => r.b],
    ["Start %", (r) => r.h0, 1],
    ["Final %", (r) => r.h, 1],
    ["Collapsed", (r) => (r.col ? "yes" : ""), 0],
    ["Dead", (r) => r.dead, 1],
    ["Water board", (r) => r.pts[0], 1],
    ["Water co.", (r) => r.pts[1], 1],
    ["Nature fund", (r) => r.pts[2], 1],
    ["Farm adv.", (r) => r.pts[3], 1],
    ["Total", (r) => r.total, 1],
    ["Adopted", (r) => (r.proposed ? `${r.adopted}/${r.proposed}` : ""), 0],
    ["Passes", (r) => r.passes, 1],
    ["Words", (r) => sum(r.words), 1],
    ["Unclear", (r) => r.unclear, 1],
    ["QB", (r) => r.qb ?? "", 1],
  ],
};

export function tableView(main, rerender) {
  const sec = h("section", "sec", "", main);
  const head = h(
    "header",
    "sec-head",
    `<span class="n">01</span><div><h2>Raw results</h2><p class="sub">One row per setup (bots) or per part of a game (LLM), after the filters. Click a header to sort, a row to open it round by round.</p></div>`,
    sec,
  );
  const actions = h("div", "sec-actions", "", head);
  const body = h("div", "sec-body", "", sec);
  const seg = h("span", "fgroup", "", actions);
  for (const src of ["bot", "llm"]) {
    const b = h(
      "button",
      `seg${S.table.src === src ? " on" : ""}`,
      src === "bot" ? "Bots" : "LLM games",
      seg,
    );
    b.type = "button";
    b.onclick = () => {
      S.table = { src, sort: null, desc: false, page: 0 };
      save();
      rerender();
    };
  }
  const csv = h("button", "quiet", "Download CSV", actions);
  csv.type = "button";
  const cols = COLS[S.table.src];
  let rows = (S.table.src === "bot" ? D.bots : D.llm).filter(pass);
  if (S.table.sort !== null) {
    const get = cols[S.table.sort][1];
    rows = [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return S.table.desc ? -c : c;
    });
  }
  csv.onclick = () => {
    const lines = [
      cols.map((c) => c[0].replace("­", "")).join(","),
      ...rows.map((r) =>
        cols
          .map((c) => {
            const x = c[1](r);
            return typeof x === "number" ? x : `"${String(x).replace(/"/g, '""')}"`;
          })
          .join(","),
      ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = `playtest-${S.table.src}.csv`;
    a.click();
  };
  const PAGE = 100;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  S.table.page = Math.min(S.table.page, pages - 1);
  const wrap = h("div", "tablewrap", "", body);
  const t = h("table", "grid raw", "", wrap);
  t.innerHTML = `<thead><tr>${cols.map((c, i) => `<th class="${c[2] ? "n" : ""}${S.table.sort === i ? " sorted" : ""}" data-i="${i}">${c[0]}${S.table.sort === i ? (S.table.desc ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>`;
  for (const th of t.querySelectorAll("th"))
    th.onclick = () => {
      const i = +th.dataset.i;
      S.table.desc = S.table.sort === i ? !S.table.desc : false;
      S.table.sort = i;
      save();
      rerender();
    };
  const tb = h("tbody", "", "", t);
  for (const r of rows.slice(S.table.page * PAGE, (S.table.page + 1) * PAGE)) {
    const tr = h(
      "tr",
      "",
      cols
        .map((c) => {
          const x = c[1](r);
          return `<td class="${c[2] ? "n" : ""}${x === "yes" ? " fail" : ""}">${typeof x === "number" ? f1(x) : esc(x)}</td>`;
        })
        .join(""),
      tb,
    );
    tr.onclick = () => openSetup(r);
  }
  const pg = h(
    "div",
    "pager",
    `<span class="muted">${rows.length} rows · page ${S.table.page + 1} of ${pages}</span>`,
    body,
  );
  for (const [txt, d] of [
    ["Previous", -1],
    ["Next", 1],
  ]) {
    const b = h("button", "quiet", txt, pg);
    b.type = "button";
    b.disabled = (d < 0 && S.table.page === 0) || (d > 0 && S.table.page >= pages - 1);
    b.onclick = () => {
      S.table.page += d;
      save();
      rerender();
    };
  }
}
