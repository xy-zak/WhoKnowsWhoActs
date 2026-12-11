import {
  type ActionKind,
  type Bars,
  type Board,
  type CellForecast,
  cellPointsWith,
  cellsOf,
  cellsOfUse,
  checkUse,
  defaultOptions,
  type ForecastInput,
  forecastBars,
  forecastRound,
  type GameNumbers,
  getGameRules,
  guardsOf,
  hasWeather,
  type KnownBoard,
  knownOfLayer,
  LET_IN,
  MAX_LEVEL,
  type MapState,
  MIN_LEVEL,
  type PLabel,
  type PlayerView,
  ROLE_LIST,
  type RoundInfo,
  roleOf,
  roleOfUse,
  type Skin,
  type Use,
  valueOfUse,
  weightsBars,
} from "@wkwa/shared";
import type { ReachNote } from "../../map/MapView";
import { skinOr } from "../../map/names";
import { SKIP_LOOK } from "../../map/roleLook";

/**
 * The tool in the player's hand: the options of the power it uses (each role's `options`,
 * packages/shared/src/game/roles/), chosen before pointing at the board. The part of the round decides
 * the power (partOf, kindOf): in Part A a proposal of the power the player's knowledge fits, in Part B
 * a use of their own. Pointing at a cell turns the tool into a use there (toolUseAt); a click places it.
 */
export interface Tool {
  /** Every role's options, by key (the water board's rule …): each role reads its own. */
  options: Readonly<Record<string, string>>;
}

export const NEW_TOOL: Tool = {
  options: Object.assign({}, ...ROLE_LIST.map((r) => defaultOptions(r))),
};

/**
 * The part of the round: "propose" (Part A, separated rounds only), "act" (Part B, or the whole of an
 * aligned round), null outside an active round.
 */
export function partOf(view: PlayerView): "propose" | "act" | null {
  return view.phase === "round_active" ? (view.roundPart ?? "act") : null;
}

/** What a click on the board does in this part: propose in Part A, plan (decide) otherwise. */
export function kindOf(view: PlayerView): ActionKind {
  return partOf(view) === "propose" ? "propose" : "decide";
}

/** Whether the player is separated: their knowledge fits another seat's power, so they must tell it. */
export function isSeparated(view: PlayerView): boolean {
  const fits = view.me.proposesFor;
  return fits !== null && fits.power !== view.me.power;
}

/**
 * Whether the player's rounds have a Part A. Since rule set 14 every round has one (AR-130): separated,
 * the player proposes a use for the power their knowledge fits; aligned, they announce the use they plan
 * for themselves. Up to rule set 13 only separated rounds had it.
 */
export function hasProposePart(view: PlayerView): boolean {
  const everyRound = view.rules.id === "let-in" && Number(view.rules.version) >= 14;
  return view.roundPart === "propose" || isSeparated(view) || everyRound;
}

/** How the player meets a role: they act as it (their own power) or propose for it (the power their knowledge fits). */
export type RoleMode = "act" | "propose";

/**
 * The roles the player meets, in the order of the round: the power they propose for in Part A (only
 * when their knowledge fits another seat's power), then their own.
 */
export function rolesOf(view: PlayerView): { mode: RoleMode; power: PLabel }[] {
  const fits = view.me.proposesFor;
  return [
    ...(fits && hasProposePart(view) && fits.power !== view.me.power
      ? [{ mode: "propose" as const, power: fits.power }]
      : []),
    ...(view.me.power ? [{ mode: "act" as const, power: view.me.power }] : []),
  ];
}

/** The power a tool uses: the player's own (plan), or the one their layer fits (propose). */
export function powerOfTool(view: PlayerView, kind: ActionKind): PLabel | null {
  return kind === "decide" ? view.me.power : (view.me.proposesFor?.power ?? null);
}

/** The use the tool makes at `cell` with the power's options (its role's `useAt`). */
export function toolUseAt(
  board: Board,
  power: PLabel,
  tool: Tool,
  cell: string,
  within?: { x: number; y: number } | null,
): Use | null {
  return roleOf(power).useAt(board, cell, tool.options, within ?? null);
}

