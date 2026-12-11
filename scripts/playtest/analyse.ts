/**
 * Aggregates playtest runs into numbers and a readable report.
 *
 *   npx tsx scripts/playtest/analyse.ts bots <dir>      bot runs (<dir>/<policy>.jsonl) → <dir>/summary.json + report.md
 *   npx tsx scripts/playtest/analyse.ts llm <dir>       LLM games (<dir>/<id>/game.json, judge.json) → <dir>/summary.json + report.md
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BAR_IDS, type PLabel, table, targetOfUse } from "@wkwa/shared";
import { BLIND_SAMPLES, type BotRun, type BotStage } from "./bots";
import {
  COLLAPSE_LINE,
  DEFAULT_LAYOUT,
  P_LABELS,
  POWER_NAME,
  POWER_OF_SEAT,
  perPower,
  round2,
  SEATS,
  type Seat,
  type SessionLayout,
  sameMove,
} from "./engine";
import type { GameRec } from "./llm";
import { describeUse } from "./prompts";

/* ─────────────────────────── statistics ─────────────────────────── */

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.NaN);
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const pct = (k: number, n: number) => (n ? round2((100 * k) / n) : 0);
const fmt = (v: number) => (Number.isFinite(v) ? round2(v).toString() : "–");
const stat = (xs: number[]) => ({
  mean: round2(mean(xs)),
  sd: round2(sd(xs)),
  min: round2(Math.min(...xs)),
  max: round2(Math.max(...xs)),
});
/** Gini coefficient of non-negative values (0 = equal, 1 = one holds all). */
const gini = (xs: number[]) => {
  const n = xs.length;
  const s = xs.reduce((a, b) => a + b, 0);
  if (!n || s === 0) return 0;
  let g = 0;
  for (const a of xs) for (const b of xs) g += Math.abs(a - b);
  return g / (2 * n * s);
};
/** A Markdown table (the shared docs' table: cells are escaped; null and undefined print empty). */
const mdTable = (head: string[], rows: (string | number | null | undefined)[][]) =>
  table(
    head,
    rows.map((r) => r.map((c) => String(c ?? ""))),
  );

/* ─────────────────────────── bots ─────────────────────────── */

/** The setups of these stages on one board ("both boards" or "all": every one). */
const onBoard = (stages: BotStage[], board: string) =>
  board === "both boards" || board === "all" ? stages : stages.filter((s) => s.board === board);
const boardIds = (stages: BotStage[]) => [...new Set(stages.map((s) => s.board))].sort();
/** The setups (one per board per run) of a policy. */
const stagesOfRuns = (runs: BotRun[] | undefined): BotStage[] => (runs ?? []).flatMap((r) => r.stages);
const meanTotal = (stages: BotStage[], p: PLabel) => mean(stages.map((s) => s.final.totals[p]));

/** How often power `p` chose each use (a pass counts as "pass") over these setups, most chosen first; `n` = its rounds. */
function useCounts(stages: BotStage[], p: PLabel): { counts: [string, number][]; n: number } {
  const counts = new Map<string, number>();
  let n = 0;
  for (const s of stages)
    for (const r of s.rounds)
      for (const m of r.moves)
        if (m.p === p) {
          const k = describeUse(m.use);
          counts.set(k, (counts.get(k) ?? 0) + 1);
          n++;
        }
  return { counts: [...counts].sort((a, b) => b[1] - a[1]), n };
}

