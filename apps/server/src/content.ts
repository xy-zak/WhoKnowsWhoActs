import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  AUDIO_CONSENT_ITEM,
  AudioContentSchema,
  BOARD_KEYS,
  type BoardKey,
  ConsentFormSchema,
  composeBriefing,
  composeConsent,
  consentSections,
  DemographicsFormSchema,
  type GameNumbers,
  type OnboardingContent,
  PREFER_NOT_TO_SAY,
  readScenarioBoards,
  type Scenario,
  ScenarioFileSchema,
  type ScenarioInfo,
  type SessionConfig,
  type Skin,
  SkinSchema,
  StudyConfigSchema,
} from "@wkwa/shared";

export function sha256(text: string | Buffer): string {
  return createHash("sha256").update(text).digest("hex");
}

/* ─────────────────────────── Scenarios ─────────────────────────── */

/**
 * Load `scenario.json` and its three board files (practice, A, B). Throws with a readable message
 * when a file is missing or a board is broken.
 */
function loadScenario(dir: string): Scenario {
  const file = ScenarioFileSchema.parse(JSON.parse(readFileSync(path.join(dir, "scenario.json"), "utf8")));
  const raw = {} as Record<BoardKey, unknown>;
  for (const key of BOARD_KEYS) {
    const f = path.join(dir, file.boards[key]);
    if (!existsSync(f)) throw new Error(`Board '${key}': file ${file.boards[key]} not found`);
    raw[key] = JSON.parse(readFileSync(f, "utf8"));
  }
  const { files, boards } = readScenarioBoards(raw);
  const body = {
    id: file.id,
    title: file.title,
    version: file.version,
    description: file.description,
    files,
  };
  return { ...body, boards, hash: sha256(JSON.stringify(body)) };
}

export class ScenarioLibrary {
  constructor(private readonly root: string) {}

  list(): ScenarioInfo[] {
    if (!existsSync(this.root)) return [];
    const out: ScenarioInfo[] = [];
    for (const entry of readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(this.root, entry.name);
      if (!existsSync(path.join(dir, "scenario.json"))) continue;
      try {
        const s = loadScenario(dir);
        out.push({
          id: s.id,
          title: s.title,
          version: s.version,
          description: s.description,
          board: s.boards.a.size,
          boards: s.files,
        });
      } catch (e) {
        out.push({
          id: entry.name,
          title: entry.name,
          version: "?",
          description: "",
          board: null,
          boards: null,
          error: String((e as Error).message),
        });
      }
    }
    return out;
  }

  /** Load a scenario by id (directory name or scenario.json id). */
  load(id: string): Scenario {
    const direct = path.join(this.root, id);
    if (existsSync(path.join(direct, "scenario.json"))) return loadScenario(direct);
    for (const entry of readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(this.root, entry.name);
      try {
        const s = loadScenario(dir);
        if (s.id === id) return s;
      } catch {}
    }
    throw new Error(`Unknown scenario '${id}'`);
  }
}

/* ─────────────────────────── Skins ─────────────────────────── */

/** The skins in config/skins/<id>.json (requirement T3: a skin is data, chosen per session). */
export class SkinLibrary {
  constructor(private readonly dir: string) {}

  /** Every skin that loads (a broken one is left out; `problems` says why). */
  list(): { skins: Skin[]; problems: Array<{ file: string; error: string }> } {
    const skins: Skin[] = [];
    const problems: Array<{ file: string; error: string }> = [];
    if (!existsSync(this.dir)) return { skins, problems };
    for (const f of readdirSync(this.dir)
      .filter((x) => x.endsWith(".json"))
      .sort()) {
      try {
        const skin = SkinSchema.parse(JSON.parse(readFileSync(path.join(this.dir, f), "utf8")));
        if (`${skin.id}.json` !== f) throw new Error(`the file name must be ${skin.id}.json`);
        skins.push(skin);
      } catch (e) {
        problems.push({ file: f, error: (e as Error).message });
      }
    }
    return { skins, problems };
  }

  load(id: string): Skin {
    const f = path.join(this.dir, `${id}.json`);
    if (!/^[a-z0-9-]+$/.test(id) || !existsSync(f)) throw new Error(`Unknown skin '${id}'`);
    return SkinSchema.parse(JSON.parse(readFileSync(f, "utf8")));
  }
}

/* ─────────────────────────── Onboarding content ─────────────────────────── */

/** Suffix of the consent form version in sessions that record audio (the text then has the audio section). */
const AUDIO_CONSENT_VERSION_SUFFIX = "+audio";

/**
 * Load study info, consent form, demographics and briefing from config/ (and, for a session that
 * records audio, the mic check and calibration texts of `audio.json`). The briefing is composed with
 * the session's skin and the rules' numbers (composeBriefing), and hashed as composed. Loaded fresh whenever a
 * session is created or resumed, so edits apply without restarting the server.
 *
 * The consent form is composed for the session (`composeConsent`): the `<!-- if audio -->` blocks
 * of consent.md and the items with `when: "audio"` are kept only when it records audio. The
 * version gets the suffix "+audio" then, and the SHA-256 covers the composed text, its items and
 * the study details, so the version and hash recorded in ConsentRecorded identify exactly what the
 * participant saw. Throws when a session with audio would not ask for the required audio item.
 */
export function loadOnboardingContent(
  configDir: string,
  opts: { audio?: boolean; skin?: Skin; numbers?: GameNumbers; config?: SessionConfig } = {},
): OnboardingContent {
  const audio = opts.audio === true;
  const read = (f: string) => readFileSync(path.join(configDir, f), "utf8");
  const study = StudyConfigSchema.parse(JSON.parse(read("study.json")));
  const form = ConsentFormSchema.parse(JSON.parse(read("consent.json")));
  const demographics = DemographicsFormSchema.parse(JSON.parse(read("demographics.json")));
  for (const q of demographics.questions) {
    if (!q.options.some((o) => o.value === PREFER_NOT_TO_SAY)) {
      throw new Error(`Demographic question '${q.id}' must offer '${PREFER_NOT_TO_SAY}'`);
    }
  }
  const consent = composeConsent({ markdown: read(form.markdownFile), items: form.items }, { audio });
  if (audio && !consent.items.some((i) => i.id === AUDIO_CONSENT_ITEM && i.required)) {
    throw new Error(
      `Recording audio needs the required consent item '${AUDIO_CONSENT_ITEM}' (with "when": "audio") in consent.json`,
    );
  }
  // one sub-section per '## ' heading, each with its one statement: checked here, so a mismatch stops the session's creation
  consentSections(consent.markdown, consent.items);
  // the briefing names the skin's powers and layers ({{skin.powers.Pa.name}}, …) and the rules' numbers ({{numbers.collapseLine}}, …)
  const briefingMd = opts.skin
    ? composeBriefing(read(study.briefingMarkdownFile), opts.skin, opts.numbers, opts.config)
    : read(study.briefingMarkdownFile);
  return {
    study,
    consent: {
      version: audio ? `${form.version}${AUDIO_CONSENT_VERSION_SUFFIX}` : form.version,
      markdown: consent.markdown,
      // hash covers everything the participant sees on the consent screen
      sha256: sha256(JSON.stringify({ md: consent.markdown, items: consent.items, study })),
      items: consent.items,
    },
    demographics,
    briefing: { markdown: briefingMd, sha256: sha256(briefingMd) },
    ...(audio ? { audio: AudioContentSchema.parse(JSON.parse(read("audio.json"))) } : {}),
  };
}