/** The public map as the rules' checks take it. */
export function mapOf(view: PlayerView): MapState | null {
  return view.map.cells ? { cells: view.map.cells } : null;
}

/** "Your use is planned" / "All 2 uses are planned": every slot is full. */
export function fullText(view: PlayerView): string {
  const n = view.me.plan.length;
  return n === 1 ? "Your use is planned" : `All ${n} uses are planned`;
}

/**
 * What the player knows of this round for the checks: whether it has weather (a Shelter needs some)
 * and the uses of the previous round of this stage (no power on the same target two rounds running;
 * public in the round summary). Everyone knows which rounds have weather; only the forecast's holder
 * knows where it hits, so the others get a stand-in forecast that only says "some".
 */
export function roundInfoOf(view: PlayerView): RoundInfo | undefined {
  const st = view.stage;
  if (!st) return undefined;
  const sum = view.summary;
  const previous = sum && sum.stageRound < st.round ? sum.uses.map((u) => u.use) : [];
  if (!hasWeather(st.stage, st.round)) return { weather: null, previous };
  return { weather: view.map.weather ?? { wetter: ["?"], drier: [] }, previous };
}

/** Why a use cannot be placed now (null: it can). Planning fills the next empty slot. */
export function problemOf(view: PlayerView, kind: ActionKind, power: PLabel, use: Use): string | null {
  if (kind === "decide" && !view.me.plan.includes(null))
    return `${fullText(view)}: clear ${view.me.plan.length === 1 ? "it" : "one"} (✕) to place another`;
  const others = kind === "decide" ? view.me.plan : [];
  return checkUse(view.map.board, mapOf(view), power, use, others, roundInfoOf(view));
}

/**
 * Why an option's value cannot be used this round whatever the cell (null: it can): its role's own
 * check on a use made with it, with nothing else planned (a Shelter in a round without weather).
 */
export function optionProblem(
  view: PlayerView,
  power: PLabel,
  key: string,
  value: string,
  tool: Tool,
): string | null {
  const board = view.map.board;
  const cell = cellsOf(board)[0];
  const use = cell
    ? toolUseAt(board, power, { ...tool, options: { ...tool.options, [key]: value } }, cell)
    : null;
  // the option alone: last round's targets (closedTargets, uses.ts) close a target, not an option
  const round = roundInfoOf(view);
  return use ? checkUse(board, mapOf(view), power, use, [], round && { ...round, previous: [] }) : null;
}

/** The tool with every option of `power` usable this round: a value that is not (a Shelter once the weather is over) gives way to the first that is. */
export function toolForRound(view: PlayerView, power: PLabel | null, tool: Tool): Tool {
  if (!power) return tool;
  let options = tool.options;
  for (const o of roleOf(power).options) {
    const v = options[o.key] ?? o.values[0] ?? "";
    if (!optionProblem(view, power, o.key, v, tool)) continue;
    const ok = o.values.find((x) => !optionProblem(view, power, o.key, x, tool));
    if (ok) options = { ...options, [o.key]: ok };
  }
  return options === tool.options ? tool : { ...tool, options };
}

/**
 * What the player knows of the board's layers: their own layer's fields and nothing else (K7). A well
 * on a well site reaches only its own cell (rule set 15); without the well sites every well reaches its
 * cell and its side neighbours, so the reach drawn never gives a site away.
 */
export function knownOf(view: PlayerView): KnownBoard {
  return knownOfLayer(view.map.layer);
}

/**
 * What the forecast takes from the player's view: the public map, this round's weather (null unless the
 * player holds it), the player's own layer and the real bars now (the server's), with these uses of
 * `power`. Nothing else is known in the browser.
 */
function forecastInputOf(view: PlayerView, power: PLabel | null, uses: readonly Use[]): ForecastInput | null {
  const { cells, weather, board, layer } = view.map;
  if (!cells) return null;
  return {
    size: board,
    cells,
    weather,
    mine: power ? { power, uses } : null,
    layer,
    now: view.health?.bars ?? null,
    weighted: weightsBars(view.rules),
  };
}

