/**
 * The playtest results as one interactive page (data/playtest/results.html): every bot run and LLM
 * game in data/playtest, set by setup, tagged with the rule set and boards they were played on.
 *
 *   npx tsx scripts/playtest/dashboard.ts              → data/playtest/results.html and results-latest.html
 *   npx tsx scripts/playtest/dashboard.ts --out <file> → <file> and <file>-latest.html
 *
 * The -latest page holds only the version marked current (its bot runs and LLM games), the same app on
 * a smaller file; every build overwrites it, so it always shows the newest results.
 *
 * The page is a small app in scripts/playtest/results/ (index.html, style.css, src/: the charts and
 * one module per view), bundled here with esbuild into one self-contained file (data, the Allo font,
 * the styles and the script inline; no network), in the look of the app (apps/client/src/ui/theme.css).
 * A folder missing from VERSIONS is left out, so a new batch needs a line there.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildSync } from "esbuild";
import { P_LABELS } from "./engine";
import { describeUse, PERSONAS } from "./prompts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DATA = path.join(ROOT, "data/playtest");

/**
 * Each batch: its folder, and the rule set and boards it was played on (design log AR-72..110).
 * `family` is the rule set it belongs to (the page groups versions by it), `isTry` marks a draft or
 * a discarded try (folded away under its rule set), `current` the version in force (exactly one;
 * the page highlights it and opens on it), `line` the collapse line its runs were scored against
 * (30 % when absent), `targets` the set of balance targets it is read against (2 from rule set 12,
 * 1 before; measures.js), `odd` the folder of its mixed-table runs (bots.ts --policy odd), `grad` the folder of its two gradients
 * from cooperative to selfish (bots.ts --policy grad), `short` the one line the page shows for it (the notes open on request).
 */
