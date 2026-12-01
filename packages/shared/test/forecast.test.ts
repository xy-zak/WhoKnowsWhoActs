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
  trust: ["HML", "LLL", "LLL"],
  wellSites: [],
  weatherSeed: "forecast",
};
const board = parseBoard(FILE);
const map = startMap(board);
const cells = map.cells;
const rules = { NW: "drain", NE: "hold", SW: "letin", SE: "hold" } as const;
const weather = { wetter: ["A1", "D1"], drier: ["B2", "D4"] };

describe("forecast", () => {
  it("adds the weather and the standing rules, clamped like the resolution", () => {
    const f = forecastRound({ size: board.size, cells, rules, weather });
    // A1: 5, wetter (stays 5), Drain −1 → 4
    expect(f.A1).toMatchObject({ now: 5, weather: 0, rule: -1, mine: 0, next: 4, touched: false });
    // B2: 2, drier → 1, Drain cannot go below 1
    expect(f.B2).toMatchObject({ now: 2, weather: -1, rule: 0, next: 1 });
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

  it("marks a campaign as uncertain unless the viewer holds the trust layer", () => {
    const use: Use = { power: "campaign", line: { axis: "row", index: 0 }, advice: "drain" };
    const blind = forecastRound({
      size: board.size,
      cells,
      rules,
      weather,
      mine: { power: "Pd", uses: [use] },
    });
    // every farm on row 1 might follow
    expect(blind.B1).toMatchObject({ mine: -1, mineUncertain: true });
    const known = forecastRound({
      size: board.size,
      cells,
      rules,
      weather,
      mine: { power: "Pd", uses: [use] },
      trust: board.trust,
    });
    // A1:B2 is High: B1 follows; E1:F2 is Low: E1 never does
    expect(known.B1).toMatchObject({ mine: -1, mineUncertain: false });
    expect(known.E1).toMatchObject({ mine: 0, touched: true });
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

  it("marks the viewer's parcel and nature that would be lost", () => {
    const dry = { ...cells, C1: { ...cells.C1!, water: 2 as const } };
    const f = forecastRound({
      size: board.size,
      cells: dry,
      rules,
      weather: { wetter: [], drier: ["C1"] },
      mine: { power: "Pc", uses: [{ power: "parcel", cells: ["A2", "A3"] }] },
    });
    expect(f.A2).toMatchObject({ bought: true, touched: true, rule: 0 }); // bought: Drain skips it
    expect(f.A3).toMatchObject({ bought: true });
    expect(f.C1).toMatchObject({ next: 1, lost: true });
  });
});
