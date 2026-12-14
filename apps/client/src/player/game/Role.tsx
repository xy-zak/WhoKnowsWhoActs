import { LET_IN, type PLabel, type PlayerView, roleOf, WEATHER_ROUNDS_TEXT } from "@wkwa/shared";
import { type CSSProperties, type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { powerName, skinOr } from "../../map/names";
import { DIR_LOOK, OPTION_LOOK, PowerChip, ROLE_LINES } from "../../map/roleLook";
import { kColour } from "../../ui";
import { RoleBadge } from "./parts";
import { RulesPopup } from "./Rules";
import { optionProblem, partOf, type RoleMode, rolesOf, type Tool } from "./tool";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** One action of the role: its piece, its name and what it does, in one line; chosen when it has options. */
interface Action {
  value: string | null;
  power: PLabel;
  dir: ReturnType<(typeof DIR_LOOK)["Pa"]>;
  name: string;
  says: string;
  /** Why it cannot be used now (a Shelter outside a weather round). */
  why?: string | null;
}

/**
 * The actions of a role as rows. With options (the water board's rules) they are a radio group: the
 * arrow keys move the choice, and a click on the board uses the chosen one. Without, one row says
 * what a click does.
 */
function Actions({
  actions,
  chosen,
  live,
  onChoose,
}: {
  actions: readonly Action[];
  chosen: string | null;
  /** The choice can be made now (the role of this part, in a round). */
  live: boolean;
  onChoose: (value: string) => void;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const choosable = live && actions.length > 1;
  const onKey = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const open = actions.filter((a) => !a.why && a.value !== null);
    const i = open.findIndex((a) => a.value === chosen);
    const next = open[(i + step + open.length) % open.length];
    if (!next?.value) return;
    onChoose(next.value);
    requestAnimationFrame(() =>
      ref.current?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')?.focus(),
    );
  };
  return (
    <ul
      ref={ref}
      className="gm-actions"
      role={choosable ? "radiogroup" : undefined}
      aria-label={choosable ? "Choose an action" : undefined}
      onKeyDown={choosable ? onKey : undefined}
    >
      {actions.map((a) => {
        const on = choosable && a.value === chosen;
        const body = (
          <>
            <PowerChip p={a.power} dir={a.dir} />
            <span className="gm-action-says">
              <strong>{a.name}</strong> {a.why ? <span className="t-danger">{a.why}</span> : a.says}
            </span>
          </>
        );
        return (
          <li key={a.value ?? a.name}>
            {choosable && a.value !== null ? (
              // biome-ignore lint/a11y/useSemanticElements: a row with the piece and its line, chosen like a radio (arrow keys move the choice)
              <button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={a.name}
                tabIndex={on ? 0 : -1}
                disabled={!!a.why}
                className={`gm-action${on ? " on" : ""}`}
                data-tip={a.why ?? undefined}
                onClick={() => a.value !== null && onChoose(a.value)}
              >
                {body}
              </button>
            ) : (
              <span className="gm-action static">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The left side of the board: the role a click plays as, shown in full, never behind a button. In a
 * separated round the player meets two roles in turn, A (advise: the role their knowledge fits; they
 * propose its use, its points go to that role) and B (act: their own role, their own points). Both are
 * listed with their letter; the one of the part now is open (hollow edge while advising, solid while
 * acting, as the board's frame: AR-114), the other folded to its head (✓ once Part A is done), so the
 * switch is seen happening in place, and the B card comes in anew when Part B starts (AR-115). Each
 * role is named by what the player does (AR-113); nothing here is said anywhere else. An open role says, top to bottom: its name and badge, how it
 * scores, its actions (the water board's are chosen here). Below the roles, in a round with
 * proposals, the proposals (Feed). docs/UI-RULES.md § 20.3.
 */
export function RolePanel({
  view,
  tool,
  power,
  onTool,
  proposals,
  moves = 0,
}: {
  view: PlayerView;
  tool: Tool;
  /** The power a click uses now (null: none, or between rounds). */
  power: PLabel | null;
  onTool: (t: Tool) => void;
  proposals?: ReactNode;
  /** The moves to Part B so far (usePartMoves): the B card comes in anew on each. */
  moves?: number;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const roles = rolesOf(view);
  const separated = roles.length > 1;
  const now: RoleMode = partOf(view) === "propose" ? "propose" : "act";
  const [rules, setRules] = useState<{ mode: RoleMode; power: PLabel } | null>(null);
  const shelterRounds = `weather comes only in setup rounds ${WEATHER_ROUNDS_TEXT.forecast}`;

  const actionsOf = (p: PLabel): Action[] => {
    const role = roleOf(p);
    const lines = ROLE_LINES[p];
    if (!role.options.length)
      return [
        {
          value: null,
          power: p,
          dir: DIR_LOOK[p](null, LET_IN),
          name: cap(
            role.power === "well"
              ? sk.terms.well
              : role.power === "protect"
                ? sk.terms.protect
                : sk.terms.intensive,
          ),
          says: lines.action?.(skin, LET_IN) ?? "",
        },
      ];
    return role.options.flatMap((o) => {
      const look = OPTION_LOOK[o.key];
      if (!look) return [];
      return o.values.map((v) => {
        const t = look.tile(v, sk, LET_IN);
        const why = p === power ? optionProblem(view, p, o.key, v, tool) : null;
        return {
          value: v,
          power: p,
          dir: t.dir,
          name: t.name,
          says: t.short,
          why: why ? `${why}: ${v === "shelter" ? shelterRounds : ""}`.replace(/: $/, "") : null,
        };
      });
    });
  };

  return (
    <aside className="gm-pool gm-role" aria-label="Your role" data-tour="role">
      {rules && (
        <RulesPopup view={view} power={rules.power} mode={rules.mode} onClose={() => setRules(null)} />
      )}
      {roles.map((r) => {
        const on = r.mode === now;
        const name = powerName(skin, r.power);
        const role = roleOf(r.power);
        const optionKey = role.options[0]?.key ?? null;
        const fresh = on && r.mode === "act" && moves > 0;
        return (
          <section
            key={`${r.mode}-${r.mode === "act" ? moves : 0}`}
            className={`gm-role-card ${r.mode}${on ? " on" : " off"}${fresh ? " fresh" : ""}`}
            style={{ "--k": kColour(r.power) } as CSSProperties}
            aria-current={on ? "step" : undefined}
            data-testid={`role-${r.mode}`}
          >
            <header className="gm-role-head">
              {separated && <span className="gm-role-step">{r.mode === "propose" ? "A" : "B"}</span>}
              <RoleBadge power={r.power} skin={skin} size={on ? "lg" : "sm"} outline={r.mode === "propose"} />
              <span className="gm-role-title">
                <span className="gm-role-cap">{r.mode === "propose" ? "You advise the" : "You are the"}</span>
                <span className="gm-role-name">{name}</span>
              </span>
              {!on && r.mode === "propose" && (
                <span className="gm-role-done" role="img" aria-label="Part A done" data-tip="Part A done">
                  ✓
                </span>
              )}
            </header>
            {on && (
              <>
                <div className="gm-role-part">
                  <h3 className="label m-0">{r.mode === "propose" ? "It scores" : "You score"}</h3>
                  <p className="m-0">{ROLE_LINES[r.power].score(skin, LET_IN)}</p>
                </div>
                <div className="gm-role-part">
                  <h3 className="label m-0">{r.mode === "propose" ? "Its actions" : "Your actions"}</h3>
                  <Actions
                    actions={actionsOf(r.power)}
                    chosen={optionKey ? (tool.options[optionKey] ?? null) : null}
                    live={r.power === power}
                    onChoose={(v) =>
                      optionKey && onTool({ ...tool, options: { ...tool.options, [optionKey]: v } })
                    }
                  />
                </div>
                <button
                  type="button"
                  className="gm-role-more"
                  onClick={() => setRules(r)}
                  data-tip={`Every rule of the ${name}, and where you see what you know on the board`}
                >
                  All rules
                </button>
              </>
            )}
          </section>
        );
      })}
      {proposals}
    </aside>
  );
}
