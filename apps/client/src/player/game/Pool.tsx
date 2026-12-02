import {
  type ActionKind,
  LET_IN,
  type PLabel,
  type PlayerView,
  POWER_OF,
  type ProposalMark,
} from "@wkwa/shared";
import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { adviceName, powerAction, powerName, RULE_GLYPH, ruleName } from "../../map/names";
import { Button, Icon } from "../../ui";
import { PullCard } from "./Card";
import { ProposalLine, RoleBadge } from "./parts";
import type { Tool } from "./tool";

/** One choice of a group in the pool: a tile, and the card that says what it does. */
interface Choice<T extends string> {
  value: T;
  /** What the tile shows: a role badge or a glyph. */
  tile: ReactNode;
  /** Its name (the card's title and the tile's accessible name). */
  name: string;
  /** What it does, on its card. */
  says: string;
  disabled?: boolean;
}

/**
 * A group of tiles of which one is chosen (a radio group): the arrow keys move the choice, and
 * pointing at a tile pulls up its card to the right, over the board.
 */
function Choices<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<Choice<T>>;
  onChange: (v: T) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const open = options.filter((o) => !o.disabled);
    const i = open.findIndex((o) => o.value === value);
    const next = open[(i + step + open.length) % open.length];
    if (!next) return;
    onChange(next.value);
    requestAnimationFrame(() =>
      ref.current?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')?.focus(),
    );
  };
  return (
    <div ref={ref} className="gm-choices" role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o) => (
        <PullCard
          key={o.value}
          edge="left"
          title={o.name}
          tab={o.tile}
          selected={o.value === value}
          disabled={o.disabled}
          onTab={() => onChange(o.value)}
        >
          <p className="small m-0">{o.says}</p>
        </PullCard>
      ))}
    </div>
  );
}

/** A glyph on a tile (an arrow, a rule's sign). */
const Glyph = ({ children }: { children: string }) => (
  <span className="gm-glyph" aria-hidden="true">
    {children}
  </span>
);

/**
 * The action pool, at the left of the board: what the player can do with a click on the board.
 * From the top: plan (a use of their own power) or propose (a use of the power their layer fits),
 * then that power's options, then the proposals lying on the table. Each is a tile; its card says
 * what it does. docs/UI-RULES.md § 20.3.
 */
export function Pool({
  view,
  tool,
  power,
  canPlan,
  canPropose,
  busy,
  onTool,
  onAdopt,
  onHighlight,
}: {
  view: PlayerView;
  tool: Tool;
  /** The power the tool uses (null: the player has none, or it is between rounds). */
  power: PLabel | null;
  canPlan: boolean;
  canPropose: boolean;
  busy: boolean;
  onTool: (t: Tool) => void;
  onAdopt: (p: ProposalMark) => void;
  onHighlight: (cells: string[] | null) => void;
}) {
  const skin = view.skin;
  const me = view.me;
  const fits = me.proposesFor;
  const set = <K extends keyof Tool>(k: K, v: Tool[K]) => onTool({ ...tool, [k]: v });
  const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
  const kindOf = POWER_OF[power ?? "Pa"];

  return (
    <aside className="gm-pool" aria-label="Your moves">
      {me.power && (
        <Choices<ActionKind>
          label="Plan or propose"
          value={tool.kind}
          onChange={(k) => set("kind", k)}
          options={[
            {
              value: "decide",
              tile: <RoleBadge power={me.power} skin={skin} />,
              name: `Plan · ${powerAction(skin, me.power)}`,
              says: "Place a use of your own power on the board (D). Only you see your plan until the round ends.",
              disabled: !canPlan && !canPropose,
            },
            ...(fits
              ? [
                  {
                    value: "propose" as const,
                    tile: <RoleBadge power={fits.power} skin={skin} outline />,
                    name:
                      fits.power === me.power ? "Propose" : `Propose for the ${powerName(skin, fits.power)}`,
                    says: `Show everyone a use of the ${powerName(skin, fits.power)}'s power (P): your knowledge fits it. A proposal changes nothing.`,
                    disabled: !canPropose,
                  },
                ]
              : []),
          ]}
        />
      )}
      {power && kindOf === "rule" && (
        <Choices
          label="Rule"
          value={tool.rule}
          onChange={(r) => set("rule", r)}
          options={(["drain", "hold", "letin"] as const).map((r) => ({
            value: r,
            tile: <Glyph>{RULE_GLYPH[r]}</Glyph>,
            name: ruleName(skin, r),
            says: `${sign(LET_IN.rule[r])} for every cell of the province, every round, until changed${r === "drain" ? " (not bought cells)" : ""}.`,
          }))}
        />
      )}
      {power && kindOf === "campaign" && (
        <>
          <Choices
            label="Along"
            value={tool.axis}
            onChange={(a) => set("axis", a)}
            options={[
              {
                value: "row",
                tile: <Glyph>↔</Glyph>,
                name: "Row",
                says: "The campaign reaches every farm in the row of the cell you click.",
              },
              {
                value: "col",
                tile: <Glyph>↕</Glyph>,
                name: "Column",
                says: "The campaign reaches every farm in the column of the cell you click.",
              },
            ]}
          />
          <Choices
            label="Advice"
            value={tool.advice}
            onChange={(a) => set("advice", a)}
            options={(["irrigate", "drain"] as const).map((a) => ({
              value: a,
              tile: <Glyph>{a === "irrigate" ? "▲" : "▼"}</Glyph>,
              name: adviceName(skin, a),
              says: `Farms that follow move ${LET_IN.campaign[a] > 0 ? "up" : "down"} one level.`,
            }))}
          />
        </>
      )}
      {power && kindOf === "parcel" && (
        <Choices
          label="Parcel"
          value={tool.parcel}
          onChange={(p) => set("parcel", p)}
          options={[
            {
              value: "across",
              tile: <Glyph>↔</Glyph>,
              name: "Across",
              says: "The cell you click and the one right of it.",
            },
            {
              value: "down",
              tile: <Glyph>↕</Glyph>,
              name: "Down",
              says: "The cell you click and the one below it.",
            },
          ]}
        />
      )}
      <span className="spacer" />
      <Proposals view={view} canPlan={canPlan} busy={busy} onAdopt={onAdopt} onHighlight={onHighlight} />
    </aside>
  );
}

