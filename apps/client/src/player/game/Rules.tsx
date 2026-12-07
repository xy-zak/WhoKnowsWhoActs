import { LET_IN, type PLabel, type PlayerView, roleOf } from "@wkwa/shared";
import type { ReactNode } from "react";
import { layerName, pct, powerAction, powerName, skinOr } from "../../map/names";
import {
  LAYER_LOOK,
  OPTION_LOOK,
  PointSquare,
  PowerChip,
  RULES_LOOK,
  SCORE_LOOK,
  TileSample,
} from "../../map/roleLook";
import { Icon, kColour, Popup } from "../../ui";
import { LayerHolderPair, RoleBadge } from "./parts";
import { hasProposePart, numbersOf, type RoleMode } from "./tool";
import { ValueChip } from "./Value";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** How each power's knowledge looks on a tile, as a small sample (in that knowledge's colour). */
export const SAMPLE: Record<PLabel, (colour: string) => ReactNode> = {
  Pa: (colour) => <TileSample level={3} target={{ min: 4, max: 4 }} colour={colour} />,
  Pb: (colour) => <TileSample level={3} squares={LET_IN.well.yieldAtSite} colour={colour} />,
  Pc: (colour) => (
    <TileSample level={4} land="nature" target={LET_IN.good.nature} squares={2} colour={colour} />
  ),
  Pd: (colour) => <TileSample level={2} land="farm" target={LET_IN.good.farm} squares={3} colour={colour} />,
};

/** One line of the card: a picture in the board's own look at the left, the words at the right. */
function Row({ pic, children }: { pic: ReactNode; children: ReactNode }) {
  return (
    <li className="gm-rule">
      <span className="gm-rule-pic">{pic}</span>
      <span className="gm-rule-says">{children}</span>
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gm-rules-part">
      <h3 className="label">{title}</h3>
      <ul className="gm-rule-list">{children}</ul>
    </section>
  );
}

/**
 * One role's rules and what scores it points, in one card (a popup): the role's own, so each of the
 * four looks different. What one use does, what limits it, each way it scores (the board's pieces,
 * then the words), and where the player sees it all on the board: the knowledge it needs (and who
 * has it), the score preview, the good levels or the ideal, the score. The opening line says how the
 * player meets the role: as their own power (Part B, or an aligned round) or as the power they
 * propose for (Part A). docs/UI-RULES.md § 20.4.
 */
export function RulesPopup({
  view,
  power,
  mode,
  onClose,
}: {
  view: PlayerView;
  power: PLabel;
  mode: RoleMode;
  onClose: () => void;
}) {
  const skin = view.skin;
  const sk = skinOr(skin);
  const n = numbersOf(view);
  const role = roleOf(power);
  const name = powerName(skin, power);
  const k = role.layer.k;
  const know = layerName(skin, k);
  const knows = view.me.layer === k;
  const rules = RULES_LOOK[power](skin, n);
  const score = SCORE_LOOK[power];
  const forSeat = view.me.proposesFor?.seat;
  const who = forSeat ? `seat ${forSeat}` : `the ${name}`;
  const holder = mode === "act" ? view.me.layerHolder?.seat : null;
  const layerLook = LAYER_LOOK[role.layer.id] as { says: (s: typeof skin, nn: typeof n) => string };

  const opening =
    mode === "propose"
      ? `In Part A you propose a use of this role to ${who}, who needs what you know. It changes nothing until ${who} plans it in Part B. A proposal is always a use, never a pass; a new click replaces it. Its points go to ${who}, not to you.`
      : hasProposePart(view)
        ? "This is your role. In Part B you plan its use and lock it in; its points are yours."
        : "This is your role. Each round you plan its use and lock it in; its points are yours.";

  return (
    <Popup title={`${name}: rules and points`} onClose={onClose} done width={620}>
      <div className="gm-rules" data-testid={`rules-${power}`} data-mode={mode}>
        <header className="gm-you">
          <RoleBadge power={power} skin={skin} size="lg" outline={mode === "propose"} />
          <span className="col gap-0">
            <span className="gm-you-name">{name}</span>
            <span className="muted small">{powerAction(skin, power)}</span>
          </span>
          <span className={`gm-mode ${mode}`}>
            {mode === "propose" ? "You propose for it" : "You act as it"}
          </span>
        </header>
        <p className="small m-0">{opening}</p>

        <Section title="One use">
          {rules.move ? (
            <Row pic={<PowerChip p={power} skin={skin} />}>{rules.move}</Row>
          ) : (
            role.options.flatMap((o) =>
              o.values.map((v) => {
                const t = OPTION_LOOK[o.key]?.tile(v, sk, n);
                return t ? (
                  <Row key={v} pic={<PowerChip p={power} skin={skin} mark={t} />}>
                    <strong>{t.name}</strong>: {t.says}
                  </Row>
                ) : null;
              }),
            )
          )}
        </Section>

        <Section title="Rules">
          {rules.limits.map((l) => (
            <Row key={l} pic={<span aria-hidden="true">·</span>}>
              {l}
            </Row>
          ))}
        </Section>

        <Section title="What scores points">
          {score.examples.map((ex) => (
            <Row
              key={ex.pts}
              pic={
                <span className="gm-sum-eq">
                  {ex.earns(skin)}
                  <span aria-hidden="true">→</span>
                  <span className="gm-sum-pts">{ex.pts}</span>
                </span>
              }
            >
              {cap(ex.says(skin, n))}
            </Row>
          ))}
          <Row pic={<span aria-hidden="true">·</span>}>
            Counted when the round ends, after every use and the drying of untended provinces, and only on
            what this role's own use reached. Anything else scores 0.
          </Row>
        </Section>

        <Section title="Where you see it">
          <Row pic={SAMPLE[power](kColour(k))}>
            <strong>{know}</strong>: {layerLook.says(skin, n)}.{" "}
            {knows ? (
              <span className="t-live">
                {mode === "propose" ? "You know it: that is why you propose for this role." : "You know it."}
              </span>
            ) : holder ? (
              <>
                You do not see it. Seat {holder} does and proposes for you in Part A: ask them{" "}
                <LayerHolderPair view={view} seat={holder} withSeat={false} />
              </>
            ) : (
              "You do not see it: ask the others."
            )}
          </Row>
          <Row
            pic={
              knows ? (
                <ValueChip
                  value={{ points: 6, tip: "What a use scores, for example +6", colour: kColour(power) }}
                  preview
                />
              ) : (
                <span className="faint">
                  <PointSquare colour="var(--panel)" /> ?
                </span>
              )
            }
          >
            {knows
              ? `Point at the board: the squares on each tile show what the use would earn there, and the total shows beside the hint${mode === "propose" ? " and on each proposal for this role" : " and on each use you plan"}. Only you see them.`
              : `No squares and no score preview for this role: without ${know.toLowerCase()} your screen cannot count its points.`}
          </Row>
          {mode === "act" && (
            <Row pic={<TileSample level={2} end={3} />}>
              ▶ beside a tile's gauge: the level your use leaves it at, after the drying of untended provinces
              (red: it dies). The other players' uses can still change it.
            </Row>
          )}
          {mode === "act" && view.me.score && (
            <Row
              pic={
                <span className="gm-rule-tab gm-count">
                  <PointSquare colour={kColour(power)} />
                  {pct(view.me.score.total)}
                </span>
              }
            >
              Your score, in your hand: this role's points in this part of the game. Only you see it until the
              part ends.
            </Row>
          )}
        </Section>
      </div>
    </Popup>
  );
}
