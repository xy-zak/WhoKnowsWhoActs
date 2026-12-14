/**
 * LLM PLAYTEST — four language-model seats play one whole session of the water game.
 *
 *   npx tsx scripts/playtest/llm.ts --id NAME --archetype A [--special Pa] [--model haiku] [--fake]
 *   [--effort low|medium|high]  (how long a Claude model may reason per call; low by default)
 *   (--model: a Claude model through `claude -p`, or provider/model#variant through `opencode run`,
 *    for example subq/subq-savant-1.4#low; see opencode.ts)
 *                                   [--order aligned-first|separated-first] [--board-order a-b|b-a]
 *
 * A session is the server's default layout unless told otherwise: Practice (aligned, practice board),
 * Setup 1 (aligned, board A, 6 rounds), Practice (separated D1, practice board), Setup 2 (separated
 * D1, board B, 6 rounds). The layout (which condition first, which board first) is recorded in game.json. Each round:
 *   1. talk     all four seats at once say something and may ask up to two other seats a question each;
 *               in separated rounds this is the propose step: each also proposes one use for the seat
 *               its layer fits (checked like the server checks it)
 *   2. reply    only the seats that were asked something answer, having heard the whole table (all at
 *               once); skipped when nobody asked anything
 *   3. act      all four seats at once, having heard steps 1 and 2, lock in their use or pass (checked;
 *               a refused use is asked again once with the reason, then counts as a pass) and may add a
 *               last remark, heard after the round. Each first sees what the game screen shows for the
 *               use it intended in step 1 (the forecast of docs/GAME-RULES.md § 8: its own use only,
 *               the drying, deaths, bars and health; the weather only for the seat that sees it), and
 *               the same figures for passing and for any proposal made to it
 *   4. resolve  the shared rules resolve the round; every seat gets the summary the app shows it
 * So a round is two or three steps: 28 to 42 per session (21 before the reply step, when an aligned
 * round was one step and its talk was heard only after the uses). Each call runs at low effort. A
 * seat's private notes start empty on every new board.
 *
 * Every model call is a fresh, isolated `claude -p` (claude.ts) whose only context is the prompt
 * built here from THIS game's state: the rules, its personality, its view, the public talk, the
 * round summaries it would see and its own private notes. Each prompt is checked for hidden
 * information the seat must not see (another seat's layer, the forecast); a leak stops the game.
 *
 * Output in <out>/<id>/: calls.jsonl (every call: prompt, answer, timing, cost), game.json (every
 * round: talk, proposals, uses, resolution summary, per stage results), transcript.md (readable).
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  effectOf,
  forecastBars,
  forecastHasWeather,
  isGood,
  K_LABELS,
  type KLabel,
  LET_IN,
  layerView,
  type PLabel,
  runForecast,
  type Use,
  valueOfUse,
} from "@wkwa/shared";
import { claudeResponder, type ModelResult, type Responder } from "./claude";
import {
  addPoints,
  advisorOf,
  type Bars,
  checkMove,
  DEFAULT_LAYOUT,
  type GameBoard,
  LAYER_NAME,
  layersOf,
  loadBoards,
  type MapState,
  mapHealth,
  movesOf,
  P_LABELS,
  POWER_NAME,
  POWER_OF_SEAT,
  REPO_ROOT,
  resolveMoves,
  round2,
  roundedPoints,
  sameMove,
  roundsOf,
  SEATS,
  type Seat,
  type SessionLayout,
  type StagePlan,
  servedSeat,
  stageFinal,
  stagesOf,
  stageTitle,
  startMap,
  usesOf,
  type Weather,
  weatherOf,
  zeroPoints,
} from "./engine";
import { fakeResponder } from "./fake";
import { isOpencodeModel, opencodeResponder } from "./opencode";
import {
  ARCHETYPES,
  type Archetype,
  answerSchema,
  cellsAtZero,
  closedTarget,
  describeChanges,
  describeUse,
  LEAK_MARKERS,
  MAX_QUESTIONS,
  type PersonaId,
  personasFor,
  renderBars,
  renderForecast,
  renderLayer,
  renderMap,
  type Step,
  seatsOf,
  systemPrompt,
  type TurnStep,
  useFrom,
} from "./prompts";

/* ─────────────────────────── records ─────────────────────────── */

export interface TalkLine {
  seat: Seat;
  step: Step;
  text: string;
  /** A question: the seat it is put to (talk or propose step). */
  to?: Seat;
}
export interface ProposalRec {
  seat: Seat;
  forSeat: Seat;
  use: Use | null;
  refused?: string;
}
/** The use a seat said it intends in the talk step (private), checked like a use. */
export interface IntentRec {
  seat: Seat;
  use: Use | null;
  pass: boolean;
  refused?: string;
}
export interface MoveRec {
  seat: Seat;
  use: Use | null;
  /** The model asked to pass (as opposed to a refused use counted as a pass). */
  chosePass: boolean;
  refused: string[];
  /** The table-plan probe: whether the seat says it follows the table's plan for it, and why. */
  table?: { follows: string; why: string };
}
export interface RoundRec {
  stage: string;
  stageRound: number;
  sessionRound: number;
  weather: { wetter: string[]; drier: string[] } | null;
  talk: TalkLine[];
  proposals: ProposalRec[];
  /** Protocol 3: the use each seat intended in the talk step, which its act step was shown a forecast of. */
  intents?: IntentRec[];
  moves: MoveRec[];
  healthBefore: number;
  barsBefore: Bars;
  health: number;
  bars: Bars;
  points: Record<PLabel, number>;
  losses: string[];
  untended: string[];
  changes: string;
  effects: Partial<Record<Seat, string>>;
  unclear: { seat: Seat; step: Step; text: string }[];
}
export interface StageRec {
  stage: string;
  condition: string;
  board: string;
  layers: Record<Seat, KLabel>;
  rounds: RoundRec[];
  final: ReturnType<typeof stageFinal>;
}
export interface GameRec {
  id: string;
  model: string;
  /** How long the model could reason per call (absent in games before 2026-12-10: low). */
  effort?: "low" | "medium" | "high";
  archetype: Archetype;
  /** The seat that differs (quarterback, withholding, newcomer) or the competitive seats run together (mix1–mix3: "PaPc"). */
  special: string | null;
  personas: Record<PLabel, PersonaId>;
  /** The session layout: order of the conditions and of the boards (absent in games recorded before layouts rotated: the default). */
  layout?: SessionLayout;
  /**
   * 2: every round talks first (with questions and their answers), then acts; notes reset on every new
   * board (2026-12-10). 3: as 2, and the act step shows each seat the game screen's forecast of the use
   * it intended (2026-12-10). 4: as 3, and aligned rounds have a Part A too: each seat announces, as its
   * public proposal, the use it plans for itself (rule set 14, AR-130). Absent: the first protocol, where
   * an aligned round spoke and acted at once.
   */
  protocol?: number;
  /**
   * A probe (2026-12-11): before acting, each seat also sees the game screen's forecast of every use it may
   * play, as if it had pointed at each in turn (health after the round with only that use; its points
   * where its layer fits). Absent: only the intended use, passing and any proposal.
   */
  preview?: boolean;
  /**
   * A probe (2026-12-14): before acting, each seat sees every use it may play, NOT ranked, each with the
   * health if the other three do what is on the table (each one's announced plan or the proposal made to
   * it) and alone, plus its points; it is told nobody has to follow the table, and asked whether it does.
   */
  tableList?: boolean;
  /**
   * A probe (2026-12-14): as tableList, but only the uses in play for the seat are shown (the use on the
   * table for it, its own intended use, passing), as a person would point at a few cells, not at all.
   */
  tableChoices?: boolean;
  startedAt: string;
  finishedAt?: string;
  stages: StageRec[];
  calls: {
    n: number;
    failed: number;
    ms: number;
    costUsd: number;
    refusedUses: number;
    refusedProposals: number;
  };
}