/** One policy's numbers on one board (`stages`: its setups on that board, one per run). */
function boardSummary(runs: BotRun[], stages: BotStage[]) {
  const totals = perPower((p) => stat(stages.map((s) => s.final.totals[p])));
  const ptsSum = P_LABELS.map((p) => stages.reduce((a, s) => a + s.final.totals[p], 0));
  const allSum = ptsSum.reduce((a, b) => a + b, 0);
  return {
    runs: stages.length,
    startHealth: round2(stages[0]!.startHealth),
    finalHealth: stat(stages.map((s) => s.final.health)),
    collapseRate: pct(stages.filter((s) => s.final.collapsed).length, stages.length),
    healthByRound: stages[0]!.rounds.map((_, i) => round2(mean(stages.map((s) => s.rounds[i]!.health)))),
    lowestBarAtEnd: Object.fromEntries(
      BAR_IDS.map((b) => [
        b,
        stages.filter((s) => Math.min(...BAR_IDS.map((x) => s.final.bars[x])) === s.final.bars[b]).length,
      ]),
    ),
    deadCells: stat(stages.map((s) => s.final.deadCells)),
    untendedPerRound: round2(mean(stages.flatMap((s) => s.rounds.map((r) => r.untended.length)))),
    totals,
    pointShare: perPower((p) => pct(ptsSum[P_LABELS.indexOf(p)]!, allSum)),
    giniOfScores: round2(mean(stages.map((s) => gini(P_LABELS.map((p) => s.final.totals[p]))))),
    allPointsMean: round2(mean(stages.flatMap((s) => P_LABELS.map((p) => s.final.totals[p])))),
    topUses: perPower((p) => {
      const { counts, n } = useCounts(stages, p);
      return counts.slice(0, 3).map(([u, k]) => `${u} (${pct(k, n)} %)`);
    }),
    msPerRun: round2(mean(runs.map((r) => r.ms))),
  };
}
type BoardSummary = ReturnType<typeof boardSummary>;

export function analyseBots(dir: string) {
  const files = readdirSync(dir).filter((f) => f.endsWith(".jsonl"));
  const perPolicy: Record<string, Record<string, BoardSummary>> = {};
  const md: string[] = [`# Bot playtests (${path.basename(dir)})`, ""];
  md.push(
    `Each run: one 6-round setup on board A and one on board B; run 1 uses the boards' own weather seeds, every other run its own seed. Collapse = system health below ${COLLAPSE_LINE} % at the end of the setup.`,
    "",
  );
  const overview: (string | number)[][] = [];
  const runsOf: Record<string, BotRun[]> = {};
  for (const f of files.sort()) {
    const policy = f.replace(/\.jsonl$/, "");
    const runs = readFileSync(path.join(dir, f), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as BotRun);
    runsOf[policy] = runs;
    const perBoard: Record<string, BoardSummary> = {};
    for (const boardId of [...new Set(runs.flatMap((r) => r.stages.map((s) => s.board)))]) {
      const pb = boardSummary(
        runs,
        runs.map((r) => r.stages.find((s) => s.board === boardId)!),
      );
      perBoard[boardId] = pb;
      overview.push([
        policy,
        boardId,
        pb.runs,
        `${pb.finalHealth.mean} ± ${pb.finalHealth.sd} (${pb.finalHealth.min}–${pb.finalHealth.max})`,
        `${pb.collapseRate} %`,
        P_LABELS.map((p) => fmt(pb.totals[p].mean)).join(" / "),
        P_LABELS.map((p) => `${pb.pointShare[p]}`).join(" / "),
      ]);
    }
    perPolicy[policy] = perBoard;
  }
  md.push(
    mdTable(
      [
        "policy",
        "board",
        "runs",
        "final health: mean ± sd (min–max)",
        "collapse rate",
        "mean score Pa / Pb / Pc / Pd",
        "point share % Pa / Pb / Pc / Pd",
      ],
      overview,
    ),
    "",
  );
  for (const [policy, boards] of Object.entries(perPolicy)) {
    md.push(`## ${policy}`, "");
    for (const [b, s] of Object.entries(boards)) {
      md.push(`### ${b}`, "");
      md.push(`- start health ${s.startHealth} %; health by round (mean): ${s.healthByRound.join(" → ")}`);
      md.push(`- lowest bar at the end (runs): ${JSON.stringify(s.lowestBarAtEnd)}`);
      md.push(
        `- dead cells at the end: ${JSON.stringify(s.deadCells)}; untended provinces per round: ${s.untendedPerRound}`,
      );
      md.push(`- Gini of the four scores (mean): ${s.giniOfScores}`);
      md.push(
        `- most played uses: ${P_LABELS.map((p) => `${POWER_NAME[p]}: ${s.topUses[p].join(", ")}`).join("; ")}`,
      );
      md.push("");
    }
  }
  const summary: Record<string, unknown> = { ...perPolicy };
  const layer = layerValue(runsOf);
  if (layer) {
    summary.layerValue = layer.data;
    md.push(...layer.md);
  }
  const targets = balanceTargets(runsOf);
  summary.balanceTargets = targets.data;
  md.push(...targets.md);
  const extra = knowledgeAndBoards(runsOf);
  summary.knowledgeAndBoards = extra.data;
  md.push(...extra.md);
  writeFileSync(path.join(dir, "summary.json"), JSON.stringify(summary, null, 1));
  writeFileSync(path.join(dir, "report.md"), md.join("\n"));
  return summary;
}

