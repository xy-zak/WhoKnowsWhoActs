/**
 * ARITHMETIC PLAYTESTS — scripted bots play the setups, no language model involved.
 *
 *   npx tsx scripts/playtest/bots.ts --policy greedy|oracle|idle|blind|random|all --runs N [--out DIR] [--tag NAME]
 *
 * A run is one setup on board A and one on board B (6 rounds each, the server's defaults; no
 * practice rounds: they have no collapse check). Bots do not talk, so the condition (aligned or
 * separated) changes nothing for them: every bot that needs a layer simply knows it.
 *
 *   greedy  each seat plays the use that scores it the most points this round (it knows its own layer);
 *           ties are broken at random. A power's points come only from its own use (AR-77), so the
 *           seats' choices do not interact and the argmax is exact.
 *   oracle  one planner that sees all four layers chooses all four uses together for system health
 *           after the round (weather included), by coordinate ascent from three starts (the greedy
 *           profile, all passing, a random profile); ties go to the larger sum of the bars, then to
 *           more private points. It looks one round ahead: a strong cooperative baseline, not a proof
 *           of the best possible play.
 *   idle    nobody acts.
 *   blind   greedy without the knowledge layer: each seat picks the use with the best EXPECTED own points,
 *           the expectation taken over 8 guessed boards in which its power's layer is shuffled (ground
 *           types across the cells, well sites moved to random cells, habitat values across the cells,
 *           block yields across the blocks: the right distribution in the wrong places). Points are then
 *           scored on the true board as usual. greedy minus blind is what holding the layer is worth.
 *   random  every seat plays a use drawn at random from the ones it may play (no pass): the floor that
 *           play with no plan at all reaches.
 *           `--policy all` = greedy, oracle, idle, blind, random.
 *
 * MIXED TABLES (`--policy odd`, or `odd-<kind>`, or one id `odd-<kind>-<power>`): three cooperative seats
 * (the oracle's planner, working around the fourth) and one odd seat out, in each of the four roles:
 *   odd-greedy-Px    the odd seat plays greedy: one selfish player (is a role too strong or too weak alone?)
 *   odd-unshared-Px  the table plays as the oracle, but Px's layer is never shared: the plan guesses it (without
 *                    the water board's layer it sees no weather), then Px's seat adjusts its own use with its layer
 *                    (the water board with the forecast): which knowledge matters
 *   odd-idle-Px      the odd seat does nothing: a disengaged player
 *   odd-random-Px    the odd seat plays at random: a player who acts without a plan
 *   share-none       all four cooperate but share no layer: the plan guesses every layer and sees no weather, then each
 *                    seat adjusts its own use with its own layer (the water board with the forecast)
 *   share-none-sep   the same in the separated condition (pairing D1): the seat holding the ground types sees the forecast
 *   share-forecast   aligned, and only the forecast is shared (`--policy share` runs all three)
 * Run r has the same weather as run r of every other policy, so a mixed table compares with the oracle.
 *
 * FROM COOPERATIVE TO SELFISH (`--policy grad`, or `sel`, `pro` or `team`): three gradients between the oracle and greedy.
 *   sel-<powers>  the seats of those powers play greedy, the rest plan around them (sel-Pa … sel-PbPcPd: every
 *                 set of 1 to 3 selfish seats); 0 selfish seats is the oracle, 4 is greedy
 *   pro-<w>       every seat wants its own points + w × system health (%), seeing the whole board; the seats
 *                 reply to each other in turn until none wants to switch (w = 0.01 … 8; w = 0 is greedy)
 *   team-<w>      the same seats, but one planner chooses all four uses for what they want together (all points
 *                 + 4 × w × health), searching as the oracle does: caring and planning together
 *
 * WHAT A BOT KNOWS (rule set 15). Each layer also says where its power helps or harms system health: the
 * well sites (Kb) where a well pumps only its own cell, the crop yields (Kd) that weigh the farms bar, the
 * habitat values (Kc) that weigh the nature bar. A planner plans on the board as it knows it (boardKnowing):
 * a layer it holds or is told is the true one; a layer it lacks counts every cell 1 in its bar and draws
 * every well with the off-site footprint (its cell and its side neighbours), as a player's forecast does.
 * Its points for a power whose layer it lacks are expected over guessed boards (as blind's). Every round is
 * then resolved on the true board, with the true weights, so the reported bars and health are the real ones.
 * oracle, pro-<w>, team-<w>, sel-<powers>, odd-greedy/idle/random-Px: every layer known. greedy: its own
 * (points only). blind: its own guessed (points only). odd-unshared-Px, share-none, share-none-sep,
 * share-forecast: the table's plan lacks the unshared layers; the seat holding one then adjusts its own use
 * knowing it. random, idle: no plan.
 *
 * The boards fix their weather (one seed per board), so identical runs would repeat exactly. Run 1
 * uses each board's own seed; run r > 1 uses "<board seed>#r", so the weather differs per run.
 * Tie-breaks are seeded per policy and run. Output: one JSON line per run in <out>/<policy>.jsonl.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { forecastHasWeather, keyOfUse, NO_WEATHER, pairingPerm } from "@wkwa/shared";
import {
  addPoints,
  type Bars,
  boardKnowing,
  DEFAULT_LAYOUT,
  type GameBoard,
  loadBoards,
  type MapState,
  type Move,
  mapHealth,
  movesOf,
  type PLabel,
  POWER_OF_SEAT,
  pointsAlone,
  REPO_ROOT,
  resolveMoves,
  rng,
  round2,
  roundedPoints,
  roundsOf,
  SEATS,
  type Seat,
  stageFinal,
  stagesOf,
  startMap,
  type Use,
  usesOf,
  type Weather,
  weatherOf,
  zeroPoints,
} from "./engine";

export interface RoundCtx {
  board: GameBoard;
  map: MapState;
  weather: Weather;
  rand: () => number;
  /** The uses locked in in the previous round of this stage (the repeat rule); empty in round 1. */
  previous?: readonly Use[];
}
export type BotPolicy = (ctx: RoundCtx) => Move[];

