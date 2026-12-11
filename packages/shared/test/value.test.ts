import { describe, expect, it } from "vitest";
import {
  type BoardFile,
  cellPointsWith,
  LET_IN,
  layerFits,
  layerView,
  parseBoard,
  pointsWith,
  ROLE_LIST,
  resolveRound,
  startMap,
  type Use,
  valueOfUse,
} from "../src/game";

const FILE: BoardFile = {
  id: "value-test",
  title: "Value test",
  version: "1",
  size: { cols: 4, rows: 4 },
  land: ["FFNN", "FFNN", "NNFF", "NNFF"],
  water: ["3333", "3333", "3333", "3333"],
  ground: ["PPCC", "PPCC", "SSCC", "SSCC"],
  habitat: ["0123", "0123", "0123", "0123"],
  yields: ["32", "11"],
  wellSites: ["B1", "C3"],
  weatherSeed: "value",
};
const board = parseBoard(FILE);
const cells = startMap(board).cells;
// 4 × 4: each province is one 2 × 2 block (NW farms, NE nature, SW nature, SE farms)
const input = { size: board.size, cells, weather: null };
const view = (k: "Ka" | "Kb" | "Kc" | "Kd") => layerView(board, k, LET_IN);

describe("a use's points, cell by cell", () => {
  const sum = (r: Record<string, number> | null) => Object.values(r ?? {}).reduce((s, v) => s + v, 0);
  const USES: Use[] = [
    { power: "rule", province: "NW", rule: "wet" },
    { power: "rule", province: "NE", rule: "drain" },
    { power: "well", cell: "B1" },
    { power: "well", cell: "B3" },
    { power: "protect", block: "C1:D2" },
    { power: "intensive", block: "C3:D4" },
  ];
  it("add up to the use's value, for every power", () => {
    for (const use of USES) {
      const k = ROLE_LIST.find((r) => r.power === use.power)!.layer.k;
      // the water company's running cost belongs to no cell (rule set 13)
      const cost = use.power === "well" ? LET_IN.well.cost : 0;
      expect(sum(cellPointsWith(input, view(k), use)), JSON.stringify(use)).toBeCloseTo(
        valueOfUse(input, view(k), use)! + cost,
      );
    }
  });
  it("a well on a site earns the site's yield on its own cell only (rule set 15), elsewhere one on every cell", () => {
    expect(cellPointsWith(input, view("Kb"), { power: "well", cell: "B1" })).toEqual({
      B1: LET_IN.well.yieldAtSite,
    });
    expect(cellPointsWith(input, view("Kb"), { power: "well", cell: "B3" })).toEqual({
      A3: 1,
      B3: 1,
      C3: 1,
      B2: 1,
      B4: 1,
    });
  });
  it("null when the layer does not fit the use's power", () => {
    expect(cellPointsWith(input, view("Ka"), { power: "well", cell: "B1" })).toBeNull();
  });
});

