import {
  getPolicy,
  listPolicies,
  MAX_SEATS,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  normaliseTags,
  type OnboardingStep as OnboardingStepId,
  onboardingStepsFor,
  type PlayerMode,
  type ScenarioInfo,
  type SessionConfig,
  type SimulationConfig,
  type Skin,
} from "@wkwa/shared";
import { type ReactNode, useEffect, useState } from "react";
import { Callout, Check, Chip, ErrorText, Field, Icon, type IconName, Segmented, useConfirm } from "../../ui";
import type { FacilitatorConnection } from "../connection";
import { PACES, paceId, policyLabel } from "../simulation";
import type { Draft } from "./draft";

/*
 * The configuration steps (01–05). Only what a facilitator chooses per group is offered here; game
 * length and round structure (rounds, practice, time limit, quotas, round advance), the rule set,
 * the separated pairing and what players see follow config/session.default.json: change them there.
 */

type Upd = (patch: Partial<Draft>) => void;
const setCfg = (d: Draft, upd: Upd, patch: Partial<SessionConfig>) =>
  upd({ config: { ...d.config, ...patch } });

/** A choice set like tabs, with at most one line of explanation under it. */
function Choice<T extends string>({
  legend,
  hint,
  ...seg
}: {
  legend: string;
  hint?: ReactNode;
  options: ReadonlyArray<{ value: T; label: ReactNode; tip?: string; disabled?: boolean }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="col gap-1">
      <Segmented legend={legend} {...seg} />
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/**
 * A checkbox or field label: its icon (a glyph where the design has one, docs/UI-RULES.md § 6) and
 * words; any details go in the words' tooltip.
 */
function IconLabel({ icon, text, tip }: { icon: IconName; text: string; tip?: string }) {
  return (
    <>
      <Icon name={icon} />{" "}
      {tip ? (
        <span data-tip={tip} aria-description={tip}>
          {text}
        </span>
      ) : (
        text
      )}
    </>
  );
}

/* ─── 01 GAME ─── */

/** "Map 1", "Map 2" …: the scenarios in the order the server lists them. */
export const mapName = (scenarios: ScenarioInfo[], id: string): string | null => {
  const i = scenarios.findIndex((s) => s.id === id);
  return i < 0 ? null : `Map ${i + 1}`;
};

export function GameStep({
  conn,
  d,
  upd,
  scenarios,
}: {
  conn: FacilitatorConnection;
  d: Draft;
  upd: Upd;
  scenarios: ScenarioInfo[];
}) {
  const [skins, setSkins] = useState<Skin[]>([]);
  useEffect(() => {
    conn.api<Skin[]>("/api/skins").then(setSkins, () => setSkins([]));
  }, [conn]);
  const g = d.config.game;
  const setGame = (patch: Partial<SessionConfig["game"]>) => setCfg(d, upd, { game: { ...g, ...patch } });
  const chosen = scenarios.find((s) => s.id === d.scenarioId);

  return (
    <div className="col gap-3">
      {scenarios.length === 0 ? (
        <span className="faint">Loading maps…</span>
      ) : (
        <Choice
          legend="Map"
          hint={chosen?.error ? <ErrorText text={chosen.error} /> : chosen?.title}
          value={d.scenarioId}
          onChange={(id) => upd({ scenarioId: id })}
          options={scenarios.map((s, i) => ({
            value: s.id,
            label: `Map ${i + 1}`,
            tip: `${s.title} · scenarios/${s.id}/ v${s.version}`,
            disabled: Boolean(s.error),
          }))}
        />
      )}
      <Choice
        legend="Board order"
        hint="Setup 1 is played on the first board."
        value={g.boardOrder}
        onChange={(boardOrder) => setGame({ boardOrder })}
        options={[
          { value: "a-b", label: "A then B" },
          { value: "b-a", label: "B then A" },
        ]}
      />
      <Choice
        legend="Condition order"
        hint="Balance the two orders across groups."
        value={g.order}
        onChange={(order) => setGame({ order })}
        options={[
          { value: "aligned-first", label: "Aligned first", tip: "Setup 1 aligned, Setup 2 separated" },
          { value: "separated-first", label: "Separated first", tip: "Setup 1 separated, Setup 2 aligned" },
        ]}
      />
      <Choice
        legend="Skin"
        hint="The names players see."
        value={g.skin}
        onChange={(skin) => setGame({ skin })}
        options={
          skins.length
            ? skins.map((x) => ({ value: x.id, label: x.name, tip: x.description }))
            : [{ value: g.skin, label: g.skin }]
        }
      />
    </div>
  );
}

/* ─── 02 PLAYERS ─── */

const PLAYER_MODES: Array<{ value: PlayerMode; title: string; tip: string }> = [
  {
    value: "real",
    title: "Real participants",
    tip: "People at the player PCs: consent, codes, client binding, key sheet. Participant database.",
  },
  {
    value: "simulated",
    title: "Simulated players",
    tip: "An agent plays every seat: no consent, codes, clients or key sheet. Simulation database.",
  },
];

/** Policy, pace and seed of the agents (only when players are simulated). */
function AgentSettings({ d, upd }: { d: Draft; upd: Upd }) {
  const sim = d.config.simulation;
  const set = (patch: Partial<SimulationConfig>) => setCfg(d, upd, { simulation: { ...sim, ...patch } });
  const main = getPolicy(sim.policy);
  return (
    <div className="col gap-3">
      <Field label={<IconLabel icon="agent" text="Agent policy" tip={main?.description} />}>
        <select value={sim.policy} onChange={(e) => set({ policy: e.target.value })}>
          {listPolicies().map((p) => (
            <option key={p.id} value={p.id}>
              {policyLabel(p.id)}
            </option>
          ))}
        </select>
      </Field>
      <Choice
        legend="Pace"
        hint="Pause before each agent's turn."
        value={paceId(sim)}
        onChange={(id) => {
          const p = PACES.find((x) => x.id === id);
          if (p) set({ minDelayMs: p.min, maxDelayMs: p.max });
        }}
        options={PACES.map((p) => {
          const [label = p.label, tip] = p.label.split(" · ");
          return { value: p.id, label, tip };
        })}
      />
      <Field label="Seed" hint="Same seed and settings at 0 s: the same run. Empty: random.">
        <input
          type="text"
          maxLength={40}
          value={sim.seed ?? ""}
          onChange={(e) => set({ seed: e.target.value.trim() || null })}
          placeholder="random"
        />
      </Field>
    </div>
  );
}

/** Real participants or simulated agents, and the number of seats. */
export function PlayersStep({ d, upd }: { d: Draft; upd: Upd }) {
  const c = d.config;
  return (
    <div className="col gap-3">
      <Choice
        legend="Who plays"
        hint="Simulated: an agent plays every seat, stored apart."
        value={c.players}
        onChange={(players) => setCfg(d, upd, { players })}
        options={PLAYER_MODES.map((m) => ({ value: m.value, label: m.title, tip: m.tip }))}
      />
      <Choice
        legend="Seats"
        hint="4 for a real session; fewer for a pilot."
        value={String(c.seatCount)}
        onChange={(n) => setCfg(d, upd, { seatCount: Number(n) })}
        options={Array.from({ length: MAX_SEATS }, (_, i) => ({
          value: String(i + 1),
          label: String(i + 1),
        }))}
      />
      {c.players === "simulated" && <AgentSettings d={d} upd={upd} />}
    </div>
  );
}

/* ─── 03 ONBOARDING ─── */

export function OnboardingStep({
  d,
  upd,
  httpsEnabled,
}: {
  d: Draft;
  upd: Upd;
  /** The server serves HTTPS (GET /api/server-info `tls.enabled`); null while unknown. */
  httpsEnabled: boolean | null;
}) {
  const confirm = useConfirm();
  const o = d.config.onboarding;
  const audio = d.config.audio;
  if (d.config.players === "simulated") {
    return <Callout icon="agent">Agents skip onboarding.</Callout>;
  }
  const set = (patch: Partial<SessionConfig["onboarding"]>) =>
    setCfg(d, upd, { onboarding: { ...o, ...patch } });
  return (
    <div className="col">
      <Check
        label={
          <IconLabel
            icon="consent"
            text="Consent screen"
            tip="config/consent.md; nothing is recorded before consent"
          />
        }
        checked={o.consent}
        onChange={async (v) => {
          if (v) return set({ consent: true });
          const ok = await confirm({
            title: "Disable consent?",
            message:
              "Only for tests without real participants: data is then collected without a consent record.",
            confirmLabel: "Disable consent",
            danger: true,
          });
          // nobody is recorded without consent: audio goes off with it
          if (ok)
            setCfg(d, upd, {
              onboarding: { ...o, consent: false },
              audio: { ...audio, enabled: false },
            });
        }}
      />
      <div style={{ paddingLeft: "var(--s4)" }} className="col">
        <Check
          label={
            <IconLabel
              icon="microphone"
              text="Record audio"
              tip="Each microphone from the mic check to the end of the game; adds the audio consent item, the mic check and the calibration. Players cannot mute; you can pause recording."
            />
          }
          disabled={!o.consent}
          hint={!o.consent ? "Needs the consent screen." : undefined}
          checked={o.consent && audio.enabled}
          onChange={(v) => setCfg(d, upd, { audio: { ...audio, enabled: v } })}
        />
        {o.consent && audio.enabled && httpsEnabled === false && (
          <Callout tone="warn" icon="microphoneWarning">
            Plain HTTP: browsers will block the microphone. Restart with{" "}
            <span className="mono">WKWA_TLS=auto</span>.
          </Callout>
        )}
      </div>
      <Check
        label={<IconLabel icon="demographics" text="Demographics questionnaire" />}
        checked={o.demographics}
        onChange={(v) => set({ demographics: v })}
      />
      <Check
        label={<IconLabel icon="onboarding" text="Briefing" tip="config/briefing.md" />}
        checked={o.briefing}
        onChange={(v) => set({ briefing: v })}
      />
      {!o.consent && (
        <Callout tone="danger" icon="warning">
          Consent is off: not for real participants.
        </Callout>
      )}
    </div>
  );
}

/* ─── 04 TAGS & NOTES ─── */

export function TagsStep({ d, upd }: { d: Draft; upd: Upd }) {
  const tags = normaliseTags(d.tagsText);
  const rawCount = d.tagsText.split(",").filter((t) => t.trim()).length;
  const tooLong = d.tagsText.split(",").some((t) => t.trim().length > MAX_TAG_LENGTH);
  return (
    <div className="col">
      <Field label="Tags" hint="Comma-separated; used to filter sessions.">
        <input
          type="text"
          value={d.tagsText}
          onChange={(e) => upd({ tagsText: e.target.value })}
          placeholder="pilot, group 2"
        />
      </Field>
      {tags.length > 0 && (
        <div className="row">
          {tags.map((t) => (
            <Chip key={t}>
              <Icon name="tag" />
              {t}
            </Chip>
          ))}
        </div>
      )}
      {(rawCount > MAX_TAGS || tooLong || rawCount !== tags.length) && (
        <Callout tone="warn" icon="warning">
          {rawCount > MAX_TAGS && `Only the first ${MAX_TAGS} tags are kept. `}
          {tooLong && `Tags are shortened to ${MAX_TAG_LENGTH} characters. `}
          {rawCount !== tags.length && rawCount <= MAX_TAGS && "Duplicates (ignoring case) are merged."}
        </Callout>
      )}
      <Field label="Notes" hint="Never type participants' names.">
        <textarea
          rows={3}
          maxLength={1000}
          value={d.notes}
          onChange={(e) => upd({ notes: e.target.value })}
        />
      </Field>
    </div>
  );
}

/* ─── 05 CREATE ─── */

/** The facilitator's names of the onboarding steps (the players' own are STEP_LABEL, e.g. "About you"). */
const FACILITATOR_STEP_LABEL: Record<OnboardingStepId, string> = {
  consent: "consent",
  mic_check: "mic check",
  demographics: "demographics",
  briefing: "briefing",
};

/**
 * `consent → mic check → demographics → briefing`: the onboarding steps of a config ("" for none),
 * with `labels` replacing some of the names.
 */
export function onboardingStepsText(
  c: Parameters<typeof onboardingStepsFor>[0],
  labels: Partial<Record<OnboardingStepId, string>> = {},
): string {
  return onboardingStepsFor(c)
    .map((s) => labels[s] ?? FACILITATOR_STEP_LABEL[s])
    .join(" → ");
}

/** The last configuration step: creating the session locks the steps before it. */
export function CreateStep({ lastStep, error }: { lastStep: string; error: string | null }) {
  return error ? (
    <Callout tone="danger" icon="error">
      {error}
    </Callout>
  ) : (
    <Callout icon="lock">Creating the session locks steps 01–{lastStep}.</Callout>
  );
}
