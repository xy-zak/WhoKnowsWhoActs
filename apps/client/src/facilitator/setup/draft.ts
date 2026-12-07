import {
  checkSimulationConfig,
  DEFAULT_GAME_RULES,
  getGameRules,
  normaliseTags,
  parseSessionConfig,
  type SessionConfig,
} from "@wkwa/shared";
import { safeStorage } from "../../net/storage";

/**
 * Version of the setup form. Form 2 dropped the controls for game length and round structure
 * (rounds, practice, time limit, quotas, overrides, round advance), the rule set, the separated
 * pairing, visibility and the agents' per-seat policies and parameters: those follow the session
 * defaults (config/session.default.json). A draft saved by another form is dropped on load, so a
 * value it once set there cannot linger out of sight.
 */
export const SETUP_FORM = 2;

/**
 * The session being configured (setup steps 01–04), kept in localStorage so nothing is lost on
 * reload. `config` starts from the session defaults; setup edits only the per-group choices in it.
 */
export interface Draft {
  scenarioId: string;
  config: SessionConfig;
  tagsText: string;
  /** Per-round overrides as JSON text: no longer edited in setup, kept from the defaults (`{}`). */
  overridesText: string;
  /** Agent policy parameters as JSON text (`simulation.params`): no longer edited, kept from the defaults. */
  simParamsText: string;
  notes: string;
  /** Furthest step reached (0-based), for the stepper's ✓ marks. */
  reached: number;
  /**
   * Version of the rule set the draft was made under. A draft from another version is dropped on
   * load, so a change of rules (e.g. fewer uses, more rounds) brings in its new defaults.
   */
  rulesVersion?: string;
  /** The setup form the draft was saved by (SETUP_FORM); missing in drafts of the first form. */
  form?: number;
}

const KEY = "wkwa.setup.draft";
const store = safeStorage(() => localStorage);

export function emptyDraft(defaults?: SessionConfig): Draft {
  const config = defaults ?? parseSessionConfig({});
  return {
    scenarioId: "",
    config,
    tagsText: config.tags.join(", "),
    overridesText: JSON.stringify(config.roundOverrides, null, 2),
    simParamsText: JSON.stringify(config.simulation.params, null, 2),
    notes: "",
    reached: 0,
    rulesVersion: getGameRules(config.rules)?.version,
    form: SETUP_FORM,
  };
}

/**
 * The saved draft was made under another version of its rule set (or before drafts recorded one),
 * or by another setup form (SETUP_FORM).
 */
export function isStaleDraft(saved: unknown): boolean {
  const d = saved as Partial<Draft> | null;
  const rules = getGameRules(d?.config?.rules ?? DEFAULT_GAME_RULES);
  return !rules || d?.rulesVersion !== rules.version || d?.form !== SETUP_FORM;
}

export function loadDraft(): Draft | null {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    // the rules or the form changed since: start again from the server's defaults
    if (isStaleDraft(saved)) {
      clearDraft();
      return null;
    }
    return reviveDraft(saved);
  } catch {
    return null;
  }
}

/**
 * A saved draft brought up to date with this version of the app. Game rules that no longer exist
 * (a draft saved before the water game, with the old "standard" rules) become the default rules,
 * so setup never sends a rule set the server would refuse at step 05.
 */
export function reviveDraft(saved: unknown): Draft {
  const d = saved as Draft;
  const parsed = parseSessionConfig(d.config);
  const config = getGameRules(parsed.rules) ? parsed : { ...parsed, rules: DEFAULT_GAME_RULES };
  // drafts saved before simulated players existed have no simParamsText
  return {
    ...d,
    config,
    simParamsText: d.simParamsText ?? JSON.stringify(config.simulation.params, null, 2),
  };
}

export function saveDraft(d: Draft) {
  store.setItem(KEY, JSON.stringify(d));
}

export function clearDraft() {
  store.removeItem(KEY);
}

/** Build the final config from the draft (tags + overrides text). Returns an error message if invalid. */
export function finalConfig(d: Draft): { config: SessionConfig } | { error: string } {
  let roundOverrides: unknown;
  try {
    roundOverrides = JSON.parse(d.overridesText.trim() || "{}");
  } catch {
    return { error: "Per-round overrides in the saved draft are not valid JSON" };
  }
  let params: unknown = d.config.simulation.params;
  if (d.config.players === "simulated") {
    try {
      params = JSON.parse(d.simParamsText.trim() || "{}");
    } catch {
      return { error: "Policy parameters in the saved draft are not valid JSON" };
    }
  }
  try {
    // The facilitator's own choices: the server switches onboarding off for simulated players
    // (normaliseForPlayers). Doing that here would carry "no consent" over into the next draft,
    // which starts from this config, even after switching back to real participants.
    const config = parseSessionConfig({
      ...d.config,
      tags: normaliseTags(d.tagsText),
      roundOverrides,
      simulation: {
        ...d.config.simulation,
        params,
        // overrides for seats that no longer exist (seat count lowered) are dropped
        seatPolicies: Object.fromEntries(
          Object.entries(d.config.simulation.seatPolicies).filter(([k]) => Number(k) <= d.config.seatCount),
        ),
      },
    });
    if (config.players === "simulated") {
      const problem = checkSimulationConfig(config.simulation, config.seatCount);
      if (problem) return { error: `${problem} (step 02 · Players)` };
    }
    return { config };
  } catch (e) {
    const issue = (e as { issues?: Array<{ path: unknown[]; message: string }> }).issues?.[0];
    return { error: issue ? `${issue.path.join(".")}: ${issue.message}` : String(e) };
  }
}

/** Per-key keysheet confirmation (setup step 08), per session. */
export function keySheetConfirmed(sessionId: string): boolean {
  return store.getItem(`wkwa.keysheet.${sessionId}`) === "1";
}

export function setKeySheetConfirmed(sessionId: string, v: boolean) {
  if (v) store.setItem(`wkwa.keysheet.${sessionId}`, "1");
  else store.removeItem(`wkwa.keysheet.${sessionId}`);
}
