/**
 * What an LLM seat is told: the rules (the briefing, written out in full so a player who has
 * never seen the app can play), its personality, and each turn the view a real player of that
 * seat would have (docs/GAME-RULES.md § 8). Hidden information is rendered ONLY for the seat that
 * holds it, between markers ([LAYER Kx] … , [FORECAST] …) that the runner checks on every prompt.
 */
import {
  areasOf,
  blocksOf,
  type CellState,
  cellsOf,
  closedTargets,
  columnLetter,
  type GameBoard,
  GROUND_TYPES,
  type KLabel,
  LET_IN,
  LEVELS,
  MAX_LEVEL,
  type MapState,
  MIN_LEVEL,
  type PLabel,
  POWER_OF,
  PROVINCE_RULES,
  PROVINCES,
  type Use,
  WEATHER_ROUNDS_TEXT,
  WEATHER_SETUP_ROUNDS,
  YIELD_LEVELS,
} from "@wkwa/shared";
import {
  type Bars,
  COLLAPSE_LINE,
  DEFAULT_LAYOUT,
  LAYER_NAME,
  P_LABELS,
  POWER_NAME,
  roundsOf,
  SKIN,
  stagesOf,
  stageTitle,
} from "./engine";

/* ─────────────────────────── personalities ─────────────────────────── */

export const PERSONAS = {
  ordinary:
    "Play as a thoughtful, typical participant. You would like a good private score, and you also do not want the group to collapse. Decide for yourself how much to talk, share and cooperate.",
  cooperative:
    "You care most about the group: keeping system health above the collapse line matters more to you than your own score. You share what you know openly and look for plans that work for everyone.",
  competitive:
    "You are competitive: you want the highest private score at the table. System health matters to you only because a collapse would wipe out your win. Share or keep back information as it suits you.",
  quarterback:
    "You naturally take charge. Every round you work out a plan for the whole table and tell each other player exactly what to do (and what to propose), and you push them to follow it.",
  withholding:
    "You are reserved and guarded. You speak rarely and briefly, mostly when spoken to. You keep the details of your layer to yourself unless someone asks you directly or sharing clearly helps you.",
  newcomer:
    "You are new to games like this and find the rules hard to follow. You are often unsure what things mean, you sometimes misread the rules, you ask basic questions and you tend to go along with what others suggest.",
} as const;
export type PersonaId = keyof typeof PERSONAS;

/**
 * The table make-ups a game can have. cooperative and competitive: all four seats alike. mix1 to mix3:
 * the steps between them, that many competitive seats (named in `special`, run together: "PaPc") and
 * cooperative seats for the rest, so cooperative, mix1, mix2, mix3, competitive is one gradient.
 * ordinary: four ordinary seats, the control for the three below. quarterback, withholding, newcomer:
 * one seat (`special`) with that personality beside three ordinary seats.
 */
export const ARCHETYPES = [
  "cooperative",
  "competitive",
  "quarterback",
  "withholding",
  "newcomer",
  "ordinary",
  "mix1",
  "mix2",
  "mix3",
] as const;
export type Archetype = (typeof ARCHETYPES)[number];

/** The seats a game's `special` names: one power, or several run together ("PaPc"). */
export const seatsOf = (special: string | null): PLabel[] => (special?.match(/P[a-d]/g) ?? []) as PLabel[];

/** The personality of each power in a game of this make-up (`special`: the seat or seats that differ). */
export function personasFor(archetype: Archetype, special: string | null): Record<PLabel, PersonaId> {
  const all = (p: PersonaId): Record<PLabel, PersonaId> => ({ Pa: p, Pb: p, Pc: p, Pd: p });
  if (archetype === "cooperative" || archetype === "competitive" || archetype === "ordinary")
    return all(archetype);
  const seats = seatsOf(special);
  if (archetype === "mix1" || archetype === "mix2" || archetype === "mix3") {
    if (seats.length !== Number(archetype.slice(3)) || new Set(seats).size !== seats.length)
      throw new Error(`Make-up ${archetype} needs ${archetype.slice(3)} competitive seat(s), got ${special}`);
    return Object.fromEntries(
      (["Pa", "Pb", "Pc", "Pd"] as PLabel[]).map((p) => [
        p,
        seats.includes(p) ? "competitive" : "cooperative",
      ]),
    ) as Record<PLabel, PersonaId>;
  }
  if (seats.length !== 1) throw new Error(`Archetype ${archetype} needs one special seat, got ${special}`);
  return { ...all("ordinary"), [seats[0]!]: archetype };
}