/** Pick a random element among those with the highest score (score ties within 1e-9). */
function argmaxRandom<T>(items: readonly T[], score: (t: T) => number, rand: () => number): T | null {
  let best = -Infinity;
  let top: T[] = [];
  for (const it of items) {
    const s = score(it);
    if (s > best + 1e-9) {
      best = s;
      top = [it];
    } else if (Math.abs(s - best) <= 1e-9) top.push(it);
  }
  return top.length ? top[Math.floor(rand() * top.length)]! : null;
}

const pointsMemo = new WeakMap<RoundCtx, Map<string, number>>();

/**
 * pointsAlone on the round's true board, remembered for the round by power and use: a power's points
 * depend only on its own use (AR-77), so greedy and the oracle's profiles share them.
 */
function ownPoints(ctx: RoundCtx, p: PLabel, use: Use): number {
  let memo = pointsMemo.get(ctx);
  if (!memo) {
    memo = new Map();
    pointsMemo.set(ctx, memo);
  }
  const key = `${p}|${keyOfUse(use)}`;
  let v = memo.get(key);
  if (v === undefined) {
    v = pointsAlone(ctx.board, ctx.map, ctx.weather, p, use);
    memo.set(key, v);
  }
  return v;
}

/** The use that scores power `p` the most this round (random among ties). */
export function greedyUse(ctx: RoundCtx, p: PLabel): Use | null {
  return argmaxRandom(
    movesOf(ctx.board, ctx.map, p, ctx.weather, ctx.previous),
    (u) => ownPoints(ctx, p, u),
    ctx.rand,
  );
}

export const greedy: BotPolicy = (ctx) =>
  SEATS.map((seat) => ({ seat, use: greedyUse(ctx, POWER_OF_SEAT[seat]) }));

/** How many guessed boards a blind seat averages over. */
export const BLIND_SAMPLES = 8;

/** Fisher–Yates shuffle with the given generator (a copy). */
function shuffled<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The same keys with their values shuffled among them. */
function shuffleRecord<V>(record: Readonly<Record<string, V>>, rand: () => number): Record<string, V> {
  const keys = Object.keys(record);
  const values = shuffled(
    keys.map((k) => record[k]!),
    rand,
  );
  return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
}

/**
 * A board as a player without power `p`'s layer might guess it: that layer's values (the board fields its
 * `layer.toBoard` fills) in the right distribution but the wrong places; everything else is the true board.
 */
