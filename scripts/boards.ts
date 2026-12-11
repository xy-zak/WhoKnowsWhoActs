/**
 * Generates the boards of the `let-in` scenario (scenarios/let-in/): a practice board and the two
 * matched boards A and B, from fixed seeds, so the files are always the same.
 *
 *   practice  one wet province, the rest mixed; health starts just below the collapse line
 *   board-a   NW and SE start wet or flooded, NE and SW dry (AR-28)
 *   board-b   the opposite corners: NE and SW wet, NW and SE dry. Since version 6 (AR-127) a different
 *             map found by play with scripts/playtest/boardSearch.ts and written out here (BOARD_B)
 *
 * Every board: sand ("dry ground") bands run through the wet provinces (AR-28); system health starts
 * just below the collapse line, and three rounds of doing nothing (the board's own weather, Hold
 * everywhere) still end below it (AR-29). A and B were searched to start with nearly the same bars and
 * the same layer totals (V7); since version 6, B is matched to A on how bots play it instead. The balance checks of the design (V1–V10) still need agent runs: these
 * boards only meet the constraints above.
 *
 * The search checks every candidate with the numbers the boards were built with (BUILT_WITH) and bars that
 * count cells, so the files stay as they were; the summary it prints also gives the start bars under the
 * current rules (rule set 15: farms weighted by crop yield, nature by habitat value) and counting cells.
 *
 * Run: npx tsx scripts/boards.ts            (writes the files)
 *      npx tsx scripts/boards.ts --check    (fails if the files differ from what it would write)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type BoardFile,
  barsOf,
  blockOf,
  cellAt,
  cellsOf,
  cellsOfProvince,
  drawWeather,
  type GameBoard,
  type GameNumbers,
  healthOf,
  LET_IN,
  type MapState,
  type Province,
  parseBoard,
  provinceOf,
  resolveRound,
  seededRandom,
  startMap,
} from "../packages/shared/src";

const SIZE = { cols: 6, rows: 6 };
/**
 * The numbers the boards were built and matched with (rule set v2's good levels and collapse line).
 * The rules have moved on (AR-66, AR-67: farms 1–3, nature 3–5, the line at 30 %), but the boards are
 * kept as they were, so the generator still checks them against these; the summary below prints both.
 * They were built before untended land dried out (rule set 6), so the drying is off here, and before the
 * groundwater bar was measured against level 4 and nature recharged (rule set 10), so those are as they were.
 */
const BUILT_WITH = {
  ...LET_IN,
  good: { farm: { min: 2, max: 3 }, nature: { min: 3, max: 4 } },
  collapseLine: 50,
  drying: 0,
  recharge: 0,
  groundwaterFull: 5,
} as unknown as GameNumbers;
const LINE = BUILT_WITH.collapseLine;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "scenarios", "let-in");

interface Spec {
  id: string;
  title: string;
  description: string;
  wet: Province[];
  dry: Province[];
  /** Start health must be in [min, max). */
  health: [number, number];
  /** Rounds of doing nothing that must still end below the line (0 = no check). */
  idleRounds: number;
  /** The first candidate to try (default 0). */
  first?: number;
}

const SPECS: Record<"practice" | "a", Spec> = {
  practice: {
    id: "practice",
    title: "Practice board",
    description: "Practice round (1 round, aligned): NE starts wet, the other provinces mixed.",
    wet: ["NE"],
    dry: ["SW"],
    health: [44, LINE],
    idleRounds: 1,
  },
  a: {
    id: "board-a",
    title: "Board A",
    description:
      "Matched board A: NW and SE start wet, NE and SW dry, sand bands through the wet provinces; health starts at 64.6 %, above the collapse line (version 4).",
    wet: ["NW", "SE"],
    dry: ["NE", "SW"],
    health: [44, LINE],
    idleRounds: 3,
  },
};