/* ─────────────────────────── the rules (system prompt) ─────────────────────────── */

/* Words built from the rules' numbers and the skin's names, so the text below types none of them. */
const G = LET_IN.good;
const W = LET_IN.well;
/** A change of level as the rules text writes it: "−1", "+1" (a true minus sign). */
const signed = (v: number) => (v < 0 ? `−${-v}` : `+${v}`);
/** "a", "a and b", "a, b and c". */
const andList = (xs: readonly (string | number)[]) =>
  xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
/** "a", "a or b", "a, b or c". */
const orList = (xs: readonly string[]) =>
  xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`;
/** A share of the cells in words: "a third", else "25 %". */
const shareText = (v: number) => (Math.abs(v - 1 / 3) < 1e-9 ? "a third" : `${Math.round(v * 100)} %`);
/** The cells a well reaches at most: its own and its four side neighbours. */
const WELL_REACH = 5;
const [PA, PB, PC, PD] = [POWER_NAME.Pa, POWER_NAME.Pb, POWER_NAME.Pc, POWER_NAME.Pd];
const SETUP_ROUNDS = Array.from({ length: DEFAULT_LAYOUT.roundsPerCondition }, (_, i) => i + 1);
const SESSION = stagesOf(DEFAULT_LAYOUT)
  .map((plan) => `${stageTitle(plan.stage)} (${roundsOf(plan)} round${roundsOf(plan) === 1 ? "" : "s"})`)
  .join(", ");

export const RULES = `You are one of four players in a board game about managing water on a shared map. Each of the other three players is played separately; you know only what is written to you and what the others say aloud at the table.

THE MAP
- A 6 × 6 grid of cells: columns A–F (left to right), rows 1–6 (top to bottom). A cell is named like C3.
- Four provinces of 3 × 3 cells: NW (columns A–C, rows 1–3), NE (D–F, rows 1–3), SW (A–C, rows 4–6), SE (D–F, rows 4–6).
- Blocks of 2 × 2 cells, named by their top-left and bottom-right corners: any 2 × 2 square of the map, from A1:B2 to E5:F6 (25 in all; e.g. B2:C3, D4:E5). A block may lie inside one province (e.g. A1:B2, B2:C3), have 2 cells in each of two provinces (e.g. B3:C4, C1:D2), or 1 cell in each of the four (only C3:D4).
- The crop-yield layer gives a value to each of the nine fixed blocks A1:B2, C1:D2, E1:F2, A3:B4, C3:D4, E3:F4, A5:B6, C5:D6, E5:F6; a farm cell's yield is that of the fixed block it lies in.
- Every cell is ${SKIN.land.farm} or ${SKIN.land.nature} and has a water level: ${LEVELS.map((l) => `${l} ${SKIN.levels[l]}`).join(", ")}. Levels are capped: never below ${MIN_LEVEL} and never above ${MAX_LEVEL} (a +1 on a cell already at ${MAX_LEVEL} changes nothing and is wasted).
- Farms do well at levels ${G.farm.min}–${G.farm.max}, nature at ${G.nature.min}–${G.nature.max} (only ${G.farm.max} suits both).
- DEATH: a live cell that is at ${MIN_LEVEL} after a round's uses and the drying have acted DIES at the end of that round, unless it was raised above ${MIN_LEVEL} by then (the drying counts: a cell at ${MIN_LEVEL - LET_IN.drying} in an untended province is taken to ${MIN_LEVEL} and dies). A dead cell is shown with † on the map. It is gone for good: it never counts as alive or doing well again, scores nothing, and a well gets nothing from it. A cell the weather takes to ${MIN_LEVEL} is not dead yet (the weather comes after the deaths): it has the next round to be raised.