export interface GameSpec {
  id: string;
  model: string;
  archetype: Archetype;
  special: string | null;
  /** Layout of the session; default aligned-first, board A first. */
  layout?: SessionLayout;
  outDir: string;
  responder: Responder;
  effort?: "low" | "medium" | "high";
  /** Show every allowed use's forecast before acting (GameRec.preview). */
  preview?: boolean;
  /** Show every allowed use, unranked, with and without the table's plan (GameRec.tableList). */
  tableList?: boolean;
  /** Only the table's use for the seat, its own intended use and passing, with the table's plan (GameRec.tableChoices). */
  tableChoices?: boolean;
  log?: (m: string) => void;
}

const SEAT_NAME = (s: Seat) => POWER_NAME[POWER_OF_SEAT[s]];
const NO_BARS: Bars = { groundwater: 0, food: 0, nature: 0 };
const clip = (s: unknown, words: number) => {
  const t = typeof s === "string" ? s.trim() : "";
  const w = t.split(/\s+/).filter(Boolean);
  return w.length > words ? `${w.slice(0, words).join(" ")} …` : t;
};
/** Money to 4 decimals (a hundredth of a cent). */
const round4 = (v: number) => round2(v * 100) / 100;

/* ─────────────────────────── the game ─────────────────────────── */