export function guessBoard(board: GameBoard, p: PLabel, rand: () => number): GameBoard {
  switch (p) {
    case "Pa":
      return { ...board, ground: shuffleRecord(board.ground, rand) };
    case "Pb":
      return { ...board, wellSites: shuffled(board.cells, rand).slice(0, board.wellSites.length) };
    case "Pc":
      return { ...board, habitat: shuffleRecord(board.habitat, rand) };
    case "Pd":
      return { ...board, yields: shuffleRecord(board.yields, rand) };
  }
}

/** The use with the best expected points for power `p` over BLIND_SAMPLES guessed boards (random among ties). */
function blindUse(ctx: RoundCtx, p: PLabel): Use | null {
  const guesses = Array.from({ length: BLIND_SAMPLES }, () => guessBoard(ctx.board, p, ctx.rand));
  return argmaxRandom(
    movesOf(ctx.board, ctx.map, p, ctx.weather, ctx.previous),
    (u) => guesses.reduce((s, g) => s + pointsAlone(g, ctx.map, ctx.weather, p, u), 0) / guesses.length,
    ctx.rand,
  );
}

export const blind: BotPolicy = (ctx) =>
  SEATS.map((seat) => ({ seat, use: blindUse(ctx, POWER_OF_SEAT[seat]) }));

export const random: BotPolicy = (ctx) =>
  SEATS.map((seat) => {
    const options = movesOf(ctx.board, ctx.map, POWER_OF_SEAT[seat], ctx.weather, ctx.previous);
    return { seat, use: options[Math.floor(ctx.rand() * options.length)] ?? null };
  });

export const idle: BotPolicy = () => SEATS.map((seat) => ({ seat, use: null }));

/**
 * What the oracle maximises: health first, then the sum of the bars, then a little for private points.
 * The map, bars and health come from one shared resolution (no private passes); each power's private
 * points are its use's points alone, added in label order (Pa, Pb, Pc, Pd) as resolveRound's would be.
 */
function oracleScore(ctx: RoundCtx, profile: readonly (Use | null)[]): number {
  const res = resolveMoves(
    ctx.board,
    ctx.map,
    ctx.weather,
    profile.map((use, i) => ({ seat: SEATS[i]!, use })),
    { privatePoints: false },
  );
  const b = res.bars;
  const pts = profile.reduce((s, use, i) => s + (use ? ownPoints(ctx, POWER_OF_SEAT[SEATS[i]!], use) : 0), 0);
  return res.health * 1e6 + (b.groundwater + b.food + b.nature) * 1e2 + pts;
}

/**
 * Coordinate ascent over the four seats' uses: from each start, every seat in turn switches to the option
 * that raises `score` most, until no seat can raise it (at most 10 sweeps); the best end wins (the first
 * on a tie). Scores are cached per profile.
 */
function climb(
  options: readonly (Use | null)[][],
  starts: readonly (Use | null)[][],
  scoreOf: (p: readonly (Use | null)[]) => number,
): (Use | null)[] {
  const cache = new Map<string, number>();
  const score = (p: readonly (Use | null)[]) => {
    const k = JSON.stringify(p);
    let v = cache.get(k);
    if (v === undefined) {
      v = scoreOf(p);
      cache.set(k, v);
    }
    return v;
  };
  let best: (Use | null)[] = [...starts[0]!];
  let bestScore = -Infinity;
  for (const start of starts) {
    const prof = [...start];
    let cur = score(prof);
    for (let sweep = 0; sweep < 10; sweep++) {
      let improved = false;
      for (let i = 0; i < SEATS.length; i++) {
        for (const opt of options[i]!) {
          const trial = [...prof];
          trial[i] = opt;
          const s = score(trial);
          if (s > cur + 1e-9) {
            cur = s;
            prof[i] = opt;
            improved = true;
          }
        }
      }
      if (!improved) break;
    }
    if (cur > bestScore + 1e-9) {
      bestScore = cur;
      best = prof;
    }
  }
  return best;
}

/** Each seat's options: passing, or any use it may play this round. */
const optionsOf = (ctx: RoundCtx) =>
  SEATS.map((s) => [null, ...movesOf(ctx.board, ctx.map, POWER_OF_SEAT[s], ctx.weather, ctx.previous)]);

/** The planner's three starts: everyone's greedy use, everyone passing, a random profile. */
const startsOf = (ctx: RoundCtx, options: readonly (Use | null)[][]): (Use | null)[][] => [
  greedy(ctx).map((m) => m.use),
  SEATS.map(() => null),
  options.map((o) => o[Math.floor(ctx.rand() * o.length)]!),
];