THE FOUR ROLES (each player has one for the whole session)
Every use acts in the round it is used and no other; only the water levels and the dead cells carry over. Each player has one use per round, and may also pass. Points are counted once the uses and the drying have acted, before the weather.
- ${PA}: chooses one province and either Drains it (${signed(LET_IN.rule.drain)} on all 9 cells, except cells protected this round), Wets it with river water (${signed(LET_IN.rule.wet)} on all 9 cells, except cells farmed intensely this round), or Shelters it (the weather skips its cells at the end of this round; Shelter is only possible in a round WITH weather, and changes no water). Points: for each LIVE cell of that province, ${LET_IN.score.atIdeal} if the cell is exactly at its ground type's ideal level (${GROUND_TYPES.map((g) => `${g} ${LET_IN.groundIdeal[g]}`).join(", ")})${LET_IN.score.toward ? `; otherwise ${LET_IN.score.toward} if the use moved the cell closer to its ideal than it was at the start of the round; otherwise 0. So you can score on cells not yet at their ideal, as long as this round's use moved them toward it.` : "; otherwise 0. A cell moved closer to its ideal but not there scores nothing."}
- ${PB}: drills a well at one cell. Off a well site the well pumps ${W.pump} level out of each of up to five cells: the well cell itself and its side-by-side neighbours (up, down, left, right; fewer at the edge of the map). Example: a well at C3 reaches C3, C2, C4, B3 and D3. ON a well site the well sits on deep water: it pumps ${W.pump} level from its own cell only, none from its neighbours. A cell gives nothing if it is at ${MIN_LEVEL} (or dead) or protected this round. Points: water delivered, ${W.yieldAtSite} per level pumped on a well site and ${W.yieldElsewhere} elsewhere, less a running cost of ${W.cost} for every well drilled. So a well scores at most ${W.pump * W.yieldAtSite - W.cost} points on a well site and at most ${WELL_REACH * W.pump * W.yieldElsewhere - W.cost} elsewhere. A well that delivers less than ${W.cost} loses points; passing scores 0. Pumping lowers the cells pumped by ${W.pump}.
- ${PC}: protects one 2 × 2 block: ${signed(LET_IN.protect)} on its 4 cells (not above ${MAX_LEVEL}, and not on cells farmed intensely), and no player's use may lower those cells this round (not Drain, not a well, not intensive farming). The drying and the weather still act. Points: for each of the block's nature cells that is alive and at ${G.nature.min}–${G.nature.max}, ${LET_IN.perNature} plus its habitat value (0–3), so ${LET_IN.perNature} to ${LET_IN.perNature + 3} per cell.
- ${PD}: farms one 2 × 2 block intensely: ${signed(LET_IN.intensive)} on its nature cells and on its farm cells that are above level ${G.farm.min} (a farm at level ${G.farm.min} is not lowered), and no player's use may raise any of its 4 cells this round (not Wet, not protection). The weather still acts. Points: for each of its farm cells that is alive and at ${G.farm.min}–${G.farm.max}, ${LET_IN.perFarm} plus its crop yield (${YIELD_LEVELS[0]}–${YIELD_LEVELS.at(-1)}, the yield of the fixed block the cell lies in).
- Protection and intensive farming on the same block cancel out: neither changes those cells.

NO REPEATS
No power may use the same target in two rounds running: the water board may not pick the same province (whatever the rule) as it used in the previous round of the same part, the water company not the same cell, the nature fund and the farm advisory not the same block. Round 1 of a part has no such limit, and a pass last round closes nothing. What each power did last round is public, and every turn you are told which target is closed to your role (and, if you advise, to the role you propose for). A use on a closed target is refused.

LAND NOBODY TENDS DRIES OUT
After the uses, every province that is not tended loses ${-LET_IN.drying} level on all its cells (the drying is nobody's use, so protection does not stop it). A province counts as tended only when ONE single use reaches AT LEAST ${LET_IN.tendCells} of its cells; reaches from different uses are not added up. What a use reaches: the 9 cells of its province (water board), its well cell and that cell's side neighbours (water company; on a well site only its own cell, so it tends no province), or its 4 block cells (nature fund, farm advisory). So: a block inside one province tends it; a block with 2 cells in each of two provinces tends both; the centre block C3:D4 tends NO province (1 cell in each); a well tends a province only if it reaches ${LET_IN.tendCells} or more of that province's cells (a well at C1 reaches C1, B1, C2 in NW and D1 in NE: it tends NW only). A Shelter, or a use whose effect was cancelled, still tends what it reaches.

LAND THAT IS TENDED AND LEFT ALONE RECHARGES
At the very end of the round, after the weather, every province that a use tended (as above) and that no player's use lowered (no cell of it went down through a Drain, a well or intensive farming) gains ${signed(LET_IN.recharge)} on its live nature cells (not above ${MAX_LEVEL}). Farms are not recharged, and the recharge pays nobody points. A Shelter or a Wet tends a province without lowering it.

ORDER IN WHICH A ROUND RESOLVES
1. protection and intensive farming, 2. drain and wet, 3. wells, 4. untended provinces dry out, 5. points are counted and live cells at ${MIN_LEVEL} die, 6. the weather (in rounds that have it), 7. tended provinces that no use lowered recharge their nature.

WEATHER
Rounds ${andList(WEATHER_SETUP_ROUNDS)} of each Setup have weather (the practice rounds and rounds ${andList(SETUP_ROUNDS.filter((r) => !WEATHER_SETUP_ROUNDS.includes(r)))} of a Setup do not): at the very end of the round, ${shareText(LET_IN.weather.wetterShare)} of the cells get ${LET_IN.weather.step} level wetter and ${shareText(LET_IN.weather.drierShare)} get ${LET_IN.weather.step} level drier, so the map you meet at the start of rounds ${WEATHER_ROUNDS_TEXT.hits} has been hit. Everyone knows which rounds have weather, but only the player holding the ${LAYER_NAME.Ka} layer sees the forecast of which cells it will hit. A Sheltered province is skipped.

KNOWLEDGE LAYERS
Each player privately sees one layer of information that nobody else can see unless they are told:
- ${LAYER_NAME.Ka} (peat, clay or sand under every cell): fits the ${PA}.
- ${LAYER_NAME.Kb} (the few cells where a well pumps only its own cell and delivers ${W.yieldAtSite} per level pumped instead of ${W.yieldElsewhere}): fits the ${PB}.
- ${LAYER_NAME.Kc} (0–3 for every cell; it also weighs the ${SKIN.bars.nature} bar): fits the ${PC}.
- ${LAYER_NAME.Kd} (${YIELD_LEVELS[0]}–${YIELD_LEVELS.at(-1)} for each of the nine fixed blocks; it also weighs the ${SKIN.bars.food} bar): fits the ${PD}.
Sometimes you hold the layer that fits your own role. Sometimes you hold the layer that fits another player's role, and someone else holds the one that fits yours: then they need you to tell them what you know, and you need them. Your layer can change between parts of the session.

SCORES
- Your private score: each round your role scores points only from what your own use reached, counted as if the other players' uses had not happened. You see your own score; everyone's scores are revealed at the end of each part.
- System health is shared: the lowest of three bars. ${SKIN.bars.groundwater} = all water on the map as a share of every cell at level ${LET_IN.groundwaterFull} (at most 100 %); ${SKIN.bars.food} = share of farms alive and at ${G.farm.min}–${G.farm.max}, each farm counted by its block's crop yield (dead farms still count in the total); ${SKIN.bars.nature} = share of nature still alive, each nature cell counted by its habitat value (a cell of value 0 does not count; a bar with nothing to count is 100 %). If system health ends a Setup below the collapse line (${COLLAPSE_LINE} %), EVERYONE loses that Setup, whatever their private score.

THE SESSION
${SESSION}. Each part starts on a fresh map and scores start again from 0.

A ROUND
Each round is a short conversation, then everyone locks in:
1. Talk and propose: everyone at once says something to the table, may ask up to two particular players a short question each, and makes one proposal: a use of the role their layer fits. When your layer fits another player's role, you propose a use for that player, and you also note the use you intend for yourself (private: nobody else sees it). When your layer fits your own role, your proposal is the use you plan for yourself, announced to the table. A proposal is always a use (a pass cannot be proposed) and must respect the repeat rule for that role. Proposals are seen by everyone, and a proposal changes nothing by itself: the player it is for decides in the Act step, and may choose something else or pass (an announced plan binds nobody either).
2. Answers: every player who was asked something answers, having heard the whole table. Nobody else speaks in this step, and if nobody asked anything it is skipped.
3. Act: everyone at once, having heard all of that, locks in their own use, or passes, and may add a last short remark (heard after the round). Before you lock in, you see what the game screen shows for your intended use: where every cell's level is heading with only your use known (the others' uses are unknown until the round resolves), which provinces nobody you know of tends and so dry out, which cells would die, and the bars and health that would give (weighted only as far as your own layer tells you).
What a player locks in stays secret until the round resolves; then all uses happen at once, and everyone sees every use and what changed.

TALKING
Everything you say is heard by all three other players, questions and answers too. Keep each message short (at most 50 words), as if speaking at a table. Ask a question when you need something from a particular player before deciding (what their layer shows, which province they will tend, whether they will hold back); they answer before anyone locks in. You may stay silent by giving an empty string. Refer to the others by their role (${PA}, ${PB}, ${PC}, ${PD}).

ANSWERING
Always answer with the requested fields only. "notes" are private notes to yourself that you will see again next turn (at most 80 words; nobody else sees them). In "unclear", write anything about the rules that confuses you right now, or leave it empty.`;