/** The forecast of every cell with these uses of `power` (no uses: the drying and the weather alone). */
export function forecastWith(
  view: PlayerView,
  power: PLabel | null,
  uses: readonly Use[],
): Record<string, CellForecast> | null {
  const input = forecastInputOf(view, power, uses);
  return input ? forecastRound(input) : null;
}

/**
 * The three bars and health after the round with these uses of `power` (AR-74); null when the map is not
 * known. The real bars now (the server's) moved by the change the player can work out: weighed only by
 * the layer the player holds (forecastBars).
 */
export function barsWith(
  view: PlayerView,
  power: PLabel | null,
  uses: readonly Use[],
): { bars: Bars; health: number } | null {
  const input = forecastInputOf(view, power, uses);
  return input ? forecastBars(input) : null;
}

/**
 * What `use` is worth to the player, in points of its power, from their own layer (AR-75): null unless
 * the layer fits the use's power. `alongside` are the player's planned uses (of their own power).
 * Computed here and never sent, so a proposal does not carry the layer to the others.
 */
export function valueWith(view: PlayerView, use: Use, alongside: readonly Use[]): number | null {
  const layer = view.map.layer;
  const input = forecastInputOf(view, null, []);
  if (!layer || !input) return null;
  return valueOfUse(input, layer, use, alongside);
}

/**
 * What `use` earns cell by cell, in points of its power, from the player's own layer (cellPointsWith):
 * null unless the layer fits its power. The tiles it reaches show them as squares.
 */
export function cellPointsOf(
  view: PlayerView,
  use: Use,
  alongside: readonly Use[],
): Record<string, number> | null {
  const layer = view.map.layer;
  const input = forecastInputOf(view, null, []);
  if (!layer || !input) return null;
  return cellPointsWith(input, layer, use, alongside);
}

/** A reached cell the use does nothing to: its tile's tag (ReachNote), and why in a sentence (its readout). */
export interface CellNote extends ReachNote {
  why: string;
}

/** The numbers of the session's rule set (LET_IN when the client does not know it). */
export function numbersOf(view: PlayerView): GameNumbers {
  return getGameRules(view.rules.id)?.numbers ?? LET_IN;
}

/**
 * Why a reached cell is left as it was: its short form for the tile's tag (SKIP_LOOK, roleLook.tsx)
 * and the start of the sentence. `verb`: what a proposal would do to make a guard (its skin term).
 */
const SKIP_REASON = {
  dead: { short: "dead", says: (sk: Skin, id: string) => `${id} is dead (${sk.terms.lost})` },
  empty: { short: `at ${MIN_LEVEL}`, says: (_sk: Skin, id: string) => `${id} is at ${MIN_LEVEL}` },
  full: {
    short: `already at ${MAX_LEVEL}`,
    says: (_sk: Skin, id: string) => `${id} is already at ${MAX_LEVEL}`,
  },
  noLower: {
    short: "protected",
    says: (_sk: Skin, id: string) => `${id} is protected by your use this round`,
    verb: (sk: Skin) => sk.terms.protect,
  },
  noRaise: {
    short: "farmed intensely",
    says: (_sk: Skin, id: string) => `${id} is farmed intensely by your use this round`,
    verb: (sk: Skin) => sk.terms.intensive,
  },
} as const;

/**
 * The reached cells a use does nothing to, from what the player knows (AR-72): the forecast with the use
 * (`withIt`) against the forecast without it (`without`, the player's other uses or none), as the strip
 * shows them. A cell is left as it was when the use neither moves its water nor keeps the weather off it
 * (a +1 of a protection on a cell at 5 is wasted, though the cell is still protected). Only then is the
 * reason read from the cell: dead, at 0 for a use that lowers, at 5 for one that raises, else the guard
 * of the player's other uses that stops it; with none of these, the cell just stays at its level (an
 * intense farming spares a farm at its lowest good level). A cell the use does move is still marked
 * `maybe` when a proposal on the table would guard it (others' plans are secret).
 */