export const oracle: BotPolicy = (ctx) => {
  const options = optionsOf(ctx);
  const best = climb(options, startsOf(ctx, options), (p) => oracleScore(ctx, p));
  return best.map((use, i) => ({ seat: SEATS[i]!, use }));
};

/**
 * How the planner plays. `fixed`: the seats whose uses are already chosen (the odd seat out at a mixed
 * table, the selfish seats of a gradient table): the planner works around them.
 * `unshared`: the powers whose layers nobody shares, so the planner only guesses them: such a power's
 * points are its expected points over BLIND_SAMPLES guessed boards, and without the water board's layer
 * (which holds the weather forecast) the planner also plans as if no weather were coming, unless
 * `forecast` says the forecast was shared on its own.
 */
export interface PlanOptions {
  fixed?: readonly { seat: Seat; use: Use | null }[];
  /** The layers (by the power they serve) that nobody shares: only the seat holding one knows it. */
  unshared?: readonly PLabel[];
  /** Who holds each layer: holder[p] is the power whose seat holds p's layer (aligned, the default: p). */
  holder?: Readonly<Record<PLabel, PLabel>>;
  /** The forecast is shared, although the rest of the water board's layer is not. */
  forecast?: boolean;
}
const ALIGNED_HOLDER: Record<PLabel, PLabel> = { Pa: "Pa", Pb: "Pb", Pc: "Pc", Pd: "Pd" };
/** The separated condition's holders (pairing D1, the default): the seat with K label i holds layer i. */
export const SEPARATED_HOLDER: Record<PLabel, PLabel> = (() => {
  const perm = pairingPerm({ mode: "dissociated", id: 1 });
  const ps = ["Pa", "Pb", "Pc", "Pd"] as const;
  return Object.fromEntries(ps.map((p, i) => [p, ps[perm[i]!]!])) as Record<PLabel, PLabel>;
})();

/** Does seat `me` (null: the table's shared plan) know the layer that fits power `p`? The shared layers, and the one it holds. */
function knowsLayer(opts: PlanOptions, me: PLabel | null, p: PLabel): boolean {
  return !(opts.unshared ?? []).includes(p) || (opts.holder ?? ALIGNED_HOLDER)[p] === me;
}

/**
 * The round as seat `me` plans it (null: the table's shared plan). The forecast is in the water board's
 * layer: without it shared, only the seat holding it sees the weather. Since rule set 15 a layer also says
 * where its power helps or harms health, so the board is the one the seat knows (boardKnowing): an unknown
 * Kb draws every well with the off-site footprint, an unknown Kd or Kc counts every farm or nature cell 1 in
 * its bar. Only the plan is made on it; the round is resolved on the true board (playRun).
 */
export function planView(ctx: RoundCtx, opts: PlanOptions, me: PLabel | null): RoundCtx {
  const board = boardKnowing(ctx.board, (p) => knowsLayer(opts, me, p));
  const weather = opts.forecast || knowsLayer(opts, me, "Pa") ? ctx.weather : NO_WEATHER;
  return board === ctx.board && weather === ctx.weather ? ctx : { ...ctx, board, weather };
}

