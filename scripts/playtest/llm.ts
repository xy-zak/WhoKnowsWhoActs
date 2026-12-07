/**
 * LLM PLAYTEST — four language-model seats play one whole session of the water game.
 *
 *   npx tsx scripts/playtest/llm.ts --id NAME --archetype A [--special Pa] [--model haiku] [--fake]
 *                                   [--order aligned-first|separated-first] [--board-order a-b|b-a]
 *
 * A session is the server's default layout unless told otherwise: Practice (aligned, practice board),
 * Setup 1 (aligned, board A, 6 rounds), Practice (separated D1, practice board), Setup 2 (separated
 * D1, board B, 6 rounds). The layout (which condition first, which board first) is recorded in game.json. Each round:
 *   1. propose  separated rounds only: all four seats at once say something and propose one use for
 *               the seat their layer fits (checked like the server checks it)
 *   2. act      all four seats at once, having heard step 1, say something and lock in their use or
 *               pass (checked; a refused use is asked again once with the reason, then counts as a pass)
 *   3. resolve  the shared rules resolve the round; every seat gets the summary the app shows it
 * So an aligned round is one step and a separated round two: 21 steps per session. Each call runs at
 * low effort.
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
import { effectOf, forecastHasWeather, K_LABELS, type KLabel, type PLabel, type Use } from "@wkwa/shared";
import { claudeResponder, type ModelResult, type Responder } from "./claude";
import {
  addPoints,
  advisorOf,
  type Bars,
  checkMove,
  DEFAULT_LAYOUT,
  type GameBoard,
  hasProposals,
  LAYER_NAME,
  layersOf,
  loadBoards,
  type MapState,
  mapHealth,
  P_LABELS,
  POWER_NAME,
  POWER_OF_SEAT,
  REPO_ROOT,
  resolveMoves,
  round2,
  roundedPoints,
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
import {
  ARCHETYPES,
  type Archetype,
  answerSchema,
  cellsAtZero,
  closedTarget,
  describeChanges,
  describeUse,
  LEAK_MARKERS,
  type PersonaId,
  personasFor,
  renderBars,
  renderForecast,
  renderLayer,
  renderMap,
  type Step,
  systemPrompt,
  useFrom,
} from "./prompts";

/* ─────────────────────────── records ─────────────────────────── */