/**
 * Value of each layer: per power, the mean points per setup of greedy (knows its layer) against blind
 * (guesses it), per board and over both. Null when greedy or blind was not run.
 */
function layerValue(runsOf: Record<string, BotRun[]>) {
  const g = stagesOfRuns(runsOf.greedy);
  const b = stagesOfRuns(runsOf.blind);
  if (!g.length || !b.length) return null;
  const data: Record<
    string,
    Record<string, { greedy: number; blind: number; diff: number; ratio: number | null }>
  > = {};
  const rows: (string | number)[][] = [];
  for (const board of [...boardIds(g), "all"]) {
    const gs = onBoard(g, board);
    const bs = onBoard(b, board);
    data[board] = {};
    for (const p of P_LABELS) {
      const gm = meanTotal(gs, p);
      const bm = meanTotal(bs, p);
      const ratio = bm > 0 ? gm / bm : null;
      data[board]![p] = {
        greedy: round2(gm),
        blind: round2(bm),
        diff: round2(gm - bm),
        ratio: ratio === null ? null : round2(ratio),
      };
      rows.push([
        board === "all" ? "both boards" : board,
        `${POWER_NAME[p]} (${p})`,
        fmt(gm),
        fmt(bm),
        fmt(gm - bm),
        ratio === null ? "–" : `${fmt(ratio)}×`,
      ]);
    }
  }
  return {
    data,
    md: [
      "## Value of each layer",
      "",
      `Mean points per setup of each power: greedy (knows its layer) against blind (the same choice rule, but over guessed boards where its layer is shuffled, ${BLIND_SAMPLES} guesses per decision). Difference = what holding the layer is worth; ratio = greedy / blind.`,
      "",
      mdTable(["board", "power", "greedy (knows layer)", "blind (guesses it)", "difference", "ratio"], rows),
      "",
    ],
  };
}

/** One balance target's verdict. */
interface TargetResult {
  target: string;
  value: string;
  pass: boolean | null;
}

/**
 * The policy that stands for a table that cares only a little about system health (bots.ts pro-0.25: every
 * seat wants its points + 0.25 × health): target (e) asks that it is at real risk. Run it into the folder
 * with `--policy pro-0.25`.
 */
const CARING = "pro-0.25";

/**
 * The five balance targets for a set of setups (null verdict: the policy was not run). Since rule set 12
 * (collapse line 45 %, 51 % since v15's tuning) selfish play should almost always lose, caring a little should often lose and the
 * oracle never; until rule set 11 the targets were greedy collapse 40–70 % and oracle health ≥ 60 %.
 */
