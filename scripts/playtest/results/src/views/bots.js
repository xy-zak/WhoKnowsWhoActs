/*
 * Bots: one version on every chart ("one"), or the versions compared ("across"). Every chart of
 * "one" shows the version picked in the bar; every chart of "across" has one row per version.
 */
import { passCell, table, tiles } from "../charts/figures.js";
import { roundsChart } from "../charts/rounds.js";
import { barRows, dotRows } from "../charts/rows.js";
import { niceMax } from "../charts/svg.js";
import { BOT_VERSIONS, boardText, caringRows, D, GRAD, ODD, ofVersion, onBoard, VERS } from "../data.js";
import { keys, legend, tipRow } from "../dom.js";
import { openSetup, setupTip } from "../drawer.js";
import {
  collapse,
  health,
  layerWorth,
  lowest,
  moves,
  pointsOf,
  roleBalance,
  targets,
  topMove,
  withPol,
} from "../measures.js";
import { sections } from "../section.js";
import { S } from "../state.js";
import { esc, f0, f1, f2, mean, signed } from "../stats.js";
import { BARS, INK, ODD_KINDS, POL, POLICIES, POWERS } from "../traits.js";
import { gradientSections } from "./gradients.js";
import { sharingSection } from "./sharing.js";

const collapseLabel = (line) => `collapse ${line} %`;
const policyOptions = (pols) =>
  pols.filter((p) => p.key !== "idle").map((p) => ({ key: p.key, label: p.label }));

