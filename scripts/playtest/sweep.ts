/**
 * Runs a batch of LLM games (and the judge), a few at a time, resuming where a batch stopped.
 *
 *   npx tsx scripts/playtest/sweep.ts --batch pilot|haiku|mix|probe-sonnet|probe-preview|probe-table|probe-choices [--per N] [--concurrency 3] [--effort low|medium|high]
 *                                     [--fake] [--out DIR]
 *   npx tsx scripts/playtest/sweep.ts --judge <batch dir name> [--concurrency 3] [--judge-model sonnet]
 *                                     [--judge-effort low|medium|high]
 *
 *   pilot   1 Haiku game: archetype quarterback, special seat the water company (data/playtest/llm/pilot)
 *   mix     60 Haiku games that add to a haiku batch (--out its folder): 12 each with 1, 2 and 3 competitive
 *           seats beside cooperative ones (mix1–mix3; the competitive seats rotate: each single seat 3
 *           times, each pair twice), the steps between all cooperative and all competitive, and 24 with
 *           four ordinary seats (ordinary), the control for quarterback, withholding and newcomer.
 *   probe-sonnet   8 all-cooperative Sonnet games (each layout twice), to read against the haiku batch's
 *                  cooperative games: is the gap to the planner the model's skill?
 *   probe-preview  8 all-cooperative Haiku games in which every seat, before it acts, sees the game
 *                  screen's forecast of every use it may play (llm.ts preview): is it reading the board?
 *   probe-table    16 Haiku games (8 cooperative, 8 competitive) in which every seat, before it acts, sees
 *                  every use it may play, not ranked, with the health if the others do what is on the
 *                  table and alone, and is asked whether it follows the table's plan (llm.ts tableList)
 *   probe-choices  as probe-table, but each seat sees only the uses in play for it: the table's use for
 *                  it, its own intended use and passing (llm.ts tableChoices)
 *   haiku   5 archetypes × N Haiku games (--per, default 4; data/playtest/llm/main). For quarterback,
 *           withholding and newcomer the special seat rotates over the four powers (game n: power
 *           (n-1) mod 4); cooperative and competitive have no special seat (N replicates). The layout
 *           rotates too, through LAYOUT_ROTATION (aligned-first/board A first, separated-first/A
 *           first, aligned-first/B first, separated-first/B first), so that the condition is not
 *           confounded with the board or the order. Each block of 4 games shifts the layout by one
 *           (game n: LAYOUT_ROTATION[(n-1 + floor((n-1)/4)) mod 4]), so with N = 12 each special seat
 *           meets 3 different layouts and each layout is played 3 times per archetype; with N = 4 the
 *           batch is the original one. The layout tag is part of the game id.
 *
 * A game whose game.json has finishedAt is skipped; an unfinished one is played again from the start.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { claudeResponder } from "./claude";
import { LAYOUT_ROTATION, layoutTag, P_LABELS, type PLabel, REPO_ROOT, type SessionLayout } from "./engine";
import { fakeResponder } from "./fake";
import { judgeGame } from "./judge";
import { type GameSpec, playGame } from "./llm";
import type { Archetype } from "./prompts";

const SPECIAL: Archetype[] = ["quarterback", "withholding", "newcomer"];
/** The `haiku` batch's five make-ups (the batch the `mix` games add to). */
const HAIKU: Archetype[] = ["cooperative", "competitive", "quarterback", "withholding", "newcomer"];
/** The six pairs of seats for mix2, each complement next to its pair. */
const PAIRS = ["PaPb", "PcPd", "PaPc", "PbPd", "PaPd", "PbPc"];
const LLM_ROOT = path.join(REPO_ROOT, "data", "playtest", "llm");

export interface Planned {
  id: string;
  model: string;
  archetype: Archetype;
  special: string | null;
  /** Left out: the default layout (aligned first, board A first). */
  layout?: SessionLayout;
  /** Every allowed use's forecast shown before acting (llm.ts GameSpec.preview). */
  preview?: boolean;
  /** Every allowed use, unranked, with and without the table's plan (llm.ts GameSpec.tableList). */
  tableList?: boolean;
  /** Only the uses in play for the seat, with the table's plan (llm.ts GameSpec.tableChoices). */
  tableChoices?: boolean;
}

