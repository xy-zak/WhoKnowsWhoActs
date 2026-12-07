/**
 * The playtest results as one interactive page (data/playtest/results.html): every bot run and LLM
 * game in data/playtest, set by setup, tagged with the rule set and boards they were played on.
 *
 *   npx tsx scripts/playtest/dashboard.ts              → data/playtest/results.html
 *   npx tsx scripts/playtest/dashboard.ts --out <file>
 *
 * The page is self-contained (data, the Allo font and the charts inline; no network), in the look of
 * the app (apps/client/src/ui/theme.css). Its template is scripts/playtest/dashboard.html. A folder
 * missing from VERSIONS is left out, so a new batch needs a line there.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { P_LABELS } from "./engine";
import { describeUse } from "./prompts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DATA = path.join(ROOT, "data/playtest");

/** Each batch: its folder, and the rule set and boards it was played on (design log AR-72..104). */
const VERSIONS = [
  {
    id: "v6-b2",
    label: "v6 · boards v2",
    date: "2026-12-06",
    notes:
      "Rule set let-in v6: one-round powers, well site ×3, water board scored on the ideal only, weather in setup rounds 3 and 5, any one cell tends a province.",
    bots: "bots/runs100",
    llm: ["llm/main", "llm/pilot"],
  },
  {
    id: "v7-b2",
    label: "v7 · boards v2",
    date: "2026-12-07",
    notes:
      "Rule set let-in v7: well site ×2, water board 2 per cell at the ideal and 1 per cell moved closer, intensive farming spares farms at 1, the repeat rule, weather in setup rounds 2–5, tending needs one use on 2 cells.",
    bots: "bots/runs100-v7",
    llm: [],
  },
  {
    id: "v7-b3a",
    label: "v7 · boards v3 draft 1",
    date: "2026-12-07",
    notes: "v7 rules; habitat values and crop yields set by hand, first draft.",
    bots: "bots/runs100-v7-boards3",
    llm: [],
  },
  {
    id: "v7-b3b",
    label: "v7 · boards v3 draft 2",
    date: "2026-12-07",
    notes: "v7 rules; boards v3, second draft.",
    bots: "bots/runs100-v7-boards3b",
    llm: [],
  },
  {
    id: "v7-b3",
    label: "v7 · boards v3",
    date: "2026-12-07",
    notes: "v7 rules; boards v3 as kept (scripts/boards.ts TUNED). The refactor check reproduces it exactly.",
    bots: "bots/runs100-v7-boards3c",
    llm: [],
  },
  {
    id: "v7-b3-long",
    label: "v7 · boards v3 · long run",
    date: "2026-12-07",
    notes:
      "v7 rules, boards v3 as kept: 1000 bot runs per policy, and 60 Haiku games (12 per archetype; the special seat meets 3 layouts, each layout played 3 times per archetype), judged by Sonnet.",
    bots: "bots/runs1000-v7-boards3",
    llm: ["llm/main-v7"],
  },
] as const;

const POLICIES = ["oracle", "greedy", "blind", "idle"] as const;
const BOARD = (b: string) => (b === "board-a" ? "A" : b === "board-b" ? "B" : "P");
const r1 = (x: number) => Math.round(x * 10) / 10;
const readJsonl = (f: string) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

/* the uses, as words, numbered once */
const useIds = new Map<string, number>();
const useOf = (u: unknown): number => {
  if (!u) return -1;
  const k = describeUse(u as Parameters<typeof describeUse>[0]);
  if (!useIds.has(k)) useIds.set(k, useIds.size);
  return useIds.get(k)!;
};

type Row = Record<string, unknown>;
const bots: Row[] = [];
const llm: Row[] = [];
const games: Row[] = [];
const balance: Record<string, unknown> = {};
const layerValue: Record<string, unknown> = {};

/* ── bots: one row per run and setup ── */
for (const [vi, v] of VERSIONS.entries()) {
  const dir = path.join(DATA, v.bots);
  if (!existsSync(dir)) continue;
  const summary = path.join(dir, "summary.json");
  if (existsSync(summary)) {
    const s = JSON.parse(readFileSync(summary, "utf8"));
    if (s.balanceTargets) balance[v.id] = s.balanceTargets;
    if (s.layerValue) layerValue[v.id] = s.layerValue;
  }
  for (const pol of POLICIES) {
    const f = path.join(dir, `${pol}.jsonl`);
    if (!existsSync(f)) continue;
    for (const run of readJsonl(f))
      for (const st of run.stages) {
        const rounds = st.rounds as Row[];
        bots.push({
          v: vi,
          pol,
          run: run.run,
          st: st.stage === "setup1" ? 1 : 2,
          b: BOARD(st.board),
          h0: r1(st.startHealth),
          h: r1(st.final.health),
          col: st.final.collapsed ? 1 : 0,
          bars: [st.final.bars.groundwater, st.final.bars.food, st.final.bars.nature].map(r1),
          pts: P_LABELS.map((p) => st.final.totals[p] ?? 0),
          dead: st.final.deadCells,
          hr: rounds.map((r) => r1(r.health as number)),
          pr: rounds.map((r) => P_LABELS.map((p) => (r.points as Record<string, number>)[p] ?? 0)),
          wx: rounds.map((r) => (r.weather ? 1 : 0)),
          dry: rounds.map((r) => (r.untended as string[]).length),
          lost: rounds.map((r) => r.losses as number),
          uses: rounds.map((r) => P_LABELS.map((p) => useOf((r.moves as Row[]).find((m) => m.p === p)?.use))),
        });
      }
  }
}

