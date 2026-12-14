/**
 * Checks of the playtest scripts (scripts/playtest/) before they are run for real:
 *
 *  - FIDELITY: a whole session on the let-in boards, played through the shared reducer and the
 *    server's flow (the same helpers the shared tests use: startRound, propose, plan, lock,
 *    endRound) and through the playtest engine side by side. Every round must start with the same
 *    weather, labels and map, every proposal and use the engine accepts must pass the server's
 *    validator, and every resolution (map, health, points) must be identical.
 *  - INFORMATION HYGIENE: in every seat's prompt of a full dry run, no other seat's layer and no
 *    forecast unless it holds Ground types.
 *  - BOTS: greedy plays the best-scoring use; idle never acts; blind plays only valid uses without its
 *    layer; `--policy all` includes blind; a run completes.
 *  - A DRY RUN of an LLM game with a fake model that fails calls and gets uses refused, and one with a
 *    rotated layout.
 *  - COUNTERBALANCING: the haiku batch rotates through the four layouts.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  barsOf,
  cellsOf,
  EXAMPLE_SKIN,
  healthOf,
  K_LABELS,
  LET_IN,
  letInRules,
  onboardingStepsFor,
  pairedK,
  readScenarioBoards,
  SessionConfigSchema,
  type Use,
  wellCells,
} from "@wkwa/shared";
import { describe, expect, it } from "vitest";
import {
  code,
  EventLog,
  endRound,
  lock,
  onboard,
  plan as planUse,
  propose,
  startRound,
} from "../../packages/shared/test/helpers";
import {
  blind,
  greedy,
  greedyUse,
  guessBoard,
  idle,
  ODD_POLICIES,
  oddSeat,
  POLICIES,
  planView,
  playRun,
  policyList,
  proSocial,
  SELFISH_SETS,
  SEPARATED_HOLDER,
  SHARE_POLICIES,
  selfishSeats,
  team,
} from "../../scripts/playtest/bots";
import {
  boardKnowing,
  checkMove,
  DEFAULT_LAYOUT,
  type GameBoard,
  LAYOUT_ROTATION,
  layersOf,
  layoutTag,
  loadBoards,
  mapHealth,
  movesOf,
  P_LABELS,
  POWER_OF_SEAT,
  pointsAlone,
  REPO_ROOT,
  resolveMoves,
  rng,
  roundsOf,
  SEATS,
  servedSeat,
  stagesOf,
  startMap,
  usesOf,
  weatherOf,
} from "../../scripts/playtest/engine";
import { fakeResponder } from "../../scripts/playtest/fake";
import { playGame } from "../../scripts/playtest/llm";
import { RULES } from "../../scripts/playtest/prompts";
import { batchGames } from "../../scripts/playtest/sweep";

/** A session on the let-in scenario with the default layout, every seat onboarded (as newSession in the shared helpers). */
function letInSession(): EventLog {
  const dir = path.join(REPO_ROOT, "scenarios", "let-in");
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));
  const { files } = readScenarioBoards({
    practice: read("practice.json"),
    a: read("board-a.json"),
    b: read("board-b.json"),
  });
  const log = new EventLog();
  const config = SessionConfigSchema.parse({ seatCount: 4, audio: { enabled: false } });
  log.push(
    "SessionCreated",
    {
      config,
      scenario: { id: "let-in", title: "Let-in", version: "2", hash: "test" },
      regionIds: cellsOf({ cols: 6, rows: 6 }),
      viewIds: ["Ka", "Kb", "Kc", "Kd"],
      board: { cols: 6, rows: 6 },
      boards: files,
      skin: EXAMPLE_SKIN,
      rules: { id: letInRules.id, version: letInRules.version },
      harness: { version: "0", gitCommit: "test" },
      notes: "",
    },
    { actor: "facilitator" },
  );
  for (const seat of SEATS) {
    log.push(
      "SeatBound",
      { seat, terminal: seat, bindingId: `b${seat}` },
      { seat, code: code(seat), actor: "facilitator" },
    );
    log.push("PlayerConnected", { seat, reconnect: false }, { seat, code: code(seat) });
  }
  const aligned = { mode: "aligned", id: null } as const;
  log.push(
    "LabelsAssigned",
    {
      assignments: SEATS.map((seat) => {
        const k = pairedK(POWER_OF_SEAT[seat], aligned);
        return { seat, k, p: POWER_OF_SEAT[seat], view: k };
      }),
      method: "manual",
      seed: null,
      pairing: aligned,
    },
    { actor: "facilitator" },
  );
  log.push("OnboardingStarted", { steps: onboardingStepsFor(config) }, { actor: "facilitator" });
  for (const seat of SEATS) onboard(log, seat);
  return log;
}

