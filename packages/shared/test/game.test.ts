import { describe, expect, it } from "vitest";
import {
  type BoardFile,
  barsOf,
  blockOf,
  blocksOf,
  cellsOfBlock,
  cellsOfProvince,
  checkUse,
  type DecidedUse,
  drawWeather,
  effectOf,
  type GameBoard,
  healthOf,
  keyOfUse,
  lineCells,
  type MapState,
  NO_WEATHER,
  parseBoard,
  parseLineId,
  provinceOf,
  resolveRound,
  sideNeighbours,
  startMap,
  targetOfUse,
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
  trust: ["HML", "LLL", "LLL"],
  wellSites: ["B2"],
  weatherSeed: "test-weather",
};

const board: GameBoard = parseBoard(FILE);
const withWater = (rows: string[]): GameBoard => parseBoard({ ...FILE, water: rows });

let seq = 100;
function decided(seat: number, use: Use, slot = 1): DecidedUse {
  const p = ({ rule: "Pa", well: "Pb", parcel: "Pc", campaign: "Pd" } as const)[use.power];
  return { seat, seq: ++seq, slot, p, use };
}
const water = (map: MapState, cell: string) => map.cells[cell]!.water;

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
  });

  it("finds side neighbours on the board only", () => {
    expect(sideNeighbours(board.size, "A1")).toEqual(["B1", "A2"]);
    expect(sideNeighbours(board.size, "C3")).toEqual(["C2", "B3", "D3", "C4"]);
  });

  it("reads lines", () => {
    expect(lineCells(board.size, { axis: "row", index: 2 })).toEqual(["A3", "B3", "C3", "D3", "E3", "F3"]);
    expect(lineCells(board.size, { axis: "col", index: 1 })).toEqual(["B1", "B2", "B3", "B4", "B5", "B6"]);
    expect(parseLineId("row 3")).toEqual({ axis: "row", index: 2 });
    expect(parseLineId("col C")).toEqual({ axis: "col", index: 2 });
  });
});

describe("board files", () => {
  it("reads every layer", () => {
    expect(board.land.C1).toBe("nature");
    expect(board.ground.E1).toBe("sand");
    expect(board.habitat.C2).toBe(1);
    expect(board.trust["A1:B2"]).toBe("high");
    expect(board.trust["C1:D2"]).toBe("medium");
    expect(board.startRules).toEqual({ NW: "hold", NE: "hold", SW: "hold", SE: "hold" });
  });

  it("refuses broken boards with a readable error", () => {
    expect(() => parseBoard({ ...FILE, land: ["FFNNF", ...FILE.land.slice(1)] })).toThrow(
      /land row 1: 5 characters/,
    );
    expect(() => parseBoard({ ...FILE, ground: ["XPCCSS", ...FILE.ground.slice(1)] })).toThrow(
      /'X' is not allowed/,
    );
    expect(() => parseBoard({ ...FILE, water: ["331333", ...FILE.water.slice(1)] })).toThrow(
      /nature at C1 starts Parched/,
    );
    expect(() => parseBoard({ ...FILE, wellSites: ["G9"] })).toThrow(/off the board/);
  });
});