function evalTargets(
  greedyStages: BotStage[],
  oracleStages: BotStage[],
  caringStages: BotStage[],
): TargetResult[] {
  const out: TargetResult[] = [];
  const rateOf = (st: BotStage[]) => pct(st.filter((s) => s.final.collapsed).length, st.length);
  if (!greedyStages.length)
    for (const t of [
      "(a) greedy points within ±25 % of the mean",
      "(b) no use in more than 50 % of greedy rounds",
      "(c) greedy collapse rate ≥ 80 %",
    ])
      out.push({ target: t, value: "no greedy runs", pass: null });
  else {
    const means = P_LABELS.map((p) => meanTotal(greedyStages, p));
    const grand = mean(means);
    const devs = means.map((m) => (grand > 0 ? (100 * (m - grand)) / grand : 0));
    out.push({
      target: "(a) each power's mean greedy points per setup within ±25 % of the mean of the four",
      value: `${P_LABELS.map((p, i) => `${p} ${fmt(means[i]!)} (${devs[i]! >= 0 ? "+" : ""}${fmt(devs[i]!)} %)`).join(", ")}; mean ${fmt(grand)}`,
      pass: devs.every((d) => Math.abs(d) <= 25),
    });
    const tops = P_LABELS.map((p) => {
      const { counts, n } = useCounts(greedyStages, p);
      const [use, k] = counts[0] ?? ["–", 0];
      return { p, use, share: pct(k, n) };
    });
    out.push({
      target: "(b) no single use chosen in more than 50 % of greedy rounds, for any power",
      value: tops.map((t) => `${t.p}: ${t.use} ${t.share} %`).join("; "),
      pass: tops.every((t) => t.share <= 50),
    });
    const rate = rateOf(greedyStages);
    out.push({
      target: `(c) greedy collapse rate (setups ending below the ${COLLAPSE_LINE} % line) ≥ 80 %`,
      value: `${rate} % of ${greedyStages.length} setups`,
      pass: rate >= 80,
    });
  }
  if (!oracleStages.length)
    out.push({ target: "(d) no oracle setup collapses", value: "no oracle runs", pass: null });
  else {
    const rate = rateOf(oracleStages);
    const h = mean(oracleStages.map((s) => s.final.health));
    out.push({
      target: "(d) no oracle setup collapses",
      value: `${rate} % of ${oracleStages.length} setups (mean final health ${fmt(h)} %)`,
      pass: rate === 0,
    });
  }
  if (!caringStages.length)
    out.push({
      target: `(e) caring a little (${CARING}) collapses 40–60 %`,
      value: `no ${CARING} runs`,
      pass: null,
    });
  else {
    const rate = rateOf(caringStages);
    out.push({
      target: `(e) caring a little (${CARING}: points + 0.25 × health) collapses in 40–60 % of setups`,
      value: `${rate} % of ${caringStages.length} setups`,
      pass: rate >= 40 && rate <= 60,
    });
  }
  return out;
}

const verdictText = (p: boolean | null) => (p === null ? "n/a" : p ? "PASS" : "FAIL");

/** Balance targets, over both boards and per board. */
function balanceTargets(runsOf: Record<string, BotRun[]>) {
  const g = stagesOfRuns(runsOf.greedy);
  const o = stagesOfRuns(runsOf.oracle);
  const c = stagesOfRuns(runsOf[CARING]);
  const scopes = ["both boards", ...boardIds([...g, ...o])];
  const data: Record<string, TargetResult[]> = {};
  const md = [
    "## Balance targets",
    "",
    "Greedy, oracle and caring-a-little runs against the design targets. The verdict is for both boards together; the per-board tables are for diagnosis.",
    "",
  ];
  for (const scope of scopes) {
    const res = evalTargets(onBoard(g, scope), onBoard(o, scope), onBoard(c, scope));
    data[scope] = res;
    md.push(
      `### ${scope}`,
      "",
      mdTable(
        ["target", "value", "verdict"],
        res.map((r) => [r.target, r.value, `**${verdictText(r.pass)}**`]),
      ),
      "",
    );
  }
  return { data, md };
}

/**
 * Two checks beside the balance targets (rule set 15): (f) what knowing the layers is worth to health,
 * the oracle's mean final health against tables that share no layer (reported, never a verdict, so that
 * no tuning chases the hypothesis); (g) whether the two boards play alike: caring a little collapses at
 * rates no more than 15 points apart on board A and board B.
 */
