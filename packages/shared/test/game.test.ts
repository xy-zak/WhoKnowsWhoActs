import { describe, expect, it } from "vitest";
import {
  areaFrom,
  areasOf,
  type BoardFile,
  barsOf,
  blockOf,
  blocksOf,
  cellsOfBlock,
  cellsOfProvince,
  cellsOfUse,
  checkUse,
  type DecidedUse,
  drawWeather,
  effectOf,
  type GameBoard,
  healthOf,
  isArea,
  isGood,
  keyOfUse,
  LET_IN,
  type MapState,
  NO_WEATHER,
  type Province,
  parseBoard,
  possibleUses,
  provinceOf,
  resolveRound,
  sideNeighbours,
  startMap,
  targetOfUse,
  tendedProvinces,
  type Use,
} from "../src/game";

/* A 6 × 6 test board. Rows top first, column A first.
 *        A B C D E F
 *  land  F F N N F F   row 1
 *        F F N N F F   row 2
 *        N N F F N N   row 3
 *        N N F F N N   row 4
 *        F N F N F N   row 5
 *        N F N F N F   row 6
 */
const FILE: BoardFile = {
  id: "test",
  title: "Test board",
  version: "1",
  size: { cols: 6, rows: 6 },
  land: ["FFNNFF", "FFNNFF", "NNFFNN", "NNFFNN", "FNFNFN", "NFNFNF"],
  water: ["333333", "333333", "333333", "333333", "333333", "333333"],
  ground: ["PPCCSS", "PPCCSS", "PPCCSS", "CCCCCC", "SSSSSS", "PPPPPP"],
  habitat: ["000000", "001100", "000000", "000000", "000000", "000000"],
  yields: ["321", "111", "111"],
  wellSites: ["B2"],
  weatherSeed: "test-weather",
};

const board: GameBoard = parseBoard(FILE);
const withWater = (rows: string[]): GameBoard => parseBoard({ ...FILE, water: rows });

let seq = 100;
function decided(seat: number, use: Use, slot = 1): DecidedUse {
  const p = ({ rule: "Pa", well: "Pb", protect: "Pc", intensive: "Pd" } as const)[use.power];
  return { seat, seq: ++seq, slot, p, use };
}
const water = (map: MapState, cell: string) => map.cells[cell]!.water;
/** The numbers without the recharge (rule set 10), for the tests of the other steps. */
const NO_RECHARGE = { ...LET_IN, recharge: 0 } as unknown as typeof LET_IN;
/** Shelter with no weather: it changes no water, but tends the province (so it does not dry out). */
const tend = (...provinces: Province[]) =>
  provinces.map((province, i) => decided(1, { power: "rule", province, rule: "shelter" }, 10 + i));

describe("geometry", () => {
  it("splits the 6 × 6 map into four 3 × 3 provinces", () => {
    expect(provinceOf(board.size, "A1")).toBe("NW");
    expect(provinceOf(board.size, "C3")).toBe("NW");
    expect(provinceOf(board.size, "D3")).toBe("NE");
    expect(provinceOf(board.size, "C4")).toBe("SW");
    expect(provinceOf(board.size, "F6")).toBe("SE");
    expect(cellsOfProvince(board.size, "SE")).toEqual(["D4", "E4", "F4", "D5", "E5", "F5", "D6", "E6", "F6"]);
  });

  it("names 2 × 2 blocks by their corners", () => {
    expect(blockOf("A1")).toBe("A1:B2");
    expect(blockOf("D4")).toBe("C3:D4");
    expect(blocksOf(board.size)).toHaveLength(9);
    expect(cellsOfBlock("E5:F6")).toEqual(["E5", "F5", "E6", "F6"]);
    // any 2 × 2 area (rule set 9): 25 on 6 × 6; a click picks the one round the nearest corner
    expect(areasOf(board.size)).toHaveLength(25);
    expect(isArea(board.size, "B3:C4")).toBe(true);
    expect(isArea(board.size, "F1:G2")).toBe(false);
    expect(areaFrom(board.size, "C3")).toBe("C3:D4");
    expect(areaFrom(board.size, "C3", { x: 0.25, y: 0.25 })).toBe("B2:C3");
    expect(areaFrom(board.size, "C3", { x: 0.75, y: 0.25 })).toBe("C2:D3");
    expect(areaFrom(board.size, "A1", { x: 0.25, y: 0.25 })).toBe("A1:B2");
    expect(areaFrom(board.size, "F6", { x: 0.75, y: 0.75 })).toBe("E5:F6");
    expect(areaFrom(board.size, "G1")).toBeNull();
  });

  it("finds side neighbours on the board only", () => {
    expect(sideNeighbours(board.size, "A1")).toEqual(["B1", "A2"]);
    expect(sideNeighbours(board.size, "C3")).toEqual(["C2", "B3", "D3", "C4"]);
  });
});

