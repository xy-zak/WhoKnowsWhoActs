import { describe, expect, it } from "vitest";
import { type BoardFile, forecastRound, parseBoard, resolveRound, startMap, type Use } from "../src/game";

/*        A B C D E F
 *  land  F F N N F F   row 1
 *        F F N N F F   row 2
 *        N N F F N N   row 3
 *        N N F F N N   row 4
 *        F N F N F N   row 5
 *        N F N F N F   row 6
 */
const FILE: BoardFile = {
  id: "forecast-test",
  title: "Forecast test",
  version: "1",
  size: { cols: 6, rows: 6 },
  land: ["FFNNFF", "FFNNFF", "NNFFNN", "NNFFNN", "FNFNFN", "NFNFNF"],
  water: ["533333", "323333", "333333", "333333", "333333", "333333"],
  ground: ["PPCCSS", "PPCCSS", "PPCCSS", "CCCCCC", "SSSSSS", "PPPPPP"],
  habitat: ["000000", "000000", "000000", "000000", "000000", "000000"],
  yields: ["321", "111", "111"],
  wellSites: [],
  weatherSeed: "forecast",
};
const board = parseBoard(FILE);
const map = startMap(board);
const cells = map.cells;
const rules = { NW: "drain", NE: "hold", SW: "letin", SE: "hold" } as const;
const weather = { wetter: ["A1", "D1"], drier: ["B2", "D4"] };

describe("forecast", () => {
  it("adds the standing rules, then the weather last, clamped like the resolution", () => {
    const f = forecastRound({ size: board.size, cells, rules, weather });
    // A1: 5, Drain −1 → 4, then wetter → 5
    expect(f.A1).toMatchObject({ now: 5, weather: 1, rule: -1, mine: 0, acted: 4, next: 5, touched: false });
    // B2: 2, Drain → 1, then drier → 0 (after the check: it does not die this round)
    expect(f.B2).toMatchObject({ now: 2, weather: -1, rule: -1, acted: 1, next: 0, lost: false });
    // D1: Hold; wetter
    expect(f.D1).toMatchObject({ weather: 1, rule: 0, next: 4 });
    // A4: Let in
    expect(f.A4).toMatchObject({ weather: 0, rule: 1, next: 4 });
  });

  it("adds the viewer's own wells and a new rule of their own", () => {
    const wells = forecastRound({
      size: board.size,
      cells,
      rules,
      weather,
      mine: { power: "Pb", uses: [{ power: "well", cell: "E2" }] },
    });
    // E2 and its side neighbours each give one level
    for (const id of ["E2", "D2", "F2", "E1", "E3"])
      expect(wells[id]).toMatchObject({ mine: -1, touched: true });
    expect(wells.E2!.next).toBe(2);
    expect(wells.D3!.touched).toBe(false);

    const rule = forecastRound({
      size: board.size,
      cells,
      rules,
      weather,
      mine: { power: "Pa", uses: [{ power: "rule", province: "NW", rule: "letin" }] },
    });
    // the new rule replaces the standing Drain: +1 instead of −1, and it is the viewer's
    expect(rule.C3).toMatchObject({ rule: 1, ruleMine: true, mine: 0, next: 4 });
    expect(rule.D3).toMatchObject({ rule: 0, ruleMine: false });
  });

  it("says which farms a crop makes do well, from the public map alone", () => {
    const use: Use = { power: "crop", block: "A1:B2", crop: "wet" };
    const f = forecastRound({ size: board.size, cells, rules, weather, mine: { power: "Pd", uses: [use] } });
    // A1: 5 → NW drains it to 4: on a wet crop (2–4) it does well (the weather after it does not count)
    expect(f.A1).toMatchObject({ acted: 4, next: 5, crop: "wet", good: true, touched: true, mine: 0 });
    // B2: 2 → 1 does not
    expect(f.B2).toMatchObject({ acted: 1, crop: "wet", good: false, touched: true });
    expect(f.C1).toMatchObject({ crop: null, touched: false });
    const without = forecastRound({ size: board.size, cells, rules, weather });
    expect(without.A1).toMatchObject({ acted: 4, crop: null, good: false });
  });

  it("agrees with the real resolution when the viewer is the only one acting", () => {
    const uses: Use[] = [
      { power: "well", cell: "B5" },
      { power: "well", cell: "C6" },
    ];
    const f = forecastRound({ size: board.size, cells, rules, weather, mine: { power: "Pb", uses } });
    const real = resolveRound({
      board,
      map: {
        ...map,
        rules: {
          NW: { rule: "drain", seq: null, seat: null },
          NE: { rule: "hold", seq: null, seat: null },
          SW: { rule: "letin", seq: null, seat: null },
          SE: { rule: "hold", seq: null, seat: null },
        },
      },
      weather,
      uses: uses.map((use, i) => ({ seat: 2, seq: i + 1, slot: i + 1, p: "Pb", use })),
    });
    for (const id of board.cells) {
      expect(f[id]!.next).toBe(real.map.cells[id]!.water);
      expect(f[id]!.now + f[id]!.weather + f[id]!.rule + f[id]!.mine).toBe(f[id]!.next);
    }
  });

  it("marks the viewer's parcel and the cells that would die", () => {
    const dry = {
      ...cells,
      C1: { ...cells.C1!, water: 1 as const },
      D1: { ...cells.D1!, water: 1 as const },
    };
    const f = forecastRound({
      size: board.size,
      cells: dry,
      rules,
      weather: { wetter: ["C1"], drier: ["D1"] },
      mine: { power: "Pc", uses: [{ power: "parcel", cells: ["A2", "A3"] }] },
    });
    expect(f.A2).toMatchObject({ bought: true, touched: true, rule: 0 }); // bought: Drain skips it
    expect(f.A3).toMatchObject({ bought: true });
    // C1 is drained to 0: it dies, and the rain after it does not save it
    expect(f.C1).toMatchObject({ acted: 0, next: 1, lost: true });
    // D1 reaches 0 only with the weather: alive, with a round to be saved
    expect(f.D1).toMatchObject({ acted: 1, next: 0, lost: false });
  });
});