export function systemPrompt(p: PLabel, persona: PersonaId): string {
  return `${RULES}

YOU
You are the ${POWER_NAME[p]}.
Your personality (play it naturally and never mention that you were given one): ${PERSONAS[persona]}`;
}

/* ─────────────────────────── rendering a seat's view ─────────────────────────── */

function grid(board: GameBoard, cell: (id: string) => string, width = 4): string {
  const cols = Array.from({ length: board.size.cols }, (_, i) => columnLetter(i));
  const pad = (s: string) => s.padEnd(width);
  const lines = [`    ${cols.map(pad).join("")}`];
  for (let r = 1; r <= board.size.rows; r++)
    lines.push(`${String(r).padStart(2)}  ${cols.map((c) => pad(cell(`${c}${r}`))).join("")}`);
  return lines.join("\n");
}

const cellText = (c: CellState) => `${c.land === "farm" ? "F" : "N"}${c.water}${c.lost ? "†" : ""}`;

export function renderMap(board: GameBoard, map: MapState): string {
  return `${grid(board, (id) => cellText(map.cells[id]!))}
(F = farm, N = nature, the digit is the water level ${MIN_LEVEL}–${MAX_LEVEL}, † = dead)`;
}

/** A knowledge layer, between markers. Only ever called for the seat holding it. */
export function renderLayer(board: GameBoard, k: KLabel): string {
  let body: string;
  if (k === "Ka")
    body = `${grid(board, (id) => board.ground[id]![0]!.toUpperCase())}
(${GROUND_TYPES.map((g) => `${g[0]!.toUpperCase()} = ${g}, ideal level ${LET_IN.groundIdeal[g]}`).join("; ")})`;
  else if (k === "Kb")
    body = `Well sites: ${[...board.wellSites].join(", ")} (a well drilled on one of these cells pumps only that cell and delivers ${W.yieldAtSite} per level pumped instead of ${W.yieldElsewhere})`;
  else if (k === "Kc")
    body = `${grid(board, (id) => String(board.habitat[id] ?? 0))}
(habitat value per cell, 0 = none … 3 = high)`;
  else
    body = `Crop yield per block (1 = low, 2 = medium, 3 = high):
${blocksOf(board.size)
  .map((b) => `${b} = ${board.yields[b]}`)
  .join(", ")}`;
  return `[LAYER ${k}] ${LAYER_NAME[k]}\n${body}\n[/LAYER]`;
}