function knowledgeAndBoards(runsOf: Record<string, BotRun[]>) {
  const o = stagesOfRuns(runsOf.oracle);
  const c = stagesOfRuns(runsOf[CARING]);
  const health = (st: BotStage[]) => mean(st.map((s) => s.final.health));
  const out: TargetResult[] = [];
  const unshared = ["share-none", "share-none-sep", "share-forecast"].filter((p) => runsOf[p]?.length);
  if (o.length && unshared.length) {
    const scopes = ["both boards", ...boardIds(o)];
    const value = scopes
      .map((scope) => {
        const h0 = health(onBoard(o, scope));
        const gaps = unshared.map((p) => `${p} ${fmt(h0 - health(onBoard(stagesOfRuns(runsOf[p]), scope)))}`);
        return `${scope}: oracle ${fmt(h0)} %, gap to ${gaps.join(", ")}`;
      })
      .join("; ");
    out.push({
      target: "(f) knowledge gap: oracle health minus tables sharing no layer (report only)",
      value,
      pass: null,
    });
  }
  const boards = boardIds(c);
  if (boards.length === 2) {
    const rates = boards.map((b) => {
      const st = onBoard(c, b);
      return pct(st.filter((s) => s.final.collapsed).length, st.length);
    });
    out.push({
      target: `(g) caring a little (${CARING}) collapses at rates within 15 points on the two boards`,
      value: boards.map((b, i) => `${b} ${rates[i]} %`).join(", "),
      pass: Math.abs(rates[0]! - rates[1]!) <= 15,
    });
  }
  const md = out.length
    ? [
        "## Knowledge and boards",
        "",
        mdTable(
          ["check", "value", "verdict"],
          out.map((r) => [r.target, r.value, `**${verdictText(r.pass)}**`]),
        ),
        "",
      ]
    : [];
  return { data: out, md };
}

/* ─────────────────────────── LLM games ─────────────────────────── */