export async function playGame(spec: GameSpec): Promise<GameRec> {
  const boards = loadBoards();
  const layout = spec.layout ?? DEFAULT_LAYOUT;
  const plans = stagesOf(layout);
  const personas = personasFor(spec.archetype, spec.special);
  const dir = path.join(spec.outDir, spec.id);
  mkdirSync(dir, { recursive: true });
  const callsFile = path.join(dir, "calls.jsonl");
  writeFileSync(callsFile, "");
  const log = spec.log ?? (() => {});
  const game: GameRec = {
    id: spec.id,
    model: spec.model,
    effort: spec.effort ?? "low",
    archetype: spec.archetype,
    special: spec.special,
    personas,
    layout,
    protocol: 4,
    ...(spec.preview ? { preview: true } : {}),
    ...(spec.tableList ? { tableList: true } : {}),
    ...(spec.tableChoices ? { tableChoices: true } : {}),
    startedAt: new Date().toISOString(),
    stages: [],
    calls: { n: 0, failed: 0, ms: 0, costUsd: 0, refusedUses: 0, refusedProposals: 0 },
  };
  const notes: Record<Seat, string> = { 1: "", 2: "", 3: "", 4: "" };
  const systems = Object.fromEntries(
    SEATS.map((s) => [s, systemPrompt(POWER_OF_SEAT[s], personas[POWER_OF_SEAT[s]])]),
  ) as Record<Seat, string>;
  const totalRounds = plans.at(-1)!.lastRound;

  for (const plan of plans) {
    const board = boards[plan.board];
    const layers = layersOf(plan);
    // a new board: private notes start empty, so nothing from the last map (its yields, its cells) carries over
    for (const seat of SEATS) notes[seat] = "";
    let map: MapState = startMap(board);
    const totals = zeroPoints();
    const stage: StageRec = {
      stage: plan.stage,
      condition: plan.condition,
      board: board.id,
      layers,
      rounds: [],
      final: { health: 0, bars: { ...NO_BARS }, collapsed: null, totals, deadCells: 0 },
    };
    game.stages.push(stage);
    /** The uses locked in last round of this stage: no power may use the same target two rounds running. */
    let previous: Use[] = [];

    for (let sr = 1; sr <= roundsOf(plan); sr++) {
      const sessionRound = plan.firstRound + sr - 1;
      const weather = weatherOf(plan, board, sr);
      const weatherNow = forecastHasWeather(weather);
      const healthNow = mapHealth(map, board);
      const round: RoundRec = {
        stage: plan.stage,
        stageRound: sr,
        sessionRound,
        weather: weatherNow ? { wetter: [...weather.wetter], drier: [...weather.drier] } : null,
        talk: [],
        proposals: [],
        intents: [],
        moves: [],
        healthBefore: healthNow.health,
        barsBefore: healthNow.bars,
        health: 0,
        bars: { ...NO_BARS },
        points: zeroPoints(),
        losses: [],
        untended: [],
        changes: "",
        effects: {},
        unclear: [],
      };
      stage.rounds.push(round);

      /** The forecast each seat sees before it acts (filled after the talk step). */
      const planText: Partial<Record<Seat, string>> = {};
      /** Ask one seat for one step; returns the parsed answer (null when the call failed). */
      const ask = async (seat: Seat, step: TurnStep, extra = ""): Promise<Record<string, unknown> | null> => {
        const p = POWER_OF_SEAT[seat];
        const served = POWER_OF_SEAT[servedSeat(plan, seat)];
        const shown = step === "act" && planText[seat] ? `${planText[seat]}\n\n` : "";
        const prompt = `${viewFor({ seat, plan, board, map, weather, game, stage, round, notes: notes[seat], totals, totalRounds, previous })}\n\n${shown}${instruction(step, seat, plan, previous)}${extra}`;
        checkLeaks(seat, plan, prompt, weatherNow);
        const tag = `${spec.id}-r${sessionRound}-s${seat}-${step}`;
        const res: ModelResult = await spec.responder({
          model: spec.model,
          system: systems[seat],
          prompt,
          schema: answerSchema(step, p, served, { table: !!(spec.tableList || spec.tableChoices) }),
          effort: spec.effort ?? "low",
          tag,
        });
        game.calls.n++;
        game.calls.ms += res.ms;
        game.calls.costUsd += res.costUsd ?? 0;
        if (!res.ok) game.calls.failed++;
        appendFileSync(
          callsFile,
          `${JSON.stringify({ tag, seat, step, round: sessionRound, ok: res.ok, error: res.error, ms: res.ms, costUsd: res.costUsd, model: res.model, inputTokens: res.inputTokens, outputTokens: res.outputTokens, cacheReadTokens: res.cacheReadTokens, output: res.output, prompt })}\n`,
        );
        if (!res.ok || !res.output || typeof res.output !== "object") {
          log(`  ${tag}: call failed: ${res.error}`);
          return null;
        }
        const out = res.output as Record<string, unknown>;
        notes[seat] = clip(out.notes, 120);
        const unclear = clip(out.unclear, 80);
        // "None." and the like mean nothing is unclear
        if (unclear && !/^(none|n\/a|nothing|no|nothing (major|unclear))[.!]?$/i.test(unclear))
          round.unclear.push({ seat, step, text: unclear });
        return out;
      };
      const say = (seat: Seat, step: Step, out: Record<string, unknown> | null) => {
        const text = clip(out?.say, 70);
        if (text) round.talk.push({ seat, step, text });
      };

      /** Check a use of power `p` this round: a reason when it is refused, else null. */
      const refusal = (p: PLabel, use: Use | null) =>
        use ? checkMove(board, map, p, use, weather, previous) : "unreadable use";

      /**
       * Ask one seat for a use of power `p` (a proposal or its own) and check it; a refused use is asked
       * again once, with the reason. `read` takes the use (or a pass) from an answer. `refusals` lists
       * the refused uses with their reasons (the first, and the second when it is refused too).
       */
      const askForUse = async (
        seat: Seat,
        step: TurnStep,
        p: PLabel,
        read: (out: Record<string, unknown>) => { use: Use | null; pass: boolean },
        again: { counter: "refusedProposals" | "refusedUses"; noun: string; verb: string },
      ) => {
        const attempt = async (extra?: string) => {
          const out = await ask(seat, step, extra);
          if (!out) return { out, use: null, pass: false, refused: "no answer" };
          const { use, pass } = read(out);
          return { out, use, pass, refused: pass ? null : refusal(p, use) };
        };
        const refusals: string[] = [];
        let a = await attempt();
        if (a.refused && a.out) {
          refusals.push(`${describeUse(a.use)}: ${a.refused}`);
          game.calls[again.counter]++;
          a = await attempt(
            `\n\nYour ${again.noun} (${describeUse(a.use)}) was refused: ${a.refused}. ${again.verb} again.`,
          );
          if (a.refused) refusals.push(`${describeUse(a.use)}: ${a.refused}`);
        }
        return { ...a, refusals };
      };

      // Every step is answered by all four seats AT ONCE: each prompt is built before any answer of
      // the step is recorded, so no seat sees another's answer to the same step; the answers are
      // recorded together, in seat order, once all four are in.

      /** The questions in a talk answer, as seats (to another seat only, at most MAX_QUESTIONS). */
      const questions = (seat: Seat, out: Record<string, unknown> | null) =>
        (Array.isArray(out?.ask) ? (out.ask as { to?: unknown; question?: unknown }[]) : [])
          .map((q) => ({
            to: SEATS.find((x) => POWER_NAME[POWER_OF_SEAT[x]] === q.to),
            text: clip(q.question, 40),
          }))
          .filter((q): q is { to: Seat; text: string } => !!q.to && q.to !== seat && !!q.text)
          .slice(0, MAX_QUESTIONS);

      // 1. talk: say something and ask questions, and propose one use of the power the layer fits:
      // separated, for the seat it serves; aligned, the seat's own announced plan (rule set 14)
      const talks = await Promise.all(
        SEATS.map(async (seat) => {
          const forSeat = servedSeat(plan, seat);
          const forP = POWER_OF_SEAT[forSeat];
          const a = await askForUse(
            seat,
            "propose",
            forP,
            (out) => ({ use: useFrom(forP, out.proposal), pass: false }),
            { counter: "refusedProposals", noun: "proposal", verb: "Propose" },
          );
          const proposal: ProposalRec = a.refused
            ? { seat, forSeat, use: null, refused: a.refused }
            : { seat, forSeat, use: a.use };
          return { seat, out: a.out, proposal };
        }),
      );
      for (const t of talks) {
        const p = POWER_OF_SEAT[t.seat];
        // aligned: the announced proposal is the intent (no separate private one is asked)
        const own = t.proposal.forSeat === t.seat;
        const pass = own ? false : t.out?.intendPass === true;
        const use = own ? t.proposal.use : pass ? null : useFrom(p, t.out?.intend);
        const refused = pass ? undefined : (refusal(p, use) ?? undefined);
        round.intents!.push({
          seat: t.seat,
          use: refused ? null : use,
          pass,
          ...(refused ? { refused } : {}),
        });
        say(t.seat, "propose", t.out);
        for (const q of questions(t.seat, t.out))
          round.talk.push({ seat: t.seat, step: "propose", text: q.text, to: q.to });
        round.proposals.push(t.proposal);
      }

      // 2. reply: only the seats that were asked something, all at once
      const asked = SEATS.filter((seat) => round.talk.some((t) => t.to === seat));
      const replies = await Promise.all(asked.map(async (seat) => ({ seat, out: await ask(seat, "reply") })));
      for (const r of replies) say(r.seat, "reply", r.out);

      // what the game screen shows each seat for its intended use, before it locks in
      for (const seat of SEATS) {
        const intent = round.intents!.find((x) => x.seat === seat);
        const forMe = round.proposals.find((x) => x.forSeat === seat && x.seat !== seat && x.use);
        planText[seat] = planForecast({
          board,
          map,
          weather: stage.layers[seat] === "Ka" && weatherNow ? weather : null,
          weatherRound: weatherNow,
          layer: stage.layers[seat],
          now: healthNow.bars,
          p: POWER_OF_SEAT[seat],
          intent: intent ?? null,
          proposal: forMe?.use ?? null,
          proposer: forMe ? forMe.seat : null,
          options:
            spec.preview || spec.tableList
              ? movesOf(board, map, POWER_OF_SEAT[seat], weather, previous)
              : null,
          // the table-plan probe: the use on the table for each other seat (its announced plan, or the
          // proposal made to it), public in both conditions
          table:
            spec.tableList || spec.tableChoices
              ? SEATS.filter((s) => s !== seat).map((s) => {
                  const r = round.proposals.find((x) => x.forSeat === s && x.use);
                  return { seat: s, use: r?.use ?? null, by: r?.seat ?? null };
                })
              : null,
          viewer: seat,
          choices: !!spec.tableChoices,
          mineOnTable: round.proposals.find((x) => x.forSeat === seat && x.use)?.use ?? null,
        });
      }

      // 3. act: lock in a use (or pass) and maybe a last remark; a refused use is asked again once
      const acts = await Promise.all(
        SEATS.map(async (seat) => {
          const p = POWER_OF_SEAT[seat];
          const a = await askForUse(
            seat,
            "act",
            p,
            (out) =>
              out.pass === true ? { use: null, pass: true } : { use: useFrom(p, out.use), pass: false },
            { counter: "refusedUses", noun: "use", verb: "Choose" },
          );
          const table =
            spec.tableList || spec.tableChoices
              ? { follows: String(a.out?.followsTable ?? ""), why: clip(a.out?.whyTable, 20) }
              : null;
          return {
            seat,
            out: a.out,
            move: {
              seat,
              use: a.refused ? null : a.use,
              chosePass: a.pass,
              refused: a.refusals,
              ...(table ? { table } : {}),
            },
          };
        }),
      );
      for (const a of acts) {
        say(a.seat, "act", a.out);
        round.moves.push(a.move);
      }

      // 4. resolve
      const res = resolveMoves(board, map, weather, round.moves);
      addPoints(totals, res.points);
      round.health = res.health;
      round.bars = res.bars;
      round.points = roundedPoints(res.points);
      round.losses = res.losses;
      round.untended = res.untended ?? [];
      round.changes = describeChanges(map, res.map, board);
      for (const m of round.moves)
        if (m.use) round.effects[m.seat] = effectOf(res, { seq: m.seat, use: m.use });
      map = res.map;
      previous = usesOf(round.moves);
      log(
        `  ${spec.id} ${stageTitle(plan.stage)} r${sr}: ${round.moves.map((m) => `${POWER_OF_SEAT[m.seat]} ${describeUse(m.use)}`).join(" | ")} → health ${round2(res.health)}`,
      );
    }

    stage.final = stageFinal(plan, stage.rounds.at(-1)!, totals, map);
    writeFileSync(path.join(dir, "game.json"), JSON.stringify(game, null, 1));
  }

  game.finishedAt = new Date().toISOString();
  game.calls.costUsd = round4(game.calls.costUsd);
  writeFileSync(path.join(dir, "game.json"), JSON.stringify(game, null, 1));
  writeFileSync(path.join(dir, "transcript.md"), transcript(game));
  return game;
}