const pick = <T>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)]!;
function shuffle<T>(list: T[], r: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
const rows = (values: Record<string, string>) =>
  Array.from({ length: SIZE.rows }, (_, row) =>
    Array.from({ length: SIZE.cols }, (_, col) => values[cellAt(col, row)]).join(""),
  );

/** One candidate board for a spec and a seed (not checked yet). */
function candidate(spec: Spec, seed: string): BoardFile {
  const r = seededRandom(seed);
  const cells = cellsOf(SIZE);
  const wetness = (id: string) => {
    const p = provinceOf(SIZE, id);
    return spec.wet.includes(p) ? "wet" : spec.dry.includes(p) ? "dry" : "mixed";
  };
  // land: 18 farms and 18 nature, shuffled
  const landList = shuffle([...Array(18).fill("F"), ...Array(18).fill("N")] as string[], r);
  const land: Record<string, string> = {};
  cells.forEach((id, i) => {
    land[id] = landList[i]!;
  });
  // water by province wetness
  const water: Record<string, string> = {};
  for (const id of cells) {
    const w = wetness(id);
    const farm = land[id] === "F";
    const levels =
      w === "wet"
        ? [3, 4, 4, 5, 5]
        : w === "dry"
          ? farm
            ? [1, 1, 2, 2, 3]
            : [2, 2, 2, 3]
          : farm
            ? [2, 3, 3, 4]
            : [2, 3, 3, 4];
    water[id] = String(pick(levels, r));
  }
  // ground: peat under wet provinces, sand under dry ones, clay elsewhere…
  const ground: Record<string, string> = {};
  for (const id of cells) {
    const w = wetness(id);
    ground[id] =
      w === "wet"
        ? r() < 0.75
          ? "P"
          : "C"
        : w === "dry"
          ? r() < 0.6
            ? "S"
            : "C"
          : pick(["C", "C", "P", "S"], r);
  }
  // …with a sand band through every wet province: a whole row or column of it, one cell further out
  for (const p of spec.wet) {
    const own = cellsOfProvince(SIZE, p);
    const horizontal = r() < 0.5;
    const pivot = pick(own, r);
    const c = { col: pivot.charCodeAt(0) - 65, row: Number(pivot.slice(1)) - 1 };
    const band = cells.filter((id) => {
      const col = id.charCodeAt(0) - 65;
      const row = Number(id.slice(1)) - 1;
      const inLine = horizontal ? row === c.row : col === c.col;
      if (!inLine) return false;
      if (own.includes(id)) return true;
      // one cell into the neighbouring province
      const lo = Math.min(...own.map((x) => (horizontal ? x.charCodeAt(0) - 65 : Number(x.slice(1)) - 1)));
      const hi = Math.max(...own.map((x) => (horizontal ? x.charCodeAt(0) - 65 : Number(x.slice(1)) - 1)));
      const at = horizontal ? col : row;
      return at === lo - 1 || at === hi + 1;
    });
    for (const id of band) ground[id] = "S";
  }
  // habitat: nature mostly 1–3, farms mostly 0
  const habitat: Record<string, string> = {};
  for (const id of cells)
    habitat[id] = String(land[id] === "N" ? pick([1, 2, 2, 3, 3], r) : pick([0, 0, 0, 1], r));
  // crop yield: three of each level over the nine blocks (drawn where trust was, so the rest stays the same)
  const yieldList = shuffle(["1", "1", "1", "2", "2", "2", "3", "3", "3"], r);
  const yieldRows = [0, 1, 2].map((row) => [0, 1, 2].map((col) => yieldList[row * 3 + col]!).join(""));
  // well sites: one per province
  const wellSites = (["NW", "NE", "SW", "SE"] as const).map((p) => pick(cellsOfProvince(SIZE, p), r));
  return {
    id: spec.id,
    title: spec.title,
    version: "2",
    description: spec.description,
    size: SIZE,
    land: rows(land),
    water: rows(water),
    ground: rows(ground),
    habitat: rows(habitat),
    wellSites,
    yields: yieldRows,
    weatherSeed: `${spec.id}-weather`,
  };
}

/**
 * Health after `n` rounds of nobody acting (the board's own weather every round; with the current rules,
 * every province dries). `weighted`: the bars weigh farms by the board's crop yields and nature by its
 * habitat values, as the current rules (15) do; the boards were built with bars that count cells.
 */
function idleHealth(
  board: GameBoard,
  n: number,
  numbers: GameNumbers = BUILT_WITH,
  weighted = false,
): number {
  let map: MapState = startMap(board);
  for (let round = 1; round <= n; round++)
    map = resolveRound({ board, map, weather: drawWeather(board, round), uses: [], weighted }, numbers).map;
  return healthOf(barsOf(map, numbers, weighted ? board : null));
}

/** Does the candidate meet its spec? */
function fits(spec: Spec, board: GameBoard): boolean {
  const bars = barsOf(startMap(board), BUILT_WITH);
  const health = healthOf(bars);
  if (health < spec.health[0] || health >= spec.health[1]) return false;
  if (bars.groundwater < 45 || bars.groundwater > 65) return false;
  const avg = (ps: Province[]) => {
    const ids = ps.flatMap((p) => cellsOfProvince(board.size, p));
    return ids.reduce((s, id) => s + board.water[id]!, 0) / Math.max(1, ids.length);
  };
  if (spec.wet.length && avg(spec.wet) < 3.8) return false;
  if (spec.dry.length && avg(spec.dry) > 2.4) return false;
  if (spec.idleRounds && idleHealth(board, spec.idleRounds) >= LINE) return false;
  // no nature starts at 1 (a board check from before cells died at 0, AR-57): kept, so the boards stay as they were
  if (board.cells.some((id) => board.land[id] === "nature" && board.water[id] === 1)) return false;
  return true;
}

const totals = (b: GameBoard) => ({
  farms: b.cells.filter((id) => b.land[id] === "farm").length,
  habitat: b.cells.reduce((s, id) => s + (b.habitat[id] ?? 0), 0),
  sand: b.cells.filter((id) => b.ground[id] === "sand").length,
  /** Crop yield over the farms: what the farm advisory can earn at most in a round. */
  farmYield: b.cells.reduce((s, id) => s + (b.land[id] === "farm" ? Number(b.yields[blockOf(id)]) : 0), 0),
});

function search(spec: Spec, accept: (b: GameBoard) => boolean = () => true): BoardFile {
  for (let i = spec.first ?? 0; i < 200_000; i++) {
    const file = candidate(spec, `${spec.id}:${i}`);
    let board: GameBoard;
    try {
      board = parseBoard(file);
    } catch {
      continue;
    }
    if (fits(spec, board) && accept(board)) return file;
  }
  throw new Error(`No board found for ${spec.id}`);
}

const practice = search(SPECS.practice);
const a = search(SPECS.a);
/**
 * Board B, version 6 (AR-127, 2026-12-09): a new map, not a mirror of A. Matched on starting bars only,
 * the old B (versions 1–5) played far easier than A under rule set 12: a table caring a little about
 * health (bot `pro-0.25`) collapsed in 20 % of setups on it against 41 % on A, wherever either map was
 * placed and with either board's weather. scripts/playtest/boardSearch.ts drew 215 maps for B's layout
 * (179 passed its checks), screened them with that table and profiled the twelve closest to A with six
 * bots; this is candidate 95 (`board-b6:95`). Its habitat values (A's values, shuffled over its nature
 * by the search) were then placed by hand off the dense wet nature in the north-east, where a guess would
 * protect anyway, and tuned with the script's `habitat` step, which moved some back (AR-128). On 200 runs with weather the search never
 * saw, against A: caring a little 41 % collapse (A 41 %), caring less (w = 0.1) 72 % (61 %), more
 * (w = 0.5) 2 % (6 %), greedy 99 % (98 %), the planner never; habitat worth 1.48× a guess (1.48×), the
 * fund's greedy points 51 (52). Start: health 65.3 % (groundwater), farms 72.2 %, nature 100 %.
 * Version 7 (rule set 15's tuning, 2026-12-11): one level moves from the flooded farm B5 (4 → 3) to the
 * dry farm D5 (1 → 2), the same total water. Once the fund and the advisory scored 1 more per cell doing
 * well, a table caring a little collapsed in 68 % of setups on B against 50 % on A, most often on the
 * Farms bar; with the move, 57 % (four similar moves in row 5 gave 55–60 %).
 */
const BOARD_B: BoardFile = {
  id: "board-b",
  title: "Board B",
  version: "7",
  description:
    "Board B (version 7): NE and SW start wet, NW and SE dry, sand bands through the wet provinces; a different map from A, found by play so that it plays like A (scripts/playtest/boardSearch.ts, AR-127; version 7 moves one level from farm B5 to farm D5, AR-140); health starts at 65.3 %, above the collapse line.",
  size: SIZE,
  land: ["NNFNNN", "FFNNNF", "FNNNNN", "FFNFFF", "NFFFFN", "FNNFFF"],
  water: ["221333", "322334", "122434", "433111", "334223", "444113"],
  ground: ["SCSPCC", "CSCPPP", "SCSSSS", "SPPSCS", "SPPSCS", "SPPCSS"],
  habitat: ["330003", "000320", "000133", "003000", "300003", "030000"],
  wellSites: ["C2", "D1", "C6", "F5"],
  yields: ["111", "313", "311"],
  weatherSeed: "board-b-weather",
};

/**
 * Version 3 of boards A and B (AR-103, AR-104; board B is replaced in version 6, above): the habitat values and crop yields set by hand from the
 * bot runs of 2026-12-07, so that a block's value no longer follows how much nature or farmland it has.
 * The search above still finds the boards (land, water, ground, well sites); only these layers are
 * replaced. Habitat is 0–3 on nature cells (33 on each board) and 0 on farms.
 *
 * Version 4 (rule set 10): the start water, 12 levels less on A and 13 on B, all of it from the wet
 * provinces, so that with the groundwater bar measured against level 4 they start at 64.6 % (A) and 63.2 %
 * (B) health, groundwater the lowest bar, instead of 72.9 % and 72.2 %. B: every cell the search put at 4
 * or 5 one level lower. A: the same at first, but greedy bots then lost more farms on A than on B (food
 * 22.9 % against 30.8 %), so its farms keep their water and the wet provinces' nature gives it instead
 * (A1, C2, F4, D5, D6, F6 −2; A2, F5, E6 −1), and the dry SW's farms C4, B5 and C5 start at 2, not 1
 * (bot runs of 2026-12-09: greedy 26.2 % on A, 29.5 % on B; random 27.5 % and 24.8 %).
 *
 * Version 5 (rule set 11): crop yields of 1 or 3 only, three blocks at 3 on every board, on blocks with
 * two or three farms (A: C1:D2, E1:F2, C3:D4; B: C1:D2, A3:B4, C5:D6; the practice board keeps its 3s).
 * A guess averages 1.67, so knowing the yields can be worth up to 1.8× a guess instead of 1.5× (bot runs
 * of 2026-12-09, with the farm at 1 no longer scoring 1 more: 1.56× against 1.28×).
 */
const TUNED: Record<"a", Pick<BoardFile, "habitat" | "yields" | "water">> = {
  a: {
    habitat: ["300000", "303000", "003301", "020000", "000303", "000333"],
    yields: ["133", "131", "111"],
    water: ["254222", "333112", "353322", "222332", "322342", "122343"],
  },
};
const tuned = (file: BoardFile, key: "a"): BoardFile => ({ ...file, version: "5", ...TUNED[key] });
/** The practice board, version 3 (boards version 5): its yields 1 or 3, the searched board's 3s kept. */
const practiceTuned: BoardFile = { ...practice, version: "3", yields: ["113", "311", "311"] };

const files: Record<string, unknown> = {
  "practice.json": practiceTuned,
  "board-a.json": tuned(a, "a"),
  "board-b.json": BOARD_B,
  "scenario.json": {
    id: "let-in",
    title: "Let-in boards (AR-27 to AR-31, crop yield AR-48)",
    version: "7",
    description:
      "Practice board and the matched boards A and B of the let-in branch: wet and dry provinces at the start and sand bands through the wet ones. Generated by scripts/boards.ts for the earlier rules (standing rules, weather every round): to be retuned with agent runs for the one-round rules (AR-82), with the balance checks V1–V10. Version 3: habitat values on nature cells spread 0–3 so they no longer follow how many nature cells a block has, and crop yields moved so the farmiest blocks are not the best ones (agent runs, 2026-12-07). Version 4 (rule set 10): boards A and B start one level drier on every wet or flooded cell, so they start at 63–65 % health with groundwater measured against level 4. Version 5 (rule set 11): crop yields of 1 or 3 only, three blocks at 3 on every board. Version 6 (rule set 12): board B is a new map, matched to A by bot play rather than starting bars (scripts/playtest/boardSearch.ts, AR-127). Version 7 (rule set 15's tuning): board B moves one level from farm B5 to farm D5.",
    boards: { practice: "practice.json", a: "board-a.json", b: "board-b.json" },
  },
};

const check = process.argv.includes("--check");
let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const text = `${JSON.stringify(content, null, 2)}\n`;
  const path = join(OUT, name);
  if (check) {
    let now = "";
    try {
      now = readFileSync(path, "utf8");
    } catch {}
    if (now !== text) {
      stale++;
      console.error(`${name} differs from what scripts/boards.ts writes`);
    }
  } else writeFileSync(path, text);
}
for (const [name, file] of Object.entries({ practice: practiceTuned, a: tuned(a, "a"), b: BOARD_B })) {
  const board = parseBoard(file);
  // now: the current rules (15), farms weighted by crop yield and nature by habitat value; counted: the
  // same bars counting cells (rule sets up to 14); built with: the numbers the boards were searched with
  const bars = barsOf(startMap(board), LET_IN, board);
  const counted = barsOf(startMap(board), LET_IN);
  const f = (b: { groundwater: number; food: number; nature: number }) =>
    `health ${healthOf(b).toFixed(1)} (groundwater ${b.groundwater.toFixed(1)}, farms ${b.food.toFixed(1)}, nature ${b.nature.toFixed(1)})`;
  console.log(
    `${name.padEnd(8)} now: ${f(bars)}, idle after 3 rounds ${idleHealth(board, 3, LET_IN, true).toFixed(1)}, line ${LET_IN.collapseLine}; counting cells (≤ v14): ${f(counted)}, idle ${idleHealth(board, 3, LET_IN).toFixed(1)}; built with: health ${healthOf(barsOf(startMap(board), BUILT_WITH)).toFixed(1)}, line ${LINE}; ${JSON.stringify(totals(board))}`,
  );
}
if (stale) process.exit(1);
