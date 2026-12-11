/*
 * LLM games: one version on every chart ("one"), or the versions compared ("across"). Only the two
 * setups of a game count here (its practice rounds are in the raw table). The conditions are marked
 * filled (aligned) and hollow (separated) in every chart.
 */
import { barCell, table, tiles } from "../charts/figures.js";
import { roundsChart } from "../charts/rounds.js";
import { barRows, dotRows } from "../charts/rows.js";
import { niceMax } from "../charts/svg.js";
import { boardText, D, LLM_PLAY, LLM_VERSIONS, ofVersion, onBoard, VERS } from "../data.js";
import { h, keys, legend } from "../dom.js";
import { openSetup, setupTip } from "../drawer.js";
import {
  collapse,
  health,
  layerWorth,
  pointsOf,
  roleBalance,
  TALK_COLS,
  talk,
  withCond,
} from "../measures.js";
import { sections } from "../section.js";
import { S } from "../state.js";
import { esc, f0, f2, signed, sum } from "../stats.js";
import { ARCH, ARCHS, COND, CONDS, INK, POWERS } from "../traits.js";

const condLegend = (host) =>
  keys(
    host,
    CONDS.map((c) => ({ label: c.label, color: INK, hollow: c.hollow })),
  );
const condMarks = (rs) =>
  CONDS.map((c) => ({ x: health(withCond(rs, c.key))?.m, color: INK, hollow: c.hollow, name: c.label }));
const gapText = (rs) => {
  const a = health(withCond(rs, "aligned"))?.m;
  const s = health(withCond(rs, "separated"))?.m;
  return Number.isFinite(a - s) ? `gap ${signed(a - s)}` : "";
};

/** The talk measures as table rows, each value with a bar scaled to its column. */
function talkTable(host, groups) {
  const ts = groups.map((g) => talk(g.rows));
  const maxOf = (c) => c.max ?? Math.max(0, ...ts.map((t) => t[c.key]).filter(Number.isFinite));
  table(
    host,
    [{ label: "" }, { label: "Setups", n: true }, ...TALK_COLS.map((c) => ({ label: c.label, n: true }))],
    groups.map((g, i) => ({
      strong: g.strong,
      cells: [
        esc(g.label),
        String(g.rows.length),
        ...TALK_COLS.map((c) =>
          barCell(
            `${c.fmt(ts[i][c.key])}${Number.isFinite(ts[i][c.key]) ? c.unit : ""}`,
            ts[i][c.key],
            maxOf(c),
          ),
        ),
      ],
    })),
  );
}