describe("playtest engine fidelity", () => {
  it("plays a whole let-in session exactly like the server's reducer and flow", () => {
    const log = letInSession();
    const boards = loadBoards();
    const plans = stagesOf();
    expect(plans.map((p) => `${p.stage}:${p.condition}:${p.board}:${p.firstRound}-${p.lastRound}`)).toEqual([
      "practice:aligned:practice:1-1",
      "setup1:aligned:a:2-7",
      "practice2:separated:practice:8-8",
      "setup2:separated:b:9-14",
    ]);
    let rounds = 0;
    let proposalsChecked = 0;
    for (const plan of plans) {
      const board = boards[plan.board];
      let map = startMap(board);
      /** The uses locked in last round of this stage: the server refuses a repeat of their targets. */
      let previous: Use[] = [];
      for (let sr = 1; sr <= roundsOf(plan); sr++) {
        const weather = weatherOf(plan, board, sr);
        startRound(log);
        const st = log.state;
        expect(st.weather).toEqual(weather);
        expect(st.map).toEqual(map);
        for (const seat of SEATS) {
          expect(st.seats[seat]!.p).toBe(POWER_OF_SEAT[seat]);
          expect(st.seats[seat]!.k).toBe(layersOf(plan)[seat]);
        }
        const rand = rng(`fidelity:${plan.stage}:${sr}`);
        const ctx = { board, map, weather, rand, previous };
        // Part A: every seat proposes a use of the power its layer fits; the server must accept each
        expect(st.roundPart).toBe("propose");
        for (const seat of SEATS) {
          const use = greedyUse(ctx, POWER_OF_SEAT[servedSeat(plan, seat)])!;
          const v = propose(log, seat, use);
          expect(v.ok, `proposal of seat ${seat}: ${v.ok ? "" : v.detail}`).toBe(true);
          proposalsChecked++;
        }
        expect(log.state.roundPart).toBe("act");
        // Part B: greedy uses, with one seat passing per round (rotating)
        const moves = greedy(ctx).map((m) => (m.seat === (rounds % 4) + 1 ? { ...m, use: null } : m));
        for (const m of moves)
          if (m.use) {
            expect(checkMove(board, map, POWER_OF_SEAT[m.seat], m.use, weather, previous)).toBeNull();
            const v = planUse(log, m.seat, 1, m.use);
            expect(v.ok, `use of seat ${m.seat}: ${v.ok ? "" : v.detail}`).toBe(true);
          }
        for (const seat of SEATS) expect(lock(log, seat).ok).toBe(true);
        endRound(log);
        const rr = log.events.filter((e) => e.type === "RoundResolved").at(-1)!.payload as {
          map: unknown;
          health: number;
          points: unknown;
          untended: unknown;
          losses: unknown;
        };
        const mine = resolveMoves(board, map, weather, moves);
        expect(rr.map).toEqual(mine.map);
        expect(rr.health).toBe(mine.health);
        expect(rr.points).toEqual(mine.points);
        expect(rr.untended).toEqual(mine.untended);
        expect(rr.losses).toEqual(mine.losses);
        map = mine.map;
        previous = usesOf(moves);
        rounds++;
      }
    }
    expect(rounds).toBe(14);
    expect(proposalsChecked).toBe(14 * 4); // every round has Part A since rule set 14, aligned ones too
    expect(log.events.at(-1)!.type).toBe("GameCompleted");
  });
});

