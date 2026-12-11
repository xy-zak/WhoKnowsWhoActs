/*
 * What the reader picked, kept in this browser (a convenience: the page works without it). One object,
 * saved whole after every change.
 */
import { BOT_VERSIONS, CURRENT, D, LLM_VERSIONS, VERS } from "./data.js";
import { ARCHS, CONDS, POLICIES } from "./traits.js";

const KEY = "wkwa.playtest.results.v4";
const firstOr = (list, k) => (list.some((v) => v.key === k) ? k : list[0]?.key);

function base() {
  return {
    tab: "bots",
    /** per play tab: "one" (one version on every chart) or "across" (versions compared) */
    sub: { bot: "one", llm: "one" },
    one: { bot: firstOr(BOT_VERSIONS, CURRENT), llm: firstOr(LLM_VERSIONS, CURRENT) },
    board: { bot: "both", llm: "both" },
    across: {
      bot: BOT_VERSIONS.filter((v) => !v.isTry).map((v) => v.key),
      llm: LLM_VERSIONS.map((v) => v.key),
    },
    tries: false,
    /** each section's own switches, by "<view>.<section>" */
    ctl: {},
    /** legend items hidden, by chart */
    hidden: {},
    /* the raw table's filters */
    v: VERS.map((v) => v.key).filter((k) => D.bots.some((r) => r.v === k) || D.llm.some((r) => r.v === k)),
    b: ["A", "B"],
    st: [1, 2],
    pol: POLICIES.map((p) => p.key),
    cond: CONDS.map((c) => c.key),
    arch: ARCHS.map((a) => a.key),
    /** the player types the page knew when the filters were saved: a type added since starts shown */
    archSeen: ARCHS.map((a) => a.key),
    table: { src: "bot", sort: null, desc: false, page: 0 },
    vOpen: false,
    tOpen: {},
  };
}

function load() {
  const b = base();
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    s = null;
  }
  if (!s) return b;
  const out = { ...b, ...s };
  for (const k of ["sub", "one", "board", "across"]) out[k] = { ...b[k], ...(s[k] || {}) };
  // a version that is no longer in the data falls back to the default
  out.one.bot = firstOr(BOT_VERSIONS, out.one.bot);
  out.one.llm = firstOr(LLM_VERSIONS, out.one.llm);
  const seen = s.archSeen ?? ["competitive", "cooperative", "newcomer", "quarterback", "withholding"];
  out.arch = [...new Set([...(s.arch ?? []), ...b.arch.filter((k) => !seen.includes(k))])];
  out.archSeen = b.archSeen;
  out.across.bot = out.across.bot.filter((k) => BOT_VERSIONS.some((v) => v.key === k));
  out.across.llm = out.across.llm.filter((k) => LLM_VERSIONS.some((v) => v.key === k));
  return out;
}

export const S = load();
export const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    /* private window or blocked storage: the page still works, it just forgets */
  }
};
export const reset = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
};
