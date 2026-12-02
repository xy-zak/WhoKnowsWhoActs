import { describe, expect, it } from "vitest";
import {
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
  isGood,
  keyOfUse,
  type MapState,
  NO_WEATHER,
  parseBoard,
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
  yields: ["321", "111", "111"],
  wellSites: ["B2"],
  weatherSeed: "test-weather",
};

const board: GameBoard = parseBoard(FILE);
const withWater = (rows: string[]): GameBoard => parseBoard({ ...FILE, water: rows });

let seq = 100;
function decided(seat: number, use: Use, slot = 1): DecidedUse {
  const p = ({ rule: "Pa", well: "Pb", parcel: "Pc", crop: "Pd" } as const)[use.power];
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
});

describe("board files", () => {
  it("reads every layer", () => {
    expect(board.land.C1).toBe("nature");
    expect(board.ground.E1).toBe("sand");
    expect(board.habitat.C2).toBe(1);
    expect(board.yields["A1:B2"]).toBe("3");
    expect(board.yields["C1:D2"]).toBe("2");
    expect(board.startRules).toEqual({ NW: "hold", NE: "hold", SW: "hold", SE: "hold" });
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
    expect(targetOfUse({ power: "parcel", cells: ["C4", "C3"] })).toBe("C3+C4");
    expect(targetOfUse({ power: "crop", block: "C3:D4", crop: "wet" })).toBe("C3:D4");
    expect(keyOfUse({ power: "crop", block: "C3:D4", crop: "wet" })).toBe("crop|C3:D4|wet");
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
    const crop: Use = { power: "crop", block: "A1:B2", crop: "wet" };
    expect(checkUse(board.size, map, "Pd", { power: "crop", block: "A1:B2", crop: "dry" }, [crop])).toMatch(
      /only one crop/,
    );
    expect(checkUse(board.size, map, "Pd", { power: "crop", block: "B1:C2", crop: "dry" })).toMatch(
      /not on the map/,
    );
    expect(
      checkUse(board.size, map, "Pd", { power: "crop", block: "C3:D4", crop: "dry" }, [crop]),
    ).toBeNull();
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

  it("applies province rules, then the weather last (rules standing until changed, Drain skips bought land)", () => {
    const map = startMap(withWater(["553333", "333333", "333333", "333333", "333333", "333333"]));
    const set = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const buy = decided(3, { power: "parcel", cells: ["C2", "C3"] });
    const r1 = resolveRound({ board, map, weather: { wetter: ["A1"], drier: ["A2"] }, uses: [set, buy] });
    expect(water(r1.map, "A1")).toBe(5); // 5 → drain 4 → wetter 5
    expect(water(r1.map, "B1")).toBe(4);
    expect(water(r1.map, "A2")).toBe(1); // 3 → drain 2 → drier 1
    expect(r1.changes.at(-1)).toMatchObject({ cell: "A2", step: "weather" }); // the weather acts last
    expect(water(r1.map, "C2")).toBe(3); // bought: drain skips it
    expect(water(r1.map, "D1")).toBe(3); // NE stays on Hold
    expect(r1.map.rules.NW).toEqual({ rule: "drain", seq: set.seq, seat: 1 });
    expect(r1.records.rule).toEqual([{ seat: 1, seq: set.seq, province: "NW", from: "hold", to: "drain" }]);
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
    expect(r.records.parcel).toEqual([
      { seat: 3, seq: buy.seq, cells: ["A1", "B1"], converted: ["A1", "B1"] },
    ]);
    expect(water(r.map, "A1")).toBe(3); // bought: the well's spill-over skips it
    expect(water(r.map, "A2")).toBe(2);
    expect(water(r.map, "B2")).toBe(2);
    expect(water(r.map, "A3")).toBe(2);
    expect(r.records.well[0]).toMatchObject({ cell: "A2", site: false, pumped: 3, delivered: 3 });
    expect(r.points.Pc).toBe(0); // A1 and B1 have habitat 0
  });

  it("delivers three times as much at a well site, and nothing from dried-out cells", () => {
    const b = withWater(["333333", "302333", "333333", "333333", "333333", "333333"]);
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: NO_WEATHER,
      uses: [decided(2, { power: "well", cell: "B2" })],
    });
    // B2 (site) is 0 → gives nothing; B1, A2, C2 (2), B3 give one level each
    expect(r.records.well[0]).toMatchObject({ site: true, pumped: 4, delivered: 12 });
    expect(water(r.map, "B2")).toBe(0);
    expect(water(r.map, "C2")).toBe(1);
    expect(r.points.Pb).toBe(12);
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

  it("moves an advised block's farms onto a crop: wet does well at 2–4, dry at 1–2, the water stays", () => {
    // block A1:B2: farms A1 B1 A2 B2 (yield 3)
    const b = withWater(["433333", "233333", "333333", "333333", "333333", "333333"]);
    const wet = decided(4, { power: "crop", block: "A1:B2", crop: "wet" });
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [wet] });
    expect(r.changes.filter((c) => c.field === "water")).toEqual([]);
    expect(r.map.cells.A1).toMatchObject({ water: 4, crop: "wet" });
    expect(r.records.crop).toEqual([
      {
        seat: 4,
        seq: wet.seq,
        block: "A1:B2",
        crop: "wet",
        farms: ["A1", "B1", "A2", "B2"],
        good: ["A1", "B1", "A2", "B2"],
        points: 12,
      },
    ]);
    expect(r.points.Pd).toBe(12); // four farms doing well × yield 3
    // A1 (4) now counts as doing well for the farms bar too
    expect(r.bars.food).toBeGreaterThan(barsOf(startMap(b)).food);
    const dry = decided(4, { power: "crop", block: "A1:B2", crop: "dry" });
    const r2 = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [dry] });
    expect(r2.records.crop[0]!.good).toEqual(["A2"]);
    expect(r2.points.Pd).toBe(3);
  });

  it("scores a crop by its block's yield, and takes it off again the next round", () => {
    const b = withWater(["333333", "333333", "333333", "333333", "333333", "333333"]);
    // block E1:F2 (yield 1): farms E1 F1 E2 F2, all at 3: on a wet crop they do well
    const wet = decided(4, { power: "crop", block: "E1:F2", crop: "wet" });
    const r = resolveRound({ board: b, map: startMap(b), weather: NO_WEATHER, uses: [wet] });
    expect(r.points.Pd).toBe(4);
    const next = resolveRound({ board: b, map: r.map, weather: NO_WEATHER, uses: [] });
    expect(next.map.cells.E1!.crop).toBeNull();
    expect(next.changes.filter((c) => c.field === "crop")).toHaveLength(4);
    expect(next.points.Pd).toBe(0);
  });

  it("advises only farms: a parcel bought first leaves the crop to the rest of the block", () => {
    const buy = decided(3, { power: "parcel", cells: ["A1", "B1"] });
    const wet = decided(4, { power: "crop", block: "A1:B2", crop: "wet" });
    const r = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [wet, buy] });
    expect(r.records.crop[0]!.farms).toEqual(["A2", "B2"]);
    expect(r.map.cells.A1!.crop).toBeNull();
    const nature = decided(4, { power: "crop", block: "C1:D2", crop: "dry" });
    const r2 = resolveRound({ board, map: startMap(board), weather: NO_WEATHER, uses: [nature] });
    expect(effectOf(r2, nature)).toBe("no farms in the block");
  });

  it("kills a cell that is at 0 once the uses have acted, farm or nature, before the weather", () => {
    // C1 nature and A1 farm at 1 (NW), D1 nature at 1 (NE)
    const b = withWater(["131133", "333333", "333333", "333333", "333333", "333333"]);
    const drain = decided(1, { power: "rule", province: "NW", rule: "drain" });
    const r = resolveRound({
      board: b,
      map: startMap(b),
      weather: { wetter: ["C1"], drier: ["D1"] },
      uses: [drain],
    });
    // drained to 0: dead, and the weather after it (+1) does not save it
    expect(r.map.cells.C1).toMatchObject({ water: 1, lost: true });
    expect(r.map.cells.A1).toMatchObject({ land: "farm", water: 0, lost: true });
    // the weather took D1 to 0 after the check: alive, with a round to be saved
    expect(r.map.cells.D1).toMatchObject({ water: 0, lost: false });
    expect(r.losses).toEqual(["A1", "C1"]);
    const letIn = decided(1, { power: "rule", province: "NE", rule: "letin" });
    const r2 = resolveRound({ board: b, map: r.map, weather: NO_WEATHER, uses: [letIn] });
    expect(r2.map.cells.D1).toMatchObject({ water: 1, lost: false });
    // dead for good: a dead farm never counts as doing well again
    expect(isGood({ ...r2.map.cells.A1!, water: 2 })).toBe(false);
    expect(r2.bars.nature).toBeCloseTo((100 * 17) / 18);
    // a dead cell cannot be bought, and a crop skips dead farms
    expect(checkUse(b.size, r2.map, "Pc", { power: "parcel", cells: ["A1", "A2"] })).toMatch(/A1 is dead/);
    expect(cellsOfUse(b.size, { power: "crop", block: "A1:B2", crop: "wet" }, r2.map.cells)).toEqual([
      "B1",
      "A2",
      "B2",
    ]);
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
    const camp = decided(4, { power: "crop", block: "E1:F2", crop: "dry" });
    const r = resolveRound({ board, map, weather: NO_WEATHER, uses: [rule, well, buy, camp] });
    expect(effectOf(r, rule)).toBe("SE hold→letin; 9 cells changed");
    expect(effectOf(r, well)).toBe("pumped 4, delivered 12 (well site)"); // C2 is bought first: no spill-over there
    expect(effectOf(r, buy)).toBe("bought C2+D2");
    expect(effectOf(r, camp)).toBe("dry crop on E1, F1, E2, F2; 0 doing well");
    expect(r.points.Pc).toBe(2);
  });
});
