import {
  BOARD_KEYS,
  type BoardKey,
  barsOf,
  DISSOCIATED_PAIRINGS,
  GAME_RULES,
  getGameRules,
  getPolicy,
  healthOf,
  K_LABELS,
  type KLabel,
  layerView,
  listPolicies,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  normaliseTags,
  type OnboardingStep as OnboardingStepId,
  onboardingStepsFor,
  type PlayerMode,
  pairingText,
  policyParamRows,
  type RoundSpec,
  roundCountOf,
  type Scenario,
  type ScenarioInfo,
  type SessionConfig,
  type SimulationConfig,
  type Skin,
  seatPolicyId,
  stagePlan,
  startMap,
} from "@wkwa/shared";
import { type TextareaHTMLAttributes, useEffect, useMemo, useState } from "react";
import { HealthBars } from "../../map/HealthBars";
import { MapLegend, MapView } from "../../map/MapView";
import { layerName, stageName } from "../../map/names";
import { useLatest } from "../../net/latest";
import {
  Callout,
  Check,
  Chip,
  ErrorText,
  Field,
  GridTable,
  Icon,
  type IconName,
  LabelTag,
  SeatDot,
  useConfirm,
} from "../../ui";
import type { FacilitatorConnection } from "../connection";
import { PACES, paceId, policyLabel } from "../simulation";
import type { Draft } from "./draft";

type Upd = (patch: Partial<Draft>) => void;
const setCfg = (d: Draft, upd: Upd, patch: Partial<SessionConfig>) =>
  upd({ config: { ...d.config, ...patch } });

/** A collapsed JSON textarea (empty counts as `{}`), flagged when its text does not parse. */
function JsonField({
  label,
  value,
  children,
  ...area
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; value: string }) {
  let ok = true;
  try {
    JSON.parse(value.trim() || "{}");
  } catch {
    ok = false;
  }
  return (
    <details>
      <summary className="small upper">{label}</summary>
      <textarea aria-label={label} style={{ width: "100%", marginTop: 6 }} value={value} {...area} />
      {!ok && <span className="small t-danger">Not valid JSON.</span>}
      {children}
    </details>
  );
}

/* ─── 01 SCENARIO & GAME ─── */

const BOARD_LABEL: Record<BoardKey, string> = { practice: "Practice board", a: "Board A", b: "Board B" };

