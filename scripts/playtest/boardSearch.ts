/**
 * MATCHING A BOARD BY PLAY — how board B version 6 was found (2026-12-09, rule set let-in v12).
 *
 * Boards A and B up to version 5 were matched on their starting bars under rule set v2, never on how
 * they play: under v12 a table caring a little about health (`pro-0.25`) collapsed in 41 % of setups on
 * A and 20 % on B, wherever each map was placed in the session and with either board's weather. This
 * script draws new maps for B's layout (NE and SW wet, NW and SE dry, sand bands through the wet
 * provinces, as scripts/boards.ts draws them), brings each to today's conventions, and plays bots on it
 * to find one that plays like A. Three steps:
 *
 *   screen   draw candidates `board-b6:<i>`, keep those that pass the checks below, play the caring
 *            table on runs 1..N of each and append one JSON line per candidate:
 *              npx tsx scripts/playtest/boardSearch.ts screen --from 0 --count 215 --runs 50 --out FILE
 *   profile  play several bots on chosen candidates (and boards A and B, `--with-ab`) on the same runs,
 *            to compare their whole profile; `--offset 100` uses runs 101.. (weather the screen never saw):
 *              npx tsx scripts/playtest/boardSearch.ts profile --file FILE --ids 95,199 \
 *                --policies greedy,blind,pro-0.1,pro-0.25,pro-0.5,oracle --runs 200 --offset 100 --out FILE2 --with-ab
 *   habitat  from a board file, swap pairs of habitat values (the multiset stays the same) and keep a swap
 *            when it brings the nature fund's layer worth (greedy ÷ blind points) and its greedy points
 *            nearer to the targets (board A's: 1.48× and 52):
 *              npx tsx scripts/playtest/boardSearch.ts habitat --board FILE --steps 36 --runs 30 --out FILE2
 *
 * A candidate (today's conventions): 18 farms and 18 nature; start water drawn as boards.ts draws it,
 * then levels taken from the wettest wet cells (or added to wet cells below 4) until the total is A's
 * ± 2 levels; A's habitat values shuffled over the nature cells (0 on farms); crop yields 1 or 3, three
 * 3s on blocks with two or three farms; one well site per province. Checks: start health within 2 of
 * A's with groundwater the lowest bar, no nature at 1 or below, sand cells within 3 of A's, three idle
 * rounds ending below the collapse line.
 *
 * Since rule set 15 the checks and the start bars weigh the farms by crop yield and nature by habitat value
 * (barWeightsOf), as the game does; board B version 6 was screened with bars that counted cells, so a
 * screen run today does not keep exactly the same candidates.
 *
 * Board B version 6 is candidate 95 of the screen (179 candidates, 50 runs each), the closest to A of
 * the twelve profiled. Its habitat values were then placed by hand (taken off the dense wet nature in
 * the north-east, where a guess would protect anyway), which cut the fund's points, and `habitat` was
 * started from that placement (`habclimb` seed, 30 runs per step); board B uses its step 26 of 36.
 */
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  type BoardKey,
  barsOf,
  barWeightsOf,
  blockOf,
  cellAt,
  cellsOf,
  cellsOfProvince,
  drawWeather,
  type GameBoard,
  healthOf,
  LET_IN,
  type Province,
  parseBoard,
  provinceOf,
  resolveRound,
  seededRandom,
  startMap,
} from "@wkwa/shared";
import { ANY_POLICY, type BotPolicy } from "./bots";
import {
  DEFAULT_LAYOUT,
  mapHealth,
  REPO_ROOT,
  resolveMoves,
  rng,
  roundsOf,
  stagesOf,
  usesOf,
  weatherOf,
} from "./engine";

const SIZE = { cols: 6, rows: 6 };
const WET: Province[] = ["NE", "SW"];
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const SCENARIO = path.join(REPO_ROOT, "scenarios", "let-in");
const A = parseBoard(read(path.join(SCENARIO, "board-a.json")));
const cells = cellsOf(SIZE);
const totalWater = (b: GameBoard) => b.cells.reduce((s, id) => s + b.water[id]!, 0);
const sandOf = (b: GameBoard) => b.cells.filter((id) => b.ground[id] === "sand").length;
const habitatOfA = A.cells.filter((id) => A.land[id] === "nature").map((id) => String(A.habitat[id]));

const pick = <T>(l: readonly T[], r: () => number): T => l[Math.floor(r() * l.length)]!;
function shuffle<T>(l: T[], r: () => number): T[] {
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}
const rows = (v: Record<string, string>) =>
  Array.from({ length: SIZE.rows }, (_, row) =>
    Array.from({ length: SIZE.cols }, (_, col) => v[cellAt(col, row)]).join(""),
  );
const isWet = (id: string) => WET.includes(provinceOf(SIZE, id));