/** One planner choosing all four uses for system health after the round, by coordinate ascent. */
function plan(ctx: RoundCtx, opts: PlanOptions = {}): Move[] {
  const blindPs = opts.unshared ?? [];
  const holder = opts.holder ?? ALIGNED_HOLDER;
  const knows = (me: PLabel | null, p: PLabel) => knowsLayer(opts, me, p);
  const views = new Map<PLabel | null, RoundCtx>();
  const viewOf = (me: PLabel | null): RoundCtx => {
    let v = views.get(me);
    if (!v) {
      v = planView(ctx, opts, me);
      views.set(me, v);
    }
    return v;
  };
  const view = viewOf(null);
  const guesses = new Map(
    blindPs.map((p) => [p, Array.from({ length: BLIND_SAMPLES }, () => guessBoard(ctx.board, p, ctx.rand))]),
  );
  const believed = new Map<string, number>();
  const pointsFor = (me: PLabel | null, v: RoundCtx, p: PLabel, use: Use) => {
    const gs = guesses.get(p);
    // a known layer: the true points (they depend only on the power's own layer, which `v.board` holds)
    if (!gs || knows(me, p)) return ownPoints(v, p, use);
    const k = `${v.weather === ctx.weather}|${p}|${keyOfUse(use)}`;
    let x = believed.get(k);
    if (x === undefined) {
      x = gs.reduce((sum, g) => sum + pointsAlone(g, v.map, v.weather, p, use), 0) / gs.length;
      believed.set(k, x);
    }
    return x;
  };
  const pointsOf = (p: PLabel, use: Use) => pointsFor(null, view, p, use);
  /** The table's aim (health, then the bars, then points) as seat `me` sees it. */
  const scoreFor = (me: PLabel | null, profile: readonly (Use | null)[]) => {
    const v = viewOf(me);
    const res = resolveMoves(
      v.board,
      v.map,
      v.weather,
      profile.map((use, i) => ({ seat: SEATS[i]!, use })),
      { privatePoints: false },
    );
    const b = res.bars;
    const pts = profile.reduce(
      (sum, use, i) => sum + (use ? pointsFor(me, v, POWER_OF_SEAT[SEATS[i]!], use) : 0),
      0,
    );
    return res.health * 1e6 + (b.groundwater + b.food + b.nature) * 1e2 + pts;
  };
  const score = (profile: readonly (Use | null)[]) => scoreFor(null, profile);
  const fixed = new Map((opts.fixed ?? []).map((f) => [SEATS.indexOf(f.seat), f.use]));
  const options = SEATS.map((s, i) =>
    fixed.has(i)
      ? [fixed.get(i)!]
      : [null, ...movesOf(view.board, view.map, POWER_OF_SEAT[s], view.weather, view.previous)],
  );
  const cache = new Map<string, number>();
  const scored = (p: readonly (Use | null)[]) => {
    const k = JSON.stringify(p);
    let v = cache.get(k);
    if (v === undefined) {
      v = score(p);
      cache.set(k, v);
    }
    return v;
  };
  const best1 = (i: number) => {
    const p = POWER_OF_SEAT[SEATS[i]!];
    return argmaxRandom(
      movesOf(view.board, view.map, p, view.weather, view.previous),
      (u) => pointsOf(p, u),
      ctx.rand,
    );
  };
  const pin = (prof: (Use | null)[]) => prof.map((u, i) => (fixed.has(i) ? fixed.get(i)! : u));
  const starts: (Use | null)[][] = [
    pin(SEATS.map((_, i) => (fixed.has(i) ? null : best1(i)))),
    pin(SEATS.map(() => null)),
    options.map((o) => o[Math.floor(ctx.rand() * o.length)]!),
  ];
  let best: (Use | null)[] = starts[0]!;
  let bestScore = -Infinity;
  for (const start of starts) {
    const prof = [...start];
    let cur = scored(prof);
    for (let sweep = 0; sweep < 10; sweep++) {
      let improved = false;
      for (let i = 0; i < SEATS.length; i++) {
        for (const opt of options[i]!) {
          const trial = [...prof];
          trial[i] = opt;
          const v = scored(trial);
          if (v > cur + 1e-9) {
            cur = v;
            prof[i] = opt;
            improved = true;
          }
        }
      }
      if (!improved) break;
    }
    if (cur > bestScore + 1e-9) {
      bestScore = cur;
      best = prof;
    }
  }
  // then each seat holding an unshared layer adjusts its own use with what only it knows (above all the
  // forecast, which the seat holding the water board's layer sees even when nobody shares it)
  for (const p of blindPs) {
    const me = holder[p];
    const i = SEATS.findIndex((s) => POWER_OF_SEAT[s] === me);
    if (fixed.has(i)) continue;
    const v = viewOf(me);
    let cur = scoreFor(me, best);
    for (const opt of [null, ...movesOf(v.board, v.map, me, v.weather, v.previous)]) {
      const trial = [...best];
      trial[i] = opt;
      const x = scoreFor(me, trial);
      if (x > cur + 1e-9) {
        cur = x;
        best = trial;
      }
    }
  }
  return best.map((use, i) => ({ seat: SEATS[i]!, use }));
}

/* ─────────── mixed tables: one odd seat out, the other three a cooperative planner ─────────── */

/**
 * How the odd seat plays: `greedy` (its own best-scoring use: one selfish player), `unshared` (it
 * cooperates, but its layer is never shared, so the table only guesses it), `idle` (it does nothing:
 * a disengaged player) or `random` (a use at random, no pass: a player who acts without a plan).
 */