describe("bots", () => {
  const boards = loadBoards();
  const board = boards.a;
  const map = startMap(board);
  const weather = { wetter: [], drier: [] };

  it("greedy plays a use worth the most points for every power", () => {
    const ctx = { board, map, weather, rand: rng("t") };
    for (const m of greedy(ctx)) {
      const p = POWER_OF_SEAT[m.seat];
      const best = Math.max(
        ...movesOf(board, map, p, weather).map((u) => pointsAlone(board, map, weather, p, u)),
      );
      expect(pointsAlone(board, map, weather, p, m.use!)).toBe(best);
    }
  });

  it("the server refuses a repeat of last round's target, and greedy never plays one", () => {
    const first = greedy({ board, map, weather, rand: rng("repeat") });
    const previous = usesOf(first);
    for (const m of first) {
      const p = POWER_OF_SEAT[m.seat];
      expect(checkMove(board, map, p, m.use!, weather, previous)).not.toBeNull();
    }
    for (const m of greedy({ board, map, weather, rand: rng("repeat2"), previous }))
      expect(checkMove(board, map, POWER_OF_SEAT[m.seat], m.use!, weather, previous)).toBeNull();
  });

  it("blind plays only valid uses, scored on the true board, and never beats greedy's best", () => {
    const w = { wetter: [], drier: [] };
    for (const previous of [[], usesOf(greedy({ board, map, weather: w, rand: rng("prev") }))]) {
      const ctx = { board, map, weather: w, rand: rng("blind"), previous };
      const moves = blind(ctx);
      expect(moves).toHaveLength(4);
      for (const m of moves) {
        const p = POWER_OF_SEAT[m.seat];
        expect(m.use).not.toBeNull();
        expect(movesOf(board, map, p, w, previous).map((u) => JSON.stringify(u))).toContain(
          JSON.stringify(m.use),
        );
        const best = Math.max(
          ...movesOf(board, map, p, w, previous).map((u) => pointsAlone(board, map, w, p, u)),
        );
        expect(pointsAlone(board, map, w, p, m.use!)).toBeLessThanOrEqual(best + 1e-9);
      }
    }
  });

  it("a guessed board keeps the layer's values but moves them", () => {
    const r = rng("guess");
    const sorted = (xs: unknown[]) => xs.map(String).sort().join(",");
    const ga = guessBoard(board, "Pa", r);
    expect(sorted(Object.values(ga.ground))).toBe(sorted(Object.values(board.ground)));
    expect(ga.ground).not.toEqual(board.ground);
    const gb = guessBoard(board, "Pb", r);
    expect(gb.wellSites).toHaveLength(board.wellSites.length);
    expect(new Set(gb.wellSites).size).toBe(board.wellSites.length);
    expect(gb.wellSites.every((c) => board.cells.includes(c))).toBe(true);
    const gc = guessBoard(board, "Pc", r);
    expect(sorted(Object.values(gc.habitat))).toBe(sorted(Object.values(board.habitat)));
    const gd = guessBoard(board, "Pd", r);
    expect(sorted(Object.values(gd.yields))).toBe(sorted(Object.values(board.yields)));
    expect(gd.ground).toEqual(board.ground); // the other layers stay true
  });

  it("--policy all runs greedy, oracle, idle, blind and random; blind runs are reproducible", () => {
    expect(policyList("all")).toEqual(["greedy", "oracle", "idle", "blind", "random"]);
    expect(Object.keys(POLICIES)).toContain("blind");
    expect(() => policyList("nope")).toThrow();
    const r1 = playRun("blind", 2, boards);
    expect(r1.stages.map((s) => s.rounds.length)).toEqual([6, 6]);
    expect(playRun("blind", 2, boards).stages).toEqual(r1.stages);
  });

  it("mixed tables: 16 of them, the odd seat plays its kind, the weather matches the oracle's run", () => {
    expect(policyList("odd")).toHaveLength(16);
    expect(policyList("odd-idle")).toEqual(["odd-idle-Pa", "odd-idle-Pb", "odd-idle-Pc", "odd-idle-Pd"]);
    expect(Object.keys(ODD_POLICIES)).toContain("odd-unshared-Pa");
    const ctx = { board, map, weather, rand: rng("t") };
    const seatOf = (p: string) => SEATS.find((s) => POWER_OF_SEAT[s] === p)!;
    expect(oddSeat("idle", "Pc")(ctx).find((m) => m.seat === seatOf("Pc"))?.use).toBeNull();
    const g = oddSeat("greedy", "Pb")({ ...ctx, rand: rng("g") }).find((m) => m.seat === seatOf("Pb"))?.use;
    expect(g).toEqual(greedyUse({ ...ctx, rand: rng("g") }, "Pb"));
    const run = playRun("odd-random-Pd", 2, boards);
    expect(run.weatherSeeds).toEqual(playRun("oracle", 2, boards).weatherSeeds);
    expect(
      run.stages.flatMap((s) => s.rounds).every((r) => r.moves.find((m) => m.p === "Pd")?.use !== null),
    ).toBe(true);
  });

  it("gradients: 14 selfish-seat tables and 9 weights, alone and as a team; selfish seats play greedy; w = 0 plays greedy", () => {
    expect(SELFISH_SETS).toHaveLength(14);
    expect(new Set(SELFISH_SETS.map((s) => s.join(""))).size).toBe(14);
    expect(SELFISH_SETS.map((s) => s.length)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3]);
    expect(policyList("grad")).toHaveLength(32);
    expect(policyList("team")).toEqual(policyList("pro").map((id) => id.replace("pro-", "team-")));
    expect(policyList("sel")).toContain("sel-PaPc");
    const ctx = { board, map, weather, rand: rng("t") };
    const seatOf = (p: string) => SEATS.find((s) => POWER_OF_SEAT[s] === p)!;
    const moves = selfishSeats(["Pa", "Pd"])({ ...ctx, rand: rng("s") });
    expect(moves.find((m) => m.seat === seatOf("Pa"))?.use).toEqual(
      greedyUse({ ...ctx, rand: rng("s") }, "Pa"),
    );
    // with no weight on health, every seat keeps its greedy use
    const g = proSocial(0)({ ...ctx, rand: rng("p") }).map((m) => m.use);
    expect(g).toEqual(greedy({ ...ctx, rand: rng("p") }).map((m) => m.use));
    // nor does the team planner; with a large weight it leaves at least the health greedy leaves
    expect(team(0)({ ...ctx, rand: rng("p") }).map((m) => m.use)).toEqual(g);
    const healthAfter = (moves: Parameters<typeof resolveMoves>[3]) =>
      resolveMoves(board, map, weather, moves).health;
    expect(healthAfter(team(8)({ ...ctx, rand: rng("q") }))).toBeGreaterThanOrEqual(
      healthAfter(greedy({ ...ctx, rand: rng("q") })),
    );
    expect(playRun("pro-1", 2, boards).weatherSeeds).toEqual(playRun("oracle", 2, boards).weatherSeeds);
  });

  it("tables that share nothing: three of them; separated, no seat holds its own layer", () => {
    expect(policyList("share")).toEqual(["share-none", "share-none-sep", "share-forecast"]);
    expect(Object.entries(SEPARATED_HOLDER).every(([layer, seat]) => layer !== seat)).toBe(true);
    expect(new Set(Object.values(SEPARATED_HOLDER)).size).toBe(4);
    const ctx = { board, map, weather, rand: rng("t") };
    for (const id of policyList("share")) expect(SHARE_POLICIES[id]!(ctx)).toHaveLength(4);
    expect(playRun("share-none-sep", 2, boards).weatherSeeds).toEqual(
      playRun("oracle", 2, boards).weatherSeeds,
    );
  });

  /** Replay a bot run's moves on the true boards: every round's health as resolved there. */
  const replay = (run: ReturnType<typeof playRun>) => {
    const plans = stagesOf({ ...DEFAULT_LAYOUT, practice: false });
    return run.stages.map((st, i) => {
      const plan = plans[i]!;
      const b = boards[plan.board];
      let m = startMap(b);
      return st.rounds.map((r) => {
        const res = resolveMoves(b, m, weatherOf(plan, b, r.stageRound, run.weatherSeeds[b.id]), r.moves);
        m = res.map;
        return { res, board: b };
      });
    });
  };

  it("rule set 15: a planner without the well sites plans the off-site footprint; the round resolves with the true one", () => {
    // a well site whose well would reach more than its own cell off a site, with water to pump around it
    const site = board.wellSites.find(
      (c) =>
        wellCells(board.size, c).filter((id) => map.cells[id]!.water > 0 && !map.cells[id]!.lost).length > 1,
    )!;
    expect(site).toBeDefined();
    const ctx = { board, map, weather, rand: rng("t") };
    const well: Use = { power: "well", cell: site } as Use;
    const pumped = (b: GameBoard) =>
      resolveMoves(b, map, weather, [{ seat: 2, use: well }])
        .changes.filter((c) => c.step === "wells" && c.field === "water")
        .map((c) => c.cell)
        .sort();
    expect(pumped(board)).toEqual([site]); // the truth: a well on a site pumps only its cell
    const none = { unshared: [...P_LABELS] };
    // the table's plan without Kb (share-none): every well pumps its cell and its side neighbours
    const table = planView(ctx, none, null);
    expect(table.board.wellSites).toEqual([]);
    expect(pumped(table.board).length).toBeGreaterThan(1);
    // and counts every farm and nature cell 1 in the bars
    expect(barsOf(map, LET_IN, table.board)).toEqual(barsOf(map));
    // aligned, the water company's seat holds Kb and plans the true footprint
    expect(pumped(planView(ctx, none, "Pb").board)).toEqual([site]);
    // separated, the seat holding Kb knows it and the water company's seat does not
    const sep = { ...none, holder: SEPARATED_HOLDER };
    expect(planView(ctx, sep, SEPARATED_HOLDER.Pb).board.wellSites).toEqual(board.wellSites);
    expect(planView(ctx, sep, "Pb").board.wellSites).toEqual([]);
    // knowing every layer is the true board
    expect(planView(ctx, {}, null).board).toBe(board);
    expect(boardKnowing(board, () => true)).toBe(board);
    // whatever the plan believed, a share-none-sep run's rounds are those of its moves on the true board
    const run = playRun("share-none-sep", 2, boards);
    const truth = replay(run);
    run.stages.forEach((st, i) => {
      st.rounds.forEach((r, j) => {
        expect(r.health).toBe(truth[i]![j]!.res.health);
      });
    });
  });

  it("rule set 15: oracle health is the lowest of the weighted bars", () => {
    // on board A the farms bar weighted by crop yield is not the share of farms doing well
    const start = mapHealth(map, board);
    expect(start.bars.food).not.toBeCloseTo(barsOf(map).food, 3);
    expect(start.bars).toEqual(barsOf(map, LET_IN, board));
    const run = playRun("oracle", 1, boards);
    const truth = replay(run);
    run.stages.forEach((st, i) => {
      const b = truth[i]![0]!.board;
      expect(st.startHealth).toBe(mapHealth(startMap(b), b).health);
      st.rounds.forEach((r, j) => {
        const weighted = barsOf(truth[i]![j]!.res.map, LET_IN, b);
        expect(r.bars).toEqual(weighted);
        expect(r.health).toBe(healthOf(weighted));
      });
    });
  });

  it("the LLM rules text gives the well site rule, the weighted bars and the recharge", () => {
    const w = LET_IN.well;
    expect(RULES).toContain(`at most ${w.pump * w.yieldAtSite - w.cost} points on a well site`);
    expect(RULES).toContain("its own cell only, none from its neighbours");
    expect(RULES).toContain("each farm counted by its block's crop yield");
    expect(RULES).toContain("each nature cell counted by its habitat value");
    expect(RULES).toContain(`every cell at level ${LET_IN.groundwaterFull}`);
    expect(RULES).toContain(`gains +${LET_IN.recharge} on its live nature cells`);
  });

  it("idle never acts", () => {
    expect(idle({ board, map, weather, rand: rng("t") }).every((m) => m.use === null)).toBe(true);
  });

  it("a run plays both setups, and runs differ only through their weather seed", () => {
    const r1 = playRun("idle", 1, boards);
    const r2 = playRun("idle", 2, boards);
    expect(r1.stages.map((s) => s.rounds.length)).toEqual([6, 6]);
    expect(r1.weatherSeeds["board-a"]).toBe(board.weatherSeed);
    expect(r2.weatherSeeds["board-a"]).toBe(`${board.weatherSeed}#2`);
    // same policy, same seed → same run
    expect(playRun("greedy", 3, boards).stages).toEqual(playRun("greedy", 3, boards).stages);
  });
});