export function ScenarioStep({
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
  const [preview, setPreview] = useState<Scenario | null>(null);
  const [skins, setSkins] = useState<Skin[]>([]);
  const [boardKey, setBoardKey] = useState<BoardKey>("a");
  const [shown, setShown] = useState<Record<KLabel, boolean>>({ Ka: true, Kb: true, Kc: true, Kd: true });
  const latest = useLatest();
  useEffect(() => {
    if (!d.scenarioId) return;
    const ifLatest = latest();
    conn.api<Scenario>(`/api/scenarios/${d.scenarioId}`).then(
      ifLatest(setPreview),
      ifLatest(() => setPreview(null)),
    );
  }, [conn, d.scenarioId, latest]);
  useEffect(() => {
    conn.api<Skin[]>("/api/skins").then(setSkins, () => setSkins([]));
  }, [conn]);
  const c = d.config;
  const g = c.game;
  const setGame = (patch: Partial<SessionConfig["game"]>) => setCfg(d, upd, { game: { ...g, ...patch } });
  const rules = getGameRules(c.rules);
  const skin = skins.find((x) => x.id === g.skin) ?? null;
  const board = preview?.boards[boardKey] ?? null;
  const layers = useMemo(
    () =>
      board && rules
        ? K_LABELS.filter((k) => shown[k]).map((k) => layerView(board, k, rules.numbers.groundIdeal))
        : [],
    [board, rules, shown],
  );
  const start = board ? startMap(board) : null;
  const bars = start ? barsOf(start) : null;
  const plan = stagePlan(c);

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="col">
        <span className="hint">
          Choose the boards (a scenario holds a practice board and two matched boards, A and B), then how this
          group's session is laid out. Scenarios live in <code>scenarios/&lt;id&gt;/</code>.
        </span>
        <GridTable>
          {scenarios.map((s) => (
            <tr
              key={s.id}
              className={d.scenarioId === s.id ? "selected" : ""}
              onClick={() => !s.error && upd({ scenarioId: s.id })}
              style={{ cursor: s.error ? "not-allowed" : "pointer" }}
            >
              <td style={{ width: 24 }}>
                <input
                  type="radio"
                  name="scenario"
                  aria-label={s.title}
                  checked={d.scenarioId === s.id}
                  disabled={Boolean(s.error)}
                  onChange={() => upd({ scenarioId: s.id })}
                />
              </td>
              <td>
                <strong>{s.title}</strong>
                <div className="small muted">
                  {s.id} v{s.version}
                  {s.board ? ` · ${s.board.cols} × ${s.board.rows} cells` : ""}
                  {s.boards ? ` · ${BOARD_KEYS.map((k) => s.boards![k].id).join(", ")}` : ""}
                </div>
                <ErrorText text={s.error} />
              </td>
            </tr>
          ))}
        </GridTable>
        {preview?.description && <p className="small muted">{preview.description}</p>}
        <div className="grid-2">
          <Field label="Game rules" hint={rules?.summary ?? "Unknown rules"}>
            <select
              aria-label="Game rules"
              value={c.rules}
              disabled={GAME_RULES.length < 2}
              onChange={(e) => setCfg(d, upd, { rules: e.target.value })}
            >
              {GAME_RULES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.id} v{r.version})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Skin" hint={skin?.description ?? "The names players see (config/skins/<id>.json)"}>
            <select aria-label="Skin" value={g.skin} onChange={(e) => setGame({ skin: e.target.value })}>
              {skins.length === 0 && <option value={g.skin}>{g.skin}</option>}
              {skins.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Order of the conditions"
            hint="Balance the two orders across groups (requirement C4)."
          >
            <select
              aria-label="Order of the conditions"
              value={g.order}
              onChange={(e) => setGame({ order: e.target.value as SessionConfig["game"]["order"] })}
            >
              <option value="aligned-first">Setup 1 aligned, Setup 2 separated</option>
              <option value="separated-first">Setup 1 separated, Setup 2 aligned</option>
            </select>
          </Field>
          <Field label="Separated pairing" hint="The same 4-cycle for every group (decision D-10).">
            <select
              aria-label="Separated pairing"
              value={g.separatedPairing}
              onChange={(e) => setGame({ separatedPairing: Number(e.target.value) })}
            >
              {DISSOCIATED_PAIRINGS.map((_, i) => i + 1).map((id) => (
                <option key={`d${id}`} value={id}>
                  D{id} · {pairingText({ mode: "dissociated", id })}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Boards" hint="Which matched board Setup 1 is played on.">
            <select
              aria-label="Board order"
              value={g.boardOrder}
              onChange={(e) => setGame({ boardOrder: e.target.value as SessionConfig["game"]["boardOrder"] })}
            >
              <option value="a-b">Setup 1 on board A, Setup 2 on board B</option>
              <option value="b-a">Setup 1 on board B, Setup 2 on board A</option>
            </select>
          </Field>
          <Field label="Rounds per setup" hint="3 in the design.">
            <input
              type="number"
              min={1}
              max={10}
              aria-label="Rounds per setup"
              value={g.roundsPerCondition}
              onChange={(e) =>
                setGame({ roundsPerCondition: Math.min(10, Math.max(1, Number(e.target.value))) })
              }
            />
          </Field>
        </div>
        <Check
          label="Practice round on the practice board first (aligned, 1 round)"
          checked={g.practice}
          onChange={(v) => setGame({ practice: v })}
        />
        <Callout icon="rounds">
          {plan.map((p) => (
            <div key={p.stage}>
              <strong>{stageName(skin, p.stage)}</strong>: {p.lastRound - p.firstRound + 1} round
              {p.lastRound > p.firstRound ? "s" : ""} on {BOARD_LABEL[p.board]} ·{" "}
              {p.condition === "practice" ? "aligned" : p.condition}
              {p.pairing.mode === "dissociated" ? ` (D${p.pairing.id})` : ""}
            </div>
          ))}
          <div className="muted small">
            {roundCountOf(c)} rounds in all. Players only see the parts' names, never the conditions.
          </div>
        </Callout>
      </div>
      <div className="col">
        {preview && board && start && bars ? (
          <>
            <div className="row">
              <span className="small muted upper">Preview</span>
              <select
                aria-label="Board to preview"
                value={boardKey}
                onChange={(e) => setBoardKey(e.target.value as BoardKey)}
              >
                {BOARD_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {BOARD_LABEL[k]} · {preview.boards[k].id}
                  </option>
                ))}
              </select>
              <span className="spacer" />
              {K_LABELS.map((k) => (
                <Check
                  key={k}
                  label={
                    <>
                      <LabelTag label={k} /> {layerName(skin, k)}
                    </>
                  }
                  checked={shown[k]}
                  onChange={(v) => setShown({ ...shown, [k]: v })}
                />
              ))}
            </div>
            <HealthBars
              skin={skin}
              bars={bars}
              health={healthOf(bars)}
              line={rules?.numbers.collapseLine ?? 50}
            />
            <div style={{ height: "min(560px, 62vh)" }}>
              <MapView
                board={board.size}
                skin={skin}
                cells={start.cells}
                rules={Object.fromEntries(Object.entries(start.rules).map(([p, r]) => [p, r.rule])) as never}
                layers={layers}
              />
            </div>
            <MapLegend skin={skin} layers={layers} />
          </>
        ) : (
          <span className="faint">Select a scenario to preview its boards.</span>
        )}
      </div>
    </div>
  );
}

/* ─── 02 ROUNDS ─── */

function QuotaInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <Field label={label}>
      <span className="row nowrap">
        <input
          type="number"
          min={0}
          aria-label={label}
          style={{ width: 80 }}
          value={value ?? ""}
          disabled={value === null}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        />
        <Check label="unlimited" checked={value === null} onChange={(u) => onChange(u ? null : 5)} />
      </span>
    </Field>
  );
}

