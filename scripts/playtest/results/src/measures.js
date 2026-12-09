/*
 * What the charts measure, from the rows. The four balance targets are the ones analyse.ts checks
 * (docs/GAME-RULES.md § 10), worked out here from the rows so that a board filter applies to them.
 */
import { D } from "./data.js";
import { f0, f1, mean, sum, summarise } from "./stats.js";
import { POWERS } from "./traits.js";

export const withPol = (rows, pol) => rows.filter((r) => r.pol === pol);
export const withCond = (rows, cond) => (cond === "both" ? rows : rows.filter((r) => r.cond === cond));
export const health = (rows) => summarise(rows.map((r) => r.h));
export const collapse = (rows) =>
  summarise(
    rows.map((r) => r.col),
    true,
  );
export const pointsOf = (rows) => POWERS.map((_, i) => summarise(rows.map((r) => r.pts[i])));

/** Each role's mean points against the mean of the four (in %), and the widest gap. */
export function roleBalance(rows) {
  const ms = POWERS.map((_, i) => mean(rows.map((r) => r.pts[i])));
  const m = mean(ms);
  const dev = ms.map((x) => (m > 0 ? (100 * (x - m)) / m : Number.NaN));
  const abs = dev.map(Math.abs);
  const widest = rows.length ? Math.max(...abs) : Number.NaN;
  return { ms, m, dev, widest, who: POWERS[abs.indexOf(widest)] };
}

/** Each role's uses, most played first, as shares of its rounds. */
export function moves(rows) {
  return POWERS.map((_, i) => {
    const counts = new Map();
    let n = 0;
    for (const r of rows)
      for (const u of r.uses)
        if (u[i] >= 0) {
          counts.set(u[i], (counts.get(u[i]) || 0) + 1);
          n++;
        }
    const list = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([u, c]) => ({ use: D.uses[u], share: (100 * c) / n }));
    return { n, list, different: counts.size };
  });
}
/** The largest share any role gives its single most played use. */
export function topMove(rows) {
  const ms = moves(rows);
  let best = { share: Number.NaN };
  ms.forEach((m, i) => {
    if (m.list[0] && !(m.list[0].share <= best.share)) best = { ...m.list[0], role: POWERS[i] };
  });
  return best;
}

/** How often each bar (groundwater, farms, nature) is the lowest at the end, so the one that sets health (%). */
export function lowest(rows) {
  const n = [0, 0, 0];
  for (const r of rows) n[r.bars.indexOf(Math.min(...r.bars))]++;
  return n.map((c) => (rows.length ? (100 * c) / rows.length : Number.NaN));
}

/**
 * The balance targets on these bot rows (of one version `ver`): value, target and whether it is met.
 * Set 1 (until rule set 11): greedy collapse 40–70 %, oracle health ≥ 60 %, the role gap, the top move.
 * Set 2 (rule set 12 on, ver.targets 2): greedy collapse ≥ 80 %, no oracle collapse, the role gap, the
 * top move, and caring a little (`caring`: the pro-0.25 rows) collapsing in 40–60 % of setups (20–40 % at first, corrected by the designer).
 */
export function targets(rows, ver, caring = []) {
  const two = ver?.targets === 2;
  const g = withPol(rows, "greedy");
  const o = withPol(rows, "oracle");
  const bal = roleBalance(g);
  const top = topMove(g);
  const list = [
    {
      key: "collapse",
      label: "Greedy collapse",
      value: g.length ? collapse(g).m : Number.NaN,
      target: two ? "≥ 80 %" : "40–70 %",
      ok: two ? (v) => v >= 80 : (v) => v >= 40 && v <= 70,
      what: "greedy setups ending below the collapse line",
    },
    two
      ? {
          key: "oracle",
          label: "Oracle collapse",
          value: o.length ? collapse(o).m : Number.NaN,
          target: "0 %",
          ok: (v) => v === 0,
          what: "oracle setups ending below the collapse line",
        }
      : {
          key: "oracle",
          label: "Oracle health",
          value: o.length ? health(o).m : Number.NaN,
          target: "≥ 60 %",
          ok: (v) => v >= 60,
          what: "mean final health of the oracle",
        },
    {
      key: "balance",
      label: "Role gap",
      value: bal.widest,
      target: "≤ 25 %",
      ok: (v) => v <= 25,
      what: Number.isFinite(bal.widest) ? `widest greedy gap from the mean: ${bal.who.label}` : "",
    },
    {
      key: "moves",
      label: "Top move",
      value: top.share,
      target: "≤ 50 %",
      ok: (v) => v <= 50,
      what: top.role ? `${top.role.label}: ${top.use}` : "",
    },
  ];
  if (two)
    list.push({
      key: "caring",
      label: "Caring a little",
      value: caring.length ? collapse(caring).m : Number.NaN,
      target: "40–60 %",
      ok: (v) => v >= 40 && v <= 60,
      what: "setups ending below the line when every seat wants its points + 0.25 × health",
    });
  for (const t of list) t.pass = Number.isFinite(t.value) ? t.ok(t.value) : null;
  return list;
}

/** Talk and proposals in LLM parts: means per setup, the adoption rate over all proposals, quarterbacking per game. */
export function talk(rows) {
  const proposed = sum(rows.map((r) => r.proposed));
  const games = [...new Set(rows.map((r) => r.g))]
    .map((g) => D.games[g].judge?.qb)
    .filter((q) => Number.isFinite(q));
  return {
    words: mean(rows.map((r) => sum(r.words))),
    adopted: proposed ? (100 * sum(rows.map((r) => r.adopted))) / proposed : Number.NaN,
    proposed,
    passes: mean(rows.map((r) => r.passes)),
    unclear: mean(rows.map((r) => r.unclear)),
    qb: mean(games),
  };
}
export const TALK_COLS = [
  { key: "words", label: "Words per setup", fmt: f0, unit: "" },
  { key: "adopted", label: "Proposals adopted", fmt: f0, unit: " %", max: 100 },
  { key: "passes", label: "Passes per setup", fmt: f1, unit: "" },
  { key: "unclear", label: "Unclear moves per setup", fmt: f1, unit: "" },
  { key: "qb", label: "Quarterbacking (0–3)", fmt: f1, unit: "", max: 3 },
];

/** Points when the role holds its layer (a) over when it does not (b), per role. */
export function layerWorth(a, b) {
  return POWERS.map((pw, i) => {
    const ka = mean(a.map((r) => r.pts[i]));
    const kb = mean(b.map((r) => r.pts[i]));
    return { pw, a: ka, b: kb, ratio: kb > 0 ? ka / kb : Number.NaN };
  });
}