/* ═══ one version ═══ */
export function botsOne(main) {
  const ver = VERS[S.one.bot];
  const all = ofVersion(D.bots, ver.key);
  const rows = onBoard(all, S.board.bot);
  const pols = POLICIES.filter((p) => rows.some((r) => r.pol === p.key));
  const { add, list } = sections(main, "bot-one");

  add({
    id: "glance",
    title: "At a glance",
    sub: `${esc(ver.label)} on ${boardText(S.board.bot)}: the balance targets, and what playing together is worth.`,
    draw: (body) => {
      const gain = health(withPol(rows, "oracle"))?.m - health(withPol(rows, "random"))?.m;
      tiles(body, [
        ...targets(rows, ver, caringRows(ver.key, S.board.bot)).map((t) => ({
          label: t.label,
          value: f0(t.value),
          unit: "%",
          sub: `target ${t.target}${t.what ? ` · ${esc(t.what)}` : ""}`,
          status: t.pass === null ? null : t.pass ? "pass" : "fail",
        })),
        { label: "Playing together", value: f0(gain), unit: "pts", sub: "oracle health minus random health" },
      ]);
    },
  });

  add({
    id: "health",
    title: "System health, round by round",
    sub: "Each dot is one setup after a round; the line is its policy's mean. Point at a round to read every policy; click a dot to open its setup.",
    draw: (body, _c, redraw) => {
      const shown = legend(body, "bot-one-health", pols, redraw);
      roundsChart(body, {
        series: pols.filter((p) => shown(p.key)),
        rows,
        keyOf: (r) => r.pol,
        line: ver.line,
        onDot: openSetup,
        dotTip: setupTip,
      });
    },
  });

  add({
    id: "bars",
    title: "What holds health down",
    sub: "System health is the lowest of the three bars. The mean of each bar at the end of a setup, and the bar that was lowest most often.",
    draw: (body) => {
      keys(body, BARS);
      dotRows(body, {
        rows: pols.map((p) => {
          const rs = withPol(rows, p.key);
          const means = BARS.map((_, i) => mean(rs.map((r) => r.bars[i])));
          const low = lowest(rs);
          const k = low.indexOf(Math.max(...low));
          return {
            label: p.label,
            marks: BARS.map((b, i) => ({ x: means[i], color: b.color, name: b.label })),
            right: rs.length ? `${BARS[k].label.toLowerCase()} lowest ${f0(low[k])} %` : "",
            tip: `<div class="faint">${esc(p.label)} · at the end</div>${BARS.map((b, i) => tipRow(b.color, `${f1(means[i])} %`, b.label, false, `lowest in ${f0(low[i])} %`)).join("")}`,
          };
        }),
        domain: [0, 100],
        unit: " %",
        ref: ver.line,
        refLabel: collapseLabel(ver.line),
        xLabel: "Bar at the end of a setup (%)",
      });
    },
  });

  add({
    id: "boards",
    title: "Board A against board B",
    sub: "Mean final health of each policy on each board: matched boards should play alike. Shows both boards whatever the board filter.",
    draw: (body) => {
      keys(body, [
        { label: "Board A", color: INK, hollow: true },
        { label: "Board B", color: INK },
      ]);
      dotRows(body, {
        rows: POLICIES.filter((p) => all.some((r) => r.pol === p.key)).map((p) => {
          const a = health(withPol(onBoard(all, "A"), p.key))?.m;
          const b = health(withPol(onBoard(all, "B"), p.key))?.m;
          return {
            label: p.label,
            marks: [
              { x: a, color: p.color, hollow: true, name: "Board A" },
              { x: b, color: p.color, name: "Board B" },
            ],
            right: Number.isFinite(a - b) ? `gap ${f1(Math.abs(a - b))}` : "",
          };
        }),
        domain: [0, 100],
        unit: " %",
        ref: ver.line,
        refLabel: collapseLabel(ver.line),
        xLabel: "Mean final health (%)",
      });
    },
  });

  const odd = onBoard(ofVersion(ODD, ver.key), S.board.bot);
  if (odd.length)
    add({
      id: "odd",
      title: "One odd seat out",
      sub: "Three seats play together and one seat, in each role, does not (see Traits). The ink dot is all four playing together on the same weather. At the right: the odd seat that costs the table the most health, or what a selfish seat gains for itself.",
      controls: [
        {
          name: "m",
          options: [
            { key: "h", label: "System health" },
            { key: "pts", label: "Its own points" },
          ],
          def: "h",
        },
      ],
      draw: (body, c) => {
        const kinds = ODD_KINDS.filter((k) => odd.some((r) => r.kind === k.key));
        keys(body, [{ label: "All four together", color: INK }, ...kinds]);
        const together = withPol(rows, "oracle");
        const isH = c.m === "h";
        const oddRows = POWERS.map((pw, i) => {
          const val = (rs) => mean(rs.map((r) => (isH ? r.h : r.pts[i])));
          const base = val(together);
          const ks = kinds.map((k) => {
            const rs = odd.filter((r) => r.kind === k.key && r.p === pw.key);
            return { k, rs, x: rs.length ? val(rs) : Number.NaN };
          });
          const worst = ks.filter((o) => Number.isFinite(o.x)).sort((a, b) => a.x - b.x)[0];
          const selfish = ks.find((o) => o.k.key === "greedy");
          const unit = isH ? " %" : "";
          return {
            label: pw.label,
            marks: [
              { x: base, color: INK, name: "All four together" },
              ...ks.map((o) => ({ x: o.x, color: o.k.color, name: o.k.short })),
            ],
            right: isH
              ? worst && Number.isFinite(base)
                ? `${worst.k.short.toLowerCase()} ${signed(worst.x - base)}`
                : ""
              : selfish && Number.isFinite(selfish.x - base)
                ? `selfish ${signed(selfish.x - base)}`
                : "",
            tip: `<div class="faint">Odd seat: ${esc(pw.label)} · ${isH ? "final health" : `its points per setup`}</div>${tipRow(INK, `${f1(base)}${unit}`, "All four together", false, isH ? `collapse ${f0(collapse(together)?.m)} %` : "")}${ks
              .map((o) =>
                tipRow(
                  o.k.color,
                  `${f1(o.x)}${unit}`,
                  o.k.short,
                  false,
                  `${signed(o.x - base)}${isH ? ` · collapse ${f0(collapse(o.rs)?.m)} %` : ""}`,
                ),
              )
              .join("")}`,
          };
        });
        const xs = oddRows.flatMap((r) => r.marks.map((m) => m.x)).filter(Number.isFinite);
        const top = Math.max(10, ...xs);
        // health: zoomed to where the tables end; the collapse line only when it falls inside
        const low = Math.max(0, Math.min(60, Math.floor((Math.min(...xs) - 5) / 10) * 10));
        const showLine = isH && ver.line >= low;
        dotRows(body, {
          rows: oddRows,
          domain: isH ? [low, 100] : [0, niceMax(top * 1.08)],
          unit: isH ? " %" : "",
          ref: showLine ? ver.line : undefined,
          refLabel: showLine ? collapseLabel(ver.line) : undefined,
          xLabel: isH ? "Mean final health (%)" : "The odd role's points per setup",
        });
      },
    });

  sharingSection(add, { ver, rows, odd });
  gradientSections(add, { ver, rows, grad: onBoard(ofVersion(GRAD, ver.key), S.board.bot) });

  add({
    id: "points",
    title: "Points per role",
    sub: "Mean private points per setup, with the 95 % interval. Shaded: within 25 % of the mean of the four roles (the balance target); at the right, each role's gap from that mean.",
    controls: [{ name: "pol", options: policyOptions(pols), def: "greedy" }],
    draw: (body, c) => {
      const rs = withPol(rows, c.pol);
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
        xLabel: `Points per setup · ${POL[c.pol].label}`,
      });
    },
  });

  add({
    id: "layer",
    title: "What knowing your layer is worth",
    sub: "Points per setup when a role knows its layer (greedy) and when it guesses (blind). The gap is what the layer is worth; at the right, the ratio.",
    draw: (body) => {
      const w = layerWorth(withPol(rows, "greedy"), withPol(rows, "blind"));
      if (!w.some((x) => Number.isFinite(x.ratio))) {
        body.innerHTML = `<p class="empty">Needs greedy and blind runs.</p>`;
        return;
      }
      keys(body, [
        { label: "Greedy: knows its layer", color: INK },
        { label: "Blind: guesses it", color: INK, hollow: true },
      ]);
      dotRows(body, {
        rows: w.map((x) => ({
          label: x.pw.label,
          marks: [
            { x: x.b, color: x.pw.color, hollow: true, name: "Blind" },
            { x: x.a, color: x.pw.color, name: "Greedy" },
          ],
          right: `×${f2(x.ratio)}`,
        })),
        domain: [0, niceMax(Math.max(...w.map((x) => x.a)) * 1.08)],
        xLabel: "Points per setup",
      });
    },
  });

  add({
    id: "moves",
    title: "Each role's moves",
    sub: "Share of a role's rounds spent on its single most played use, and its next two. Limit: 50 % (no dominant move).",
    controls: [{ name: "pol", options: policyOptions(pols), def: "greedy" }],
    draw: (body, c) => {
      const ms = moves(withPol(rows, c.pol));
      barRows(body, {
        rows: POWERS.map((pw, i) => {
          const [a, b, d] = ms[i].list;
          return {
            label: pw.label,
            color: pw.color,
            v: a?.share ?? Number.NaN,
            sub: a
              ? `${a.use}${b ? ` · then ${b.use} ${f0(b.share)} %` : ""}${d ? `, ${d.use} ${f0(d.share)} %` : ""} · ${ms[i].different} uses in all`
              : "",
          };
        }),
        max: 100,
        fmt: f0,
        unit: " %",
        ref: 50,
        refLabel: "limit 50 %",
        right: false,
        xLabel: `Share of rounds (%) · ${POL[c.pol].label}`,
      });
    },
  });
  return list;
}

