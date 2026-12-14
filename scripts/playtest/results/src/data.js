/*
 * The results the build script inlines (dashboard.ts: window.__RESULTS__), prepared once: one row per
 * bot setup (D.bots) or per part of an LLM game (D.llm), the versions, and what the page picks from.
 */
import { sum } from "./stats.js";
import { ARCH } from "./traits.js";

const SEATS = ["Pa", "Pb", "Pc", "Pd"];

export const D = window.__RESULTS__;

/** The versions in the order dashboard.ts lists them (oldest first); `key` is the index rows use. */
export const VERS = D.versions.map((v, i) => ({ key: i, ...v }));
/** The version in force. */
export const CURRENT = (VERS.find((v) => v.current) ?? VERS[VERS.length - 1]).key;
/** The rule sets, newest first. */
export const FAMILIES = [...new Set(VERS.map((v) => v.family))].reverse();

for (const r of D.bots) {
  r.src = "bot";
  r.total = sum(r.pts);
}
for (const r of D.llm) {
  const g = D.games[r.g];
  r.src = "llm";
  r.total = sum(r.pts);
  r.arch = g.arch;
  r.game = g.id;
  r.batch = g.batch;
  r.special = g.special ?? "none";
  r.layout = g.layout;
  r.qb = g.judge?.qb ?? null;
  // on the gradient from cooperative to competitive: which seats are competitive (mix games name them)
  const n = ARCH[g.arch]?.ncomp;
  if (n !== undefined) {
    const named = g.special?.match(/P[a-d]/g) ?? [];
    r.comp = SEATS.map((p) => n === 4 || (n > 0 && named.includes(p)));
    r.ncomp = n;
  }
}

/** Mixed tables (three cooperative seats, one odd seat out): bot rows with the odd seat's kind and power. */
export const ODD = D.odd ?? [];
for (const r of ODD) {
  r.src = "bot";
  r.total = sum(r.pts);
}

/**
 * The gradients from cooperative to selfish: bot rows with `sel` (the selfish seats' powers, the
 * others planning for health) or `w` (every seat wants its points + w × health), with `team` when one
 * planner chooses all four uses for them (team-<w>) rather than each seat on its own (pro-<w>).
 */
export const GRAD = D.grad ?? [];
for (const r of GRAD) {
  r.src = "bot";
  r.total = sum(r.pts);
}

/** A table caring a little about system health (pro-0.25), the balance target of rule set 12 on. */
export const caringRows = (vk, b) =>
  onBoard(
    GRAD.filter((r) => r.v === vk && r.w === 0.25 && !r.team),
    b,
  );

/** The LLM parts that count: the two setups (practice rounds left out). */
export const LLM_PLAY = D.llm.filter((r) => r.st > 0);

/** Newest first (the later in dashboard.ts, the newer). */
export const newestFirst = (vs) => [...vs].sort((a, b) => b.key - a.key);
export const BOT_VERSIONS = newestFirst(VERS.filter((v) => D.bots.some((r) => r.v === v.key)));
export const LLM_VERSIONS = newestFirst(VERS.filter((v) => LLM_PLAY.some((r) => r.v === v.key)));

export const ofVersion = (rows, vk) => rows.filter((r) => r.v === vk);
export const onBoard = (rows, b) => (b === "both" ? rows : rows.filter((r) => r.b === b));
export const boardText = (b) => (b === "both" ? "boards A and B" : `board ${b}`);
