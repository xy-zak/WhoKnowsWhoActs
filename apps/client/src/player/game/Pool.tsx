import {
  type ActionKind,
  LET_IN,
  type PLabel,
  type PlayerView,
  roleOf,
  WEATHER_ROUNDS_TEXT,
} from "@wkwa/shared";
import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { powerAction, powerName, skinOr } from "../../map/names";
import { type Mark, OPTION_LOOK } from "../../map/roleLook";
import { Icon } from "../../ui";
import { PullCard } from "./Card";
import { RoleBadge } from "./parts";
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
 * The action pool, at the left of the board: what a click on the board does. The part of the round
 * decides it, so there is nothing to switch: at the top the piece in hand, the badge of the power a
 * click uses (in Part A the power the player's knowledge fits, hollow: a proposal; in Part B their own,
 * filled: a use), then that power's options (its role's, packages/shared/src/game/roles/; their tiles:
 * roleLook.tsx). Each is a tile; its card says what it does. docs/UI-RULES.md § 20.3.
 */
export function Pool({
  view,
  kind,
  tool,
  power,
  onTool,
}: {
  view: PlayerView;
  /** What a click does in this part: propose (Part A) or plan (Part B). */
  kind: ActionKind;
  tool: Tool;
  /** The power a click uses (null: the player has none, or it is between rounds). */
  power: PLabel | null;
  onTool: (t: Tool) => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const proposing = kind === "propose";
  const shelterRounds = `Weather comes only in setup rounds ${WEATHER_ROUNDS_TEXT.forecast} (a cloud on the round counter), so a ${sk.rules.shelter} works only then.`;
  const piece = power
    ? proposing
      ? {
          name: `Propose for the ${powerName(skin, power)}`,
          says: `Part A: click the board to propose a use of the ${powerName(skin, power)}'s power; your knowledge fits it. Click again to replace it. A proposal is always a use: you cannot propose a pass. It changes nothing on the board.`,
        }
      : {
          name: `Plan · ${powerAction(skin, power)}`,
          says: "Part B: click the board to plan your use. Only you see it until the round ends; lock in when you are sure.",
        }
    : null;

  return (
    <aside className="gm-pool" aria-label="Your moves">
      {power && piece && (
        <div key={`${kind}-${power}`} className="gm-piece">
          <PullCard
            edge="left"
            title={piece.name}
            tab={<RoleBadge power={power} skin={skin} outline={proposing} />}
            testid="piece"
          >
            <p className="small m-0">{piece.says}</p>
          </PullCard>
        </div>
      )}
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