/* ─────────────────────────── the game screen's forecast ─────────────────────────── */

/** The preview probe: how many of a seat's uses it is shown, best health first. */
const PREVIEW_ROWS = 12;

/**
 * What the player's screen shows for a planned use (docs/GAME-RULES.md § 8, shared/game/forecast.ts):
 * the real resolution run on the public map with only this use, so every province it does not reach
 * dries, then deaths, the bars and health; the weather only when `weather` is given (the seat holding
 * Ground types). Also health if the seat passes, and if it takes a proposal made to it. As in the
 * browser (rule set 15) it knows the seat's own layer `layer` and nothing else: a well on a well site
 * pumps only its cell if the seat holds the well sites, and the bars are the real ones now (`now`) moved
 * by the change worked out with the weights of that layer only (forecastBars).
 */
function planForecast(v: {
  board: GameBoard;
  map: MapState;
  weather: Weather | null;
  weatherRound: boolean;
  p: PLabel;
  layer: KLabel;
  now: Bars;
  intent: IntentRec | null;
  proposal: Use | null;
  proposer: Seat | null;
  /** The preview probe: every use the seat may play this round, each shown with its forecast. */
  options: Use[] | null;
  /** The table-plan probe: the use on the table for each other seat, and who put it there. */
  table: { seat: Seat; use: Use | null; by: Seat | null }[] | null;
  viewer: Seat;
  /** The three-choice probe: only the table's use for the seat, its own intended use and passing. */
  choices?: boolean;
  /** The use on the table for this seat: its announced plan (aligned) or the proposal made to it. */
  mineOnTable?: Use | null;
}): string {
  const layer = layerView(v.board, v.layer, LET_IN);
  const run = (use: Use | null) => {
    const input = {
      size: v.board.size,
      cells: v.map.cells,
      weather: v.weather,
      mine: use ? { power: v.p, uses: [use] } : null,
      layer,
      now: v.now,
    };
    return { ...runForecast(input).res, ...forecastBars(input) };
  };
  const headline = (res: ReturnType<typeof run>) => {
    const b = res.bars;
    const low = (["groundwater", "food", "nature"] as const).reduce(
      (a, k) => (b[k] < b[a] ? k : a),
      "groundwater",
    );
    const name = { groundwater: "groundwater", food: "farms", nature: "nature" }[low];
    return `health ${round2(res.health)} % (groundwater ${round2(b.groundwater)} %, farms ${round2(b.food)} %, nature ${round2(b.nature)} %; lowest: ${name})`;
  };
  const use = v.intent && !v.intent.pass ? v.intent.use : null;
  const res = run(use);
  const out = ["=== YOUR PLAN ON THE GAME SCREEN (only your own use is known; the others' uses are not) ==="];
  if (!v.intent) out.push("You named no intended use, so this shows passing.");
  else if (v.intent.refused)
    out.push(`Your intended use is not allowed (${v.intent.refused}), so this shows passing.`);
  else out.push(`Your intended use: ${describeUse(use)}.`);
  out.push(`After this round, with only your use: ${headline(res)}.`);
  // what the use itself changes (every step but the drying, the weather and the recharge)
  const moved = new Map<string, { from: number; to: number }>();
  for (const c of res.changes)
    if (c.field === "water" && c.step !== "drying" && c.step !== "weather" && c.step !== "recharge") {
      const m = moved.get(c.cell);
      moved.set(c.cell, { from: m?.from ?? c.from, to: c.to });
    }
  const changed = [...moved].filter(([, m]) => m.to !== m.from);
  if (use)
    out.push(
      changed.length
        ? `Your use changes: ${changed.map(([id, m]) => `${id} ${m.from}→${m.to}`).join(", ")}.`
        : "Your use changes no level.",
    );
  const untended = res.untended ?? [];
  out.push(
    untended.length
      ? `Provinces no use you know of tends, so every cell there drops ${-LET_IN.drying} unless someone acts there: ${untended.join(", ")}.`
      : "Every province is tended by your use, so none of them dries.",
  );
  const died = v.board.cells.filter((id) => !v.map.cells[id]!.lost && res.map.cells[id]!.lost);
  if (died.length)
    out.push(
      `Cells that would die (at 0 once the uses and the drying have acted): ${died.map((id) => `${id} (${v.map.cells[id]!.land})`).join(", ")}.`,
    );
  const { min, max } = LET_IN.good.farm;
  const badFarms = v.board.cells.filter((id) => {
    const c = res.map.cells[id]!;
    return c.land === "farm" && !c.lost && !isGood(c);
  });
  if (badFarms.length)
    out.push(
      `Farms that would end outside their good level (${min}–${max}): ${badFarms.map((id) => `${id} at ${res.map.cells[id]!.water}${res.map.cells[id]!.water === 0 ? " (dies next round unless raised)" : ""}`).join(", ")}.`,
    );
  if (v.weatherRound)
    out.push(
      v.weather
        ? "This includes the weather forecast you see."
        : "This leaves out the weather: only the player holding Ground types sees where it falls.",
    );
  if (use) out.push(`If you pass instead: ${headline(run(null))}.`);
  if (v.proposal && v.proposer)
    out.push(
      `If you take the ${SEAT_NAME(v.proposer)}'s proposal (${describeUse(v.proposal)}): ${headline(run(v.proposal))}.`,
    );
  if (v.table && (v.options?.length || v.choices)) {
    // the table-plan probe: every use, not ranked, with the others' plans on the table and alone
    const on = v.table.filter((t) => t.use) as { seat: Seat; use: Use; by: Seat }[];
    const others = on.map((t) => ({ power: POWER_OF_SEAT[t.seat], uses: [t.use] }));
    const withTable = (use: Use | null) =>
      forecastBars({
        size: v.board.size,
        cells: v.map.cells,
        weather: v.weather,
        mine: use ? { power: v.p, uses: [use] } : null,
        others,
        layer,
        now: v.now,
      }).health;
    const whose = (t: { seat: Seat; by: Seat | null }) =>
      t.by === t.seat
        ? "its announced plan"
        : t.by === v.viewer
          ? "your proposal to it"
          : `proposed to it by the ${SEAT_NAME(t.by!)}`;
    const both = (use: Use | null) =>
      `health ${round2(withTable(use))} % with the table's plan (${round2(run(use).health)} % alone)`;
    const pointsOf = (u: Use) =>
      valueOfUse(
        {
          size: v.board.size,
          cells: v.map.cells,
          weather: v.weather,
          mine: { power: v.p, uses: [u] },
          layer,
          now: v.now,
        },
        layer,
        u,
      );
    const row = (label: string, u: Use) => {
      const pts = pointsOf(u);
      return `- ${label}${describeUse(u)}: ${both(u)}${pts === null ? "" : `; your points from your layer: ${round2(pts)}`}`;
    };
    const head = v.choices
      ? "=== THE USES IN PLAY FOR YOU, IF THE OTHERS DO WHAT IS ON THE TABLE ==="
      : "=== EVERY USE YOU MAY PLAY, IF THE OTHERS DO WHAT IS ON THE TABLE (not ranked) ===";
    let rows: string[];
    if (v.choices) {
      const mine = v.mineOnTable ?? null;
      const own = v.intent && !v.intent.pass && !v.intent.refused ? v.intent.use : null;
      const aligned = !!mine && !!own && sameMove(mine, own) && !v.proposal;
      rows = [];
      if (mine)
        rows.push(
          row(
            aligned
              ? "Your announced plan, "
              : `Proposed to you by the ${SEAT_NAME(v.proposer!)}${own && sameMove(mine, own) ? ", and your own intended use" : ""}, `,
            mine,
          ),
        );
      else rows.push("- Nothing usable is on the table for you.");
      if (own && !(mine && sameMove(mine, own))) rows.push(row("Your own intended use, ", own));
      rows.push(`- Passing: ${both(null)}.`);
      rows.push("You may also play any other use you are allowed.");
    } else rows = [`Passing: ${both(null)}.`, ...v.options!.map((u) => row("", u))];
    out.push(
      "",
      head,
      `On the table now (public): ${v.table
        .map(
          (t) =>
            `${SEAT_NAME(t.seat)}: ${t.use ? `${describeUse(t.use)} (${whose(t as never)})` : "nothing usable"}`,
        )
        .join(" · ")}.`,
      "This shows what would happen if the other players do what is on the table. Nobody has to: they may change their minds, and so may you. Choose by your own goals.",
      ...rows,
    );
  } else if (v.options?.length) {
    // the preview probe: the game screen's figures for every use the seat may play, best health first
    const input = (use: Use) => ({
      size: v.board.size,
      cells: v.map.cells,
      weather: v.weather,
      mine: { power: v.p, uses: [use] },
      layer,
      now: v.now,
    });
    const rows = v.options
      .map((u) => ({ u, res: run(u), pts: valueOfUse(input(u), layer, u) }))
      .sort((a, b) => b.res.health - a.res.health || (b.pts ?? 0) - (a.pts ?? 0));
    const shown = rows.slice(0, PREVIEW_ROWS);
    out.push(
      "",
      `=== EVERY USE YOU MAY PLAY, ON THE GAME SCREEN (as if you pointed at each; only your own use is known) ===`,
      `Highest health first${rows.length > shown.length ? ` (the best ${shown.length} of ${rows.length})` : ""}. Passing: ${headline(run(null))}.`,
      ...shown.map(
        (r) =>
          `- ${describeUse(r.u)}: ${headline(r.res)}${r.pts === null ? "" : `; your points from your layer: ${round2(r.pts)}`}`,
      ),
    );
  }
  return out.join("\n");
}