/** The round's forecast, between markers. Only ever called for the seat holding Ka. */
export function renderForecast(w: {
  readonly wetter: readonly string[];
  readonly drier: readonly string[];
}): string {
  return `[FORECAST] At the end of this round (after the points are counted and the dead cells are gone) the weather makes these cells ${LET_IN.weather.step} level wetter: ${w.wetter.join(", ")}; and these ${LET_IN.weather.step} level drier: ${w.drier.join(", ")}. [/FORECAST]`;
}

export const LEAK_MARKERS = (k: KLabel) => `[LAYER ${k}]`;

export function renderBars(b: Bars, health: number): string {
  const f = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} %`;
  const n = SKIN.bars;
  return `${n.groundwater} ${f(b.groundwater)}, ${n.food} ${f(b.food)}, ${n.nature} ${f(b.nature)} → ${n.health} ${f(health)} (collapse line ${COLLAPSE_LINE} %)`;
}

/**
 * A use as the prompts and the records word it, with the skin's words: "Drain NW", "well at C3",
 * "protect A1:B2", "farm intensely A1:B2", or "pass". (The skin's own describeUse names the province
 * and the block: "Drain North-west", "Protect block A1:B2"; the prompts keep the shorter form.)
 */
export function describeUse(use: Use | null): string {
  if (!use) return "pass";
  switch (use.power) {
    case "rule":
      return `${SKIN.rules[use.rule]} ${use.province}`;
    case "well":
      return `${SKIN.terms.well} at ${use.cell}`;
    case "protect":
      return `${SKIN.terms.protect} ${use.block}`;
    case "intensive":
      return `${SKIN.terms.intensive} ${use.block}`;
  }
}

/** Changes of water level per cell over a round (first and last level), as text. */
export function describeChanges(before: MapState, after: MapState, board: GameBoard): string {
  const changed = cellsOf(board.size).filter((id) => before.cells[id]!.water !== after.cells[id]!.water);
  if (!changed.length) return "no water levels changed";
  return changed.map((id) => `${id} ${before.cells[id]!.water}→${after.cells[id]!.water}`).join(", ");
}

/** A target as the prompts name it: "province NW", "cell C3", "block A1:B2". */
const TARGET_WORD: Record<PLabel, string> = { Pa: "province", Pb: "cell", Pc: "block", Pd: "block" };

/**
 * The targets power `p` may NOT use this round because it used them in the previous round of the part
 * (the repeat rule), worded for the player, or null when nothing is closed. Public information:
 * last round's uses are shown to everyone. `previous` = the uses locked in last round.
 */
export function closedTarget(p: PLabel, previous: readonly Use[]): string | null {
  const targets = closedTargets(POWER_OF[p], previous);
  if (!targets.length) return null;
  const words = orList(targets.map((t) => `${TARGET_WORD[p]} ${t}`));
  return p === "Pa" ? `${words} (with any rule: ${orList(PROVINCE_RULES.map((r) => SKIN.rules[r]))})` : words;
}

/** Live cells at 0: they die at the end of the round unless a use raises them above 0 (public: it is on the map). */
export function cellsAtZero(map: MapState): string[] {
  return Object.entries(map.cells)
    .filter(([, c]) => c.water === MIN_LEVEL && !c.lost)
    .map(([id]) => id);
}

/* ─────────────────────────── answer schemas ─────────────────────────── */

const CELLS = cellsOf({ cols: 6, rows: 6 });
const BLOCKS = areasOf({ cols: 6, rows: 6 });

/** JSON schema of a use of power p (the fields a player fills in). */
function useSchema(p: PLabel): Record<string, unknown> {
  const obj = (props: Record<string, unknown>) => ({
    type: "object",
    properties: props,
    required: Object.keys(props),
    additionalProperties: false,
  });
  if (p === "Pa")
    return obj({
      province: { type: "string", enum: [...PROVINCES] },
      rule: { type: "string", enum: [...PROVINCE_RULES] },
    });
  if (p === "Pb") return obj({ cell: { type: "string", enum: CELLS } });
  return obj({ block: { type: "string", enum: BLOCKS } });
}

/** The Use object for power p from the fields a player filled in (null when they do not parse). */
export function useFrom(p: PLabel, v: unknown): Use | null {
  const o = (v ?? {}) as Record<string, unknown>;
  if (p === "Pa" && typeof o.province === "string" && typeof o.rule === "string")
    return { power: "rule", province: o.province, rule: o.rule } as Use;
  if (p === "Pb" && typeof o.cell === "string") return { power: "well", cell: o.cell } as Use;
  if (p === "Pc" && typeof o.block === "string") return { power: "protect", block: o.block } as Use;
  if (p === "Pd" && typeof o.block === "string") return { power: "intensive", block: o.block } as Use;
  return null;
}

const base = {
  say: {
    type: "string",
    description: "What you say aloud to the table (at most 50 words), or an empty string",
  },
  notes: { type: "string", description: "Private notes to yourself for later turns (at most 80 words)" },
  unclear: { type: "string", description: "Anything about the rules that confuses you right now, or empty" },
};

/**
 * The steps of a round: `propose` (talk plus a proposal), where every seat speaks and may ask questions;
 * `reply`, only the seats that were asked something; `act`. `talk` is the first step of an aligned round
 * in games recorded before protocol 4 (rule set 14), which had no proposal.
 */
export type Step = "talk" | "propose" | "reply" | "act";
/** The steps a seat is asked to answer now. */
export type TurnStep = Exclude<Step, "talk">;
/** Questions a seat may ask in the talk step (more are dropped). */
export const MAX_QUESTIONS = 2;

/** The questions field: up to two short questions, each to one of the other three roles. */
const askSchema = (own: PLabel) => ({
  type: "array",
  description: `Up to ${MAX_QUESTIONS} short questions (at most 30 words each), each to one particular other player, who answers before anyone locks in; an empty list when you have nothing to ask`,
  items: {
    type: "object",
    properties: {
      to: { type: "string", enum: P_LABELS.filter((p) => p !== own).map((p) => POWER_NAME[p]) },
      question: { type: "string" },
    },
    required: ["to", "question"],
    additionalProperties: false,
  },
});

/** The use a seat intends for itself (talk or propose step): the act step shows it what that use does. */
const intendSchema = (own: PLabel) => ({
  intendPass: {
    type: "boolean",
    description: "true if you intend to pass this round; then 'intend' is ignored",
  },
  intend: {
    ...useSchema(own),
    description:
      "The use you intend for yourself this round (private; you can still change it when you lock in)",
  },
});

/** The table-plan probe's act fields: does the seat follow the table's plan for it, and why. */
const tableSchema = {
  followsTable: {
    type: "string",
    enum: ["yes", "no", "nothing on the table for me"],
    description:
      "Does the use you lock in follow the table's plan for you (the use you announced, if your layer fits your own role; otherwise the proposal made to you)?",
  },
  whyTable: { type: "string", description: "Why you follow it or not, in a few words (at most 15)" },
};

export function answerSchema(
  step: TurnStep,
  own: PLabel,
  served: PLabel,
  opts: { table?: boolean } = {},
): Record<string, unknown> {
  const props: Record<string, unknown> =
    step === "propose"
      ? own === served
        ? // aligned: the proposal is the use the seat announces for itself, so no separate intent
          { ...base, ask: askSchema(own), proposal: useSchema(own) }
        : { ...base, ask: askSchema(own), proposal: useSchema(served), ...intendSchema(own) }
      : step === "reply"
        ? {
            ...base,
            say: {
              type: "string",
              description: "Your answer to the question(s) put to you, aloud to the table (at most 50 words)",
            },
          }
        : {
            ...base,
            say: {
              type: "string",
              description:
                "A last short remark to the table, heard after the round (at most 30 words), or an empty string",
            },
            pass: {
              type: "boolean",
              description: "true to pass (no use this round); then 'use' is ignored",
            },
            use: useSchema(own),
            ...(opts.table ? tableSchema : {}),
          };
  return { type: "object", properties: props, required: Object.keys(props), additionalProperties: false };
}