describe("board files", () => {
  it("reads every layer", () => {
    expect(board.land.C1).toBe("nature");
    expect(board.ground.E1).toBe("sand");
    expect(board.habitat.C2).toBe(1);
    expect(board.yields["A1:B2"]).toBe("3");
    expect(board.yields["C1:D2"]).toBe("2");
  });

  it("still reads an older board file with starting rules, and ignores them (rule set 6)", () => {
    const old = parseBoard({ ...FILE, startRules: { NW: "drain" } } as BoardFile);
    expect(old).toEqual(board);
    expect(startMap(old)).toEqual({ cells: startMap(board).cells });
  });

  it("refuses broken boards with a readable error", () => {
    expect(() => parseBoard({ ...FILE, land: ["FFNNF", ...FILE.land.slice(1)] })).toThrow(
      /land row 1: 5 characters/,
    );
    expect(() => parseBoard({ ...FILE, ground: ["XPCCSS", ...FILE.ground.slice(1)] })).toThrow(
      /'X' is not allowed/,
    );
    expect(() => parseBoard({ ...FILE, water: ["396333", ...FILE.water.slice(1)] })).toThrow(
      /'9' is not allowed/,
    );
    expect(() => parseBoard({ ...FILE, wellSites: ["G9"] })).toThrow(/off the board/);
  });
});

describe("uses", () => {
  it("have targets the same in every skin", () => {
    expect(targetOfUse({ power: "rule", province: "NW", rule: "drain" })).toBe("NW");
    expect(targetOfUse({ power: "protect", block: "C3:D4" })).toBe("C3:D4");
    expect(targetOfUse({ power: "intensive", block: "A1:B2" })).toBe("A1:B2");
    expect(keyOfUse({ power: "intensive", block: "C3:D4" })).toBe("intensive|C3:D4|");
    expect(keyOfUse({ power: "rule", province: "SE", rule: "shelter" })).toBe("rule|SE|shelter");
  });

  it("reach a whole province, a cell and its side neighbours, or a 2 × 2 block", () => {
    expect(cellsOfUse(board.size, { power: "rule", province: "SE", rule: "wet" })).toHaveLength(9);
    expect(cellsOfUse(board.size, { power: "well", cell: "A1" })).toEqual(["A1", "B1", "A2"]);
    expect(cellsOfUse(board.size, { power: "protect", block: "C3:D4" })).toEqual(["C3", "D3", "C4", "D4"]);
    expect(cellsOfUse(board.size, { power: "intensive", block: "A1:B2" })).toEqual(["A1", "B1", "A2", "B2"]);
  });

  it("are checked against the power and the map", () => {
    const map = startMap(board);
    expect(checkUse(board.size, map, "Pa", { power: "well", cell: "A1" })).toMatch(/not a use of your power/);
    const rule: Use = { power: "rule", province: "NW", rule: "drain" };
    expect(checkUse(board.size, map, "Pa", { power: "rule", province: "NW", rule: "wet" }, [rule])).toMatch(
      /only one rule/,
    );
    expect(checkUse(board.size, map, "Pb", { power: "well", cell: "G1" })).toMatch(/not on the map/);
    // any 2 × 2 area may be protected (rule set 9), but not one that runs off the board
    expect(checkUse(board.size, map, "Pc", { power: "protect", block: "B1:C2" })).toBeNull();
    expect(checkUse(board.size, map, "Pc", { power: "protect", block: "F1:G2" })).toMatch(/not on the map/);
    const protect: Use = { power: "protect", block: "A1:B2" };
    expect(checkUse(board.size, map, "Pc", protect, [protect])).toMatch(/only once per round/);
    expect(checkUse(board.size, map, "Pc", { power: "protect", block: "C3:D4" }, [protect])).toBeNull();
    const farm: Use = { power: "intensive", block: "A1:B2" };
    expect(checkUse(board.size, map, "Pd", farm, [farm])).toMatch(/only once per round/);
    expect(checkUse(board.size, map, "Pd", { power: "intensive", block: "E5:F6" }, [farm])).toBeNull();
    // the fund and the advisory may both act on one block (they cancel out there)
    expect(checkUse(board.size, map, "Pd", farm, [protect])).toBeNull();
  });

  it("allow Shelter only in a round that has weather", () => {
    const map = startMap(board);
    const shelter: Use = { power: "rule", province: "SW", rule: "shelter" };
    expect(checkUse(board.size, map, "Pa", shelter, [], { weather: NO_WEATHER })).toBe(
      "There is no weather this round to shelter from",
    );
    expect(checkUse(board.size, map, "Pa", shelter, [], { weather: null })).toMatch(/no weather/);
    expect(checkUse(board.size, map, "Pa", shelter, [], { weather: drawWeather(board, 1) })).toBeNull();
    // the weather unknown to the caller: not checked
    expect(checkUse(board.size, map, "Pa", shelter)).toBeNull();
    // Drain and Wet need no weather
    expect(
      checkUse(board.size, map, "Pa", { ...shelter, rule: "drain" }, [], { weather: NO_WEATHER }),
    ).toBeNull();
    expect(possibleUses(board.size, map, "Pa", [], { weather: NO_WEATHER })).toHaveLength(8);
    expect(possibleUses(board.size, map, "Pa", [], { weather: drawWeather(board, 1) })).toHaveLength(12);
    // any 2 × 2 area: 5 × 5 positions on a 6 × 6 map
    expect(possibleUses(board.size, map, "Pc")).toHaveLength(25);
    expect(possibleUses(board.size, map, "Pd")).toHaveLength(25);
  });
});