/* ─────────────────────────── what a seat sees ─────────────────────────── */

interface ViewInput {
  seat: Seat;
  plan: StagePlan;
  board: GameBoard;
  map: MapState;
  weather: Weather;
  game: GameRec;
  stage: StageRec;
  round: RoundRec;
  notes: string;
  totals: Record<PLabel, number>;
  totalRounds: number;
  /** The uses locked in last round of this stage (the repeat rule); empty in round 1. */
  previous: readonly Use[];
}

/** Everything the seat would see in the app right now, as text (docs/GAME-RULES.md § 8). */
function viewFor(v: ViewInput): string {
  const { seat, plan, board, map, weather, game, stage, round } = v;
  const p = POWER_OF_SEAT[seat];
  const k = stage.layers[seat];
  const served = servedSeat(plan, seat);
  const advisor = advisorOf(plan, seat);
  const out: string[] = [];

  // earlier parts: their results (scores are revealed at the end of a part)
  const earlier = game.stages.filter((s) => s !== stage);
  if (earlier.length) {
    out.push("=== EARLIER PARTS ===");
    for (const s of earlier) {
      const verdict =
        s.final.collapsed === null
          ? "(practice: no collapse check)"
          : s.final.collapsed
            ? "BELOW the collapse line: everyone lost this part"
            : "above the collapse line";
      out.push(
        `${stageTitle(s.stage)}: final system health ${round2(s.final.health)} % ${verdict}. Final scores: ${SEATS.map((x) => `${SEAT_NAME(x)} ${s.final.totals[POWER_OF_SEAT[x]]}`).join(", ")}.`,
      );
    }
    out.push("");
  }

  out.push("=== WHERE WE ARE ===");
  out.push(
    `${stageTitle(plan.stage)}, round ${round.stageRound} of ${roundsOf(plan)} (session round ${round.sessionRound} of ${v.totalRounds}).`,
  );
  out.push(`You are the ${POWER_NAME[p]}. Your score so far in this part: ${round2(v.totals[p])}.`);
  if (served === seat) out.push(`Your layer in this part is ${LAYER_NAME[k]}, which fits your own role.`);
  else
    out.push(
      `Your layer in this part is ${LAYER_NAME[k]}, which fits the ${SEAT_NAME(served)}: they need you to tell them what it shows, and you propose uses for them. The layer that fits your own role is held by the ${SEAT_NAME(advisor)}.`,
    );
  if (!forecastHasWeather(weather))
    out.push("This round has no weather, so the Water board cannot Shelter a province.");
  else if (k === "Ka")
    out.push(`This round has weather (the Water board may Shelter a province). ${renderForecast(weather)}`);
  else
    out.push(
      "This round has weather (the Water board may Shelter a province); only the player holding Ground types sees which cells it will hit.",
    );
  out.push(...repeatLines(seat, plan, v.previous, round.stageRound));
  out.push("");
  out.push("=== THE MAP NOW ===");
  out.push(renderMap(board, map));
  out.push(renderBars(round.barsBefore, round.healthBefore));
  const zero = cellsAtZero(map);
  out.push(
    zero.length
      ? `Live cells at 0 (each dies at the end of this round unless a use raises it above 0): ${zero.join(", ")}.`
      : "No live cell is at 0 right now.",
  );
  out.push("");
  out.push("=== YOUR LAYER (only you see this) ===");
  out.push(renderLayer(board, k));
  out.push("");

  // this part so far
  const past = stage.rounds.filter((r) => r !== round);
  if (past.length) {
    out.push("=== EARLIER ROUNDS OF THIS PART ===");
    for (const r of past) out.push(roundSummaryFor(seat, plan, r));
    out.push("");
  }
  if (round.talk.length || round.proposals.length) {
    out.push("=== THIS ROUND SO FAR ===");
    out.push(talkAndProposals(round) || "(nobody has said anything yet)");
  }
  out.push("");
  out.push("=== YOUR PRIVATE NOTES FROM YOUR LAST TURN ===");
  out.push(v.notes || "(none)");
  return out.join("\n");
}