describe("LLM game dry run (fake model)", () => {
  it("plays 14 rounds, survives failures and refusals, and never leaks hidden information", async () => {
    const out = mkdtempSync(path.join(os.tmpdir(), "wkwa-playtest-"));
    try {
      const game = await playGame({
        id: "dry",
        model: "fake",
        archetype: "quarterback",
        special: "Pb",
        outDir: out,
        responder: fakeResponder("dry"),
      });
      expect(game.stages.map((s) => s.rounds.length)).toEqual([1, 6, 1, 6]);
      expect(game.calls.failed).toBeGreaterThan(0); // the fake fails ~4 % of calls
      expect(game.calls.refusedUses).toBeGreaterThan(0); // and asks for Shelter without weather
      const calls = readFileSync(path.join(out, "dry", "calls.jsonl"), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { seat: number; round: number; step: string; prompt: string });
      // 14 rounds × (a talk or propose step + an act step) × 4 seats, plus the replies and retries
      expect(calls.length).toBeGreaterThanOrEqual(14 * 2 * 4);
      // the fake asks a question in every talk answer, so seats are asked and answer before acting
      expect(calls.some((c) => c.step === "reply")).toBe(true);
      expect(game.stages.flatMap((s) => s.rounds).some((r) => r.talk.some((t) => t.to))).toBe(true);
      // no seat sees another seat's answer to the same step: a talk or propose prompt shows nothing of
      // the round yet; an answer prompt shows the question put to it; an act prompt shows the talk
      for (const c of calls) {
        if ((c.step === "propose" || c.step === "talk") && !c.prompt.includes("was refused"))
          expect(c.prompt).not.toContain("=== THIS ROUND SO FAR");
        if (c.step === "reply") expect(c.prompt).toMatch(/asks the /);
      }
      // before locking in, every seat sees the game screen's forecast of its intended use; the weather
      // in it only for the seat holding Ground types
      for (const c of calls.filter((x) => x.step === "act")) {
        expect(c.prompt).toContain("=== YOUR PLAN ON THE GAME SCREEN");
        const plan = stagesOf().find((pl) => c.round >= pl.firstRound && c.round <= pl.lastRound)!;
        if (layersOf(plan)[c.seat as 1 | 2 | 3 | 4] !== "Ka")
          expect(c.prompt).not.toContain("This includes the weather forecast you see");
      }
      expect(game.stages.flatMap((s) => s.rounds).every((r) => r.intents?.length === 4)).toBe(true);
      // a seat's private notes start empty on every new board
      for (const plan of stagesOf())
        for (const c of calls.filter((x) => x.round === plan.firstRound && x.step !== "reply"))
          if (c.step !== "act" && !c.prompt.includes("was refused"))
            expect(c.prompt).toContain("=== YOUR PRIVATE NOTES FROM YOUR LAST TURN ===\n(none)");
      const plans = stagesOf();
      for (const c of calls) {
        const plan = plans.find((p) => c.round >= p.firstRound && c.round <= p.lastRound)!;
        const mine = layersOf(plan)[c.seat as 1 | 2 | 3 | 4];
        for (const k of K_LABELS) expect(c.prompt.includes(`[LAYER ${k}]`)).toBe(k === mine);
        if (mine !== "Ka") expect(c.prompt).not.toContain("[FORECAST]");
      }
      // the forecast reaches the Ground types holder in the weather rounds
      const forecastSeen = calls.filter((c) => c.prompt.includes("[FORECAST]"));
      expect(forecastSeen.length).toBeGreaterThan(0);
      expect(readFileSync(path.join(out, "dry", "transcript.md"), "utf8")).toContain("## Setup 2");
      // every seat is told what the repeat rule closes to it, and the layout is recorded
      expect(calls.every((c) => c.prompt.includes("Repeat rule:"))).toBe(true);
      expect(
        calls.some((c) => /You may NOT use /.test(c.prompt) || /You may NOT propose /.test(c.prompt)),
      ).toBe(true);
      expect(game.layout).toEqual(LAYOUT_ROTATION[0]);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it("plays a rotated layout (separated first, board B first) and records it", async () => {
    const out = mkdtempSync(path.join(os.tmpdir(), "wkwa-playtest-"));
    try {
      const layout = LAYOUT_ROTATION[3]!;
      const game = await playGame({
        id: "rot",
        model: "fake",
        archetype: "cooperative",
        special: null,
        layout,
        outDir: out,
        responder: fakeResponder("rot"),
      });
      expect(game.stages.map((s) => `${s.condition}:${s.board}`)).toEqual([
        "separated:practice",
        "separated:board-b",
        "aligned:practice",
        "aligned:board-a",
      ]);
      const saved = JSON.parse(readFileSync(path.join(out, "rot", "game.json"), "utf8"));
      expect(saved.layout).toEqual(layout);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe("counterbalancing", () => {
  it("the haiku batch rotates its 4 games per archetype through the 4 layouts", () => {
    const games = batchGames("haiku");
    expect(games).toHaveLength(20);
    for (const a of new Set(games.map((g) => g.archetype))) {
      const mine = games.filter((g) => g.archetype === a);
      expect(mine.map((g) => `${g.layout!.order}/${g.layout!.boardOrder}`)).toEqual([
        "aligned-first/a-b",
        "separated-first/a-b",
        "aligned-first/b-a",
        "separated-first/b-a",
      ]);
    }
    expect(new Set(games.map((g) => g.id)).size).toBe(20);
  });

  it("with 12 per archetype, each special seat meets 3 layouts and each layout is played 3 times", () => {
    const games = batchGames("haiku", 12);
    expect(games).toHaveLength(60);
    expect(new Set(games.map((g) => g.id)).size).toBe(60);
    for (const a of new Set(games.map((g) => g.archetype))) {
      const mine = games.filter((g) => g.archetype === a);
      const tags = mine.map((g) => layoutTag(g.layout!));
      for (const t of new Set(tags)) expect(tags.filter((x) => x === t)).toHaveLength(3);
      for (const seat of new Set(mine.map((g) => g.special).filter(Boolean))) {
        const seen = mine.filter((g) => g.special === seat).map((g) => layoutTag(g.layout!));
        expect(new Set(seen).size).toBe(3);
      }
    }
  });
});