/* ═══ across versions ═══ */
export function botsAcross(main) {
  const vers = BOT_VERSIONS.filter((v) => S.across.bot.includes(v.key) && (S.tries || !v.isTry));
  const { add, list } = sections(main, "bot-across");
  if (!vers.length) {
    main.innerHTML = `<p class="empty">Pick one or more versions in the bar above.</p>`;
    return [];
  }
  const rowsOf = (v) => onBoard(ofVersion(D.bots, v.key), S.board.bot);
  const vrow = (v, rest) => ({ label: v.label, strong: v.current, ...rest });

  add({
    id: "targets",
    title: "Balance targets",
    sub: `Each version against the balance targets it was set (in brackets), on ${boardText(S.board.bot)}. From rule set 12 the targets changed: greedy should almost always collapse, a table caring a little often, the oracle never.`,
    draw: (body) => {
      const each = vers.map((v) => targets(rowsOf(v), v, caringRows(v.key, S.board.bot)));
      const heads = [];
      for (const ts of each) for (const t of ts) if (!heads.some((x) => x.key === t.key)) heads.push(t);
      table(
        body,
        [
          { label: "Version" },
          ...heads.map((t) => ({ label: t.key === "oracle" ? "Oracle" : t.label, n: true })),
        ],
        vers.map((v, k) => ({
          strong: v.current,
          cells: [
            `${esc(v.label)}${v.current ? ' <span class="tag-cur">current</span>' : ""}`,
            ...heads.map((hd) => {
              const t = each[k].find((x) => x.key === hd.key);
              return t
                ? passCell(`${f0(t.value)} % <span class="faint">(${esc(t.target)})</span>`, t.pass)
                : '<span class="faint">–</span>';
            }),
          ],
        })),
      );
    },
  });

  add({
    id: "health",
    title: "Health by policy",
    sub: "Mean final health of each policy. The red tick is that version's collapse line; at the right, the oracle minus random (what playing together is worth).",
    draw: (body, _c, redraw) => {
      const pols = POLICIES.filter((p) => vers.some((v) => rowsOf(v).some((r) => r.pol === p.key)));
      const shown = legend(body, "bot-across-health", pols, redraw);
      dotRows(body, {
        rows: vers.map((v) => {
          const rs = rowsOf(v);
          const m = (k) => health(withPol(rs, k))?.m;
          return vrow(v, {
            ref: v.line,
            marks: pols
              .filter((p) => shown(p.key))
              .map((p) => ({ x: m(p.key), color: p.color, name: p.label })),
            right: Number.isFinite(m("oracle") - m("random")) ? `${f0(m("oracle") - m("random"))} pts` : "",
          });
        }),
        domain: [0, 100],
        unit: " %",
        xLabel: "Mean final health (%)",
      });
    },
  });

  add({
    id: "collapse",
    title: "Greedy collapse rate",
    sub: "Share of greedy setups that end below their version's collapse line, with the 95 % interval. Shaded: the 40–70 % target.",
    draw: (body) => {
      barRows(body, {
        rows: vers.map((v) =>
          vrow(v, { color: POL.greedy.color, v: collapse(withPol(rowsOf(v), "greedy")) }),
        ),
        max: 100,
        fmt: f0,
        unit: " %",
        band: [40, 70],
        right: false,
        xLabel: "Greedy setups that collapse (%)",
      });
    },
  });

  add({
    id: "balance",
    title: "Role balance",
    sub: "Each role's greedy points against the mean of the four roles. Shaded: the ±25 % target; at the right, the widest gap.",
    draw: (body) => {
      keys(body, POWERS);
      const bals = vers.map((v) => roleBalance(withPol(rowsOf(v), "greedy")));
      const d = Math.max(
        50,
        niceMax(Math.max(0, ...bals.flatMap((b) => b.dev.map(Math.abs).filter(Number.isFinite))) * 1.1),
      );
      dotRows(body, {
        rows: vers.map((v, k) =>
          vrow(v, {
            marks: POWERS.map((pw, i) => ({ x: bals[k].dev[i], color: pw.color, name: pw.label })),
            right: Number.isFinite(bals[k].widest) ? `widest ${f0(bals[k].widest)} %` : "",
          }),
        ),
        domain: [-d, d],
        fmt: (v) => `${signed(v, f0)}`,
        unit: " %",
        band: [-25, 25],
        zero: true,
        connect: false,
        xLabel: "Greedy points against the mean of the four (%)",
      });
    },
  });

  add({
    id: "layer",
    title: "What knowing a layer is worth",
    sub: "Greedy points over blind points, per role: ×1 means the layer is worth nothing. At the right, the mean of the four.",
    draw: (body) => {
      keys(body, POWERS);
      const ws = vers.map((v) => layerWorth(withPol(rowsOf(v), "greedy"), withPol(rowsOf(v), "blind")));
      const all = ws.flatMap((w) => w.map((x) => x.ratio)).filter(Number.isFinite);
      dotRows(body, {
        rows: vers.map((v, k) =>
          vrow(v, {
            marks: ws[k].map((x) => ({ x: x.ratio, color: x.pw.color, name: x.pw.label })),
            right: all.length ? `mean ×${f2(mean(ws[k].map((x) => x.ratio)))}` : "",
          }),
        ),
        domain: [Math.min(1, ...all) - 0.1, Math.max(2, ...all) + 0.1],
        fmt: (v) => `×${f1(v)}`,
        zero: 1,
        xLabel: "Points knowing the layer ÷ points guessing it",
      });
    },
  });

  add({
    id: "moves",
    title: "Most-used move",
    sub: "Each role's share of greedy rounds on its single most played use. Limit: 50 %.",
    draw: (body) => {
      keys(body, POWERS);
      dotRows(body, {
        rows: vers.map((v) => {
          const ms = moves(withPol(rowsOf(v), "greedy"));
          const top = topMove(withPol(rowsOf(v), "greedy"));
          return vrow(v, {
            marks: POWERS.map((pw, i) => ({
              x: ms[i].list[0]?.share,
              color: pw.color,
              name: `${pw.label}: ${ms[i].list[0]?.use ?? "–"}`,
            })),
            right: Number.isFinite(top.share) ? `top ${f0(top.share)} %` : "",
          });
        }),
        domain: [0, 100],
        fmt: f0,
        unit: " %",
        ref: 50,
        refLabel: "limit 50 %",
        connect: false,
        xLabel: "Share of greedy rounds on the top move (%)",
      });
    },
  });
  return list;
}