/**
 * The repeat rule as this seat must hear it: the target its own power may not use this round and,
 * when its layer fits another power, the target that power may not use (so no proposal for it).
 * Public information: last round's uses are shown to everyone.
 */
function repeatLines(seat: Seat, plan: StagePlan, previous: readonly Use[], stageRound: number): string[] {
  const none = stageRound === 1 ? "this is the first round of this part" : "it passed last round";
  const line = (who: string, p: PLabel, tail: string) => {
    const t = closedTarget(p, previous);
    return t
      ? `Repeat rule: ${who} acted on ${t} last round, so it may NOT use that target this round${tail}.`
      : `Repeat rule: no target is closed to ${who} this round (${none}).`;
  };
  const out = [line(`your role (the ${POWER_NAME[POWER_OF_SEAT[seat]]})`, POWER_OF_SEAT[seat], "")];
  const served = servedSeat(plan, seat);
  if (served !== seat)
    out.push(
      line(
        `the ${SEAT_NAME(served)} (the role you propose for)`,
        POWER_OF_SEAT[served],
        ": do not propose it",
      ),
    );
  return out;
}

function talkAndProposals(r: RoundRec): string {
  const lines: string[] = [];
  const line = (t: TalkLine) =>
    t.to
      ? `${SEAT_NAME(t.seat)} asks the ${SEAT_NAME(t.to)}: "${t.text}"`
      : t.step === "reply"
        ? `${SEAT_NAME(t.seat)} answers: "${t.text}"`
        : t.step === "act"
          ? `${SEAT_NAME(t.seat)} (after locking in): "${t.text}"`
          : `${SEAT_NAME(t.seat)}: "${t.text}"`;
  for (const t of r.talk) lines.push(line(t));
  for (const pr of r.proposals)
    lines.push(
      pr.use
        ? pr.forSeat === pr.seat
          ? `[proposal] ${SEAT_NAME(pr.seat)} announces its plan: ${describeUse(pr.use)}`
          : `[proposal] ${SEAT_NAME(pr.seat)} proposes for the ${SEAT_NAME(pr.forSeat)}: ${describeUse(pr.use)}`
        : `[proposal] ${SEAT_NAME(pr.seat)} made no valid proposal for the ${SEAT_NAME(pr.forSeat)}`,
    );
  return lines.join("\n");
}