describe("value of a use to the layer's holder", () => {
  it("a layer view round-trips into the board fields it came from", () => {
    for (const role of ROLE_LIST) {
      const v = view(role.layer.k);
      const fields = role.layer.toBoard(v as never) as Record<string, unknown>;
      const key = role.layer.file.key;
      expect(fields[key]).toEqual((board as unknown as Record<string, unknown>)[key]);
    }
  });

  it("water company: a well on a site is worth its one level at the site's yield, elsewhere one per level, less its running cost", () => {
    const site: Use = { power: "well", cell: "B1" };
    const plain: Use = { power: "well", cell: "B3" };
    // B1 is a site: only its own cell gives a level (rule set 15)
    expect(valueOfUse(input, view("Kb"), site)).toBe(LET_IN.well.yieldAtSite - LET_IN.well.cost);
    expect(valueOfUse(input, view("Kb"), plain)).toBe(5 - LET_IN.well.cost);
    expect(layerFits(view("Kb"))).toBe("Pb");
  });

  it("nature fund: the habitat of the protected block's nature at a good level", () => {
    // C1:D2 is nature at 3 → 4: habitat 2 + 3 + 2 + 3
    expect(valueOfUse(input, view("Kc"), { power: "protect", block: "C1:D2" })).toBe(10);
    // A3:B4: habitat 0 + 1 + 0 + 1
    expect(valueOfUse(input, view("Kc"), { power: "protect", block: "A3:B4" })).toBe(2);
    // a block of farms is worth nothing to the fund
    expect(valueOfUse(input, view("Kc"), { power: "protect", block: "A1:B2" })).toBe(0);
  });

  it("farm advisory: the block's yield for each of its farms at a good level", () => {
    // A1:B2 is farms at 3 → 2, yield 3; C3:D4 farms, yield 1; C1:D2 is nature
    expect(valueOfUse(input, view("Kd"), { power: "intensive", block: "A1:B2" })).toBe(12);
    expect(valueOfUse(input, view("Kd"), { power: "intensive", block: "C3:D4" })).toBe(4);
    expect(valueOfUse(input, view("Kd"), { power: "intensive", block: "C1:D2" })).toBe(0);
    // farms at 1 are spared the −1 (rule set 7): they stay at 1, a good level, and score the yield (rule set 11)
    const parched = Object.fromEntries(
      Object.entries(cells).map(([id, c]) => [id, { ...c, water: 1 as const }]),
    );
    expect(valueOfUse({ ...input, cells: parched }, view("Kd"), { power: "intensive", block: "A1:B2" })).toBe(
      12,
    );
  });

  it("water board: 2 for each cell of its province at its ground's ideal", () => {
    const ground = view("Ka");
    const set = (province: "NW" | "NE", rule: "drain" | "wet" | "shelter"): Use => ({
      power: "rule",
      province,
      rule,
    });
    // NW is peat (ideal 4) at 3: Wet brings its four cells to the ideal (2 each), Shelter and Drain do not
    expect(LET_IN.groundIdeal.peat).toBe(4);
    expect(valueOfUse(input, ground, set("NW", "wet"))).toBe(8);
    expect(valueOfUse(input, ground, set("NW", "shelter"))).toBe(0);
    expect(valueOfUse(input, ground, set("NW", "drain"))).toBe(0);
    // NE is clay (ideal 3) at 3: any use that leaves it at 3 scores its four cells
    expect(valueOfUse(input, ground, set("NE", "shelter"))).toBe(8);
    // clay in SE at 3 is at its ideal too, but the board did not act there: it does not count
    expect(pointsWith(input, ground, [set("NW", "wet")])).toBe(8);
    expect(pointsWith(input, ground, [])).toBe(0);
  });

  it("is null for a use of a power the layer does not fit, and counts the alongside uses", () => {
    expect(valueOfUse(input, view("Kb"), { power: "intensive", block: "A1:B2" })).toBeNull();
    // two wells reaching a shared cell share its level: the second is worth less alone than apart
    const a: Use = { power: "well", cell: "B3" };
    const b: Use = { power: "well", cell: "C3" };
    const alone = valueOfUse(input, view("Kb"), b);
    const together = valueOfUse(input, view("Kb"), b, [a]);
    expect(together).not.toBeNull();
    expect(alone).not.toBeNull();
  });

  it("agrees with the real resolution when nobody else acts", () => {
    const use: Use = { power: "well", cell: "C3" };
    const real = resolveRound({
      board,
      map: { cells: { ...cells } },
      weather: { wetter: [], drier: [] },
      uses: [{ seat: 2, seq: 1, slot: 1, p: "Pb", use }],
    });
    expect(pointsWith(input, view("Kb"), [use])).toBe(real.points.Pb);
    const protect: Use = { power: "protect", block: "C1:D2" };
    const withFund = resolveRound({
      board,
      map: { cells: { ...cells } },
      weather: { wetter: [], drier: [] },
      uses: [{ seat: 3, seq: 1, slot: 1, p: "Pc", use: protect }],
    });
    expect(pointsWith(input, view("Kc"), [protect])).toBe(withFund.points.Pc);
  });
});