describe("uses", () => {
  it("have targets the same in every skin", () => {
    expect(targetOfUse({ power: "rule", province: "NW", rule: "drain" })).toBe("NW");
    expect(targetOfUse({ power: "parcel", cells: ["C4", "C3"] })).toBe("C3+C4");
    expect(keyOfUse({ power: "campaign", line: { axis: "col", index: 2 }, advice: "irrigate" })).toBe(
      "campaign|col C|irrigate",
    );
  });

  it("are checked against the power and the map", () => {
    const map = startMap(board);
    expect(checkUse(board.size, map, "Pa", { power: "well", cell: "A1" })).toMatch(/not a use of your power/);
    expect(checkUse(board.size, map, "Pc", { power: "parcel", cells: ["A1", "B2"] })).toMatch(/side by side/);
    const rule: Use = { power: "rule", province: "NW", rule: "drain" };
    expect(checkUse(board.size, map, "Pa", { power: "rule", province: "NW", rule: "letin" }, [rule])).toMatch(
      /only one rule/,
    );
    map.cells.A1!.bought = true;
    expect(checkUse(board.size, map, "Pc", { power: "parcel", cells: ["A1", "B1"] })).toMatch(
      /A1 is already bought/,
    );
    expect(
      checkUse(board.size, map, "Pc", { power: "parcel", cells: ["C1", "D1"] }, [
        { power: "parcel", cells: ["D1", "E1"] },
      ]),
    ).toMatch(/cannot share a cell/);
    expect(checkUse(board.size, map, "Pb", { power: "well", cell: "G1" })).toMatch(/not on the map/);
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
  it("changes nothing without uses or weather", () => {
    const map = startMap(board);
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [] });
    expect(r.changes).toEqual([]);
    expect(r.map).toEqual(map);
    expect(r.bars).toEqual({ groundwater: 60, food: 100, nature: 100 });
    expect(r.health).toBe(60);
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

  it("applies weather, then province rules (standing until changed, Drain skips bought land)", () => {
    const map = startMap(withWater(["553333", "333333", "333333", "333333", "333333", "333333"]));
    const set = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const buy = decided(3, { power: "parcel", cells: ["C2", "C3"] });
    const r1 = resolveRound({ board, map, weather: { wetter: ["A1"], drier: ["A2"] }, uses: [set, buy] });
    expect(water(r1.map, "A1")).toBe(4); // 5 → wetter stays 5 (clamped) → drain 4
    expect(water(r1.map, "B1")).toBe(4);
    expect(water(r1.map, "A2")).toBe(1); // 3 → drier 2 → drain 1
    expect(water(r1.map, "C2")).toBe(3); // bought: drain skips it
    expect(water(r1.map, "D1")).toBe(3); // NE stays on Hold
    expect(r1.map.rules.NW).toEqual({ rule: "drain", seq: set.seq, seat: 1 });
    expect(r1.ruleChanges).toEqual([{ seat: 1, seq: set.seq, province: "NW", from: "hold", to: "drain" }]);
    // round 2: the rule still stands, without a new use
    const r2 = resolveRound({ board, map: r1.map, weather: NO_WEATHER, uses: [] });
    expect(water(r2.map, "B1")).toBe(3);
    expect(r2.changes.find((c) => c.cell === "B1")?.seqs).toEqual([set.seq]);
    // Let in raises, Hold stops
    const r3 = resolveRound({
      board,
      map: r2.map,
      weather: NO_WEATHER,
      uses: [
        decided(1, { power: "rule", province: "NW", rule: "letin" }),
        decided(1, { power: "rule", province: "SE", rule: "hold" }, 2),
      ],
    });
    expect(water(r3.map, "B1")).toBe(4);
    expect(water(r3.map, "C2")).toBe(4); // Let in reaches bought land
  });

  it("turns bought farms into nature and keeps wells off bought land", () => {
    const map = startMap(board);
    const buy = decided(3, { power: "parcel", cells: ["A1", "B1"] });
    const well = decided(2, { power: "well", cell: "A2" });
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [well, buy] });
    expect(r.map.cells.A1).toMatchObject({ land: "nature", bought: true });
    expect(r.purchases).toEqual([{ seat: 3, seq: buy.seq, cells: ["A1", "B1"], converted: ["A1", "B1"] }]);
    expect(water(r.map, "A1")).toBe(3); // bought: the well's spill-over skips it
    expect(water(r.map, "A2")).toBe(2);
    expect(water(r.map, "B2")).toBe(2);
    expect(water(r.map, "A3")).toBe(2);
    expect(r.deliveries[0]).toMatchObject({ cell: "A2", site: false, pumped: 3, delivered: 3 });
    expect(r.points.Pc).toBe(0); // A1 and B1 have habitat 0
  });

  it("delivers three times as much at a well site, and nothing from Parched cells", () => {
    const b = withWater(["333333", "312333", "333333", "333333", "333333", "333333"]);
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" })],
    });
    // B2 (site) is 1 → gives nothing; B1, A2, C2 (2), B3 give one level each
    expect(r.deliveries[0]).toMatchObject({ site: true, pumped: 4, delivered: 12 });
    expect(water(r.map, "B2")).toBe(1);
    expect(water(r.map, "C2")).toBe(1);
    expect(r.points.Pb).toBe(12);
  });

  it("shares a cell's last level equally between wells", () => {
    const b = withWater(["333333", "333333", "333333", "333333", "333333", "323333"]);
    // two wells both reach B6 (level 2: one level to give)
    const w1 = decided(2, { power: "well", cell: "A6" }, 1);
    const w2 = decided(2, { power: "well", cell: "C6" }, 2);
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [w1, w2] });
    expect(water(r.map, "B6")).toBe(1);
    const shared = r.changes.find((c) => c.cell === "B6");
    expect(shared?.seqs).toEqual([w1.seq, w2.seq]);
    // A6 well: A6 1 + A5 1 + half of B6 = 2.5
    expect(r.deliveries.find((d) => d.seq === w1.seq)?.pumped).toBe(2.5);
    expect(r.deliveries.find((d) => d.seq === w2.seq)?.pumped).toBe(3.5);
  });

  it("lets farms follow a campaign by trust: High always, Medium only towards 2–3, Low never", () => {
    // row 1: A1 B1 (block A1:B2 High), C1 D1 nature, E1 F1 (block E1:F2 Low); row 2 A2 B2 High
    const b = withWater(["233355", "333333", "333333", "333333", "333333", "333333"]);
    const drain = decided(4, { power: "campaign", line: { axis: "row", index: 0 }, advice: "drain" });
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [drain] });
    expect(water(r.map, "A1")).toBe(1); // High trust follows even into Parched
    expect(water(r.map, "B1")).toBe(2);
    expect(water(r.map, "E1")).toBe(5); // Low trust ignores
    expect(r.follows.map((f) => f.cell)).toEqual(["A1", "B1"]);
    expect(r.points.Pd).toBe(2);
    const medium = parseBoard({
      ...FILE,
      land: ["FFFFFF", "FFFFFF", ...FILE.land.slice(2)],
      water: ["224533", ...FILE.water.slice(1)],
    });
    const irrigate = decided(4, { power: "campaign", line: { axis: "row", index: 0 }, advice: "irrigate" });
    const r2 = resolveRound({ board: medium, map: startMap(medium), weather: NO_WEATHER, uses: [irrigate] });
    // C1 (4) and D1 (5) lie in block C1:D2 (Medium): irrigating takes C1 further from 2–3, and D1 cannot rise
    expect(water(r2.map, "C1")).toBe(4);
    expect(water(r2.map, "D1")).toBe(5);
    expect(r2.follows.map((f) => f.cell)).toEqual(["A1", "B1"]);
  });

  it("counts a Medium-trust farm that the advice moves towards 2–3", () => {
    const medium = parseBoard({
      ...FILE,
      land: ["FFFFFF", ...FILE.land.slice(1)],
      water: ["331533", ...FILE.water.slice(1)],
    });
    const irrigate = decided(4, { power: "campaign", line: { axis: "row", index: 0 }, advice: "irrigate" });
    const r = resolveRound({ board: medium, map: startMap(medium), weather: NO_WEATHER, uses: [irrigate] });
    expect(water(r.map, "C1")).toBe(2); // Medium, 1 → 2: towards 2–3
    expect(water(r.map, "D1")).toBe(5); // Medium, at 5 already: no change, does not count
    expect(r.follows.map((f) => f.cell)).toEqual(["A1", "B1", "C1"]);
    const drain = decided(4, { power: "campaign", line: { axis: "row", index: 0 }, advice: "drain" });
    const r2 = resolveRound({ board: medium, map: startMap(medium), weather: NO_WEATHER, uses: [drain] });
    expect(water(r2.map, "D1")).toBe(4); // Medium, 5 → 4: towards 2–3
    expect(water(r2.map, "C1")).toBe(1); // Medium, 1 → 0 is impossible: no change
  });

  it("loses nature that ends the round Parched, for good", () => {
    const b = withWater(["332333", "333333", "333333", "333333", "333333", "333333"]);
    const r = resolveRound({ board: b, map: startMap(b), weather: { wetter: [], drier: ["C1"] }, uses: [] });
    expect(r.map.cells.C1).toMatchObject({ water: 1, lost: true });
    expect(r.losses).toEqual(["C1"]);
    const r2 = resolveRound({ board: b, map: r.map, weather: { wetter: ["C1"], drier: [] }, uses: [] });
    expect(r2.map.cells.C1).toMatchObject({ water: 2, lost: true });
    expect(r2.bars.nature).toBeCloseTo((100 * 17) / 18);
  });

  it("scores bars, health and private points", () => {
    const b = withWater(["445511", "443311", "333333", "333333", "222222", "444444"]);
    const map = startMap(b);
    const bars = barsOf(map);
    expect(healthOf(bars)).toBe(Math.min(bars.groundwater, bars.food, bars.nature));
    const r = resolveRound({ board: b, map, weather: NO_WEATHER, uses: [] });
    // ideal: peat 4 (A1 B1 A2 B2, row 6: all six), clay 3 (C2 D2, row 3 C D… ), sand 2 (row 5)
    const atIdeal = b.cells.filter(
      (id) => r.map.cells[id]!.water === { peat: 4, clay: 3, sand: 2 }[b.ground[id]!],
    ).length;
    expect(r.points.Pa).toBe(atIdeal);
    expect(r.points.Pb).toBe(0);
  });

  it("summarises what each decision did", () => {
    const map = startMap(board);
    const rule = decided(1, { power: "rule", province: "SE", rule: "letin" });
    const well = decided(2, { power: "well", cell: "B2" });
    const buy = decided(3, { power: "parcel", cells: ["C2", "D2"] });
    const camp = decided(4, { power: "campaign", line: { axis: "col", index: 5 }, advice: "drain" });
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [rule, well, buy, camp] });
    expect(effectOf(r, rule)).toBe("SE hold→letin; 9 cells changed");
    expect(effectOf(r, well)).toBe("pumped 4, delivered 12 (well site)"); // C2 is bought first: no spill-over there
    expect(effectOf(r, buy)).toBe("bought C2+D2");
    expect(effectOf(r, camp)).toBe("0 farms followed");
    expect(r.points.Pc).toBe(2);
  });
});