export function RoundsStep({ d, upd }: { d: Draft; upd: Upd }) {
  const c = d.config;
  const r = c.defaultRound;
  const setRound = (patch: Partial<RoundSpec>) => setCfg(d, upd, { defaultRound: { ...r, ...patch } });
  return (
    <div className="col">
      <div className="grid-2">
        <Field
          label="Uses per player per round"
          hint="2 in the design; every seat gets the same number (P6)."
        >
          <input
            type="number"
            min={1}
            max={5}
            aria-label="Uses per player per round"
            value={r.quota.decide ?? 2}
            onChange={(e) =>
              setRound({ quota: { ...r.quota, decide: Math.min(5, Math.max(1, Number(e.target.value))) } })
            }
          />
        </Field>
        <QuotaInput
          label="Proposals per player"
          value={r.quota.propose}
          onChange={(v) => setRound({ quota: { ...r.quota, propose: v } })}
        />
        <Field label="A round ends when">
          <select value={r.rule} onChange={(e) => setRound({ rule: e.target.value as RoundSpec["rule"] })}>
            <option value="quota">every player has locked in</option>
            <option value="manual">the facilitator ends it</option>
          </select>
        </Field>
        <Field
          label="Time limit (seconds)"
          hint="Empty = no limit. When it runs out, what each player planned is locked in. Paused time does not count."
        >
          <input
            type="number"
            min={1}
            value={r.timeLimitSec ?? ""}
            onChange={(e) => setRound({ timeLimitSec: e.target.value ? Number(e.target.value) : null })}
          />
        </Field>
        <Field label="Next round starts">
          <span className="row nowrap">
            <select
              value={c.roundAdvance}
              onChange={(e) =>
                setCfg(d, upd, { roundAdvance: e.target.value as SessionConfig["roundAdvance"] })
              }
            >
              <option value="facilitator">when the facilitator starts it</option>
              <option value="auto">automatically after</option>
            </select>
            {c.roundAdvance === "auto" && (
              <>
                <input
                  type="number"
                  min={0}
                  aria-label="Auto-advance delay"
                  style={{ width: 70 }}
                  value={c.autoAdvanceDelaySec}
                  onChange={(e) => setCfg(d, upd, { autoAdvanceDelaySec: Number(e.target.value) })}
                />
                s
              </>
            )}
          </span>
        </Field>
      </div>
      <JsonField
        label="Per-round overrides (JSON)"
        rows={5}
        value={d.overridesText}
        onChange={(e) => upd({ overridesText: e.target.value })}
        placeholder={
          '{ "1": { "rule": "quota", "quota": { "propose": null, "decide": 2 }, "timeLimitSec": 300 } }'
        }
      />
      <Callout icon="rounds">
        {roundCountOf(c)} rounds (numbered through the session, see step 01). Each round every player plans{" "}
        {r.quota.decide ?? 2} use{(r.quota.decide ?? 2) === 1 ? "" : "s"} of their power and locks in;{" "}
        {r.quota.propose === null ? "proposals are unlimited" : `up to ${r.quota.propose} proposals`}. The
        round resolves {r.rule === "quota" ? "once everyone has locked in" : "when you end it"}
        {r.timeLimitSec ? `, or after ${r.timeLimitSec} s` : ""}.
      </Callout>
    </div>
  );
}

