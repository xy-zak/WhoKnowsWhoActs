import {
  type ActionKind,
  type Advice,
  type Board,
  type MapState,
  type PLabel,
  type PlayerView,
  POWER_OF,
  PROVINCES,
  type ProvinceRule,
  parseCell,
  provinceOf,
  type Use,
} from "@wkwa/shared";

/** A use being drafted in the cell card: picked cells plus the options of the power (rule, line, advice). */
export interface Draft {
  /** propose: a use of the power the player's layer fits; decide: planning a use of their own power. */
  kind: ActionKind;
  power: PLabel;
  /** decide: the slot the use goes into. */
  slot: number | null;
  cells: string[];
  rule: ProvinceRule;
  axis: "row" | "col";
  advice: Advice;
}

/** The use a draft describes (null while cells are still to be picked). */
export function draftToUse(board: Board, d: Draft): Use | null {
  const first = d.cells[0];
  if (!first) return null;
  switch (POWER_OF[d.power]) {
    case "rule":
      return { power: "rule", province: provinceOf(board, first), rule: d.rule };
    case "well":
      return { power: "well", cell: first };
    case "parcel":
      return d.cells.length === 2 ? { power: "parcel", cells: [d.cells[0]!, d.cells[1]!] } : null;
    case "campaign": {
      const c = parseCell(first)!;
      return {
        power: "campaign",
        line: { axis: d.axis, index: d.axis === "row" ? c.row : c.col },
        advice: d.advice,
      };
    }
  }
}

/** A new draft at `cell`, with the options a player most likely wants first. */
export function newDraft(
  kind: ActionKind,
  power: PLabel,
  cell: string,
  slot: number | null,
  current: ProvinceRule | undefined,
): Draft {
  return {
    kind,
    power,
    slot,
    cells: [cell],
    rule: current === "drain" ? "letin" : "drain",
    axis: "row",
    advice: "irrigate",
  };
}

/** A draft that edits an existing use (a planned use being changed). */
export function draftFromUse(
  board: Board,
  kind: ActionKind,
  power: PLabel,
  use: Use,
  slot: number | null,
): Draft {
  const base = {
    kind,
    power,
    slot,
    rule: "drain" as ProvinceRule,
    axis: "row" as const,
    advice: "irrigate" as Advice,
  };
  switch (use.power) {
    case "rule": {
      const cell = cellOfProvince(board, use.province);
      return { ...base, cells: [cell], rule: use.rule };
    }
    case "well":
      return { ...base, cells: [use.cell] };
    case "parcel":
      return { ...base, cells: [...use.cells] };
    case "campaign": {
      const cell =
        use.line.axis === "row" ? `A${use.line.index + 1}` : `${String.fromCharCode(65 + use.line.index)}1`;
      return { ...base, cells: [cell], axis: use.line.axis, advice: use.advice };
    }
  }
}

/** The centre cell of a province (where a rule's card opens). */
export function cellOfProvince(board: Board, p: (typeof PROVINCES)[number]): string {
  const col = Math.floor(board.cols / 4) + (p.endsWith("E") ? board.cols / 2 : 0);
  const row = Math.floor(board.rows / 4) + (p.startsWith("S") ? board.rows / 2 : 0);
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

/** The public map as the rules' checks take it. */
export function mapOf(view: PlayerView): MapState | null {
  if (!view.map.cells || !view.map.rules) return null;
  const rules = {} as MapState["rules"];
  for (const p of PROVINCES) rules[p] = { rule: view.map.rules[p], seq: null, seat: null };
  return { cells: view.map.cells, rules };
}

/** The power a seat holds, from the player's view (null when unknown). */
export function powerOfSeat(view: PlayerView, seat: number | null): PLabel | null {
  if (seat === null) return null;
  if (seat === view.me.seat) return view.me.power;
  return view.others.find((o) => o.seat === seat)?.power ?? null;
}