const VERSIONS = [
  {
    id: "v6-b2",
    short: "One-round powers; well site ×3; weather in setup rounds 3 and 5.",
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
    short: "Well site ×2; the water board scores the ideal and moving closer; the repeat rule.",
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
    short: "Boards v3, first hand-set draft.",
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
    short: "Boards v3, second draft.",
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
    short: "Boards v3 as kept.",
    family: "v7",
    label: "v7 · boards v3",
    date: "2026-12-07",
    notes: "v7 rules; boards v3 as kept (scripts/boards.ts TUNED). The refactor check reproduces it exactly.",
    bots: "bots/runs100-v7-boards3c",
    llm: [],
  },
  {
    id: "v7-b3-long",
    short: "v7 with 1000 bot runs and 60 Haiku games.",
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
    short: "Water board 1 per cell: it falls to the weakest power.",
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
    short: "A farm at 1 scores ×2: the advisory becomes the strongest.",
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
    short: "Water board on the ideal only; a farm at 1 scores ×2.",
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
    short: "Water board 2 or 1 per cell; three cases to explain.",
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
    short: "Best habitat block moved: the nature fund drops 23 %.",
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
    short: "A second rich habitat cluster takes 50 % of rounds.",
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
    short: "Two crop-yield blocks swapped.",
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
    short: "Yields 1 or 3: within noise of v8.",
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
    short: "Water board on the ideal only; a farm at 1 scores its yield + 1.",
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
    short: "Groundwater against level 4, recharge, collapse line 35 %; boards v4 draft.",
    family: "v10",
    isTry: true,
    label: "v10 try · boards v4 draft",
    date: "2026-12-09",
    notes:
      "Rule set let-in v10: groundwater measured against level 4 (at most 100 %), a tended province no use lowered recharges its nature +1 after the weather, collapse line 35 % (AR-118–120); boards v4 draft, every wet or flooded cell one level drier (AR-121). Oracle 87.6 %, greedy 26.1 % (A 22.8 %, B 29.5 %), random 24.7 %.",
    bots: "bots/runs100-v10",
    line: 35,
    llm: [],
  },
  {
    id: "v10-b4",
    short: "Collapse line 33 %; board A retuned.",
    family: "v10",
    label: "v10 · boards v4",
    date: "2026-12-09",
    notes:
      "Rule set let-in v10 as kept, collapse line 33 % (AR-123); boards v4 as kept: on A the wet nature gives up the water instead of the farms, and C4, B5, C5 start at 2 (AR-122). Oracle 86.8 %, greedy 27.8 % (A 26.2 %, B 29.5 %), random 26.2 %, blind 19.2 %, idle 0 %; greedy points within −11 % to +16 % of the mean; greedy collapse 63 %.",
    bots: "bots/runs100-v10-b4",
    line: 33,
    llm: [],
  },
  {
    id: "v11-b5",
    short: "No farm-at-1 bonus; crop yields 1 or 3.",
    family: "v11",
    label: "v11 · boards v5",
    date: "2026-12-09",
    notes:
      "Rule set let-in v11: the farm advisory no longer scores 1 more for a farm at 1 (AR-124); boards v5, crop yields 1 or 3, three blocks at 3 per board (AR-125). Crop yield worth 1.56× a guess (1.28× on v10); oracle 86.8 %, greedy 28.5 % (A 28.4 %, B 28.5 %), random 26.2 %; every power within −10 % to +9 % of the mean.",
    bots: "bots/runs100-v11",
    odd: "bots/runs100-v11-odd",
    grad: "bots/runs100-v11-grad",
    line: 33,
    llm: [],
  },
  {
    id: "v12-b5",
    short: "Collapse line 45 %; new balance targets.",
    family: "v12",
    label: "v12 · boards v5",
    date: "2026-12-09",
    notes:
      "Rule set let-in v12: the collapse line rises from 33 % to 45 %, so a table that cares only a little about system health is at real risk; nothing else changes, and the bots play exactly as on v11 (none of them looks at the line). New balance targets from this version: greedy collapses in at least 80 % of setups, a table caring a little (every seat wants its points + 0.25 × health) in 40–60 % (first set at 20–40 %, which this version met at 28.5 %), the oracle never; the role gap (±25 %) and the top move (≤ 50 %) stay.",
    bots: "bots/runs100-v12",
    odd: "bots/runs100-v12-odd",
    grad: "bots/runs100-v12-grad",
    line: 45,
    targets: 2,
    llm: [],
  },
  {
    id: "v12-b6",
    short: "A new board B that plays like board A.",
    family: "v12",
    label: "v12 · boards v6",
    date: "2026-12-09",
    notes:
      "Rule set let-in v12 on boards v6: board B is a new map (not a mirror of A), found by play with scripts/playtest/boardSearch.ts so that it plays like A (AR-127), its habitat values placed by hand and tuned so the nature fund's layer is worth as much as on A (AR-128). A table caring a little now collapses in 42 % of setups on each board (42 % and 15 % on boards v5); greedy 97 %, the oracle never (86.7 %); each layer worth 1.48× (crop yield) to 1.71× (ground types) a guess.",
    bots: "bots/runs100-v12-b6",
    odd: "bots/runs100-v12-b6-odd",
    grad: "bots/runs100-v12-b6-grad",
    line: 45,
    targets: 2,
    llm: ["llm/main-v12-b6-medium"],
  },
  {
    id: "v13-b6",
    short: "A well costs the water company 2 points.",
    family: "v13",
    label: "v13 · boards v6",
    date: "2026-12-10",
    notes:
      "Rule set let-in v13 on boards v6: the water company scores the water its wells deliver less 2 for each well drilled (AR-129). Every well loses the same 2, so no bot changes its moves and health and collapse rates are as on v12; the company's greedy points fall from 52 to 40 per setup (−12 % against the mean). On v12, LLM players had left the company about 10 points per setup ahead of every other role.",
    bots: "bots/runs100-v13-b6",
    odd: "bots/runs100-v13-b6-odd",
    grad: "bots/runs100-v13-b6-grad",
    line: 45,
    targets: 2,
    llm: ["llm/main-v13-b6-medium"],
  },
  {
    id: "v15-b6",
    short: "Layers weigh health; line 50 %, board 3 per cell, site well 12.",
    family: "v15",
    label: "v15 · boards v6",
    date: "2026-12-11",
    notes:
      "Rule set let-in v15 on boards v6 (with v14's Part A in both conditions): the Farms bar counts each farm by its crop yield and the Nature bar each cell by its habitat value, and a well on a well site pumps only its own cell (AR-132–134), so the knowledge layers now set shared health as well as private points. Tuned overnight by bot play to round numbers: collapse line 50 %, the water board 3 points per cell at its ideal (was 2), a site well delivers 12 and pays 10 after its cost (was 10 and 8). A table caring a little collapses in 48.5 % of setups (50 % A, 47 % B); greedy 95 %, the oracle never (88.6 %). Separated tables that share no layer end 7.0 points below the oracle (share-none 3.9, sharing the forecast 1.2).",
    bots: "bots/runs100-v15-b6",
    odd: "bots/runs100-v15-b6-odd",
    grad: "bots/runs100-v15-b6-grad",
    line: 50,
    targets: 2,
    llm: ["llm/main-v15-b6-medium"],
  },
  {
    id: "v15-b7",
    short: "The fund and the advisory score 1 more per cell doing well; board B v7.",
    family: "v15",
    current: true,
    label: "v15 · board B v7",
    date: "2026-12-11",
    notes:
      "Rule set let-in v15 as tuned overnight, retuned for LLM players: in 20 Haiku games on v15-b6 the water company earned 25 % more than the mean and the nature fund 24 % less. The fund now scores 1 plus the habitat value for each nature cell of its block doing well, and the farm advisory 1 plus the yield for each farm doing well (the user's pick of three, from bot screens and the LLM games re-scored). That made a table caring a little collapse in 68 % of setups on board B against 50 % on A, so board B version 7 moves one level from the flooded farm B5 to the dry farm D5. Greedy points +5 / −9 / +10 / −6 % of the mean (was +22 / +4 / −8 / −19); caring a little collapses in 53.5 % (50 % A, 57 % B); greedy 96 %, the oracle never (88.9 %). Separated tables that share no layer end 7.2 points below the oracle (share-none 4.9, sharing the forecast 1.9). 120 Haiku games (20, 40 more, then 60 at mixed tables and the ordinary control): points −10 / +6 / −5 / +9 % of the mean. In the first 60 separated tables ended at 55.3 % health against 50.7 % aligned (paired +4.6, p ≈ 0.03), all of it at competitive and newcomer tables; over all 120, 53.5 % against 51.8 % (+1.6, p ≈ 0.36), and the ordinary control shows none (aligned 54.2, separated 51.3). From cooperative to competitive (0 to 4 competitive seats) health falls 57, 55, 52, 49, 42 % and collapse rises to 58 % only at the all-competitive table; a competitive seat always out-earns a cooperative one at the same table (+4 to +11 points kept per setup, +11 to +15 scored), but an all-competitive table keeps the fewest (23 against 32). Board B is far harder for LLM players than A (63 of 120 setups collapsing on B, 16 on A).",
    bots: "bots/runs100-v15-b7",
    odd: "bots/runs100-v15-b7-odd",
    grad: "bots/runs100-v15-b7-grad",
    line: 50,
    targets: 2,
    llm: ["llm/main-v15-b7-medium"],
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
/**
 * Mixed tables, one row per run and setup, as `bots` plus the odd seat's `kind` and power `p`, or `share`
 * for the cooperative tables that share no layer ("none": aligned, "none-sep": separated, or "forecast":
 * aligned, only the forecast shared).
 */
const odd: Row[] = [];
/**
 * The gradients from cooperative to selfish, as `bots` plus either `sel` (the selfish seats' powers;
 * the others plan for health) or `w` (every seat wants its points + w × health), with `team` when one
 * planner chooses for all four (bots.ts team-<w>; without it, the seats choose alone, pro-<w>).
 */
const grad: Row[] = [];
const llm: Row[] = [];
const games: Row[] = [];
const balance: Record<string, unknown> = {};
const layerValue: Record<string, unknown> = {};

/* ── bots: one row per run and setup ── */
const botRow = (vi: number, pol: string, run: Row, st: Row): Row => {
  const rounds = st.rounds as Row[];
  const fin = st.final as Row & { bars: Record<string, number>; totals: Record<string, number> };
  return {
    v: vi,
    pol,
    run: run.run,
    st: st.stage === "setup1" ? 1 : 2,
    b: BOARD(st.board as string),
    h0: r1(st.startHealth as number),
    h: r1(fin.health as number),
    col: fin.collapsed ? 1 : 0,
    bars: [fin.bars.groundwater, fin.bars.food, fin.bars.nature].map((x) => r1(x ?? 0)),
    pts: P_LABELS.map((p) => fin.totals[p] ?? 0),
    dead: fin.deadCells,
    hr: rounds.map((r) => r1(r.health as number)),
    pr: rounds.map((r) => P_LABELS.map((p) => (r.points as Record<string, number>)[p] ?? 0)),
    wx: rounds.map((r) => (r.weather ? 1 : 0)),
    dry: rounds.map((r) => (r.untended as string[]).length),
    lost: rounds.map((r) => r.losses as number),
    uses: rounds.map((r) => P_LABELS.map((p) => useOf((r.moves as Row[]).find((m) => m.p === p)?.use))),
  };
};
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
    for (const run of readJsonl(f)) for (const st of run.stages) bots.push(botRow(vi, pol, run, st));
  }
  /* the mixed tables (bots.ts odd-<kind>-<power>): three cooperative seats and one odd seat out */
  const oddDir = "odd" in v ? path.join(DATA, v.odd) : null;
  if (oddDir && existsSync(oddDir))
    for (const f of readdirSync(oddDir).sort()) {
      const m = /^odd-(\w+)-(P[a-d])\.jsonl$/.exec(f);
      const sh = /^share-(none|none-sep|forecast)\.jsonl$/.exec(f);
      if (m)
        for (const run of readJsonl(path.join(oddDir, f)))
          for (const st of run.stages)
            odd.push({ ...botRow(vi, `odd-${m[1]}-${m[2]}`, run, st), kind: m[1], p: m[2] });
      // the cooperative tables that share no layer (bots.ts share-none, share-forecast)
      if (sh)
        for (const run of readJsonl(path.join(oddDir, f)))
          for (const st of run.stages) odd.push({ ...botRow(vi, `share-${sh[1]}`, run, st), share: sh[1] });
    }
  /* the gradients (bots.ts sel-<powers>, pro-<w>, team-<w>) */
  const gradDir = "grad" in v ? path.join(DATA, v.grad) : null;
  if (gradDir && existsSync(gradDir))
    for (const f of readdirSync(gradDir).sort()) {
      const m = /^(sel-((?:P[a-d])+)|(pro|team)-([\d.]+))\.jsonl$/.exec(f);
      if (!m) continue;
      const tag = m[2]
        ? { sel: m[2].match(/P[a-d]/g) }
        : { w: Number(m[4]), ...(m[3] === "team" ? { team: true } : {}) };
      for (const run of readJsonl(path.join(gradDir, f)))
        for (const st of run.stages) grad.push({ ...botRow(vi, m[1]!, run, st), ...tag });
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
      if (!g.finishedAt) continue; // still being played (or stopped): left out until it finishes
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
        effort: g.effort ?? "low",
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
        // a proposal adopted: the seat's move is the use proposed to it this round; a seat's own
        // announced plan (aligned rounds from protocol 4, rule set 14) counts apart, as a plan kept
        let proposed = 0;
        let adopted = 0;
        let announced = 0;
        let kept = 0;
        for (const r of rounds)
          for (const p of (r.proposals as Row[]) ?? []) {
            const m = (r.moves as Row[]).find((x) => x.seat === p.forSeat);
            const took = !!m?.use && JSON.stringify(m.use) === JSON.stringify(p.use);
            if (p.forSeat === p.seat) {
              announced++;
              if (took) kept++;
            } else {
              proposed++;
              if (took) adopted++;
            }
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
          announced,
          kept,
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
    short: v.short,
    notes: v.notes,
    family: v.family,
    isTry: "isTry" in v && v.isTry === true,
    current: "current" in v && v.current === true,
    /** The collapse line the version's runs were scored against (%): 30 until rule set 10. */
    line: "line" in v ? v.line : 30,
    /** The balance targets it is read against: 2 from rule set 12, 1 before (measures.js targets). */
    targets: "targets" in v ? v.targets : 1,
  })),
  /** Each LLM personality, exactly as the seat's prompt gives it (prompts.ts). */
  personas: PERSONAS,
  uses: [...useIds.keys()],
  bots,
  odd,
  grad,
  llm,
  games,
  balance,
  layerValue,
};