/** One candidate map for board B's layout (null when too few blocks can take a yield of 3). */
export function candidate(seed: string) {
  const r = seededRandom(seed);
  const landList = shuffle([...Array(18).fill("F"), ...Array(18).fill("N")] as string[], r);
  const land: Record<string, string> = {};
  cells.forEach((id, i) => {
    land[id] = landList[i]!;
  });
  const water: Record<string, string> = {};
  for (const id of cells) {
    const levels = isWet(id) ? [3, 4, 4, 5, 5] : land[id] === "F" ? [1, 1, 2, 2, 3] : [2, 2, 2, 3];
    water[id] = String(pick(levels, r));
  }
  const ground: Record<string, string> = {};
  for (const id of cells) ground[id] = isWet(id) ? (r() < 0.75 ? "P" : "C") : r() < 0.6 ? "S" : "C";
  // a sand band through every wet province: a whole row or column of it, one cell further out
  for (const p of WET) {
    const own = cellsOfProvince(SIZE, p);
    const horizontal = r() < 0.5;
    const pivot = pick(own, r);
    const at = (id: string) => (horizontal ? id.charCodeAt(0) - 65 : Number(id.slice(1)) - 1);
    const line = (id: string) => (horizontal ? Number(id.slice(1)) - 1 : id.charCodeAt(0) - 65);
    const lo = Math.min(...own.map(at));
    const hi = Math.max(...own.map(at));
    for (const id of cells)
      if (line(id) === line(pivot) && (own.includes(id) || at(id) === lo - 1 || at(id) === hi + 1))
        ground[id] = "S";
  }
  // start water to A's total ± 2: the wettest wet cells give it up first
  let total = cells.reduce((s, id) => s + Number(water[id]), 0);
  const target = totalWater(A) + pick([-2, -1, 0, 1, 2], r);
  for (let guard = 0; total > target && guard < 200; guard++) {
    const wet = cells.filter(isWet);
    const top = Math.max(...wet.map((id) => Number(water[id])));
    const id = pick(
      wet.filter((c) => Number(water[c]) === top),
      r,
    );
    water[id] = String(Number(water[id]) - 1);
    total--;
  }
  for (let guard = 0; total < target && guard < 200; guard++) {
    const low = cells.filter((id) => isWet(id) && Number(water[id]) < 4);
    if (!low.length) break;
    const id = pick(low, r);
    water[id] = String(Number(water[id]) + 1);
    total++;
  }
  const habs = shuffle([...habitatOfA], r);
  const habitat: Record<string, string> = {};
  let k = 0;
  for (const id of cells) habitat[id] = land[id] === "N" ? habs[k++]! : "0";
  const blocks: string[] = [];
  for (let row = 0; row < SIZE.rows; row += 2)
    for (let col = 0; col < SIZE.cols; col += 2)
      blocks.push(`${cellAt(col, row)}:${cellAt(col + 1, row + 1)}`);
  const farmsIn = (b: string) => cells.filter((id) => blockOf(id) === b && land[id] === "F").length;
  const eligible = blocks.filter((b) => farmsIn(b) >= 2 && farmsIn(b) <= 3);
  if (eligible.length < 3) return null;
  const threes = new Set(shuffle([...eligible], r).slice(0, 3));
  const yields = [0, 1, 2].map((row) =>
    [0, 1, 2].map((col) => (threes.has(blocks[row * 3 + col]!) ? "3" : "1")).join(""),
  );
  const wellSites = (["NW", "NE", "SW", "SE"] as const).map((p) => pick(cellsOfProvince(SIZE, p), r));
  return {
    id: "board-b",
    title: "Board B",
    version: "6",
    description: "",
    size: SIZE,
    land: rows(land),
    water: rows(water),
    ground: rows(ground),
    habitat: rows(habitat),
    yields,
    wellSites,
    weatherSeed: "board-b-weather",
  };
}

/** The bars of a map on this board as the current rules count them (rule set 15: weighted, barWeightsOf). */
const barsOn = (board: GameBoard, map: ReturnType<typeof startMap>) =>
  barsOf(map, LET_IN, barWeightsOf(board));

function idleHealth(board: GameBoard, n: number) {
  let map = startMap(board);
  for (let round = 1; round <= n; round++)
    map = resolveRound({ board, map, weather: drawWeather(board, round), uses: [] }, LET_IN).map;
  return healthOf(barsOn(board, map));
}

/** The candidate as a board when it passes the checks, else null. */
export function fits(file: unknown): GameBoard | null {
  let board: GameBoard;
  try {
    board = parseBoard(file);
  } catch {
    return null;
  }
  const bars = barsOn(board, startMap(board));
  if (Math.abs(healthOf(bars) - mapHealth(startMap(A), A).health) > 2) return null;
  if (bars.groundwater > bars.food || bars.groundwater > bars.nature) return null;
  if (board.cells.some((id) => board.land[id] === "nature" && board.water[id]! <= 1)) return null;
  if (Math.abs(sandOf(board) - sandOf(A)) > 3) return null;
  if (idleHealth(board, 3) >= LET_IN.collapseLine) return null;
  return board;
}