/* ─── 03 WHO PLAYS ─── */

const PLAYER_MODES: Array<{ id: PlayerMode; icon: IconName; title: string; text: string }> = [
  {
    id: "real",
    icon: "seats",
    title: "Real participants",
    text: "People on the player PCs. Consent, participant codes, client binding and the key sheet, as usual. Stored in the participant database (data/wkwa.db).",
  },
  {
    id: "simulated",
    icon: "agent",
    title: "Simulated players",
    text: "An agent plays every seat, following a policy. No consent, codes, clients or key sheet. Stored in the separate simulation database (data/wkwa-sim.db).",
  },
];

function PlayerModeChoice({ d, upd }: { d: Draft; upd: Upd }) {
  const mode = d.config.players;
  return (
    <div className="col">
      <span className="hint">
        Real participants or simulated agents. This decides the database the session is stored in and which of
        the later steps apply.
      </span>
      <GridTable>
        {PLAYER_MODES.map((m) => (
          <tr
            key={m.id}
            className={mode === m.id ? "selected" : ""}
            onClick={() => setCfg(d, upd, { players: m.id })}
            style={{ cursor: "pointer" }}
          >
            <td style={{ width: 24 }}>
              <input
                type="radio"
                name="players"
                aria-label={m.title}
                checked={mode === m.id}
                onChange={() => setCfg(d, upd, { players: m.id })}
              />
            </td>
            <td>
              <strong>
                <Icon name={m.icon} /> {m.title}
              </strong>
              <div className="small muted">{m.text}</div>
            </td>
          </tr>
        ))}
      </GridTable>
    </div>
  );
}

