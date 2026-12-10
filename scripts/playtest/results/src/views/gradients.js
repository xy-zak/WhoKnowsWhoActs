/*
 * Bots, one version: the gradients from cooperative to selfish (bots.ts --policy grad). How many
 * selfish seats a table survives, whether their losses add up or compound, and how much concern for
 * system health every seat needs, choosing alone or planning together. Zero selfish seats is the oracle's table, four is greedy's.
 */
import { roundsChart } from "../charts/rounds.js";
import { dotRows } from "../charts/rows.js";
import { stepChart } from "../charts/steps.js";
import { keys, legend } from "../dom.js";
import { collapse, withPol } from "../measures.js";
import { esc, f0, f1, mean, quant, signed } from "../stats.js";
import { GRADIENT, INK, POW, POWERS } from "../traits.js";

const SELFISH = GRADIENT.sel.color;
const TEAM = GRADIENT.team.color;
const PS = POWERS.map((p) => p.key);
/** A seat's points in a setup as the rules count them: a setup that collapses scores nothing for anyone. */
const kept = (r, i) => (r.col ? 0 : r.pts[i]);
const names = (ps) => ps.map((p) => POW[p].label).join(" + ");
const band = (rs, val) => {
  const vs = rs.map(val);
  return { y: mean(vs), lo: quant(vs, 0.25), hi: quant(vs, 0.75), n: vs.length };
};
/** One hue from light to dark over the weights: little care light, much care dark (sequential, by w). */
function ramp(from, to, n) {
  const c = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const [a, b] = [c(from), c(to)];
  return Array.from({ length: n }, (_, k) => {
    const t = n > 1 ? k / (n - 1) : 1;
    return `#${a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  });
}
/** Mean health at the start and after each round, over these setups. */
const byRound = (rs) => {
  const n = Math.max(0, ...rs.map((r) => r.hr.length));
  return Array.from({ length: n + 1 }, (_, i) =>
    mean(rs.map((r) => (i === 0 ? r.h0 : r.hr[i - 1])).filter(Number.isFinite)),
  );
};
const zoomed = (xs) => Math.max(0, Math.min(60, Math.floor((Math.min(...xs) - 5) / 10) * 10));

/** The tables of the selfish-seat gradient: 0 (the oracle) to 4 (greedy) selfish seats. */
function selfishTables(rows, grad) {
  const tables = [{ sel: [], rows: withPol(rows, "oracle") }];
  const bySet = new Map();
  for (const r of grad)
    if (r.sel) {
      const k = r.sel.join("");
      if (!bySet.has(k)) bySet.set(k, { sel: r.sel, rows: [] });
      bySet.get(k).rows.push(r);
    }
  tables.push(...[...bySet.values()].sort((a, b) => a.sel.length - b.sel.length));
  tables.push({ sel: PS, rows: withPol(rows, "greedy") });
  const live = tables.filter((t) => t.rows.length);
  for (const t of live) t.h = mean(t.rows.map((r) => r.h));
  // what the single-seat losses predict for a set of seats if they only added up
  const base = live.find((t) => !t.sel.length)?.h;
  const loss = Object.fromEntries(
    PS.map((p) => [p, base - live.find((t) => t.sel.length === 1 && t.sel[0] === p)?.h]),
  );
  for (const t of live) t.pred = Math.max(0, base - t.sel.reduce((s, p) => s + loss[p], 0));
  return live;
}

export function gradientSections(add, { ver, rows, grad }) {
  const tables = selfishTables(rows, grad);
  const hasSel = tables.some((t) => t.sel.length > 0 && t.sel.length < 4);
  const pro = grad.filter((r) => Number.isFinite(r.w) && !r.team);
  const team = grad.filter((r) => Number.isFinite(r.w) && r.team);

  if (hasSel)
    add({
      id: "selfish",
      title: "From cooperative to selfish",
      sub: "Tables with 0 to 4 selfish seats, the others planning for system health (0 is the oracle, 4 is greedy). Each violet dot is one table, one set of selfish seats; the line is the mean of their setups and the band the middle half. Dashed: what the single-seat losses predict if they only added up. “Points kept” counts a setup that collapses as nothing for anyone.",
      controls: [
        {
          name: "m",
          options: [
            { key: "h", label: "System health" },
            { key: "pts", label: "Points kept" },
          ],
          def: "h",
        },
      ],
      draw: (body, c) => {
        const steps = [0, 1, 2, 3, 4].map((k) => tables.filter((t) => t.sel.length === k));
        const all = steps.map((ts) => ts.flatMap((t) => t.rows));
        const xs = steps.map((_, k) => ({
          label: String(k),
          sub: all[k].length ? `${f0(collapse(all[k])?.m)} %` : "",
        }));
        const xLabel = "Selfish seats at the table · under each: setups that collapse";
        if (c.m === "h") {
          keys(body, [
            { label: "Mean of the tables", color: INK },
            { label: "If the losses only added up", color: INK, hollow: true },
            { label: "One table", color: SELFISH },
          ]);
          stepChart(body, {
            xs,
            series: [
              {
                key: "pred",
                label: "Adding up",
                color: "#858585",
                dash: "5 4",
                pts: steps.map((ts) => (ts.length ? { y: mean(ts.map((t) => t.pred)) } : null)),
              },
              {
                key: "m",
                label: "Mean",
                color: INK,
                band: true,
                pts: all.map((rs) => (rs.length ? band(rs, (r) => r.h) : null)),
              },
            ],
            dots: steps.flatMap((ts, k) =>
              k === 0 || k === 4
                ? []
                : ts.map((t) => ({
                    x: k,
                    y: t.h,
                    color: SELFISH,
                    tip: `<b>Selfish: ${esc(names(t.sel))}</b><br>Final health <b>${f1(t.h)} %</b> · collapse ${f0(collapse(t.rows)?.m)} %<br><span class="faint">if the losses added up: ${f1(t.pred)} %</span>`,
                  })),
            ),
            line: ver.line,
            unit: " %",
            xLabel,
            yLabel: "Mean final health (%)",
          });
          return;
        }
        // points kept by a selfish seat and by a cooperative seat, at each step
        const seatMean = (k, selfish) => {
          const vs = steps[k].flatMap((t) =>
            t.rows.flatMap((r) =>
              PS.map((p, i) => (t.sel.includes(p) === selfish ? kept(r, i) : null)).filter((v) => v !== null),
            ),
          );
          return vs.length ? { y: mean(vs), n: vs.length } : null;
        };
        keys(body, [
          { label: "A selfish seat", color: SELFISH },
          { label: "A cooperative seat", color: INK },
        ]);
        const series = [
          { key: "self", label: "Selfish seat", color: SELFISH, pts: steps.map((_, k) => seatMean(k, true)) },
          {
            key: "coop",
            label: "Cooperative seat",
            color: INK,
            pts: steps.map((_, k) => seatMean(k, false)),
          },
        ];
        const top = Math.max(10, ...series.flatMap((s) => s.pts.map((p) => p?.y ?? 0)));
        stepChart(body, {
          xs,
          series,
          domain: [0, Math.ceil((top * 1.15) / 10) * 10],
          fmt: f0,
          xLabel,
          yLabel: "Points kept per setup",
        });
      },
    });

  if (hasSel)
    add({
      id: "pairs",
      title: "Do the losses add up?",
      sub: "Each table with two or three selfish seats: its mean final health (filled) against what the single-seat losses predict if they only added up (hollow). At the right, the difference: below zero, the damage compounds; above, the cooperators absorb it.",
      controls: [
        {
          name: "n",
          options: [
            { key: 2, label: "Two selfish seats" },
            { key: 3, label: "One cooperator left" },
          ],
          def: 2,
        },
      ],
      draw: (body, c) => {
        const n = Number(c.n);
        const ts = tables.filter((t) => t.sel.length === n).sort((a, b) => b.h - a.h);
        keys(body, [
          { label: "Measured", color: SELFISH },
          { label: "If the losses only added up", color: SELFISH, hollow: true },
        ]);
        const xs = ts.flatMap((t) => [t.h, t.pred]).filter(Number.isFinite);
        const low = zoomed(xs);
        const showLine = ver.line >= low;
        dotRows(body, {
          rows: ts.map((t) => {
            const coop = PS.find((p) => !t.sel.includes(p));
            return {
              label: n === 3 ? `${POW[coop].label} alone cooperates` : names(t.sel),
              marks: [
                { x: t.pred, color: SELFISH, hollow: true, name: "If the losses added up" },
                { x: t.h, color: SELFISH, name: "Measured" },
              ],
              right: signed(t.h - t.pred),
              tip: `<div class="faint">Selfish: ${esc(names(t.sel))}</div><div>Final health <b>${f1(t.h)} %</b> · collapse ${f0(collapse(t.rows)?.m)} %</div><div class="faint">if the losses added up: ${f1(t.pred)} % (${signed(t.h - t.pred)})</div>`,
            };
          }),
          domain: [low, 100],
          unit: " %",
          ref: showLine ? ver.line : undefined,
          refLabel: showLine ? `collapse ${ver.line} %` : undefined,
          xLabel: "Mean final health (%)",
        });
      },
    });

  if (pro.length || team.length)
    add({
      id: "pro",
      title: "How much should a seat care?",
      sub: "Every seat wants its own points plus w × system health (see Traits): at w = 1 it gives up a point for 1 % of health; w = 0 is greedy. Ink: each seat chooses alone. Teal: the same seats, but one planner chooses for all four (the team), so a seat's concern for health counts for the whole table. Lines are the mean final health, bands the middle half of the setups, dashed the oracle; pointing at a w shows how many setups collapse. “Points kept”: each role's points per setup, a setup that collapses scoring nothing.",
      controls: [
        {
          name: "m",
          options: [
            { key: "h", label: "System health" },
            ...(pro.length ? [{ key: "pts", label: "Points kept · alone" }] : []),
            ...(team.length ? [{ key: "tpts", label: "Points kept · together" }] : []),
          ],
          def: "h",
        },
      ],
      draw: (body, c) => {
        const ws = [...new Set([...pro, ...team].map((r) => r.w))].sort((a, b) => a - b);
        const greedy = withPol(rows, "greedy");
        const stepsOf = (rs) => [
          ...(greedy.length ? [{ w: 0, rows: greedy }] : []),
          ...ws.map((w) => ({ w, rows: rs.filter((r) => r.w === w) })),
        ];
        const alone = stepsOf(pro);
        const together = stepsOf(team);
        const both = pro.length > 0 && team.length > 0;
        const only = pro.length ? alone : together;
        const xs = only.map((s) => ({
          label: String(s.w),
          sub: both ? "" : s.rows.length ? `${f0(collapse(s.rows)?.m)} %` : "",
        }));
        const xLabel = both
          ? "Weight on system health, w"
          : "Weight on system health, w · under each: setups that collapse";
        const healthPts = (steps) =>
          steps.map((s) =>
            s.rows.length
              ? { ...band(s.rows, (r) => r.h), note: `collapse ${f0(collapse(s.rows)?.m)} %` }
              : null,
          );
        if (c.m === "h") {
          const oracle = mean(withPol(rows, "oracle").map((r) => r.h));
          keys(body, [
            ...(pro.length ? [{ label: "Each seat alone", color: INK }] : []),
            ...(team.length ? [{ label: "Planning together", color: TEAM }] : []),
          ]);
          stepChart(body, {
            xs,
            series: [
              ...(pro.length
                ? [{ key: "alone", label: "Alone", color: INK, band: true, pts: healthPts(alone) }]
                : []),
              ...(team.length
                ? [{ key: "team", label: "Together", color: TEAM, band: true, pts: healthPts(together) }]
                : []),
            ],
            refs: Number.isFinite(oracle) ? [{ y: oracle, label: `oracle ${f1(oracle)} %` }] : [],
            line: ver.line,
            unit: " %",
            xLabel,
            yLabel: "Mean final health (%)",
          });
          return;
        }
        const steps = c.m === "tpts" ? together : alone;
        keys(body, POWERS);
        const series = POWERS.map((pw, i) => ({
          key: pw.key,
          label: pw.label,
          color: pw.color,
          pts: steps.map((s) =>
            s.rows.length ? { y: mean(s.rows.map((r) => kept(r, i))), n: s.rows.length } : null,
          ),
        }));
        const top = Math.max(10, ...series.flatMap((s) => s.pts.map((p) => p?.y ?? 0)));
        stepChart(body, {
          xs,
          series,
          domain: [0, Math.ceil((top * 1.15) / 10) * 10],
          fmt: f0,
          xLabel,
          yLabel: "Points kept per setup",
        });
      },
    });

  if (pro.length || team.length)
    add({
      id: "proRounds",
      title: "Round by round, by weight on health",
      sub: "The same tables as above, followed through the six rounds: each line is the mean system health of one weight w, light for little care (w = 0 is greedy) and dark for much, labelled at its end; dashed, the oracle. Click a key to show only that line, shift-click to hide or show one. Point at a round to read every line.",
      controls: [
        {
          name: "t",
          options: [
            ...(team.length ? [{ key: "team", label: "Planning together" }] : []),
            ...(pro.length ? [{ key: "pro", label: "Each seat alone" }] : []),
          ],
          def: team.length ? "team" : "pro",
        },
      ],
      draw: (body, c, redraw) => {
        const src = c.t === "pro" ? pro : team;
        const ws = [...new Set(src.map((r) => r.w))].sort((a, b) => a - b);
        const greedy = withPol(rows, "greedy");
        const steps = [
          ...(greedy.length ? [{ w: 0, rows: greedy }] : []),
          ...ws.map((w) => ({ w, rows: src.filter((r) => r.w === w) })),
        ];
        const colors =
          c.t === "pro" ? ramp("#a8a8a8", INK, steps.length) : ramp("#6fbab3", "#003d3a", steps.length);
        const items = steps.map((st, k) => ({
          key: String(st.w),
          label: st.w === 0 ? "w = 0 (greedy)" : `w = ${st.w}`,
          end: `w = ${st.w}`,
          tag: String(st.w),
          color: colors[k],
          pts: byRound(st.rows),
        }));
        const oracle = withPol(rows, "oracle");
        if (oracle.length)
          items.push({
            key: "oracle",
            label: "oracle",
            tag: "oracle",
            color: INK,
            dash: "5 4",
            hollow: true,
            pts: byRound(oracle),
          });
        const shown = legend(body, `bot-one-proRounds-${c.t}`, items, redraw);
        roundsChart(body, {
          series: items.filter((it) => shown(it.key)),
          line: ver.line,
          dots: false,
          height: 400,
        });
      },
    });
}
