/*
 * Bots, one version: what sharing knowledge is worth to a table that already cooperates. All four
 * seats play together for system health (the oracle's planner); what changes is how much of the four
 * layers (and the forecast, which is in the water board's layer) the table knows.
 */
import { dotRows } from "../charts/rows.js";
import { keys, tipRow } from "../dom.js";
import { collapse, withPol } from "../measures.js";
import { esc, f0, f1, mean, signed, sum } from "../stats.js";
import { INK, POWERS } from "../traits.js";

const zoomed = (xs) => Math.max(0, Math.min(60, Math.floor((Math.min(...xs) - 5) / 10) * 10));

export function sharingSection(add, { ver, rows, odd }) {
  const of = (k) => odd.filter((r) => r.share === k);
  if (!odd.some((r) => r.share)) return;
  const all = withPol(rows, "oracle");
  const oneOut = POWERS.map((pw) => ({
    pw,
    rows: odd.filter((r) => r.kind === "unshared" && r.p === pw.key),
  }));
  const tables = [
    { label: "Everything shared", rows: all },
    { label: "All but one layer", parts: oneOut.filter((o) => o.rows.length) },
    { label: "Only the forecast", rows: of("forecast") },
    { label: "Nothing · aligned", rows: of("none") },
    { label: "Nothing · separated", rows: of("none-sep") },
  ].filter((t) => (t.parts ? t.parts.length : t.rows.length));

  add({
    id: "sharing",
    title: "What sharing is worth",
    sub: "All four seats play together for system health; only what they share changes. The plan guesses every unshared layer, then each seat adjusts its own use with the layer it holds; an unshared forecast is seen only by the seat holding the ground types (aligned: the water board). “All but one layer”: one dot per role whose layer stays unshared. At the right, the share of setups that collapse, or the four roles' points together against everything shared.",
    controls: [
      {
        name: "m",
        options: [
          { key: "h", label: "System health" },
          { key: "pts", label: "Points per role" },
        ],
        def: "h",
      },
    ],
    draw: (body, c) => {
      const base = sum(POWERS.map((_, i) => mean(all.map((r) => r.pts[i]))));
      if (c.m === "h") {
        keys(body, [
          { label: "Mean final health", color: INK },
          ...POWERS.map((p) => ({ ...p, label: `${p.label}'s layer not shared` })),
        ]);
        const out = tables.map((t) => {
          const parts = t.parts ?? [{ rows: t.rows }];
          const marks = parts.map((p) => ({
            x: mean(p.rows.map((r) => r.h)),
            color: p.pw?.color ?? INK,
            name: p.pw ? `${p.pw.label}'s layer not shared` : t.label,
          }));
          const rs = parts.flatMap((p) => p.rows);
          return {
            label: t.label,
            marks,
            right: `collapse ${f0(collapse(rs)?.m)} %`,
            tip: `<div class="faint">${esc(t.label)} · mean final health</div>${parts
              .map((p, k) =>
                tipRow(
                  marks[k].color,
                  `${f1(marks[k].x)} %`,
                  marks[k].name,
                  false,
                  `collapse ${f0(collapse(p.rows)?.m)} %`,
                ),
              )
              .join("")}`,
          };
        });
        const xs = out.flatMap((r) => r.marks.map((m) => m.x)).filter(Number.isFinite);
        const low = zoomed(xs);
        const showLine = ver.line >= low;
        dotRows(body, {
          rows: out,
          domain: [low, 100],
          unit: " %",
          ref: showLine ? ver.line : undefined,
          refLabel: showLine ? `collapse ${ver.line} %` : undefined,
          xLabel: "Mean final health (%)",
        });
        return;
      }
      keys(body, POWERS);
      const out = tables.map((t) => {
        const rs = t.parts ? t.parts.flatMap((p) => p.rows) : t.rows;
        // all but one layer: each role's points at the table where its own layer is the one unshared
        const ms = POWERS.map((pw, i) =>
          mean((t.parts ? (t.parts.find((p) => p.pw.key === pw.key)?.rows ?? []) : rs).map((r) => r.pts[i])),
        );
        return {
          label: t.label,
          marks: POWERS.map((pw, i) => ({ x: ms[i], color: pw.color, name: pw.label })),
          right: t.rows === all ? `${f0(base)} together` : `${signed(sum(ms) - base, f0)} together`,
        };
      });
      const top = Math.max(10, ...out.flatMap((r) => r.marks.map((m) => m.x)).filter(Number.isFinite));
      dotRows(body, {
        rows: out,
        domain: [0, Math.ceil((top * 1.15) / 5) * 5],
        fmt: f1,
        xLabel: "Points per setup (all but one layer: when it is that role's layer that stays unshared)",
      });
    },
  });
}