describe("weather", () => {
  it("makes a third wetter and a third drier, the same every time for a board and round", () => {
    const w = drawWeather(board, 1);
    expect(w.wetter).toHaveLength(12);
    expect(w.drier).toHaveLength(12);
    expect(new Set([...w.wetter, ...w.drier]).size).toBe(24);
    expect(drawWeather(board, 1)).toEqual(w);
    expect(drawWeather(board, 2)).not.toEqual(w);
    expect(drawWeather(parseBoard({ ...FILE, weatherSeed: "other" }), 1)).not.toEqual(w);
  });
});

describe("resolving a round", () => {
  it("dries out every province no use reaches: with no uses at all, every cell loses one", () => {
    const map = startMap(board);
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [] });
    expect(r.untended).toEqual(["NW", "NE", "SW", "SE"]);
    expect(r.changes).toHaveLength(36);
    expect(r.changes.every((c) => c.step === "drying" && c.field === "water" && c.seqs.length === 0)).toBe(
      true,
    );
    expect(Object.values(r.map.cells).every((c) => c.water === 2)).toBe(true);
    expect(r.bars).toEqual({ groundwater: 50, food: 100, nature: 100 }); // 72 of 144: nobody died, nothing was at 1
  });

  it("does not change the map it is given", () => {
    const map = startMap(board);
    const before = structuredClone(map);
    resolveRound({
      board,
      map,
      weather: drawWeather(board, 1),
      uses: [decided(1, { power: "rule", province: "NW", rule: "drain" })],
    });
    expect(map).toEqual(before);
  });

  it("drains or wets a province once, in the round it is used, then the weather last", () => {
    const map = startMap(withWater(["553333", "333333", "333333", "333333", "333333", "333333"]));
    const drain = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const r1 = resolveRound(
      {
        board,
        map,
        weather: { wetter: ["A1"], drier: ["A2"] },
        uses: [drain, ...tend("NE", "SW", "SE")],
      },
      NO_RECHARGE,
    );
    expect(r1.untended).toEqual([]);
    expect(water(r1.map, "A1")).toBe(5); // 5 → drain 4 → wetter 5
    expect(water(r1.map, "B1")).toBe(4);
    expect(water(r1.map, "A2")).toBe(1); // 3 → drain 2 → drier 1
    expect(r1.changes.at(-1)).toMatchObject({ cell: "A2", step: "weather" }); // the weather acts last
    expect(water(r1.map, "D1")).toBe(3); // NE: sheltered, no change
    expect(r1.changes.find((c) => c.cell === "B1")).toMatchObject({ step: "provinces", seqs: [drain.seq] });
    expect(r1.map).not.toHaveProperty("rules"); // nothing stands
    // round 2: the drain does not act again (NW is untended now, so it dries: nobody's use)
    const r2 = resolveRound({ board, map: r1.map, weather: NO_WEATHER, uses: tend("NE", "SW", "SE") });
    expect(r2.untended).toEqual(["NW"]);
    expect(r2.changes.find((c) => c.cell === "B1")).toMatchObject({ step: "drying", seqs: [] });
    // Wet raises a province by one, once
    const wet = decided(1, { power: "rule", province: "SE", rule: "wet" });
    const r3 = resolveRound(
      {
        board,
        map: startMap(board),
        weather: NO_WEATHER,
        uses: [wet, ...tend("NW", "NE", "SW")],
      },
      NO_RECHARGE,
    );
    expect(water(r3.map, "F6")).toBe(4);
    expect(water(r3.map, "C6")).toBe(3);
  });

  it("shelters a province from the weather of the round", () => {
    const weather = { wetter: ["A1", "D1"], drier: ["B1", "E1"] };
    const shelter = decided(1, { power: "rule", province: "NW", rule: "shelter" });
    const r = resolveRound({
      board,
      map: startMap(board),
      weather,
      uses: [shelter, decided(1, { power: "rule", province: "NE", rule: "wet" }, 2), ...tend("SW", "SE")],
    });
    expect([water(r.map, "A1"), water(r.map, "B1")]).toEqual([3, 3]); // sheltered
    expect([water(r.map, "D1"), water(r.map, "E1")]).toEqual([5, 3]); // wet 4, then the weather
    expect(r.records.rule[0]).toMatchObject({ province: "NW", rule: "shelter" });
  });

  it("protects a block: +1, and no player's use may lower it (Drain, a well, intensive farming)", () => {
    // C1:D2 crosses NW (C1, C2) and NE (D1, D2)
    const protect = decided(3, { power: "protect", block: "C1:D2" });
    const drain = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const r = resolveRound(
      { board, map: startMap(board), weather: NO_WEATHER, uses: [drain, protect] },
      NO_RECHARGE,
    );
    expect(water(r.map, "A1")).toBe(2); // drained
    expect([water(r.map, "C1"), water(r.map, "C2"), water(r.map, "D1"), water(r.map, "D2")]).toEqual([
      4, 4, 4, 4,
    ]); // +1, and the drain is blocked
    expect(water(r.map, "E1")).toBe(3); // NE is tended by the protection: it does not dry
    expect(r.untended).toEqual(["SW", "SE"]);
    expect(r.records.protect).toEqual([
      {
        seat: 3,
        seq: protect.seq,
        block: "C1:D2",
        raised: ["C1", "D1", "C2", "D2"],
        good: ["C1", "D1", "C2", "D2"],
        points: 6, // 1 each, plus habitat 1 on C2 and D2
      },
    ]);
    // a well gets no water from a protected cell
    const p2 = decided(3, { power: "protect", block: "A1:B2" });
    const well = decided(2, { power: "well", cell: "A3" });
    const r2 = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [p2, well] });
    expect(water(r2.map, "A2")).toBe(4); // protected: +1, the well cannot lower it
    expect(water(r2.map, "B3")).toBe(2);
    expect(r2.records.well[0]).toMatchObject({ cell: "A3", pumped: 3, delivered: 3 }); // A3, B3, A4
    // intensive farming on a protected block is blocked too, and so is its +1: they cancel out
    const farm = decided(4, { power: "intensive", block: "A1:B2" });
    const r3 = resolveRound({
      board,
      map: startMap(board),
      weather: NO_WEATHER,
      uses: [farm, p2, ...tend("NW")],
    });
    expect(r3.changes.filter((c) => ["A1", "B1", "A2", "B2"].includes(c.cell))).toEqual([]);
    expect(r3.records.protect[0]!.raised).toEqual([]);
    expect(r3.records.intensive[0]!.lowered).toEqual([]);
  });

  it("farms a block intensely: −1, and no player's use may raise it (Wet, protection)", () => {
    const farm = decided(4, { power: "intensive", block: "A1:B2" });
    const wet = decided(1, { power: "rule", province: "NW", rule: "wet" });
    const r = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [farm, wet] });
    expect([water(r.map, "A1"), water(r.map, "B1"), water(r.map, "A2"), water(r.map, "B2")]).toEqual([
      2, 2, 2, 2,
    ]); // −1, and the wet is blocked
    expect(water(r.map, "C1")).toBe(4); // wetted
    expect(r.records.intensive).toEqual([
      {
        seat: 4,
        seq: farm.seq,
        block: "A1:B2",
        lowered: ["A1", "B1", "A2", "B2"],
        good: ["A1", "B1", "A2", "B2"],
        points: 16, // 1 + yield 3 each
      },
    ]);
    // a well may still pump an intensely farmed cell
    const well = decided(2, { power: "well", cell: "A1" });
    const r2 = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [farm, well] });
    expect(water(r2.map, "A1")).toBe(1);
  });

  it("leaves the drying and the weather to act on protected and intensely farmed cells", () => {
    const protect = decided(3, { power: "protect", block: "A1:B2" });
    const farm = decided(4, { power: "intensive", block: "E5:F6" });
    const r = resolveRound({
      board,
      map: startMap(board),
      weather: { wetter: ["E5"], drier: ["A1"] },
      uses: [protect, farm],
    });
    expect(water(r.map, "A1")).toBe(3); // protect 4, then the weather −1
    expect(water(r.map, "E5")).toBe(3); // farmed 2, then the weather +1
  });

  it("dries only the provinces no use tended: a use must reach 2 cells of a province", () => {
    // a well at C3 reaches C2 B3 C3 (NW: 3 cells), D3 (NE) and C4 (SW): one cell is not enough, so only NW is tended
    const well = decided(2, { power: "well", cell: "C3" });
    const r = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [well] });
    expect(r.untended).toEqual(["NE", "SW", "SE"]);
    expect(water(r.map, "A1")).toBe(3);
    expect(water(r.map, "F1")).toBe(2);
    expect(cellsOfProvince(board.size, "SE").every((c) => water(r.map, c) === 2)).toBe(true);
    // a cell the drying takes to 0 dies
    const b = withWater(["333333", "333333", "333333", "333331", "333333", "333333"]);
    const r2 = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [well] });
    expect(r2.map.cells.F4).toMatchObject({ water: 0, lost: true });
    expect(r2.losses).toEqual(["F4"]);
  });

  it("tends a province per use with at least 2 of its cells: edge block both, centre block none, a well its main province", () => {
    const tendedBy = (use: Use) => [...tendedProvinces(board.size, [use])].sort();
    // C1:D2 has 2 cells in NW and 2 in NE
    expect(tendedBy({ power: "protect", block: "C1:D2" })).toEqual(["NE", "NW"]);
    // the centre block C3:D4 has one cell in each of the four provinces
    expect(tendedBy({ power: "protect", block: "C3:D4" })).toEqual([]);
    expect(tendedBy({ power: "intensive", block: "C3:D4" })).toEqual([]);
    // a well at C3 reaches 3 cells of NW, one of NE and one of SW
    expect(tendedBy({ power: "well", cell: "C3" })).toEqual(["NW"]);
    // a well in a corner reaches 3 cells of its province; a water board use tends its province
    expect(tendedBy({ power: "well", cell: "A1" })).toEqual(["NW"]);
    // a well on a well site (B2) reaches only its own cell (rule set 15), so it tends nothing; a reader
    // who does not know the sites sees it reach its side neighbours too, and tend NW
    expect([...tendedProvinces(board.size, [{ power: "well", cell: "B2" }], LET_IN, board)]).toEqual([]);
    expect(tendedBy({ power: "well", cell: "B2" })).toEqual(["NW"]);
    expect(cellsOfUse(board.size, { power: "well", cell: "B2" }, board)).toEqual(["B2"]);
    expect(cellsOfUse(board.size, { power: "well", cell: "B2" }).sort()).toEqual([
      "A2",
      "B1",
      "B2",
      "B3",
      "C2",
    ]);
    expect(tendedBy({ power: "rule", province: "SE", rule: "drain" })).toEqual(["SE"]);
    // per use, not summed: two single-cell touches of NW from two uses tend nothing
    const touches: Use[] = [
      { power: "protect", block: "C3:D4" },
      { power: "intensive", block: "C3:D4" },
    ];
    expect([...tendedProvinces(board.size, touches)]).toEqual([]);
    // and the whole round: the centre block alone leaves all four provinces to dry
    const r = resolveRound({
      board,
      map: startMap(board),
      weather: NO_WEATHER,
      uses: [decided(3, { power: "protect", block: "C3:D4" })],
    });
    expect(r.untended).toEqual(["NW", "NE", "SW", "SE"]);
  });

  it("pumps only its own cell on a well site, at the site's yield (rule set 15), and nothing from dried-out cells", () => {
    const b = withWater(["333333", "322333", "333333", "333333", "333333", "333333"]);
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" }), ...tend("NW", "NE", "SW", "SE")],
    });
    // B2 (site) gives one level, its side neighbours B1, A2, C2, B3 nothing: no spill-over on a site
    expect(r.records.well[0]).toMatchObject({ site: true, pumped: 1, delivered: LET_IN.well.yieldAtSite });
    expect(r.records.well[0]!.from).toEqual({ B2: 1 });
    expect(water(r.map, "B2")).toBe(1);
    for (const c of ["B1", "A2", "B3"]) expect(water(r.map, c)).toBe(3);
    expect(water(r.map, "C2")).toBe(2);
    // a single site level delivers 12, so a site well pays 10 points after its cost
    expect(LET_IN.well.yieldAtSite).toBe(12);
    // points: the water delivered less the running cost of a well (rule set 13)
    expect(r.points.Pb).toBe(LET_IN.well.yieldAtSite - LET_IN.well.cost);
    // a site cell at 0 gives nothing, and its neighbours are still not pumped
    const dry = withWater(["333333", "303333", "333333", "333333", "333333", "333333"]);
    const r0 = resolveRound({
      board: dry,
      map: startMap(dry),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" })],
    });
    expect(r0.records.well[0]).toMatchObject({ site: true, pumped: 0, delivered: 0 });
    expect(water(r0.map, "C2")).toBe(2); // untended NW dries (−1), no pumping
    // a site cell protected this round is not pumped either
    const rp = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" }), decided(3, { power: "protect", block: "A1:B2" })],
    });
    expect(rp.records.well[0]).toMatchObject({ site: true, pumped: 0, delivered: 0 });
    // away from a site the yield is 1 per level, from the cell and each side neighbour (unchanged)
    const off = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "E5" })],
    });
    expect(off.records.well[0]).toMatchObject({ site: false, pumped: 5, delivered: 5 });
    expect(Object.keys(off.records.well[0]!.from ?? {}).sort()).toEqual(["D5", "E4", "E5", "E6", "F5"]);
    expect(off.points.Pb).toBe(5 - LET_IN.well.cost);
  });

  it("shares a site cell's last level equally between a site well and a well beside it", () => {
    const b = withWater(["333333", "313333", "333333", "333333", "333333", "333333"]);
    const site = decided(2, { power: "well", cell: "B2" }, 1);
    const beside = decided(2, { power: "well", cell: "B3" }, 2);
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [site, beside] });
    expect(water(r.map, "B2")).toBe(0);
    expect(r.records.well.find((d) => d.seq === site.seq)).toMatchObject({ pumped: 0.5, delivered: 6 });
    // B3's well: B3, A3, C3, B4 and half of B2
    expect(r.records.well.find((d) => d.seq === beside.seq)?.pumped).toBe(4.5);
  });

  it("charges a well its running cost even when it pumps nothing (rule set 13)", () => {
    const b = withWater(["000000", "000000", "000000", "000000", "000000", "000000"]);
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" })],
    });
    expect(r.records.well[0]).toMatchObject({ pumped: 0, delivered: 0 });
    expect(r.points.Pb).toBe(-LET_IN.well.cost);
  });

  it("shares a cell's last level equally between wells", () => {
    const b = withWater(["333333", "333333", "333333", "333333", "333333", "313333"]);
    // two wells both reach B6 (level 1: one level to give)
    const w1 = decided(2, { power: "well", cell: "A6" }, 1);
    const w2 = decided(2, { power: "well", cell: "C6" }, 2);
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [w1, w2] });
    expect(water(r.map, "B6")).toBe(0);
    const shared = r.changes.find((c) => c.cell === "B6");
    expect(shared?.seqs).toEqual([w1.seq, w2.seq]);
    // A6 well: A6 1 + A5 1 + half of B6 = 2.5
    expect(r.records.well.find((d) => d.seq === w1.seq)?.pumped).toBe(2.5);
    expect(r.records.well.find((d) => d.seq === w2.seq)?.pumped).toBe(3.5);
  });

  it("kills a cell that is at 0 once the uses have acted, farm or nature, before the weather", () => {
    // C1 nature and A1 farm at 1 (NW), D1 nature at 1 (NE)
    const b = withWater(["131133", "333333", "333333", "333333", "333333", "333333"]);
    const drain = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const keep = decided(3, { power: "protect", block: "E1:F2" }); // tends NE without touching D1
    const r = resolveRound(
      {
        board: b,
        map: startMap(b),
        weather: { wetter: ["C1"], drier: ["D1"] },
        uses: [drain, keep],
      },
      NO_RECHARGE,
    );
    // drained to 0: dead, and the weather after it (+1) does not save it
    expect(r.map.cells.C1).toMatchObject({ water: 1, lost: true });
    expect(r.map.cells.A1).toMatchObject({ land: "farm", water: 0, lost: true });
    // the weather took D1 to 0 after the check: alive, with a round to be saved
    expect(r.map.cells.D1).toMatchObject({ water: 0, lost: false });
    expect(r.losses).toEqual(["A1", "C1"]);
    const wet = decided(1, { power: "rule", province: "NE", rule: "wet" });
    const r2 = resolveRound(
      {
        board: b,
        map: r.map,
        weather: NO_WEATHER,
        uses: [wet, ...tend("NW", "SW", "SE")],
      },
      NO_RECHARGE,
    );
    expect(r2.map.cells.D1).toMatchObject({ water: 1, lost: false });
    // dead for good: a dead farm never counts as doing well again
    expect(isGood({ ...r2.map.cells.A1!, water: 2 })).toBe(false);
    // counted by cells (rule sets before 15): 17 of the 18 nature cells live
    expect(barsOf(r2.map, LET_IN, null).nature).toBeCloseTo((100 * 17) / 18);
    // weighed by habitat value (rule set 15): C1 is worth 0, so the nature bar loses nothing
    expect(r2.bars.nature).toBe(100);
  });

  it("pays each power only for what its use reached", () => {
    // water board: the province it acted on, 3 per live cell at its ground's ideal (rule set 15's tuning; NW: A–B peat 4, C clay 3)
    const board1 = (rule: "drain" | "wet" | "shelter") =>
      resolveRound({
        board,
        map: startMap(board),
        weather: NO_WEATHER,
        uses: [decided(1, { power: "rule", province: "NW", rule })],
      }).records.rule[0]!;
    expect(board1("wet")).toMatchObject({
      ideal: ["A1", "B1", "A2", "B2", "A3", "B3"],
      toward: [],
      points: 18,
    });
    expect(board1("shelter")).toMatchObject({ ideal: ["C1", "C2", "C3"], toward: [], points: 9 });
    expect(board1("drain").points).toBe(0);
    // cells at their ideal outside the province do not count (SE row 4 is clay at 3)
    const r = resolveRound({
      board,
      map: startMap(board),
      weather: NO_WEATHER,
      uses: [decided(1, { power: "rule", province: "NW", rule: "shelter" })],
    });
    expect(r.points.Pa).toBe(9);
    // nature fund: 1 plus the habitat of each of the block's live nature at 3–5 (C2 and D2 have habitat 1)
    const fund = (block: string, rows?: string[]) =>
      resolveRound({
        board: rows ? withWater(rows) : board,
        map: startMap(rows ? withWater(rows) : board),
        weather: NO_WEATHER,
        uses: [decided(3, { power: "protect", block })],
      }).points.Pc;
    expect(fund("C1:D2")).toBe(6);
    expect(fund("A1:B2")).toBe(0); // farms only
    // nature at 1 is raised to 2: alive, but not at a good level
    expect(fund("C1:D2", ["331133", "331133", "333333", "333333", "333333", "333333"])).toBe(0);
    // farm advisory: 1 plus the block's yield for each live farm at 1–3 (A1:B2 yield 3, E1:F2 yield 1)
    const advisory = (block: string, rows?: string[]) =>
      resolveRound({
        board: rows ? withWater(rows) : board,
        map: startMap(rows ? withWater(rows) : board),
        weather: NO_WEATHER,
        uses: [decided(4, { power: "intensive", block })],
      }).points.Pd;
    expect(advisory("A1:B2")).toBe(16);
    expect(advisory("E1:F2")).toBe(8);
    expect(advisory("C1:D2")).toBe(0); // nature only
    // farms at 1 are not lowered: they stay alive and good (the advisory does not kill its own farms);
    // they score 1 plus the yield like any farm doing well (rule set 11; rule sets 8–10 paid 1 more at 1)
    expect(advisory("A1:B2", ["113333", "133333", "333333", "333333", "333333", "333333"])).toBe(16);
    // a power with no use scores nothing
    const none = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [] });
    expect(none.points).toEqual({ Pa: 0, Pb: 0, Pc: 0, Pd: 0 });
  });

  it("scores the water board 3 per cell at its ideal, and nothing for moved closer (rule set 8)", () => {
    // NW: A–B peat (ideal 4), C clay (ideal 3). Wet raises all nine cells by one.
    const b = withWater(["233333", "333333", "433333", "333333", "333333", "333333"]);
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(1, { power: "rule", province: "NW", rule: "wet" })],
    });
    // B1, A2, B2, B3 reach 4 (3 each); A1 2→3 is closer to 4 but scores nothing; A3 4→5 and the clay column move away
    expect(r.records.rule[0]).toMatchObject({
      ideal: ["B1", "A2", "B2", "B3"],
      toward: ["A1"],
      points: 12,
    });
    expect(r.points.Pa).toBe(12);
    // a cell that dies is not scored, and a cell already at its ideal that the use leaves there still counts
    const b2 = withWater(["433333", "333333", "333333", "333333", "333333", "333333"]);
    const shelter = resolveRound({
      board: b2,
      map: startMap(b2),
      weather: NO_WEATHER,
      uses: [decided(1, { power: "rule", province: "NW", rule: "shelter" })],
    });
    expect(shelter.records.rule[0]).toMatchObject({
      ideal: ["A1", "C1", "C2", "C3"],
      toward: [],
      points: 12,
    });
  });

  it("farms intensely without lowering a farm at the lowest good level, but lowers nature", () => {
    // E5:F6 is farm E5, nature F5, nature E6, farm F6
    const b = withWater(["333333", "333333", "333333", "333333", "333311", "333331"]);
    const use = decided(4, { power: "intensive", block: "E5:F6" });
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [use] });
    expect(r.records.intensive[0]).toMatchObject({
      lowered: ["F5", "E6"],
      good: ["E5", "F6"],
      points: 4, // 1 + yield 1 each, nothing more at level 1 (rule set 11)
    });
    expect([water(r.map, "E5"), water(r.map, "F6")]).toEqual([1, 1]); // farms at 1 stay
    expect(r.map.cells.E5!.lost).toBe(false);
    expect(water(r.map, "E6")).toBe(2); // nature is lowered as before
    expect(r.map.cells.F5).toMatchObject({ water: 0, lost: true });
    // a farm at 2 is still lowered
    const b2 = withWater(["333333", "333333", "333333", "333333", "333323", "333333"]);
    const r2 = resolveRound({ board: b2, map: startMap(b2), weather: NO_WEATHER, uses: [use] });
    expect(r2.records.intensive[0]!.lowered).toContain("E5");
    expect(water(r2.map, "E5")).toBe(1);
  });

  it("pays each power for what its own uses did, not the others' (AR-77)", () => {
    const farm = decided(4, { power: "intensive", block: "A1:B2" });
    const wet = decided(1, { power: "rule", province: "NW", rule: "wet" });
    const r = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [farm, wet] });
    // really: the intensive farming blocks the wet on A1:B2, so those peat cells end at 2, not 4
    expect(r.records.rule[0]!.ideal).toEqual(["A3", "B3"]);
    // … but the board is paid as if only its wet had acted: six peat cells at 4, 3 points each
    expect(r.points.Pa).toBe(18);
    // and the advisory as if only its farming had acted (the same here: its cells are at 2)
    expect(r.points.Pd).toBe(16);
    // a well next to a protected block: really it gets nothing from it, alone it would
    const protect = decided(3, { power: "protect", block: "A1:B2" });
    const well = decided(2, { power: "well", cell: "A3" });
    const r2 = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [protect, well] });
    expect(r2.records.well[0]!.delivered).toBe(3);
    expect(r2.points.Pb).toBe(4 - LET_IN.well.cost);
    // a power with no uses is paid nothing, whatever the others did
    expect(r2.points.Pa).toBe(0);
    expect(r2.points.Pd).toBe(0);
  });

  it("recharges the live nature of a province a use tended and no use lowered, after the weather (rule set 10)", () => {
    // NW wetted (raised only), NE drained, SW farmed intensely on A5:B6 (lowers its nature), SE untended
    const wet = decided(1, { power: "rule", province: "NW", rule: "wet" });
    const drain = decided(1, { power: "rule", province: "NE", rule: "drain" }, 2);
    const farm = decided(4, { power: "intensive", block: "A5:B6" });
    const uses = [wet, drain, farm];
    const r = resolveRound({ board, map: startMap(board), weather: { wetter: [], drier: ["C1"] }, uses });
    expect(r.untended).toEqual(["SE"]);
    expect(r.recharged).toEqual(["NW"]);
    // NW nature (C1, C2, A3, B3): 3 → wet 4 (C1: drier 3) → recharge +1; its farms are not recharged
    expect([water(r.map, "C1"), water(r.map, "C2"), water(r.map, "A3"), water(r.map, "B3")]).toEqual([
      4, 5, 5, 5,
    ]);
    expect(water(r.map, "A1")).toBe(4);
    expect(r.changes.filter((c) => c.step === "recharge").map((c) => c.cell)).toEqual([
      "C1",
      "C2",
      "A3",
      "B3",
    ]);
    expect(r.changes.at(-1)).toMatchObject({ step: "recharge" }); // the last step, after the weather
    expect(water(r.map, "D1")).toBe(2); // NE drained: no recharge
    // the recharge pays nobody: the points are those without it
    const without = resolveRound(
      { board, map: startMap(board), weather: { wetter: [], drier: ["C1"] }, uses },
      NO_RECHARGE,
    );
    expect(r.points).toEqual(without.points);
    // a well lowers what it pumps, so its province does not recharge; dead nature never does
    const b = withWater(["333333", "333333", "113333", "333333", "333333", "333333"]);
    const r2 = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "E2" }), decided(3, { power: "protect", block: "A2:B3" })],
    });
    expect(r2.recharged).toEqual(["NW"]); // A2:B3 raises A3, B3 from 1 to 2: nothing lowered
    expect(r2.map.cells.A3).toMatchObject({ water: 3, lost: false });
    const dead: MapState = startMap(b);
    dead.cells.A3 = { ...dead.cells.A3!, water: 0, lost: true };
    const r3 = resolveRound({
      board: b,
      map: dead,
      weather: NO_WEATHER,
      uses: [decided(1, { power: "rule", province: "NW", rule: "shelter" })],
    });
    expect(r3.recharged).toEqual(["NW"]);
    expect(r3.map.cells.A3).toMatchObject({ water: 0, lost: true });
  });

  it("measures the groundwater bar against level 4, at most 100 % (rule set 10)", () => {
    const at = (level: string) => barsOf(startMap(withWater(Array(6).fill(level.repeat(6))))).groundwater;
    expect(at("2")).toBe(50);
    expect(at("4")).toBe(100);
    expect(at("5")).toBe(100);
  });

  it("weighs the farms bar by crop yield and the nature bar by habitat value (rule set 15)", () => {
    // yields: A1:B2 3, C1:D2 2, E1:F2 1, the rest 1. Farms: A1 B1 A2 B2 (3 each), E1 F1 E2 F2 (1 each),
    // C3 D3 C4 D4 (1), A5 C5 E5 (1), B6 D6 F6 (1): weight 4 × 3 + 14 × 1 = 26
    const b = withWater(["445511", "443311", "333333", "333333", "333333", "333333"]);
    // A1 B1 A2 B2 at 4 or 5: not doing well (good is 1–3); every other farm is
    expect(barsOf(startMap(b), LET_IN, b).food).toBeCloseTo((100 * 14) / 26);
    expect(barsOf(startMap(b), LET_IN, null).food).toBeCloseTo((100 * 14) / 18);
    // a dead farm stays in the total: E1 (yield 1) dead takes 1 of 26 off
    const map = startMap(b);
    map.cells.E1 = { ...map.cells.E1!, lost: true };
    expect(barsOf(map, LET_IN, b).food).toBeCloseTo((100 * 13) / 26);
    // nature: only C2 and D2 carry habitat value (1 each); C1 (value 0) dead changes nothing
    map.cells.C1 = { ...map.cells.C1!, lost: true };
    expect(barsOf(map, LET_IN, b).nature).toBe(100);
    map.cells.C2 = { ...map.cells.C2!, lost: true };
    expect(barsOf(map, LET_IN, b).nature).toBe(50);
    expect(barsOf(map, LET_IN, null).nature).toBeCloseTo((100 * 16) / 18);
    // a total of 0 counts as 100 %: a map whose nature is all worth 0
    const none = parseBoard({ ...FILE, habitat: Array(6).fill("000000") });
    const lost = startMap(none);
    lost.cells.C1 = { ...lost.cells.C1!, lost: true };
    expect(barsOf(lost, LET_IN, none).nature).toBe(100);
    // groundwater is never weighted
    expect(barsOf(startMap(b), LET_IN, b).groundwater).toBe(barsOf(startMap(b)).groundwater);
    // a layer that is not known leaves its bar counting cells
    expect(barsOf(map, LET_IN, { yields: b.yields }).nature).toBe(barsOf(map).nature);
    expect(barsOf(map, LET_IN, {})).toEqual(barsOf(map));
    // the resolution weighs by the board unless told otherwise (a session of an earlier rule set)
    const r = resolveRound(
      { board: b, map: startMap(b), weather: NO_WEATHER, uses: tend("NW", "NE", "SW", "SE") },
      NO_RECHARGE,
    );
    expect(r.bars.food).toBeCloseTo((100 * 14) / 26);
    const old = resolveRound(
      {
        board: b,
        map: startMap(b),
        weather: NO_WEATHER,
        uses: tend("NW", "NE", "SW", "SE"),
        weighted: false,
      },
      NO_RECHARGE,
    );
    expect(old.bars.food).toBeCloseTo((100 * 14) / 18);
  });

  it("scores bars and health", () => {
    const b = withWater(["445511", "443311", "333333", "333333", "222222", "444444"]);
    const map = startMap(b);
    const bars = barsOf(map, LET_IN, b);
    expect(healthOf(bars)).toBe(Math.min(bars.groundwater, bars.food, bars.nature));
    const r = resolveRound(
      { board: b, map, weather: NO_WEATHER, uses: tend("NW", "NE", "SW", "SE") },
      NO_RECHARGE,
    );
    expect(r.bars).toEqual(bars);
    expect(r.points).toEqual({ Pa: r.records.rule.reduce((s, x) => s + x.points, 0), Pb: 0, Pc: 0, Pd: 0 });
  });

  it("summarises what each decision did", () => {
    const map = startMap(board);
    const rule = decided(1, { power: "rule", province: "SE", rule: "wet" });
    const well = decided(2, { power: "well", cell: "B2" });
    const protect = decided(3, { power: "protect", block: "C1:D2" });
    const farm = decided(4, { power: "intensive", block: "E1:F2" });
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [rule, well, protect, farm] });
    expect(effectOf(r, rule)).toBe("wet SE; 9 cells raised; 3 at their ground's ideal, 0 closer to it");
    expect(effectOf(r, well)).toBe("pumped 1, delivered 12 (well site)"); // on a site: its own cell only
    expect(effectOf(r, protect)).toBe(
      "protected C1:D2; raised C1, D1, C2, D2; 4 nature doing well (C1, D1, C2, D2)",
    );
    expect(effectOf(r, farm)).toBe(
      "farmed E1:F2 intensely; lowered E1, F1, E2, F2; 4 farms doing well (E1, F1, E2, F2)",
    );
    const shelter = decided(1, { power: "rule", province: "NW", rule: "shelter" });
    const r2 = resolveRound({ board, map, weather: NO_WEATHER, uses: [shelter] });
    expect(effectOf(r2, shelter)).toBe(
      "shelter NW; the weather skips it; 3 at their ground's ideal, 0 closer to it",
    );
  });
});