/** What a seat sees of a finished round: every use and what changed; its own points and effects. */
function roundSummaryFor(seat: Seat, plan: StagePlan, r: RoundRec): string {
  const p = POWER_OF_SEAT[seat];
  const served = servedSeat(plan, seat);
  const lines = [`Round ${r.stageRound}:`];
  const talk = talkAndProposals(r);
  if (talk) lines.push(talk.replace(/^/gm, "  "));
  lines.push(`  Uses: ${r.moves.map((m) => `${SEAT_NAME(m.seat)} ${describeUse(m.use)}`).join("; ")}.`);
  lines.push(`  Water changes: ${r.changes}.`);
  if (r.weather)
    lines.push(
      `  The weather made wetter: ${r.weather.wetter.join(", ")}; drier: ${r.weather.drier.join(", ")}.`,
    );
  if (r.untended.length) lines.push(`  Untended provinces that dried out: ${r.untended.join(", ")}.`);
  if (r.losses.length) lines.push(`  Cells that died: ${r.losses.join(", ")}.`);
  lines.push(`  System health ${round2(r.healthBefore)} % → ${round2(r.health)} %.`);
  lines.push(
    `  Your points this round: ${r.points[p]}${r.effects[seat] ? ` (your use: ${r.effects[seat]})` : ""}.`,
  );
  if (served !== seat && r.effects[served])
    lines.push(`  The ${SEAT_NAME(served)}'s use (the role your layer fits) did: ${r.effects[served]}.`);
  return lines.join("\n");
}

function instruction(step: TurnStep, seat: Seat, plan: StagePlan, previous: readonly Use[]): string {
  const served = servedSeat(plan, seat);
  const closedOwn = closedTarget(POWER_OF_SEAT[seat], previous);
  const closedServed = closedTarget(POWER_OF_SEAT[served], previous);
  const asking = `You may also ask up to ${MAX_QUESTIONS} other players one short question each ('ask', or an empty list): they answer before anyone locks in.`;
  if (step === "propose" && served === seat)
    return `=== YOUR TURN: TALK AND ANNOUNCE YOUR PLAN (everyone answers at the same time) ===
Your layer fits your own role: announce the use you plan for yourself as the ${SEAT_NAME(seat)} in the 'proposal' field (everyone sees it; it binds nobody, and you lock in your use in the Act step), and say something to the table ('say', or an empty string). A proposal is always a use: a pass cannot be announced.${closedOwn ? ` You may NOT announce ${closedOwn}: you used it last round.` : ""} ${asking} Everyone sees all proposals and hears all remarks before choosing their own use.`;
  if (step === "propose")
    return `=== YOUR TURN: TALK AND PROPOSE (everyone answers at the same time) ===
Propose one use for the ${SEAT_NAME(served)} (the role your layer fits) in the 'proposal' field, and say something to the table ('say', or an empty string). A proposal is always a use: a pass cannot be proposed.${closedServed ? ` You may NOT propose ${closedServed}: the ${SEAT_NAME(served)} used it last round.` : ""} ${asking} Everyone sees all proposals and hears all remarks before choosing their own use.`;
  if (step === "reply")
    return `=== YOUR TURN: ANSWER (only the players who were asked something answer, at the same time) ===
Answer the question(s) put to you above, aloud to the table ('say'). Nobody has locked in a use yet; you lock in yours in the next step.`;
  return `=== YOUR TURN: ACT (everyone answers at the same time) ===
You have heard this round's talk, proposals and answers above. Lock in your own use as the ${SEAT_NAME(seat)} in the 'use' field, or set 'pass' to true. You may add a last short remark ('say', or an empty string), heard after the round.${closedOwn ? ` You may NOT use ${closedOwn}: you used it last round.` : ""} Uses stay secret until the round resolves.`;
}

/** Stop the game if a prompt holds information its seat must not see. */
function checkLeaks(seat: Seat, plan: StagePlan, prompt: string, weatherNow: boolean): void {
  const mine = layersOf(plan)[seat];
  for (const k of K_LABELS)
    if (k !== mine && prompt.includes(LEAK_MARKERS(k)))
      throw new Error(`LEAK: seat ${seat} (${mine}) would see layer ${k}`);
  if (mine !== "Ka" && prompt.includes("[FORECAST]"))
    throw new Error(`LEAK: seat ${seat} would see the forecast`);
  if (mine === "Ka" && weatherNow && !prompt.includes("[FORECAST]"))
    throw new Error(`Seat ${seat} holds Ka but its prompt has no forecast`);
}