export function batchGames(batch: string, per = 4): Planned[] {
  if (batch === "pilot")
    return [{ id: "pilot-haiku-quarterback-Pb", model: "haiku", archetype: "quarterback", special: "Pb" }];
  if (batch === "haiku")
    return HAIKU.flatMap((a) =>
      Array.from({ length: per }, (_, i) => i + 1).map((n) => {
        const special = SPECIAL.includes(a) ? P_LABELS[(n - 1) % P_LABELS.length]! : null;
        const shift = Math.floor((n - 1) / LAYOUT_ROTATION.length);
        const layout = LAYOUT_ROTATION[(n - 1 + shift) % LAYOUT_ROTATION.length]!;
        return {
          id: `haiku-${a}-${n}${special ? `-${special}` : ""}-${layoutTag(layout)}`,
          model: "haiku",
          archetype: a,
          special,
          layout,
        };
      }),
    );
  if (batch === "mix") {
    // game n of a make-up: the rotation of the haiku batch (each layout 3 times in 12 games, each odd
    // seat in 3 layouts), but mix2's pairs take the layouts in plain turn, so each pair meets two
    const rot = (n: number) => LAYOUT_ROTATION[(n - 1 + Math.floor((n - 1) / 4)) % LAYOUT_ROTATION.length]!;
    const game = (a: Archetype, n: number, special: string | null, layout: SessionLayout): Planned => ({
      id: `haiku-${a}-${n}${special ? `-${special}` : ""}-${layoutTag(layout)}`,
      model: "haiku",
      archetype: a,
      special,
      layout,
    });
    const ns = (k: number) => Array.from({ length: k }, (_, i) => i + 1);
    return [
      ...ns(12).map((n) => game("mix1", n, P_LABELS[(n - 1) % 4]!, rot(n))),
      ...ns(12).map((n) => game("mix2", n, PAIRS[(n - 1) % 6]!, LAYOUT_ROTATION[(n - 1) % 4]!)),
      ...ns(12).map((n) => game("mix3", n, P_LABELS.filter((_, i) => i !== (n - 1) % 4).join(""), rot(n))),
      ...ns(24).map((n) => game("ordinary", n, null, rot(n))),
    ];
  }
  if (batch === "probe-sonnet" || batch === "probe-preview") {
    const sonnet = batch === "probe-sonnet";
    return Array.from({ length: 8 }, (_, i) => i + 1).map((n) => {
      const layout = LAYOUT_ROTATION[(n - 1) % LAYOUT_ROTATION.length]!;
      return {
        id: `${sonnet ? "sonnet" : "preview-haiku"}-cooperative-${n}-${layoutTag(layout)}`,
        model: sonnet ? "sonnet" : "haiku",
        archetype: "cooperative" as Archetype,
        special: null,
        layout,
        ...(sonnet ? {} : { preview: true }),
      };
    });
  }
  if (batch === "probe-table" || batch === "probe-choices") {
    const choices = batch === "probe-choices";
    return (["cooperative", "competitive"] as const).flatMap((arch) =>
      Array.from({ length: 8 }, (_, i) => i + 1).map((n) => {
        const layout = LAYOUT_ROTATION[(n - 1) % LAYOUT_ROTATION.length]!;
        return {
          id: `${choices ? "choices" : "table"}-haiku-${arch}-${n}-${layoutTag(layout)}`,
          model: "haiku",
          archetype: arch as Archetype,
          special: null,
          layout,
          ...(choices ? { tableChoices: true } : { tableList: true }),
        };
      }),
    );
  }
  throw new Error(`Unknown batch ${batch}`);
}

const finished = (dir: string) => {
  const f = path.join(dir, "game.json");
  return existsSync(f) && !!JSON.parse(readFileSync(f, "utf8")).finishedAt;
};

async function pool<T>(items: T[], n: number, work: (t: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      for (let t = queue.shift(); t !== undefined; t = queue.shift()) await work(t);
    }),
  );
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const { values } = parseArgs({
    options: {
      batch: { type: "string" },
      judge: { type: "string" },
      concurrency: { type: "string", default: "3" },
      fake: { type: "boolean", default: false },
      out: { type: "string" },
      per: { type: "string", default: "4" },
      effort: { type: "string", default: "low" },
      "judge-model": { type: "string", default: "sonnet" },
      "judge-effort": { type: "string", default: "medium" },
    },
  });
  const n = Number(values.concurrency);
  if (!["low", "medium", "high"].includes(values.effort))
    throw new Error(`--effort must be low, medium or high`);
  const effort = values.effort as "low" | "medium" | "high";
  if (!["low", "medium", "high"].includes(values["judge-effort"]))
    throw new Error(`--judge-effort must be low, medium or high`);
  const judgeEffort = values["judge-effort"] as "low" | "medium" | "high";
  const stamp = () => new Date().toLocaleTimeString("en-GB");
  if (values.judge) {
    const root = path.join(LLM_ROOT, values.judge);
    const dirs = readdirSync(root)
      .map((d) => path.join(root, d))
      .filter(finished);
    const responder = values.fake ? fakeResponder("judge") : claudeResponder();
    await pool(dirs, n, async (d) => {
      try {
        await judgeGame(d, responder, values["judge-model"], judgeEffort);
        console.log(`${stamp()} judged ${path.basename(d)}`);
      } catch (e) {
        console.error(`${stamp()} judge failed for ${path.basename(d)}: ${(e as Error).message}`);
      }
    });
  } else {
    const batch = values.batch ?? "pilot";
    const outDir = values.out ?? path.join(LLM_ROOT, batch === "pilot" ? "pilot" : "main");
    const games = batchGames(batch, Number(values.per)).filter((g) => !finished(path.join(outDir, g.id)));
    console.log(
      `${stamp()} ${batch}: ${games.length} game(s) to play at ${effort} effort, ${n} at a time → ${outDir}`,
    );
    const t0 = Date.now();
    await pool(games, n, async (g) => {
      const spec: GameSpec = {
        ...g,
        outDir,
        effort,
        responder: values.fake ? fakeResponder(g.id) : claudeResponder(),
        log: (m) => console.log(`${stamp()} ${m}`),
      };
      const s = Date.now();
      try {
        const game = await playGame(spec);
        console.log(
          `${stamp()} FINISHED ${g.id} in ${Math.round((Date.now() - s) / 60000)} min: ${game.calls.n} calls, ${game.calls.failed} failed, $${game.calls.costUsd}`,
        );
      } catch (e) {
        console.error(`${stamp()} FAILED ${g.id}: ${(e as Error).stack}`);
      }
    });
    console.log(`${stamp()} ${batch}: done in ${Math.round((Date.now() - t0) / 60000)} min`);
  }
}