/**
 * The proposals on the table, as one tile with their count: its card lists the ones for the player
 * (with Plan this), the others' (by player) and the player's own. Pointing at one points out its cells.
 */
function Proposals({
  view,
  canPlan,
  busy,
  onAdopt,
  onHighlight,
}: {
  view: PlayerView;
  canPlan: boolean;
  busy: boolean;
  onAdopt: (p: ProposalMark) => void;
  onHighlight: (cells: string[] | null) => void;
}) {
  const all = view.proposals;
  const forMe = all.filter((p) => p.forMe);
  const mine = all.filter((p) => p.mine && !p.forMe);
  const others = all.filter((p) => !p.mine && !p.forMe);
  const full = !view.me.plan.includes(null);
  return (
    <PullCard
      edge="left"
      title={`Proposals on the table · ${all.length}`}
      tabLabel={`Proposals on the table: ${all.length}${forMe.length ? `, ${forMe.length} for you` : ""}`}
      alert={forMe.length > 0}
      className="gm-proposals"
      tab={
        <span className="gm-count">
          <Icon name="propose" size={20} />
          <span>{all.length}</span>
        </span>
      }
    >
      {all.length === 0 && (
        <p className="small muted m-0">
          No proposals yet. A proposal shows everyone a use; it changes nothing on the board.
        </p>
      )}
      <div className="col gap-3">
        {forMe.length > 0 && (
          <div className="col gap-1">
            <span className="label">For you</span>
            {forMe.map((p) => (
              <ProposalLine
                key={p.seq}
                view={view}
                p={p}
                showFrom
                onHighlight={onHighlight}
                action={
                  canPlan ? (
                    <Button
                      size="sm"
                      disabled={busy || full}
                      onClick={() => onAdopt(p)}
                      tip={
                        full ? "Both uses are planned: clear one first" : "Plan this as your next empty use"
                      }
                    >
                      Plan this
                    </Button>
                  ) : null
                }
              />
            ))}
          </div>
        )}
        {others.length > 0 && (
          <div className="col gap-1">
            <span className="label">By the others</span>
            {others.map((p) => (
              <ProposalLine key={p.seq} view={view} p={p} showFrom onHighlight={onHighlight} />
            ))}
          </div>
        )}
        {mine.length > 0 && (
          <div className="col gap-1">
            <span className="label">Yours</span>
            {mine.map((p) => (
              <ProposalLine key={p.seq} view={view} p={p} onHighlight={onHighlight} />
            ))}
          </div>
        )}
      </div>
    </PullCard>
  );
}