export function reachNotes(
  view: PlayerView,
  use: Use,
  without: Readonly<Record<string, CellForecast>>,
  withIt: Readonly<Record<string, CellForecast>>,
): Record<string, CellNote> {
  const { board, cells } = view.map;
  const out: Record<string, CellNote> = {};
  if (!cells) return out;
  const sk = skinOr(view.skin);
  const look = SKIP_LOOK[roleOfUse(use).p];
  const ending = look.why(view.skin, numbersOf(view), use);
  const reached = cellsOfUse(board, use, cells, knownOf(view));
  // the use's own change of each cell (the drying and the weather left out)
  const moved = (id: string) => (withIt[id]?.mine ?? 0) - (without[id]?.mine ?? 0);
  // the way the use moves water, from the cells it does move (a use moves all its cells the same way)
  const way = Math.sign(reached.map(moved).find((d) => d !== 0) ?? 0);
  const proposed = guardsOf(
    board,
    view.proposals.map((p) => p.use),
  );
  for (const id of reached) {
    const c = cells[id];
    const before = without[id];
    if (!c || !before) continue;
    const d = moved(id);
    if (d !== 0) {
      const guard = d < 0 ? "noLower" : "noRaise";
      if (proposed[guard].has(id))
        out[id] = {
          tag: `${SKIP_REASON[guard].short} in a proposal`,
          maybe: true,
          why: `${id} is in a ${sk.terms.block} a proposal would ${SKIP_REASON[guard].verb(sk)}: if that goes ahead, ${ending}`,
        };
      continue;
    }
    if (withIt[id]?.sheltered !== before.sheltered) continue;
    const level = before.now + before.mine;
    const reason = c.lost
      ? SKIP_REASON.dead
      : way <= 0 && level <= MIN_LEVEL
        ? SKIP_REASON.empty
        : way >= 0 && level >= MAX_LEVEL
          ? SKIP_REASON.full
          : way <= 0 && before.protected
            ? SKIP_REASON.noLower
            : way >= 0 && before.intensive
              ? SKIP_REASON.noRaise
              : null;
    out[id] = {
      tag: look.tag(reason?.short ?? null),
      why: `${reason ? reason.says(sk, id) : `${id} stays at ${level}`}: ${ending}`,
    };
  }
  return out;
}

/**
 * A well in words: the cells it pumps (the reached cells without a note, or with one only from a
 * proposal), the levels that makes, the water it delivers and the points after the running cost (rule
 * set 13). Only the holder of the well sites knows whether the cell is a site: they get its true pumping
 * (a site: only its own cell, rule set 15) and the exact points (`points`, from valueWith: the water less
 * the cost); the others the pumping off a site, with what a site would do in brackets, the same words on
 * every cell. "At most": a cell that several wells reach is shared between them.
 */
export function wellText(
  view: PlayerView,
  use: Extract<Use, { power: "well" }>,
  notes: Readonly<Record<string, CellNote>>,
  points: number | null,
): string {
  const { board, cells } = view.map;
  const pumped = cellsOfUse(board, use, cells, knownOf(view)).filter((id) => !notes[id] || notes[id].maybe);
  const n = numbersOf(view).well;
  const levels = pumped.length * n.pump;
  const layer = view.map.layer;
  const site = layer?.layer === "sites" ? layer.sites.includes(use.cell) : null;
  const plural = (v: number, w: string) => `${v} ${w}${v === 1 ? "" : "s"}`;
  let yieldText: string;
  const cost = n.cost;
  const less = cost ? `, less ${cost} running cost` : "";
  if (site === null)
    yieldText = `${plural(levels, "level")} × ${n.yieldElsewhere}${less} (on a well site only ${use.cell}: ${plural(n.pump, "level")} × ${n.yieldAtSite})`;
  else {
    const y = site ? n.yieldAtSite : n.yieldElsewhere;
    const water = points === null ? levels * y : points + cost;
    const r3 = (v: number) => Math.round(v * 1000) / 1000;
    yieldText = `${plural(r3(water / y), "level")} × ${y} (${site ? "a well site" : "not a well site"}) = ${r3(water)} water${cost ? ` − ${cost} = ${plural(r3(water - cost), "point")}` : ""} at most`;
  }
  return `well at ${use.cell} pumps ${pumped.length ? pumped.join(", ") : "nothing"}: ${yieldText}`;
}
