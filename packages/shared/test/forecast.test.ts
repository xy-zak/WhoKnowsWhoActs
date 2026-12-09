import { describe, expect, it } from "vitest";
import {
  type BoardFile,
  forecastBars,
  forecastRound,
  LET_IN,
  parseBoard,
  resolveRound,
  startMap,
  type Use,
} from "../src/game";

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
const weather = { wetter: ["A1", "D1"], drier: ["B2", "D4"] };
const at = { size: board.size, cells, weather };

describe("forecast", () => {
  it("with none of the viewer's uses, shows every province as untended: drying, then the weather last", () => {
    const f = forecastRound(at);
    // A1: 5, dries to 4, then wetter → 5
    expect(f.A1).toMatchObject({ now: 5, mine: 0, dry: -1, weather: 1, acted: 4, next: 5, untended: true });
    expect(f.A1).toMatchObject({ touched: false, protected: false, intensive: false, sheltered: false });
    // B2: 2, dries to 1, then drier → 0 (after the check: it does not die this round)
    expect(f.B2).toMatchObject({ now: 2, dry: -1, weather: -1, acted: 1, next: 0, lost: false });
    expect(Object.values(f).every((c) => c.untended)).toBe(true);
  });

  it("adds the viewer's own wells, and does not dry the provinces they reach", () => {
    const wells = forecastRound({ ...at, mine: { power: "Pb", uses: [{ power: "well", cell: "E2" }] } });
    // E2 and its side neighbours (all in NE) each give one level
    for (const id of ["E2", "D2", "F2", "E1", "E3"])
      expect(wells[id]).toMatchObject({ mine: -1, dry: 0, touched: true, untended: false });
    expect(wells.E2!.next).toBe(2);
    // D3 is in NE too: tended by the well, so it does not dry, though the well does not reach it
    expect(wells.D3).toMatchObject({ touched: false, untended: false, dry: 0, next: 3 });
    // NW is not reached: it dries unless someone acts there
    expect(wells.C3).toMatchObject({ untended: true, dry: -1, next: 2 });
  });

  it("adds the viewer's Drain or Wet, once, and shows a Shelter keeping the weather off", () => {
    const wet = forecastRound({
      ...at,
      mine: { power: "Pa", uses: [{ power: "rule", province: "NW", rule: "wet" }] },
    });
    expect(wet.C3).toMatchObject({ mine: 1, dry: 0, untended: false, touched: true, next: 4 });
    expect(wet.D3).toMatchObject({ mine: 0, dry: -1, untended: true, touched: false });
    const shelter = forecastRound({
      ...at,
      mine: { power: "Pa", uses: [{ power: "rule", province: "NW", rule: "shelter" }] },
    });
    // A1 would get wetter, B2 drier: sheltered, neither changes
    expect(shelter.A1).toMatchObject({ mine: 0, dry: 0, weather: 0, sheltered: true, next: 5 });
    expect(shelter.B2).toMatchObject({ weather: 0, sheltered: true, next: 2 });
    // NE is not sheltered: D1 dries, then the weather
    expect(shelter.D1).toMatchObject({ dry: -1, weather: 1, sheltered: false, next: 3 });
  });

  it("marks the viewer's protected and intensely farmed blocks, and which farms do well", () => {
    const protect = forecastRound({
      ...at,
      mine: { power: "Pc", uses: [{ power: "protect", block: "A1:B2" }] },
    });
    expect(protect.A1).toMatchObject({ protected: true, intensive: false, mine: 0, touched: true }); // 5 stays 5
    expect(protect.B2).toMatchObject({ protected: true, mine: 1, acted: 3 });
    expect(protect.C1).toMatchObject({ protected: false, touched: false, untended: false });
    const use: Use = { power: "intensive", block: "A1:B2" };
    const farm = forecastRound({ ...at, mine: { power: "Pd", uses: [use] } });
    // A1: 5 → 4, still too wet for a farm (1–3); A2: 3 → 2 and B2: 2 → 1 do well
    expect(farm.A1).toMatchObject({ intensive: true, mine: -1, acted: 4, good: false });
    expect(farm.A2).toMatchObject({ intensive: true, acted: 2, good: true });
    expect(farm.B2).toMatchObject({ acted: 1, good: true });
  });

  it("agrees with the real resolution when the viewer is the only one acting", () => {
    const uses: Use[] = [
      { power: "well", cell: "B5" },
      { power: "well", cell: "C6" },
    ];
    const f = forecastRound({ ...at, mine: { power: "Pb", uses } });
    const real = resolveRound({
      board,
      map,
      weather,
      uses: uses.map((use, i) => ({ seat: 2, seq: i + 1, slot: i + 1, p: "Pb", use })),
    });
    for (const id of board.cells) {
      expect(f[id]!.next).toBe(real.map.cells[id]!.water);
      expect(f[id]!.now + f[id]!.mine + f[id]!.dry + f[id]!.weather).toBe(f[id]!.next);
    }
  });

  it("marks the cells that would die", () => {
    const dry = {
      ...cells,
      C1: { ...cells.C1!, water: 1 as const },
      F1: { ...cells.F1!, water: 1 as const },
    };
    const f = forecastRound({
      size: board.size,
      cells: dry,
      weather: { wetter: ["C1"], drier: ["F1"] },
      mine: { power: "Pd", uses: [{ power: "intensive", block: "C1:D2" }] },
    });
    // C1 is farmed down to 0: it dies, and the rain after it does not save it
    expect(f.C1).toMatchObject({ acted: 0, next: 1, lost: true });
    // F1 (NE, tended by the farming of D1 and D2) reaches 0 only with the weather: alive, a round to be saved
    expect(f.F1).toMatchObject({ dry: 0, acted: 1, next: 0, lost: false });
    // without the viewer's use, the drying takes it to 0 before the weather: it dies
    expect(forecastRound({ size: board.size, cells: dry, weather: null }).F1).toMatchObject({
      acted: 0,
      lost: true,
    });
  });

  it("forecasts the bars like the resolution's, after the weather, from the viewer's own plan", () => {
    const uses: Use[] = [{ power: "well", cell: "E2" }];
    const f = forecastRound({ ...at, mine: { power: "Pb", uses } });
    const b = forecastBars({ ...at, mine: { power: "Pb", uses } });
    // the same map the tiles' "next" describes
    const total = board.cells.reduce((s, id) => s + f[id]!.next, 0);
    expect(b.bars.groundwater).toBeCloseTo(
      Math.min(100, (100 * total) / (board.cells.length * LET_IN.groundwaterFull)),
      6,
    );
    expect(b.health).toBe(Math.min(b.bars.groundwater, b.bars.food, b.bars.nature));
    // a well pumps 5 levels, but it keeps NE from drying (9 levels): the groundwater is higher with it
    const none = forecastBars(at);
    expect(b.bars.groundwater).toBeGreaterThan(none.bars.groundwater);
    // a dead nature cell lowers the nature bar
    const dry = { ...cells, C1: { ...cells.C1!, water: 1 as const } };
    const lost = forecastBars({ ...at, cells: dry });
    expect(lost.bars.nature).toBeLessThan(100);
  });
});