/** One board alone, played by one policy on runs off+1 … off+runs (the weather of bots.ts's runs). */
export function play(board: GameBoard, policyId: string, runs: number, off = 0, key: BoardKey = "b") {
  const plan = stagesOf({ ...DEFAULT_LAYOUT, practice: false }).find((p) => p.board === key)!;
  const policy: BotPolicy = ANY_POLICY[policyId]!;
  const health: number[] = [];
  const points = [0, 0, 0, 0];
  for (let run = 1 + off; run <= runs + off; run++) {
    const rand = rng(`${policyId}:run${run}`);
    const seed = run === 1 ? board.weatherSeed : `${board.weatherSeed}#${run}`;
    let map = startMap(board);
    let previous: ReturnType<typeof usesOf> = [];
    let h = 0;
    for (let sr = 1; sr <= roundsOf(plan); sr++) {
      const weather = weatherOf(plan, board, sr, seed);
      const moves = policy({ board, map, weather, rand, previous });
      previous = usesOf(moves);
      const res = resolveMoves(board, map, weather, moves);
      (["Pa", "Pb", "Pc", "Pd"] as const).forEach((p, i) => {
        points[i]! += res.points[p] ?? 0;
      });
      map = res.map;
      h = res.health;
    }
    health.push(h);
  }
  return {
    health: health.reduce((a, b) => a + b, 0) / runs,
    collapse: (100 * health.filter((h) => h < LET_IN.collapseLine).length) / runs,
    points: points.map((p) => p / runs),
  };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      from: { type: "string", default: "0" },
      count: { type: "string", default: "100" },
      runs: { type: "string", default: "50" },
      offset: { type: "string", default: "0" },
      out: { type: "string" },
      file: { type: "string" },
      ids: { type: "string" },
      policies: { type: "string", default: "greedy,blind,pro-0.1,pro-0.25,pro-0.5,oracle" },
      board: { type: "string" },
      steps: { type: "string", default: "36" },
      "with-ab": { type: "boolean", default: false },
    },
  });
  const out = values.out;
  if (!out) throw new Error("--out FILE is required");
  const runs = Number(values.runs);
  const write = (o: unknown) => appendFileSync(out, `${JSON.stringify(o)}\n`);
  const mode = positionals[0];
  if (mode === "screen") {
    for (let i = Number(values.from); i < Number(values.from) + Number(values.count); i++) {
      const file = candidate(`board-b6:${i}`);
      const board = file && fits(file);
      if (!board) continue;
      write({ i, start: barsOn(board, startMap(board)), caring: play(board, "pro-0.25", runs), file });
    }
  } else if (mode === "profile") {
    const byId = new Map<string, unknown>(
      readFileSync(values.file!, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
        .map((j) => [String(j.i), j.file]),
    );
    const boards: [string, GameBoard, BoardKey][] = (values.ids ?? "")
      .split(",")
      .filter(Boolean)
      .map((i) => [i, parseBoard(byId.get(i)), "b"]);
    if (values["with-ab"])
      boards.unshift(["A", A, "a"], ["B", parseBoard(read(path.join(SCENARIO, "board-b.json"))), "b"]);
    for (const [id, board, key] of boards)
      write({
        id,
        runs,
        offset: Number(values.offset),
        res: Object.fromEntries(
          values.policies.split(",").map((p) => [p, play(board, p, runs, Number(values.offset), key)]),
        ),
      });
  } else if (mode === "habitat") {
    const file = read(values.board!);
    const r = seededRandom("habclimb");
    const nature: [number, number][] = [];
    for (let y = 0; y < SIZE.rows; y++)
      for (let x = 0; x < SIZE.cols; x++) if (file.land[y][x] === "N") nature.push([y, x]);
    const score = (habitat: string[]) => {
      const b = parseBoard({ ...file, habitat });
      const g = play(b, "greedy", runs);
      const worth = g.points[2]! / play(b, "blind", runs).points[2]!;
      return {
        worth,
        points: g.points[2]!,
        obj: ((worth - 1.48) * 10) ** 2 + ((g.points[2]! - 52) / 5) ** 2,
      };
    };
    let habitat: string[] = file.habitat;
    let best = score(habitat);
    write({ step: 0, habitat, ...best });
    for (let s = 1; s <= Number(values.steps); s++) {
      const grid = habitat.map((row) => row.split(""));
      let a: [number, number];
      let c: [number, number];
      do {
        a = pick(nature, r);
        c = pick(nature, r);
      } while (grid[a[0]]![a[1]] === grid[c[0]]![c[1]]);
      [grid[a[0]]![a[1]], grid[c[0]]![c[1]]] = [grid[c[0]]![c[1]]!, grid[a[0]]![a[1]]!];
      const next = grid.map((row) => row.join(""));
      const e = score(next);
      const take = e.obj < best.obj;
      if (take) {
        habitat = next;
        best = e;
      }
      write({ step: s, take, habitat: next, ...e });
    }
  } else throw new Error("Mode: screen | profile | habitat");
}