/* ═══ one version ═══ */
export function llmOne(main) {
  const ver = VERS[S.one.llm];
  if (!ver) {
    main.innerHTML = `<p class="empty">No LLM games yet.</p>`;
    return [];
  }
  const rows = onBoard(ofVersion(LLM_PLAY, ver.key), S.board.llm);
  const gameIds = [...new Set(rows.map((r) => r.g))];
  const archs = ARCHS.filter((a) => rows.some((r) => r.arch === a.key));
  const { add, list } = sections(main, "llm-one");

  add({
    id: "glance",
    title: "At a glance",
    sub: `${esc(ver.label)} on ${boardText(S.board.llm)}: how the games went in each condition. Players: ${esc(
      [...new Set(gameIds.map((g) => `${D.games[g].model} at ${D.games[g].effort} effort`))].join(", "),
    )}.`,
    draw: (body) => {
      const cost = sum(gameIds.map((g) => D.games[g].costUsd ?? 0));
      const by = (k) => withCond(rows, k);
      const a = health(by("aligned"))?.m;
      const s = health(by("separated"))?.m;
      const t = talk(rows);
      tiles(body, [
        { label: "Games", value: String(gameIds.length), sub: `${rows.length} setups · $${f2(cost)}` },
        {
          label: "Aligned health",
          value: f0(a),
          unit: "%",
          sub: `mean final health · collapse ${f0(collapse(by("aligned"))?.m)} %`,
        },
        {
          label: "Separated health",
          value: f0(s),
          unit: "%",
          sub: `mean final health · collapse ${f0(collapse(by("separated"))?.m)} %`,
        },
        {
          label: "Holding your own layer",
          value: signed(a - s, f0),
          unit: "pts",
          sub: "aligned minus separated health",
        },
        {
          label: "Proposals adopted",
          value: f0(t.adopted),
          unit: "%",
          sub: `of ${t.proposed} proposals made`,
        },
      ]);
    },
  });

  add({
    id: "health",
    title: "System health, round by round",
    sub: "Each dot is one setup after a round (filled aligned, hollow separated); the line is the mean. All player types pooled (each plays both conditions equally often), or one type alone. Point at a round to read both; click a dot to open its setup.",
    controls: [
      {
        name: "arch",
        options: [{ key: "all", label: "All types" }, ...archs.map((a) => ({ key: a.key, label: a.label }))],
        def: "all",
      },
    ],
    draw: (body, c, redraw) => {
      const rs = c.arch === "all" ? rows : rows.filter((r) => r.arch === c.arch);
      const conds = CONDS.filter((k) => rs.some((r) => r.cond === k.key));
      const shown = legend(body, "llm-one-health", conds, redraw);
      roundsChart(body, {
        series: conds.filter((k) => shown(k.key)),
        rows: rs,
        keyOf: (r) => r.cond,
        line: ver.line,
        onDot: openSetup,
        dotTip: setupTip,
      });
    },
  });

  add({
    id: "types",
    title: "Aligned against separated, by player type",
    sub: "Mean final health in each condition, per player type. At the right, aligned minus separated: what holding your own layer is worth to that table.",
    draw: (body) => {
      condLegend(body);
      dotRows(body, {
        rows: [
          { label: "All games", strong: true, marks: condMarks(rows), right: gapText(rows) },
          ...archs.map((a) => {
            const rs = rows.filter((r) => r.arch === a.key);
            return { label: a.label, marks: condMarks(rs), right: gapText(rs) };
          }),
        ],
        domain: [0, 100],
        unit: " %",
        ref: ver.line,
        refLabel: `collapse ${ver.line} %`,
        xLabel: "Mean final health (%)",
      });
    },
  });

  add({
    id: "points",
    title: "Points per role",
    sub: "Mean private points per setup, with the 95 % interval. Shaded: within 25 % of the mean of the four roles; at the right, each role's gap from that mean.",
    controls: [
      {
        name: "cond",
        options: [{ key: "both", label: "Both" }, ...CONDS.map((c) => ({ key: c.key, label: c.label }))],
        def: "both",
      },
    ],
    draw: (body, c) => {
      const rs = withCond(rows, c.cond);
      const bal = roleBalance(rs);
      const ps = pointsOf(rs);
      barRows(body, {
        rows: POWERS.map((pw, i) => ({
          label: pw.label,
          color: pw.color,
          v: ps[i],
          right: `${signed(bal.dev[i], f0)} %`,
        })),
        max: niceMax(Math.max(bal.m * 1.25, ...ps.map((p) => p?.hi ?? 0)) * 1.1),
        band: [bal.m * 0.75, bal.m * 1.25],
        mid: bal.m,
        xLabel: `Points per setup · ${c.cond === "both" ? "both conditions" : COND[c.cond].label.toLowerCase()}`,
      });
    },
  });

  add({
    id: "layer",
    title: "What holding your layer is worth",
    sub: "Points per setup when a role holds its own layer (aligned) and when another seat holds it (separated). At the right, the ratio.",
    draw: (body) => {
      const w = layerWorth(withCond(rows, "aligned"), withCond(rows, "separated"));
      keys(body, [
        { label: "Aligned: holds its own layer", color: INK },
        { label: "Separated: another seat holds it", color: INK, hollow: true },
      ]);
      dotRows(body, {
        rows: w.map((x) => ({
          label: x.pw.label,
          marks: [
            { x: x.b, color: x.pw.color, hollow: true, name: "Separated" },
            { x: x.a, color: x.pw.color, name: "Aligned" },
          ],
          right: `×${f2(x.ratio)}`,
        })),
        domain: [0, niceMax(Math.max(1, ...w.flatMap((x) => [x.a, x.b]).filter(Number.isFinite)) * 1.08)],
        xLabel: "Points per setup",
      });
    },
  });

  add({
    id: "talk",
    title: "Talk and proposals",
    sub: "How each player type plays the table: words said, proposals taken up, passes, moves the seat was unsure of, and the judge's quarterbacking score (0 none, 3 severe).",
    draw: (body) => {
      talkTable(body, [
        { label: "All games", strong: true, rows },
        ...archs.map((a) => ({ label: a.label, rows: rows.filter((r) => r.arch === a.key) })),
      ]);
    },
  });

  add({
    id: "games",
    title: "The games",
    sub: "Each game with its judge's summary. Open a setup to see it round by round.",
    draw: (body) => {
      const box = h("div", "games", "", body);
      for (const gi of gameIds) {
        const g = D.games[gi];
        const parts = rows.filter((r) => r.g === gi);
        const d = h(
          "details",
          "",
          `<summary><b>${esc(g.id)}</b> <span class="faint">${esc(ARCH[g.arch]?.label ?? g.arch)} · ${esc(g.batch)}</span> · ${parts.map((r) => `${esc(COND[r.cond]?.label)} ${f0(r.h)} %${r.col ? " ✕" : ""}`).join(" · ")}${g.judge ? ` · quarterbacking ${esc(g.judge.qb)}` : ""}</summary>
          <div class="gbody">${g.judge ? `<p>${esc(g.judge.summary)}</p><p class="muted"><b>Forecast:</b> ${esc(g.judge.forecast)}</p><p class="muted"><b>Proposals:</b> ${esc(g.judge.proposals)}</p>${g.judge.confusions.length ? `<p class="muted"><b>Confusions:</b> ${g.judge.confusions.map((c) => `${esc(c.role)} (${esc(c.round)}): ${esc(c.what)}`).join("; ")}</p>` : ""}` : `<p class="faint">No judge for this game.</p>`}
          <p>${parts.map((r) => `<button class="quiet" type="button" data-r="${D.llm.indexOf(r)}">Open ${esc(COND[r.cond]?.label)} setup</button>`).join(" ")}</p></div>`,
          box,
        );
        for (const b of d.querySelectorAll("button[data-r]"))
          b.onclick = () => openSetup(D.llm[+b.dataset.r]);
      }
    },
  });
  return list;
}

