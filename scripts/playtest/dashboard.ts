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

/**
 * Each batch: its folder, and the rule set and boards it was played on (design log AR-72..110).
 * `family` is the rule set it belongs to (the page groups versions by it), `isTry` marks a draft or
 * a discarded try (folded away under its rule set), `current` the version in force (exactly one;
 * the page highlights it and opens on it).
 */
const VERSIONS = [
  {
    id: "v6-b2",
    family: "v6",
    label: "v6 · boards v2",
    date: "2026-12-06",
    notes:
      "Rule set let-in v6: one-round powers, well site ×3, water board scored on the ideal only, weather in setup rounds 3 and 5, any one cell tends a province.",
    bots: "bots/runs100",
    llm: ["llm/main", "llm/pilot"],
  },
  {
    id: "v7-b2",
    family: "v7",
    isTry: true,
    label: "v7 · boards v2",
    date: "2026-12-07",
    notes:
      "Rule set let-in v7: well site ×2, water board 2 per cell at the ideal and 1 per cell moved closer, intensive farming spares farms at 1, the repeat rule, weather in setup rounds 2–5, tending needs one use on 2 cells.",
    bots: "bots/runs100-v7",
    llm: [],
  },
  {
    id: "v7-b3a",
    family: "v7",
    isTry: true,
    label: "v7 · boards v3 draft 1",
    date: "2026-12-07",
    notes: "v7 rules; habitat values and crop yields set by hand, first draft.",
    bots: "bots/runs100-v7-boards3",
    llm: [],
  },
  {
    id: "v7-b3b",
    family: "v7",
    isTry: true,
    label: "v7 · boards v3 draft 2",
    date: "2026-12-07",
    notes: "v7 rules; boards v3, second draft.",
    bots: "bots/runs100-v7-boards3b",
    llm: [],
  },
  {
    id: "v7-b3",
    family: "v7",
    label: "v7 · boards v3",
    date: "2026-12-07",
    notes: "v7 rules; boards v3 as kept (scripts/boards.ts TUNED). The refactor check reproduces it exactly.",
    bots: "bots/runs100-v7-boards3c",
    llm: [],
  },
  {
    id: "v7-b3-long",
    family: "v7",
    label: "v7 · boards v3 · long run",
    date: "2026-12-07",
    notes:
      "v7 rules, boards v3 as kept: 1000 bot runs per policy, and 60 Haiku games (12 per archetype; the special seat meets 3 layouts, each layout played 3 times per archetype), judged by Sonnet.",
    bots: "bots/runs1000-v7-boards3",
    llm: ["llm/main-v7"],
  },
  {
    id: "v8-try-1",
    family: "v8",
    isTry: true,
    label: "v8 try · board 1 per cell",
    date: "2026-12-07",
    notes:
      "Discarded (AR-105): water board 1 per cell at the ideal or moved closer; boards v3. The board falls to the weakest power and its layer to 1.16× a guess.",
    bots: "bots/runs100-v8",
    llm: [],
  },
  {
    id: "v8-try-farm2",
    family: "v8",
    isTry: true,
    label: "v8 try · farm at 1 ×2",
    date: "2026-12-07",
    notes:
      "Discarded (AR-107): AR-105 plus a farm at level 1 scoring twice its yield. The advisory jumps to the strongest power.",
    bots: "bots/runs100-v8-farm2",
    llm: [],
  },
  {
    id: "v8-try-ideal-farm2",
    family: "v8",
    isTry: true,
    label: "v8 try · board ideal only, farm ×2",
    date: "2026-12-07",
    notes: "Discarded (AR-107): water board 2 per cell at the ideal only (AR-106), farm at 1 ×2.",
    bots: "bots/runs100-v8-wbA-farm2",
    llm: [],
  },
  {
    id: "v8-try-reached-farm2",
    family: "v8",
    isTry: true,
    label: "v8 try · board reached 2, farm ×2",
    date: "2026-12-07",
    notes:
      "Not kept (AR-106): water board 2 per cell its use brought to the ideal, 1 per cell moved closer or kept there; farm at 1 ×2. As strong as v7, with three cases to explain.",
    bots: "bots/runs100-v8-wbB-farm2",
    llm: [],
  },
  {
    id: "v8-try-habitat-1",
    family: "v8",
    isTry: true,
    label: "v8 try · habitat spread",
    date: "2026-12-07",
    notes:
      "Discarded (AR-109): v8, the best habitat block's value moved elsewhere (A: F6 → F4; B: C4 → A4). Top block 32–34 % of rounds, but the fund −23 % and habitat 1.34× a guess.",
    bots: "bots/runs100-v8-hab",
    llm: [],
  },
  {
    id: "v8-try-habitat-2",
    family: "v8",
    isTry: true,
    label: "v8 try · habitat 2 clusters",
    date: "2026-12-07",
    notes:
      "Discarded (AR-109): v8, a second habitat cluster as rich as the best (A: C5:D6 9; B: E3:F4 8). Points level, but the new cluster takes 50 % of rounds.",
    bots: "bots/runs100-v8-hab2",
    llm: [],
  },
  {
    id: "v8-try-yield-swap",
    family: "v8",
    isTry: true,
    label: "v8 try · yields swapped",
    date: "2026-12-07",
    notes:
      "Discarded (AR-110): v8, C1:D2 and E3:F4 swap yields on both boards. Crop yield 1.31× a guess, greedy collapse 63 %.",
    bots: "bots/runs100-v8-yield",
    llm: [],
  },
  {
    id: "v8-try-yield-wide",
    family: "v8",
    isTry: true,
    label: "v8 try · yields 1 or 3",
    date: "2026-12-07",
    notes:
      "Discarded (AR-110): v8, every yield of 2 made 1 or 3 (A 333/131/131, B 131/311/331). Crop yield 1.37× a guess, within noise of 1.36×.",
    bots: "bots/runs100-v8-yield2",
    llm: [],
  },
  {
    id: "v8-b3",
    family: "v8",
    label: "v8 · boards v3",
    date: "2026-12-07",
    notes:
      "Rule set let-in v8 as kept: water board 2 per cell at its ground's ideal, nothing for moved closer (AR-106); a farm at 1 scores its yield + 1 (AR-108); boards v3. Every power within −10 % to +8 % of the mean.",
    bots: "bots/runs100-v8-wbA-farm1",
    llm: [],
  },
  {
    id: "v10-try-b4",
    family: "v10",
    isTry: true,
    label: "v10 try · boards v4 draft",
    date: "2026-12-09",
    notes:
      "Rule set let-in v10: groundwater measured against level 4 (at most 100 %), a tended province no use lowered recharges its nature +1 after the weather, collapse line 35 % (AR-118–120); boards v4 draft, every wet or flooded cell one level drier (AR-121). Oracle 87.6 %, greedy 26.1 % (A 22.8 %, B 29.5 %), random 24.7 %.",
    bots: "bots/runs100-v10",
    llm: [],
  },
  {
    id: "v10-b4",
    family: "v10",
    label: "v10 · boards v4",
    date: "2026-12-09",
    notes:
      "Rule set let-in v10 as kept, collapse line 33 % (AR-123); boards v4 as kept: on A the wet nature gives up the water instead of the farms, and C4, B5, C5 start at 2 (AR-122). Oracle 86.8 %, greedy 27.8 % (A 26.2 %, B 29.5 %), random 26.2 %, blind 19.2 %, idle 0 %; greedy points within −11 % to +16 % of the mean; greedy collapse 63 %.",
    bots: "bots/runs100-v10-b4",
    llm: [],
  },
  {
    id: "v11-b5",
    family: "v11",
    current: true,
    label: "v11 · boards v5",
    date: "2026-12-09",
    notes:
      "Rule set let-in v11: the farm advisory no longer scores 1 more for a farm at 1 (AR-124); boards v5, crop yields 1 or 3, three blocks at 3 per board (AR-125). Crop yield worth 1.56× a guess (1.28× on v10); oracle 86.8 %, greedy 28.5 % (A 28.4 %, B 28.5 %), random 26.2 %; every power within −10 % to +9 % of the mean.",
    bots: "bots/runs100-v11",
    llm: [],
  },
] as const;

const POLICIES = ["oracle", "greedy", "blind", "random", "idle"] as const;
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

if (VERSIONS.filter((v) => "current" in v && v.current).length !== 1)
  throw new Error("VERSIONS needs exactly one entry with current: true");

const data = {
  built: new Date().toISOString().slice(0, 16).replace("T", " "),
  versions: VERSIONS.map((v) => ({
    id: v.id,
    label: v.label,
    date: v.date,
    notes: v.notes,
    family: v.family,
    isTry: "isTry" in v && v.isTry === true,
    current: "current" in v && v.current === true,
  })),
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