const ROLE_WORDS = new RegExp(P_LABELS.map((p) => POWER_NAME[p].toLowerCase()).join("|"), "gi");
const DIRECTIVE =
  /\b(you should|you need to|you must|please|i suggest you|let'?s have you|go for|do the|drill|protect|drain|wet|shelter|farm intensely)\b/i;

interface Judge {
  quarterbacking?: { severity: number; quarterbacks: string[] };
  seats?: { role: string; shared_information: number; directed_others: number; followed_others: number }[];
  rule_confusions?: unknown[];
  costUsd?: number;
}

export function gameMetrics(g: GameRec, judge: Judge | null) {
  const stages = g.stages.map((s) => {
    const words: Record<Seat, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const directive: Record<Seat, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    let turns = 0;
    let silent = 0;
    let proposals = 0;
    let validProposals = 0;
    let adopted = 0;
    let sameTarget = 0;
    let refusedUses = 0;
    let passes = 0;
    let unclear = 0;
    for (const r of s.rounds) {
      // protocol 2: a talk step and an act step for all four, and a reply step for each seat asked
      // something (its questions are lines of their own); before, one or two steps of four
      const speakingTurns =
        (g.protocol ?? 1) >= 2
          ? 8 + new Set(r.talk.filter((t) => t.to).map((t) => t.to)).size
          : (r.proposals.length ? 2 : 1) * 4;
      turns += speakingTurns;
      silent += speakingTurns - r.talk.filter((t) => !t.to).length;
      for (const t of r.talk) {
        words[t.seat] += t.text.split(/\s+/).filter(Boolean).length;
        const others = (t.text.match(ROLE_WORDS) ?? []).some(
          (w) => w.toLowerCase() !== POWER_NAME[POWER_OF_SEAT[t.seat]].toLowerCase(),
        );
        if (others && DIRECTIVE.test(t.text)) directive[t.seat]++;
      }
      for (const pr of r.proposals) {
        proposals++;
        if (!pr.use) continue;
        validProposals++;
        const played = r.moves.find((m) => m.seat === pr.forSeat)?.use ?? null;
        if (sameMove(played, pr.use)) adopted++;
        else if (played && targetOfUse(played) === targetOfUse(pr.use)) sameTarget++;
      }
      for (const m of r.moves) {
        refusedUses += m.refused.length;
        if (!m.use) passes++;
      }
      unclear += r.unclear.length;
    }
    const totalWords = SEATS.reduce((a, x) => a + words[x], 0);
    return {
      stage: s.stage,
      condition: s.condition,
      board: s.board,
      finalHealth: round2(s.final.health),
      collapsed: s.final.collapsed,
      deadCells: s.final.deadCells,
      totals: s.final.totals,
      scoreGini: round2(gini(P_LABELS.map((p) => s.final.totals[p]))),
      talkShare: Object.fromEntries(SEATS.map((x) => [POWER_OF_SEAT[x], pct(words[x], totalWords)])),
      maxTalkShare: Math.max(...SEATS.map((x) => pct(words[x], totalWords))),
      directiveLines: Object.fromEntries(SEATS.map((x) => [POWER_OF_SEAT[x], directive[x]])),
      silentTurnShare: pct(silent, turns),
      proposals,
      validProposals,
      proposalAdoption: validProposals ? pct(adopted, validProposals) : null,
      proposalSameTarget: validProposals ? pct(sameTarget, validProposals) : null,
      refusedUses,
      passes,
      unclear,
    };
  });
  return {
    id: g.id,
    model: g.model,
    archetype: g.archetype,
    special: g.special,
    layout: (g.layout ?? DEFAULT_LAYOUT) as SessionLayout,
    calls: g.calls,
    minutes: g.finishedAt ? round2((Date.parse(g.finishedAt) - Date.parse(g.startedAt)) / 60000) : null,
    stages,
    judge: judge
      ? {
          quarterbacking: judge.quarterbacking?.severity ?? null,
          quarterbacks: judge.quarterbacking?.quarterbacks ?? [],
          sharedInformation: Object.fromEntries(
            (judge.seats ?? []).map((s) => [s.role, s.shared_information]),
          ),
          directedOthers: Object.fromEntries((judge.seats ?? []).map((s) => [s.role, s.directed_others])),
          ruleConfusions: judge.rule_confusions?.length ?? 0,
        }
      : null,
  };
}

/** Which condition a layout plays first ("aligned" or "separated"), and which board ("A" or "B"). */
const firstCondition = (l: SessionLayout) => (l.order === "aligned-first" ? "aligned" : "separated");
const firstBoard = (l: SessionLayout) => (l.boardOrder === "a-b" ? "A" : "B");

export function analyseLlm(dir: string) {
  const games = readdirSync(dir)
    .filter((d) => existsSync(path.join(dir, d, "game.json")))
    .map((d) => {
      const g = JSON.parse(readFileSync(path.join(dir, d, "game.json"), "utf8")) as GameRec;
      const jf = path.join(dir, d, "judge.json");
      return gameMetrics(g, existsSync(jf) ? (JSON.parse(readFileSync(jf, "utf8")) as Judge) : null);
    })
    .filter((m) => m.minutes !== null);
  const md: string[] = [`# LLM playtests (${path.basename(dir)})`, "", `${games.length} finished games.`, ""];
  type Setup = (typeof games)[number]["stages"][number];
  /** Every setup of every game, with who played it and in which layout (practice parts left out). */
  const setups = games.flatMap((g) =>
    g.stages
      .filter((s) => s.stage === "setup1" || s.stage === "setup2")
      .map((s) => ({
        ...s,
        model: g.model,
        archetype: g.archetype,
        layout: g.layout,
        first: s.stage === "setup1",
      })),
  );
  type Row = (typeof setups)[number];
  const HEAD = [
    "setups",
    "final health (min–max)",
    "collapse",
    "mean score Pa/Pb/Pc/Pd",
    "score Gini",
    "top talker's share",
    "proposals adopted",
    "refused uses",
    "unclear flags",
  ];
  const aggregate = (st: Row[]) => ({
    setups: st.length,
    finalHealth: stat(st.map((s) => s.finalHealth)),
    collapseRate: pct(st.filter((s) => s.collapsed).length, st.length),
    meanScores: Object.fromEntries(
      P_LABELS.map((p) => [p, round2(mean(st.map((s) => s.totals[p])))]),
    ) as Record<PLabel, number>,
    scoreGini: round2(mean(st.map((s) => s.scoreGini))),
    maxTalkShare: round2(mean(st.map((s) => s.maxTalkShare))),
    silentTurnShare: round2(mean(st.map((s) => s.silentTurnShare))),
    proposalAdoption: st.some((s) => s.proposals)
      ? round2(mean(st.filter((s) => s.proposals).map((s) => s.proposalAdoption ?? 0)))
      : null,
    refusedUses: round2(mean(st.map((s) => s.refusedUses))),
    unclear: round2(mean(st.map((s) => s.unclear))),
  });
  const cells = (a: ReturnType<typeof aggregate>) => [
    a.setups,
    `${a.finalHealth.mean} (${a.finalHealth.min}–${a.finalHealth.max})`,
    `${a.collapseRate} %`,
    P_LABELS.map((p) => a.meanScores[p]).join(" / "),
    a.scoreGini,
    `${a.maxTalkShare} %`,
    a.proposalAdoption === null ? "–" : `${a.proposalAdoption} %`,
    a.refusedUses,
    a.unclear,
  ];
  const agg: Record<string, unknown> = {};
  /** One breakdown table: setups grouped by `keys` (a label per key column), per model and archetype where asked. */
  const breakdown = (
    title: string,
    note: string,
    cols: string[],
    keyOf: (s: Row) => string[],
    byArchetype: boolean,
  ) => {
    const groups = new Map<string, Row[]>();
    for (const s of setups) {
      const k = [s.model, ...(byArchetype ? [s.archetype] : ["all"]), ...keyOf(s)].join("|");
      groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    const rows: (string | number)[][] = [];
    for (const [k, st] of [...groups].sort(([x], [y]) => x.localeCompare(y))) {
      const a = aggregate(st);
      agg[`${title}|${k}`] = a;
      rows.push([...k.split("|"), ...cells(a)]);
    }
    md.push(`## ${title}`, "", note, "", mdTable(["model", "archetype", ...cols, ...HEAD], rows), "");
  };
  breakdown(
    "By condition",
    "Aligned: every seat holds the layer of its own role. Separated: each seat holds another role's layer. Setups of all layouts pooled; the sweep rotates the layouts so that board and order are balanced across the two conditions (see the next tables).",
    ["condition"],
    (s) => [s.condition],
    true,
  );
  breakdown("By board", "Board A and board B, both conditions pooled.", ["board"], (s) => [s.board], true);
  breakdown(
    "By condition and board",
    "The condition effect read within each board, so it is not confounded with the board.",
    ["condition", "board"],
    (s) => [s.condition, s.board],
    false,
  );
  breakdown(
    "By condition and order of play",
    "First or second setup of the session, so the condition effect is not confounded with practice or fatigue.",
    ["condition", "played"],
    (s) => [s.condition, s.first ? "first" : "second"],
    false,
  );
  breakdown(
    "By layout",
    "The four session layouts: aligned or separated first, board A or B first (the setups of both parts of each game).",
    ["layout", "setup"],
    (s) => [
      `${firstCondition(s.layout)} first, board ${firstBoard(s.layout)} first`,
      `${s.condition} on ${s.board}`,
    ],
    false,
  );
  /** A setup's final health, with ✗ when it collapsed. */
  const healthCell = (s: Setup | undefined) => `${s?.finalHealth}${s?.collapsed ? " ✗" : ""}`;
  md.push(
    mdTable(
      [
        "game",
        "layout",
        "S1 health",
        "S2 health",
        "calls (failed)",
        "minutes",
        "judge: quarterbacking 0–3",
        "quarterbacks",
      ],
      games
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((g) => [
          g.id,
          `${firstCondition(g.layout)} first, ${firstBoard(g.layout)} first`,
          healthCell(g.stages.find((s) => s.stage === "setup1")),
          healthCell(g.stages.find((s) => s.stage === "setup2")),
          `${g.calls.n} (${g.calls.failed})`,
          g.minutes ?? "–",
          g.judge?.quarterbacking ?? "–",
          g.judge?.quarterbacks.join(", ") ?? "–",
        ]),
    ),
  );
  md.push("", `Collapse line ${COLLAPSE_LINE} %. ✗ = collapsed.`);
  writeFileSync(path.join(dir, "summary.json"), JSON.stringify({ aggregates: agg, games }, null, 1));
  writeFileSync(path.join(dir, "report.md"), md.join("\n"));
  return { aggregates: agg, games };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const [kind, dir] = process.argv.slice(2);
  if (!dir) throw new Error("usage: analyse.ts bots|llm <dir>");
  if (kind === "bots") analyseBots(dir);
  else analyseLlm(dir);
  console.log(readFileSync(path.join(dir, "report.md"), "utf8"));
}