/* ── LLM games: one row per game and part (practice rounds too), plus the judge per game ── */
const SEAT_P = ["Pa", "Pb", "Pc", "Pd"];
for (const [vi, v] of VERSIONS.entries())
  for (const batch of v.llm) {
    const dir = path.join(DATA, batch);
    if (!existsSync(dir)) continue;
    for (const id of readdirSync(dir).sort()) {
      const gf = path.join(dir, id, "game.json");
      if (!existsSync(gf)) continue;
      const g = JSON.parse(readFileSync(gf, "utf8"));
      const jf = path.join(dir, id, "judge.json");
      const j = existsSync(jf) ? JSON.parse(readFileSync(jf, "utf8")) : null;
      const gi = games.length;
      games.push({
        id: g.id,
        v: vi,
        batch: path.basename(batch),
        arch: g.archetype,
        special: g.special,
        model: g.model,
        calls: g.calls?.n ?? null,
        costUsd: r1((g.calls?.costUsd ?? 0) * 100) / 100,
        refusedUses: g.calls?.refusedUses ?? 0,
        refusedProposals: g.calls?.refusedProposals ?? 0,
        layout: g.layout ? `${g.layout.order}/${g.layout.boardOrder}` : "aligned-first/a-b",
        judge: j && {
          qb: j.quarterbacking?.severity ?? null,
          qbWho: j.quarterbacking?.quarterbacks ?? [],
          seats: (j.seats ?? []).map((s: Row) => ({
            role: s.role,
            shared: s.shared_information,
            directed: s.directed_others,
            followed: s.followed_others,
          })),
          confusions: (j.rule_confusions ?? []).map((c: Row) => ({
            role: c.role,
            round: c.round,
            what: c.what,
          })),
          dull: j.dull_rounds ?? [],
          exploits: j.exploits_or_degenerate_play ?? [],
          balance: j.balance_observations ?? [],
          forecast: j.forecast_shared ?? "",
          flow: j.information_flow ?? "",
          proposals: j.proposals_mattered ?? "",
          summary: j.summary ?? "",
        },
      });
      for (const st of g.stages) {
        const rounds = st.rounds as Row[];
        // a proposal adopted: the seat's move is the use proposed to it this round
        let proposed = 0;
        let adopted = 0;
        for (const r of rounds)
          for (const p of (r.proposals as Row[]) ?? []) {
            proposed++;
            const m = (r.moves as Row[]).find((x) => x.seat === p.forSeat);
            if (m?.use && JSON.stringify(m.use) === JSON.stringify(p.use)) adopted++;
          }
        const words = SEAT_P.map((_, i) =>
          rounds.reduce(
            (s, r) =>
              s +
              ((r.talk as Row[]) ?? [])
                .filter((t) => t.seat === i + 1)
                .reduce((w, t) => w + String(t.text).split(/\s+/).filter(Boolean).length, 0),
            0,
          ),
        );
        llm.push({
          v: vi,
          g: gi,
          st: st.stage === "setup1" ? 1 : st.stage === "setup2" ? 2 : 0,
          cond: st.condition,
          b: BOARD(st.board),
          h0: r1((rounds[0]?.healthBefore as number) ?? 0),
          h: r1(st.final.health),
          col: st.final.collapsed ? 1 : 0,
          bars: [st.final.bars.groundwater, st.final.bars.food, st.final.bars.nature].map(r1),
          pts: P_LABELS.map((p) => st.final.totals[p] ?? 0),
          dead: st.final.deadCells,
          hr: rounds.map((r) => r1(r.health as number)),
          pr: rounds.map((r) => P_LABELS.map((p) => (r.points as Record<string, number>)[p] ?? 0)),
          wx: rounds.map((r) => (r.weather ? 1 : 0)),
          dry: rounds.map((r) => ((r.untended as string[]) ?? []).length),
          lost: rounds.map((r) => ((r.losses as string[]) ?? []).length),
          uses: rounds.map((r) =>
            SEAT_P.map((_, i) => useOf((r.moves as Row[]).find((m) => m.seat === i + 1)?.use)),
          ),
          passes: rounds.reduce((s, r) => s + (r.moves as Row[]).filter((m) => !m.use).length, 0),
          proposed,
          adopted,
          words,
          unclear: rounds.reduce(
            (s, r) => s + (Array.isArray(r.unclear) ? (r.unclear as unknown[]).length : 0),
            0,
          ),
        });
      }
    }
  }

const data = {
  built: new Date().toISOString().slice(0, 16).replace("T", " "),
  versions: VERSIONS.map(({ id, label, date, notes }) => ({ id, label, date, notes })),
  uses: [...useIds.keys()],
  bots,
  llm,
  games,
  balance,
  layerValue,
};

const out = (() => {
  const i = process.argv.indexOf("--out");
  return i > 0 ? path.resolve(process.argv[i + 1]!) : path.join(DATA, "results.html");
})();
const font = readFileSync(path.join(ROOT, "apps/client/src/ui/fonts/AlloVariable.woff2")).toString("base64");
const html = readFileSync(path.join(import.meta.dirname, "dashboard.html"), "utf8")
  .replace("__FONT__", font)
  .replace("__DATA__", JSON.stringify(data).replace(/</g, "\\u003c"));
writeFileSync(out, html);
console.log(
  `${out}: ${bots.length} bot setups, ${llm.length} LLM parts of ${games.length} games, ${useIds.size} uses (${Math.round(html.length / 1024)} KB)`,
);