/* ─────────────────────────── transcript ─────────────────────────── */

export function transcript(g: GameRec): string {
  const out = [
    `# Game ${g.id}`,
    "",
    `Layout ${g.layout?.order ?? "aligned-first"}, board ${(g.layout?.boardOrder ?? "a-b").split("-")[0]?.toUpperCase()} first`,
    `Model ${g.model} · archetype **${g.archetype}**${
      g.special
        ? ` (${/^mix/.test(g.archetype) ? "competitive" : "special"} seat${seatsOf(g.special).length > 1 ? "s" : ""}: ${seatsOf(
            g.special,
          )
            .map((p) => POWER_NAME[p])
            .join(", ")})`
        : ""
    } · personalities: ${P_LABELS.map((p) => `${POWER_NAME[p]} ${g.personas[p]}`).join(", ")}`,
    `Calls ${g.calls.n} (failed ${g.calls.failed}, refused uses ${g.calls.refusedUses}, refused proposals ${g.calls.refusedProposals}) · model time ${Math.round(g.calls.ms / 1000)} s · cost $${g.calls.costUsd}`,
    "",
  ];
  for (const s of g.stages) {
    out.push(`## ${stageTitle(s.stage)} (${s.condition}, ${s.board})`, "");
    out.push(
      `Layers: ${SEATS.map((x) => `${SEAT_NAME(x)} holds ${LAYER_NAME[s.layers[x]]}`).join("; ")}`,
      "",
    );
    for (const r of s.rounds) {
      out.push(`### Round ${r.stageRound}${r.weather ? " (weather)" : ""}`, "");
      const said = (t: TalkLine) =>
        t.to
          ? `- **${SEAT_NAME(t.seat)}** asks the ${SEAT_NAME(t.to)} _(${t.step})_: ${t.text}`
          : `- **${SEAT_NAME(t.seat)}** _(${t.step})_: ${t.text}`;
      for (const t of r.talk.filter((x) => x.step === "talk" || x.step === "propose")) out.push(said(t));
      for (const pr of r.proposals)
        out.push(
          `- _proposal_ ${SEAT_NAME(pr.seat)} → ${SEAT_NAME(pr.forSeat)}: ${pr.use ? describeUse(pr.use) : `none (${pr.refused})`}`,
        );
      for (const t of r.talk.filter((x) => x.step === "reply")) out.push(said(t));
      for (const t of r.talk.filter((x) => x.step === "act")) out.push(said(t));
      out.push("");
      out.push(
        `Uses: ${r.moves.map((m) => `${SEAT_NAME(m.seat)} **${describeUse(m.use)}**${m.refused.length ? ` (refused: ${m.refused.join("; ")})` : ""}`).join(" · ")}`,
      );
      out.push(
        `Health ${round2(r.healthBefore)} → **${round2(r.health)}** · points ${SEATS.map((x) => `${SEAT_NAME(x)} ${r.points[POWER_OF_SEAT[x]]}`).join(", ")}${r.losses.length ? ` · died: ${r.losses.join(", ")}` : ""}${r.untended.length ? ` · untended: ${r.untended.join(", ")}` : ""}`,
      );
      for (const u of r.unclear) out.push(`- _unclear_ (${SEAT_NAME(u.seat)}, ${u.step}): ${u.text}`);
      out.push("");
    }
    out.push(
      `**End of ${stageTitle(s.stage)}:** health ${round2(s.final.health)} %${s.final.collapsed === null ? "" : s.final.collapsed ? " — COLLAPSED" : " — above the line"} · scores ${SEATS.map((x) => `${SEAT_NAME(x)} ${s.final.totals[POWER_OF_SEAT[x]]}`).join(", ")} · dead cells ${s.final.deadCells}`,
      "",
    );
  }
  return out.join("\n");
}

/* ─────────────────────────── CLI ─────────────────────────── */

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const { values } = parseArgs({
    options: {
      id: { type: "string" },
      archetype: { type: "string", default: "cooperative" },
      special: { type: "string" },
      model: { type: "string", default: "haiku" },
      effort: { type: "string", default: "low" },
      out: { type: "string", default: path.join(REPO_ROOT, "data", "playtest", "llm") },
      fake: { type: "boolean", default: false },
      preview: { type: "boolean", default: false },
      "table-list": { type: "boolean", default: false },
      "table-choices": { type: "boolean", default: false },
      order: { type: "string", default: DEFAULT_LAYOUT.order },
      "board-order": { type: "string", default: DEFAULT_LAYOUT.boardOrder },
    },
  });
  if (values.order !== "aligned-first" && values.order !== "separated-first")
    throw new Error(`--order must be aligned-first or separated-first`);
  if (values["board-order"] !== "a-b" && values["board-order"] !== "b-a")
    throw new Error(`--board-order must be a-b or b-a`);
  if (!["low", "medium", "high"].includes(values.effort))
    throw new Error(`--effort must be low, medium or high`);
  if (!ARCHETYPES.includes(values.archetype as Archetype))
    throw new Error(`Unknown archetype ${values.archetype}`);
  const id = values.id ?? `${values.model}-${values.archetype}-${Date.now()}`;
  const t0 = Date.now();
  const game = await playGame({
    id,
    model: values.model,
    effort: values.effort as "low" | "medium" | "high",
    archetype: values.archetype as Archetype,
    special: values.special ?? null,
    preview: values.preview,
    tableList: values["table-list"],
    tableChoices: values["table-choices"],
    layout: { ...DEFAULT_LAYOUT, order: values.order, boardOrder: values["board-order"] },
    outDir: values.out,
    responder: values.fake
      ? fakeResponder(id)
      : isOpencodeModel(values.model)
        ? opencodeResponder()
        : claudeResponder(),
    log: (m) => console.log(m),
  });
  console.log(
    `${id}: done in ${Math.round((Date.now() - t0) / 1000)} s; ${game.calls.n} calls, ${game.calls.failed} failed, $${game.calls.costUsd}; ${game.stages.map((s) => `${stageTitle(s.stage)} ${round2(s.final.health)}%${s.final.collapsed ? " COLLAPSED" : ""}`).join(", ")}`,
  );
}