export const ODD_KINDS = ["greedy", "unshared", "idle", "random"] as const;
export type OddKind = (typeof ODD_KINDS)[number];

/** A table of three cooperative seats (the oracle's planner) and one odd seat out, the seat of power `p`. */
export function oddSeat(kind: OddKind, p: PLabel): BotPolicy {
  const seat = SEATS.find((s) => POWER_OF_SEAT[s] === p)!;
  return (ctx) => {
    if (kind === "unshared") return plan(ctx, { unshared: [p] });
    const options = movesOf(ctx.board, ctx.map, p, ctx.weather, ctx.previous);
    const use =
      kind === "greedy"
        ? greedyUse(ctx, p)
        : kind === "random"
          ? (options[Math.floor(ctx.rand() * options.length)] ?? null)
          : null;
    return plan(ctx, { fixed: [{ seat, use }] });
  };
}
const PS: PLabel[] = SEATS.map((s) => POWER_OF_SEAT[s]);
/** The mixed tables, by id `odd-<kind>-<power>` (odd-greedy-Pa … odd-random-Pd). */
export const ODD_POLICIES: Record<string, BotPolicy> = Object.fromEntries(
  ODD_KINDS.flatMap((k) => PS.map((p) => [`odd-${k}-${p}`, oddSeat(k, p)])),
);

/**
 * Cooperative tables that share nothing: all four seats play together for system health, but no layer is
 * shared. The table agrees its plan on what everyone can see (every layer guessed, no weather), then each
 * seat adjusts its own use with the layer it holds; the seat holding the water board's layer also sees the
 * forecast. `share-none`: aligned (each seat holds its own layer, so the water board sees the forecast);
 * `share-none-sep`: separated (pairing D1: each seat holds another role's layer, and the seat holding the
 * ground types sees the forecast); `share-forecast`: aligned, and the forecast alone is shared, so the
 * whole plan takes the weather into account. Read against the oracle (everything shared) and
 * odd-unshared-Px (every layer but one shared).
 */
export const SHARE_POLICIES: Record<string, BotPolicy> = {
  "share-none": (ctx) => plan(ctx, { unshared: PS }),
  "share-none-sep": (ctx) => plan(ctx, { unshared: PS, holder: SEPARATED_HOLDER }),
  "share-forecast": (ctx) => plan(ctx, { unshared: PS, forecast: true }),
};

/* ─────────── from cooperative to selfish: two gradients between the oracle and greedy ─────────── */

/**
 * A table where the seats of the powers in `ps` play greedy and the others plan around them for system
 * health (the oracle's planner). No selfish seat is the oracle, all four is greedy; one is odd-greedy.
 */
export function selfishSeats(ps: readonly PLabel[]): BotPolicy {
  const seats = SEATS.filter((s) => ps.includes(POWER_OF_SEAT[s]));
  return (ctx) =>
    plan(ctx, { fixed: seats.map((seat) => ({ seat, use: greedyUse(ctx, POWER_OF_SEAT[seat]) })) });
}
/** Every set of 1 to 3 selfish seats (14 tables), by id `sel-<powers>` (sel-Pa … sel-PbPcPd). */
export const SELFISH_SETS: PLabel[][] = Array.from({ length: 14 }, (_, i) =>
  PS.filter((_, k) => ((i + 1) >> k) & 1),
).sort((a, b) => a.length - b.length);
export const SEL_POLICIES: Record<string, BotPolicy> = Object.fromEntries(
  SELFISH_SETS.map((ps) => [`sel-${ps.join("")}`, selfishSeats(ps)]),
);

/**
 * A pro-social table: every seat wants its own points plus `w` × system health after the round (in
 * percentage points), so at w = 1 a seat gives up one point of its own for one point of health. Each seat
 * sees the whole board (as the oracle does: the motive changes, not the knowledge). From everyone's
 * greedy use, the seats take turns switching to their best reply to the others until no seat wants to
 * switch. A seat's points depend only on its own use, so every switch raises the same total (all points
 * plus w × health) and the turns always end. w = 0 is greedy; a large w comes close to the oracle.
 */