export interface TalkLine {
  seat: Seat;
  step: Step;
  text: string;
}
export interface ProposalRec {
  seat: Seat;
  forSeat: Seat;
  use: Use | null;
  refused?: string;
}
export interface MoveRec {
  seat: Seat;
  use: Use | null;
  /** The model asked to pass (as opposed to a refused use counted as a pass). */
  chosePass: boolean;
  refused: string[];
}
export interface RoundRec {
  stage: string;
  stageRound: number;
  sessionRound: number;
  weather: { wetter: string[]; drier: string[] } | null;
  talk: TalkLine[];
  proposals: ProposalRec[];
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
  archetype: Archetype;
  special: PLabel | null;
  personas: Record<PLabel, PersonaId>;
  /** The session layout: order of the conditions and of the boards (absent in games recorded before layouts rotated: the default). */
  layout?: SessionLayout;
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
  special: PLabel | null;
  /** Layout of the session; default aligned-first, board A first. */
  layout?: SessionLayout;
  outDir: string;
  responder: Responder;
  effort?: "low" | "medium" | "high";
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
    archetype: spec.archetype,
    special: spec.special,
    personas,
    layout,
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
      const healthNow = mapHealth(map);
      const round: RoundRec = {
        stage: plan.stage,
        stageRound: sr,
        sessionRound,
        weather: weatherNow ? { wetter: [...weather.wetter], drier: [...weather.drier] } : null,
        talk: [],
        proposals: [],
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

      /** Ask one seat for one step; returns the parsed answer (null when the call failed). */
      const ask = async (seat: Seat, step: Step, extra = ""): Promise<Record<string, unknown> | null> => {
        const p = POWER_OF_SEAT[seat];
        const served = POWER_OF_SEAT[servedSeat(plan, seat)];
        const prompt = `${viewFor({ seat, plan, board, map, weather, game, stage, round, notes: notes[seat], totals, totalRounds, previous })}\n\n${instruction(step, seat, plan, previous)}${extra}`;
        checkLeaks(seat, plan, prompt, weatherNow);
        const tag = `${spec.id}-r${sessionRound}-s${seat}-${step}`;
        const res: ModelResult = await spec.responder({
          model: spec.model,
          system: systems[seat],
          prompt,
          schema: answerSchema(step, p, served),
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
        step: Step,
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

      // 1. propose (separated rounds): say something and propose one use for the seat the layer fits
      if (hasProposals(plan)) {
        const answers = await Promise.all(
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
            return { seat, forSeat, ...a };
          }),
        );
        for (const a of answers) {
          say(a.seat, "propose", a.out);
          round.proposals.push(
            a.refused
              ? { seat: a.seat, forSeat: a.forSeat, use: null, refused: a.refused }
              : { seat: a.seat, forSeat: a.forSeat, use: a.use },
          );
        }
      }

      // 2. act: say something and lock in a use (or pass); a refused use is asked again once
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
          return {
            seat,
            out: a.out,
            move: { seat, use: a.refused ? null : a.use, chosePass: a.pass, refused: a.refusals },
          };
        }),
      );
      for (const a of acts) {
        say(a.seat, "act", a.out);
        round.moves.push(a.move);
      }

      // 3. resolve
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
  if (round.proposals.length) {
    out.push("=== THIS ROUND SO FAR (the propose step) ===");
    out.push(talkAndProposals(round));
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
  for (const t of r.talk) lines.push(`${SEAT_NAME(t.seat)}: "${t.text}"`);
  for (const pr of r.proposals)
    lines.push(
      pr.use
        ? `[proposal] ${SEAT_NAME(pr.seat)} proposes for the ${SEAT_NAME(pr.forSeat)}: ${describeUse(pr.use)}`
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

function instruction(step: Step, seat: Seat, plan: StagePlan, previous: readonly Use[]): string {
  const served = servedSeat(plan, seat);
  const closedOwn = closedTarget(POWER_OF_SEAT[seat], previous);
  const closedServed = closedTarget(POWER_OF_SEAT[served], previous);
  if (step === "propose")
    return `=== YOUR TURN: PROPOSE (everyone answers at the same time) ===
Propose one use for the ${SEAT_NAME(served)} (the role your layer fits) in the 'proposal' field, and say something to the table ('say', or an empty string). A proposal is always a use: a pass cannot be proposed.${closedServed ? ` You may NOT propose ${closedServed}: the ${SEAT_NAME(served)} used it last round.` : ""} Everyone sees all proposals and hears all remarks before choosing their own use.`;
  const after = hasProposals(plan)
    ? "You have heard this round's remarks and proposals above."
    : "There is no propose step this round: everyone speaks and locks in at the same time, so what you say now is heard after this round's uses are chosen and matters for the next rounds.";
  return `=== YOUR TURN: ACT (everyone answers at the same time) ===
${after} Lock in your own use as the ${SEAT_NAME(seat)} in the 'use' field, or set 'pass' to true, and say something to the table ('say', or an empty string).${closedOwn ? ` You may NOT use ${closedOwn}: you used it last round.` : ""} Uses stay secret until the round resolves.`;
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
    `Model ${g.model} · archetype **${g.archetype}**${g.special ? ` (special seat: ${POWER_NAME[g.special]})` : ""} · personalities: ${P_LABELS.map((p) => `${POWER_NAME[p]} ${g.personas[p]}`).join(", ")}`,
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
      for (const t of r.talk.filter((x) => x.step === "propose"))
        out.push(`- **${SEAT_NAME(t.seat)}** _(propose)_: ${t.text}`);
      for (const pr of r.proposals)
        out.push(
          `- _proposal_ ${SEAT_NAME(pr.seat)} → ${SEAT_NAME(pr.forSeat)}: ${pr.use ? describeUse(pr.use) : `none (${pr.refused})`}`,
        );
      for (const t of r.talk.filter((x) => x.step === "act"))
        out.push(`- **${SEAT_NAME(t.seat)}** _(act)_: ${t.text}`);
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
      out: { type: "string", default: path.join(REPO_ROOT, "data", "playtest", "llm") },
      fake: { type: "boolean", default: false },
      order: { type: "string", default: DEFAULT_LAYOUT.order },
      "board-order": { type: "string", default: DEFAULT_LAYOUT.boardOrder },
    },
  });
  if (values.order !== "aligned-first" && values.order !== "separated-first")
    throw new Error(`--order must be aligned-first or separated-first`);
  if (values["board-order"] !== "a-b" && values["board-order"] !== "b-a")
    throw new Error(`--board-order must be a-b or b-a`);
  if (!ARCHETYPES.includes(values.archetype as Archetype))
    throw new Error(`Unknown archetype ${values.archetype}`);
  const id = values.id ?? `${values.model}-${values.archetype}-${Date.now()}`;
  const t0 = Date.now();
  const game = await playGame({
    id,
    model: values.model,
    archetype: values.archetype as Archetype,
    special: (values.special as PLabel | undefined) ?? null,
    layout: { ...DEFAULT_LAYOUT, order: values.order, boardOrder: values["board-order"] },
    outDir: values.out,
    responder: values.fake ? fakeResponder(id) : claudeResponder(),
    log: (m) => console.log(m),
  });
  console.log(
    `${id}: done in ${Math.round((Date.now() - t0) / 1000)} s; ${game.calls.n} calls, ${game.calls.failed} failed, $${game.calls.costUsd}; ${game.stages.map((s) => `${stageTitle(s.stage)} ${round2(s.final.health)}%${s.final.collapsed ? " COLLAPSED" : ""}`).join(", ")}`,
  );
}