/** Agent policies, pace, seed and parameters (only when players are simulated). */
function SimulationSettings({ d, upd }: { d: Draft; upd: Upd }) {
  const c = d.config;
  const sim = c.simulation;
  const set = (patch: Partial<SimulationConfig>) => setCfg(d, upd, { simulation: { ...sim, ...patch } });
  const policies = listPolicies();
  const main = getPolicy(sim.policy);
  const pace = paceId(sim);
  const used = [...new Set(Array.from({ length: c.seatCount }, (_, i) => seatPolicyId(sim, i + 1)))];
  const setSeat = (seat: number, id: string) => {
    const seatPolicies = { ...sim.seatPolicies };
    if (id) seatPolicies[String(seat)] = id;
    else delete seatPolicies[String(seat)];
    set({ seatPolicies });
  };
  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="col">
        <h3>
          <Icon name="agent" /> Agents
        </h3>
        <Field label="Policy for every seat" hint={main?.description}>
          <select value={sim.policy} onChange={(e) => set({ policy: e.target.value })}>
            {policies.map((p) => (
              <option key={p.id} value={p.id}>
                {policyLabel(p.id)}
              </option>
            ))}
          </select>
        </Field>
        <GridTable>
          {Array.from({ length: c.seatCount }, (_, i) => i + 1).map((seat) => (
            <tr key={seat}>
              <td style={{ width: 90 }}>
                <span className="row nowrap">
                  <SeatDot seat={seat} /> <strong>SEAT {seat}</strong>
                </span>
              </td>
              <td>
                <select
                  aria-label={`Policy of seat ${seat}`}
                  value={sim.seatPolicies[String(seat)] ?? ""}
                  onChange={(e) => setSeat(seat, e.target.value)}
                >
                  <option value="">same as every seat ({sim.policy})</option>
                  {policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id})
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </GridTable>
        <span className="hint">
          Policies live in <code>packages/shared/src/simulation/policies.ts</code>. The rules for simulated
          players are added there.
        </span>
      </div>
      <div className="col">
        <h3>
          <Icon name="clock" /> Pace &amp; seed
        </h3>
        <Field
          label="Pause before each agent's turn"
          hint="Watch it live in LIVE, or run it as fast as possible."
        >
          <span className="row nowrap">
            <select
              value={pace}
              onChange={(e) => {
                const p = PACES.find((x) => x.id === e.target.value);
                if (p) set({ minDelayMs: p.min, maxDelayMs: p.max });
              }}
            >
              {PACES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom…</option>
            </select>
            {pace === "custom" && (
              <>
                <input
                  type="number"
                  min={0}
                  step={100}
                  aria-label="Shortest pause (ms)"
                  style={{ width: 80 }}
                  value={sim.minDelayMs}
                  onChange={(e) => set({ minDelayMs: Math.max(0, Number(e.target.value)) })}
                />
                –
                <input
                  type="number"
                  min={0}
                  step={100}
                  aria-label="Longest pause (ms)"
                  style={{ width: 80 }}
                  value={sim.maxDelayMs}
                  onChange={(e) => set({ maxDelayMs: Math.max(0, Number(e.target.value)) })}
                />
                ms
              </>
            )}
          </span>
        </Field>
        <Field
          label="Seed"
          hint="The agents' random choices follow the seed. At 0 s a run with the same seed and settings repeats exactly. Empty = drawn at random when the session is created (and logged)."
        >
          <input
            type="text"
            maxLength={40}
            value={sim.seed ?? ""}
            onChange={(e) => set({ seed: e.target.value.trim() || null })}
            placeholder="random"
          />
        </Field>
        <JsonField
          label="Policy parameters (JSON)"
          rows={4}
          value={d.simParamsText}
          onChange={(e) => upd({ simParamsText: e.target.value })}
          placeholder={'{ "random": { "proposeBias": 0.7 } }'}
        >
          <GridTable>
            {used.flatMap((id) => {
              const p = getPolicy(id);
              const rows = p ? policyParamRows(p) : [];
              return rows.length === 0
                ? [
                    <tr key={id}>
                      <td className="mono small">{id}</td>
                      <td colSpan={2} className="faint small">
                        no parameters
                      </td>
                    </tr>,
                  ]
                : rows.map((r) => (
                    <tr key={`${id}.${r.name}`}>
                      <td className="mono small">
                        {id}.{r.name}
                      </td>
                      <td className="mono small">
                        {r.defaultValue === undefined ? "" : JSON.stringify(r.defaultValue)}
                      </td>
                      <td className="small">{r.description}</td>
                    </tr>
                  ));
            })}
          </GridTable>
        </JsonField>
      </div>
    </div>
  );
}

/** Real participants or simulated agents, with the agents' settings when simulated. */
export function WhoPlaysStep({ d, upd }: { d: Draft; upd: Upd }) {
  return (
    <div className="col gap-3">
      <PlayerModeChoice d={d} upd={upd} />
      {d.config.players === "simulated" && <SimulationSettings d={d} upd={upd} />}
    </div>
  );
}

/* ─── 04 SEATS & VISIBILITY ─── */

export function PlayersStep({ d, upd }: { d: Draft; upd: Upd }) {
  const c = d.config;
  const simulated = c.players === "simulated";
  const vis = (patch: Partial<SessionConfig["visibility"]>) =>
    setCfg(d, upd, { visibility: { ...c.visibility, ...patch } });
  return (
    <div className="col gap-3">
      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="col">
          <h3>Seats &amp; labels</h3>
          <Field label="Seats" hint="4 for real sessions; fewer for pilots.">
            <input
              type="number"
              min={1}
              max={4}
              value={c.seatCount}
              onChange={(e) =>
                setCfg(d, upd, { seatCount: Math.min(4, Math.max(1, Number(e.target.value))) })
              }
            />
          </Field>
          <span className="hint">
            Powers are assigned in step 09 (seat 1 holds the first power, or shuffled). Each person keeps
            their power for the whole session; every part of the game gives them the layer of its condition
            (step 01).
          </span>
          <h3 style={{ marginTop: 8 }}>What players see</h3>
          <Check
            label="Which seat made each proposal (and each use, in the round summary)"
            checked={c.visibility.showActorToPlayers}
            onChange={(v) => vis({ showActorToPlayers: v })}
          />
          <Check
            label="Their own K/P labels (next to their power and layer)"
            checked={c.visibility.showOwnLabels}
            onChange={(v) => vis({ showOwnLabels: v })}
          />
          <Check
            label="Other seats' knowledge layers (powers are always shown)"
            checked={c.visibility.showOtherLabelsToPlayers}
            onChange={(v) => vis({ showOtherLabelsToPlayers: v })}
          />
          <Check
            label="Other seats' quota progress"
            checked={c.visibility.showOthersProgress}
            onChange={(v) => vis({ showOthersProgress: v })}
          />
          <Check
            label="Clear map marks at the start of each round"
            hint="Hatches (proposed) and fills (decided) of earlier rounds disappear; scores always carry over"
            checked={c.clearHighlightsEachRound}
            onChange={(v) => setCfg(d, upd, { clearHighlightsEachRound: v })}
          />
          {!simulated && (
            <Check
              label="Pause automatically when a player disconnects"
              checked={c.pauseOnDisconnect}
              onChange={(v) => setCfg(d, upd, { pauseOnDisconnect: v })}
            />
          )}
        </div>
        <div className="col">
          {simulated ? (
            <>
              <h3>What agents see</h3>
              <Callout icon="agent">
                An agent sees exactly what a player of its seat would see: its own map view, the highlights
                and what the settings on the left allow. Its actions go through the same rules and quotas and
                are logged like a player's.
              </Callout>
            </>
          ) : (
            <>
              <h3>Player screens</h3>
              <Callout icon="display">
                Display settings are <strong>each participant's own choice</strong>, made on their screen with
                the <strong>DISPLAY</strong> button (bottom right): colours (Latte, Mocha, High contrast),
                font (JetBrains Mono, OpenDyslexic, System font), text size (Small, Large) and animations
                (on/off).
              </Callout>
              <span className="hint">
                They are accessibility settings, so they stay on that PC and are never sent to the server or
                recorded. Animations are always off when the PC's OS asks for reduced motion.
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── 05 ONBOARDING ─── */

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
    return (
      <Callout icon="agent">
        Simulated players skip onboarding: there is no consent, demographics or briefing for agents. These
        settings apply to sessions with real participants (step 03).
      </Callout>
    );
  }
  const set = (patch: Partial<SessionConfig["onboarding"]>) =>
    setCfg(d, upd, { onboarding: { ...o, ...patch } });
  return (
    <div className="col">
      <span className="hint">
        What every participant goes through before round 1 (texts in <code>config/</code>).
      </span>
      <Check
        label={
          <>
            <Icon name="consent" /> Consent screen
          </>
        }
        hint={
          o.consent
            ? "Shows config/consent.md and the consent statements; nothing is recorded before consent."
            : undefined
        }
        checked={o.consent}
        onChange={async (v) => {
          if (v) return set({ consent: true });
          const ok = await confirm({
            title: "Disable consent?",
            message: (
              <>
                <p>Only for tests without real participants.</p>
                <p className="muted">
                  Without the consent screen, data is collected without a consent record.
                </p>
              </>
            ),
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
            <>
              <Icon name="microphone" /> Record audio
            </>
          }
          disabled={!o.consent}
          hint={
            !o.consent
              ? "Needs the consent screen: nobody is recorded without consent."
              : audio.enabled
                ? "Each participant's microphone is recorded from their mic check (right after consent) until the game is complete. Adds the audio item to the consent form, the mic check step and the calibration before round 1. Players cannot mute; you can pause recording for everyone."
                : "Off: no microphone is used."
          }
          checked={o.consent && audio.enabled}
          onChange={(v) => setCfg(d, upd, { audio: { ...audio, enabled: v } })}
        />
        {o.consent && audio.enabled && httpsEnabled === false && (
          <Callout tone="warn" icon="microphoneWarning">
            This server runs on plain HTTP, so the players' browsers will block the microphone (only{" "}
            <span className="mono">https://</span> pages, or this laptop itself, may use it). Restart the
            server with <span className="mono">WKWA_TLS=auto</span> (the default) for HTTPS with a self-signed
            certificate: each player accepts the browser's warning once.
          </Callout>
        )}
      </div>
      <Check
        label={
          <>
            <Icon name="demographics" /> Demographics questionnaire
          </>
        }
        checked={o.demographics}
        onChange={(v) => set({ demographics: v })}
      />
      <Check
        label={
          <>
            <Icon name="onboarding" /> Briefing / instructions
          </>
        }
        checked={o.briefing}
        onChange={(v) => set({ briefing: v })}
      />
      {!o.consent && (
        <Callout tone="danger" icon="warning">
          Consent is disabled — do not use this session with real participants.
        </Callout>
      )}
    </div>
  );
}

/* ─── 06 TAGS & NOTES ─── */

export function TagsStep({ d, upd }: { d: Draft; upd: Upd }) {
  const tags = normaliseTags(d.tagsText);
  const rawCount = d.tagsText.split(",").filter((t) => t.trim()).length;
  const tooLong = d.tagsText.split(",").some((t) => t.trim().length > MAX_TAG_LENGTH);
  return (
    <div className="col">
      <Field
        label="Tags"
        hint={
          <>
            Comma-separated, e.g. <code>pilot, condition-A, group 2</code>. Used to filter and describe
            sessions in the dataset.
          </>
        }
      >
        <input
          type="text"
          value={d.tagsText}
          onChange={(e) => upd({ tagsText: e.target.value })}
          placeholder="pilot, condition-A"
        />
      </Field>
      <div className="row">
        {tags.length === 0 ? (
          <span className="faint small">No tags.</span>
        ) : (
          tags.map((t) => (
            <Chip key={t}>
              <Icon name="tag" />
              {t}
            </Chip>
          ))
        )}
      </div>
      {(rawCount > MAX_TAGS || tooLong || rawCount !== tags.length) && (
        <Callout tone="warn" icon="warning">
          {rawCount > MAX_TAGS && `Only the first ${MAX_TAGS} tags are kept. `}
          {tooLong && `Tags are shortened to ${MAX_TAG_LENGTH} characters. `}
          {rawCount !== tags.length && rawCount <= MAX_TAGS && "Duplicates (ignoring case) are merged."}
        </Callout>
      )}
      <Field label="Notes" hint="Stored with the session. Never type participants' names.">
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

/* ─── 07 CREATE ─── */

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

/**
 * The last configuration step: no summary of its own (each step above shows one when collapsed),
 * only the confirmation that creating the session locks the steps before it.
 */
export function CreateStep({ lastStep, error }: { lastStep: string; error: string | null }) {
  return error ? (
    <Callout tone="danger" icon="error">
      {error}
    </Callout>
  ) : (
    <Callout icon="info">
      Creating the session writes these settings into its first event (<code>SessionCreated</code>). They
      cannot be changed afterwards: steps 01–{lastStep} are then locked.
    </Callout>
  );
}