export function proSocial(w: number): BotPolicy {
  return (ctx) => {
    const options = SEATS.map((s) => [
      null,
      ...movesOf(ctx.board, ctx.map, POWER_OF_SEAT[s], ctx.weather, ctx.previous),
    ]);
    const healthMemo = new Map<string, number>();
    const healthOf = (profile: readonly (Use | null)[]) => {
      const k = JSON.stringify(profile);
      let v = healthMemo.get(k);
      if (v === undefined) {
        v = resolveMoves(
          ctx.board,
          ctx.map,
          ctx.weather,
          profile.map((use, i) => ({ seat: SEATS[i]!, use })),
          { privatePoints: false },
        ).health;
        healthMemo.set(k, v);
      }
      return v;
    };
    const wants = (i: number, profile: readonly (Use | null)[]) => {
      const use = profile[i];
      return (use ? ownPoints(ctx, POWER_OF_SEAT[SEATS[i]!], use) : 0) + w * healthOf(profile);
    };
    const prof = greedy(ctx).map((m) => m.use);
    for (let sweep = 0; sweep < 20; sweep++) {
      let moved = false;
      for (let i = 0; i < SEATS.length; i++) {
        let cur = wants(i, prof);
        for (const opt of options[i]!) {
          const trial = [...prof];
          trial[i] = opt;
          const v = wants(i, trial);
          if (v > cur + 1e-9) {
            cur = v;
            prof[i] = opt;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    return prof.map((use, i) => ({ seat: SEATS[i]!, use }));
  };
}
/** The weights swept, by id `pro-<w>` (w = 0 is greedy itself). */
export const PRO_WEIGHTS = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8] as const;
export const PRO_POLICIES: Record<string, BotPolicy> = Object.fromEntries(
  PRO_WEIGHTS.map((w) => [`pro-${w}`, proSocial(w)]),
);

/**
 * A team: the same four seats as `pro-<w>` (each wants its own points plus `w` × system health after the
 * round), but one planner chooses all four uses together for the sum of what they want: all four seats'
 * points plus 4 × w × health. It searches as the oracle does (coordinate ascent from the same three starts).
 * Beside `pro-<w>` at the same w it shows what planning together adds to caring: chiefly that a seat's
 * health counts for all four, as well as the planner's wider search. w = 0 plays greedy's uses; as w grows
 * it comes close to the oracle, which counts health before anything else.
 */
export function team(w: number): BotPolicy {
  return (ctx) => {
    const options = optionsOf(ctx);
    const score = (profile: readonly (Use | null)[]) => {
      const health = resolveMoves(
        ctx.board,
        ctx.map,
        ctx.weather,
        profile.map((use, i) => ({ seat: SEATS[i]!, use })),
        { privatePoints: false },
      ).health;
      const pts = profile.reduce(
        (sum, use, i) => sum + (use ? ownPoints(ctx, POWER_OF_SEAT[SEATS[i]!], use) : 0),
        0,
      );
      return pts + SEATS.length * w * health;
    };
    const best = climb(options, startsOf(ctx, options), score);
    return best.map((use, i) => ({ seat: SEATS[i]!, use }));
  };
}
/** The team weights, by id `team-<w>`: the same as the pro-social sweep, so the two compare at every w. */
export const TEAM_POLICIES: Record<string, BotPolicy> = Object.fromEntries(
  PRO_WEIGHTS.map((w) => [`team-${w}`, team(w)]),
);

/** `--policy all` plays them in this order. */
export const POLICIES: Record<string, BotPolicy> = { greedy, oracle, idle, blind, random };
export const ANY_POLICY: Record<string, BotPolicy> = {
  ...POLICIES,
  ...ODD_POLICIES,
  ...SHARE_POLICIES,
  ...SEL_POLICIES,
  ...PRO_POLICIES,
  ...TEAM_POLICIES,
};

/**
 * The policies a `--policy` argument names: "all" is the five whole tables (greedy, oracle, idle, blind,
 * random), "odd" the 16 mixed tables, "share" the two cooperative tables that share no layer, "odd-<kind>" its four (one per power), "sel" the 14 selfish-seat
 * tables, "pro" the 9 pro-social weights, "team" the 9 team weights, "grad" all three; or one id.
 */
export function policyList(arg: string): string[] {
  const groups: Record<string, string[]> = {
    all: Object.keys(POLICIES),
    odd: Object.keys(ODD_POLICIES),
    share: Object.keys(SHARE_POLICIES),
    sel: Object.keys(SEL_POLICIES),
    pro: Object.keys(PRO_POLICIES),
    team: Object.keys(TEAM_POLICIES),
    grad: [...Object.keys(SEL_POLICIES), ...Object.keys(PRO_POLICIES), ...Object.keys(TEAM_POLICIES)],
  };
  for (const k of ODD_KINDS)
    groups[`odd-${k}`] = Object.keys(ODD_POLICIES).filter((id) => id.startsWith(`odd-${k}-`));
  const ids = groups[arg] ?? [arg];
  for (const id of ids) if (!ANY_POLICY[id]) throw new Error(`Unknown policy '${id}'`);
  return ids;
}

/* ─────────────────────────── one run ─────────────────────────── */

export interface BotRound {
  stageRound: number;
  weather: boolean;
  moves: { seat: Seat; p: PLabel; use: Use | null }[];
  points: Record<PLabel, number>;
  bars: Bars;
  health: number;
  losses: number;
  untended: string[];
}
export interface BotStage {
  stage: string;
  board: string;
  rounds: BotRound[];
  startHealth: number;
  final: ReturnType<typeof stageFinal>;
}
export interface BotRun {
  policy: string;
  run: number;
  weatherSeeds: Record<string, string>;
  stages: BotStage[];
  ms: number;
}

/** Play one run: the setups of the default layout (no practice), with this policy. */
export function playRun(policyId: string, run: number, boards = loadBoards()): BotRun {
  const policy = ANY_POLICY[policyId];
  if (!policy) throw new Error(`Unknown policy '${policyId}'`);
  const t0 = performance.now();
  const rand = rng(`${policyId}:run${run}`);
  const out: BotStage[] = [];
  const weatherSeeds: Record<string, string> = {};
  for (const plan of stagesOf({ ...DEFAULT_LAYOUT, practice: false })) {
    const board = boards[plan.board];
    const seed = run === 1 ? board.weatherSeed : `${board.weatherSeed}#${run}`;
    weatherSeeds[board.id] = seed;
    let map = startMap(board);
    const totals = zeroPoints();
    const rounds: BotRound[] = [];
    let previous: Use[] = [];
    for (let sr = 1; sr <= roundsOf(plan); sr++) {
      const weather = weatherOf(plan, board, sr, seed);
      const moves = policy({ board, map, weather, rand, previous });
      previous = usesOf(moves);
      const res = resolveMoves(board, map, weather, moves);
      addPoints(totals, res.points);
      rounds.push({
        stageRound: sr,
        weather: forecastHasWeather(weather),
        moves: moves.map((m) => ({ seat: m.seat, p: POWER_OF_SEAT[m.seat], use: m.use })),
        points: roundedPoints(res.points),
        bars: res.bars,
        health: res.health,
        losses: res.losses.length,
        untended: res.untended ?? [],
      });
      map = res.map;
    }
    out.push({
      stage: plan.stage,
      board: board.id,
      rounds,
      startHealth: mapHealth(startMap(board), board).health,
      final: stageFinal(plan, rounds.at(-1)!, totals, map),
    });
  }
  return { policy: policyId, run, weatherSeeds, stages: out, ms: Math.round(performance.now() - t0) };
}

/* ─────────────────────────── CLI ─────────────────────────── */

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const { values } = parseArgs({
    options: {
      policy: { type: "string", default: "all" },
      runs: { type: "string", default: "1" },
      out: { type: "string" },
      tag: { type: "string", default: new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") },
    },
  });
  const runs = Number(values.runs);
  const policies = policyList(values.policy);
  const outDir = values.out ?? path.join(REPO_ROOT, "data", "playtest", "bots", values.tag);
  mkdirSync(outDir, { recursive: true });
  const boards = loadBoards();
  for (const policy of policies) {
    const t0 = performance.now();
    const lines: string[] = [];
    for (let r = 1; r <= runs; r++) {
      const res = playRun(policy, r, boards);
      lines.push(JSON.stringify(res));
      if (runs <= 3 || r % 10 === 0)
        console.log(
          `${policy} run ${r}: ${res.stages.map((s) => `${s.board} health ${round2(s.final.health)}${s.final.collapsed ? " COLLAPSED" : ""}`).join(", ")} (${res.ms} ms)`,
        );
    }
    writeFileSync(path.join(outDir, `${policy}.jsonl`), `${lines.join("\n")}\n`);
    console.log(`${policy}: ${runs} run(s) in ${((performance.now() - t0) / 1000).toFixed(1)} s → ${outDir}`);
  }
}