/** The same data cut to the current version: rows renumbered to version 0, the games to their new order. */
const latest = (() => {
  const cv = data.versions.findIndex((v) => v.current);
  const cur = data.versions[cv]!;
  const keep = (rows: Row[]): Row[] => rows.filter((r) => r.v === cv).map((r) => ({ ...r, v: 0 }));
  const gameIx = new Map<number, number>();
  const keptGames = games.flatMap((g, i) => {
    if (g.v !== cv) return [];
    gameIx.set(i, gameIx.size);
    return [{ ...g, v: 0 }];
  });
  const pick = (o: Record<string, unknown>) => (cur.id in o ? { [cur.id]: o[cur.id] } : {});
  return {
    ...data,
    scope: "latest",
    versions: [cur],
    bots: keep(bots),
    odd: keep(odd),
    grad: keep(grad),
    llm: keep(llm).map((r) => ({ ...r, g: gameIx.get(r.g as number) })),
    games: keptGames,
    balance: pick(balance),
    layerValue: pick(layerValue),
  };
})();

const out = (() => {
  const i = process.argv.indexOf("--out");
  return i > 0 ? path.resolve(process.argv[i + 1]!) : path.join(DATA, "results.html");
})();
const outLatest = out.replace(/(\.html)?$/, "-latest.html");
const APP = path.join(import.meta.dirname, "results");
const font = readFileSync(path.join(ROOT, "apps/client/src/ui/fonts/AlloVariable.woff2")).toString("base64");
const script = buildSync({
  entryPoints: [path.join(APP, "src/main.js")],
  bundle: true,
  format: "iife",
  target: "es2022",
  write: false,
  legalComments: "none",
}).outputFiles[0]!.text;
const style = readFileSync(path.join(APP, "style.css"), "utf8").replace("__FONT__", font);
const page = (d: typeof data | typeof latest, file: string) => {
  // replacer functions, so a "$" in the data or the script is never read as a pattern
  const html = readFileSync(path.join(APP, "index.html"), "utf8")
    .replace("/* __STYLE__ */", () => style)
    .replace("__DATA__", () => JSON.stringify(d).replace(/</g, "\\u003c"))
    .replace("__SCRIPT__", () => script.replace(/<\/script/gi, "<\\/script"));
  writeFileSync(file, html);
  console.log(
    `${file}: ${d.bots.length} bot setups, ${d.odd.length} mixed-table setups, ${d.grad.length} gradient setups, ${d.llm.length} LLM parts of ${d.games.length} games, ${useIds.size} uses (${Math.round(html.length / 1024)} KB)`,
  );
};
page(data, out);
page(latest, outLatest);