/* ═══ across versions ═══ */
export function llmAcross(main) {
  const vers = LLM_VERSIONS.filter((v) => S.across.llm.includes(v.key));
  if (!vers.length) {
    main.innerHTML = `<p class="empty">Pick one or more versions in the bar above.</p>`;
    return [];
  }
  const rowsOf = (v) => onBoard(ofVersion(LLM_PLAY, v.key), S.board.llm);
  const { add, list } = sections(main, "llm-across");

  add({
    id: "health",
    title: "Health by condition",
    sub: "Mean final health in each condition. The red tick is that version's collapse line; at the right, aligned minus separated.",
    draw: (body) => {
      condLegend(body);
      dotRows(body, {
        rows: vers.map((v) => ({
          label: v.label,
          strong: v.current,
          ref: v.line,
          marks: condMarks(rowsOf(v)),
          right: gapText(rowsOf(v)),
        })),
        domain: [0, 100],
        unit: " %",
        xLabel: "Mean final health (%)",
      });
    },
  });

  add({
    id: "balance",
    title: "Role balance",
    sub: "Each role's points against the mean of the four roles, both conditions. Shaded: the ±25 % target; at the right, the widest gap.",
    draw: (body) => {
      keys(body, POWERS);
      const bals = vers.map((v) => roleBalance(rowsOf(v)));
      const d = Math.max(
        50,
        niceMax(Math.max(0, ...bals.flatMap((b) => b.dev.map(Math.abs).filter(Number.isFinite))) * 1.1),
      );
      dotRows(body, {
        rows: vers.map((v, k) => ({
          label: v.label,
          strong: v.current,
          marks: POWERS.map((pw, i) => ({ x: bals[k].dev[i], color: pw.color, name: pw.label })),
          right: Number.isFinite(bals[k].widest) ? `widest ${f0(bals[k].widest)} %` : "",
        })),
        domain: [-d, d],
        fmt: (v) => signed(v, f0),
        unit: " %",
        band: [-25, 25],
        zero: true,
        connect: false,
        xLabel: "Points against the mean of the four (%)",
      });
    },
  });

  add({
    id: "talk",
    title: "Talk and proposals",
    sub: "Words said, proposals taken up, passes, moves the seat was unsure of, and the judge's quarterbacking score, per version.",
    draw: (body) => {
      talkTable(
        body,
        vers.map((v) => ({ label: v.label, strong: v.current, rows: rowsOf(v) })),
      );
    },
  });
  return list;
}
