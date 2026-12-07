import { LET_IN, type PLabel, type PlayerView, roleOf, WEATHER_ROUNDS_TEXT } from "@wkwa/shared";
import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { skinOr } from "../../map/names";
import { type Mark, OPTION_LOOK } from "../../map/roleLook";
import { Icon } from "../../ui";
import { PullCard } from "./Card";
import { optionProblem, type Tool } from "./tool";

/** One choice of a group in the pool: a tile, and the card that says what it does. */
interface Choice<T extends string> {
  value: T;
  /** What the tile shows: a role badge or a glyph. */
  tile: ReactNode;
  /** Its name (the card's title and the tile's accessible name). */
  name: string;
  /** What it does, on its card (when disabled: why not, now). */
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
          tip={o.disabled ? o.says : undefined}
          onTab={() => onChange(o.value)}
        >
          <p className="small m-0">{o.says}</p>
        </PullCard>
      ))}
    </div>
  );
}

/** An option's mark on a tile: its line icon on a themed skin, else its glyph (a rule's sign). */
function OptionMark({ mark, themed }: { mark: Mark; themed: boolean }) {
  return (
    <span className="gm-glyph" aria-hidden="true">
      {mark.icon && themed ? <Icon name={mark.icon} size={20} /> : mark.glyph}
    </span>
  );
}

/**
 * The action pool, at the left of the board: the options of the power a click uses (its role's,
 * packages/shared/src/game/roles/; their tiles: roleLook.tsx). The part of the round decides that
 * power, so there is nothing to switch: the top bar names it beside the part (TopBar). Each option is a
 * tile; its card says what it does. docs/UI-RULES.md § 20.3.
 */
export function Pool({
  view,
  tool,
  power,
  onTool,
}: {
  view: PlayerView;
  tool: Tool;
  /** The power a click uses (null: the player has none, or it is between rounds). */
  power: PLabel | null;
  onTool: (t: Tool) => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const shelterRounds = `Weather comes only in setup rounds ${WEATHER_ROUNDS_TEXT.forecast} (a cloud on the round counter), so a ${sk.rules.shelter} works only then.`;

  return (
    <aside className="gm-pool" aria-label="Your moves">
      {power &&
        roleOf(power).options.map((o) => {
          const look = OPTION_LOOK[o.key];
          if (!look) return null;
          return (
            <Choices
              key={o.key}
              label={look.label}
              value={tool.options[o.key] ?? o.values[0]!}
              onChange={(v) => onTool({ ...tool, options: { ...tool.options, [o.key]: v } })}
              options={o.values.map((v) => {
                const t = look.tile(v, sk, LET_IN);
                // an option that cannot be used this round (a Shelter without weather) says why instead
                const why = optionProblem(view, power, o.key, v, tool);
                return {
                  value: v,
                  tile: <OptionMark mark={t} themed={sk.mapIcons !== "plain"} />,
                  name: t.name,
                  says: why ? `${why}.${v === "shelter" ? ` ${shelterRounds}` : ""}` : t.says,
                  disabled: why !== null,
                };
              })}
            />
          );
        })}
    </aside>
  );
}
