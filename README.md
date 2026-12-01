# Who Knows, Who Acts?

A **research game harness** for a four-player, map-based serious game played on a local network, and the game it plays: four players manage water on a shared 6 × 6 map, each with one power and one piece of knowledge ([GAME-RULES.md](docs/GAME-RULES.md)). The harness provides everything *around* the game: networking, sessions with stages and rounds, a grid map where each player knows a different layer, propose / plan / lock-in interactions, pluggable game rules and skins, a facilitator manager, and a GDPR-aware data pipeline with rich, documented metadata.

| Facilitator · LIVE | Facilitator · SETUP wizard |
| --- | --- |
| ![Facilitator LIVE tab during a round (an older screenshot, before the harness restyle): lifecycle stepper, NEXT and TOOLS panels, the seats table, the composite map and live mirrors of every player's screen](docs/img/server/live-02-round-v2.png) | ![Setup at step 01: scenario, game rules and a preview of the board](docs/img/server/setup-scenario.png) |
| **Player · game** | **Player · consent** |
| ![Player game screen (an older screenshot, before the game-table redesign: see the screenshot gallery for the current one)](docs/img/client/11-game-marks.png) | ![The consent screen, one fold-out section per part of the information letter (an older screenshot, before the harness restyle)](docs/img/client/03-consent-v2.png) |

*Screenshots use scripted players, at full-screen size (1920 × 1080). **[All screenshots](docs/img/SCREENSHOTS.md)**, grouped by functionality: every setup step, the live panels, popups, wrap-up, database and replay (`docs/img/server/`), and every player screen (`docs/img/client/`).*

*Every screen has one fixed display: light colours, the look's own font, small text, animations on (none under reduced motion). There are no display settings to choose or record.*

## What it does

- **Hub-and-spoke LAN game.** Four browsers connect to one server (the facilitator's laptop), and every message passes through it. No internet is needed; all assets are bundled.
- **Same map, different knowledge.** The map is a grid of cells (6 × 6 in the water game): farms and nature, each with a water level, in four provinces. Everyone sees this public map, the standing rule of each province and the round's weather. On top of it, each player holds one of four **knowledge layers** (`Ka`–`Kd`: ground types, well sites, habitat value, trust) and sees only that one. The server enforces this: a player's browser never receives the other layers, the other players' plans, or their private scores before a stage ends. Everyone sees **system health**, the lowest of three bars, against the collapse line. The facilitator sees the **composite** map with any of the four layers and every plan, and live mirrors of every player's screen.
- **Propose, plan and lock in.** Each player has one **power** (`Pa`–`Pd`: water board, water company, nature fund, farm advisory). Each round they *plan* uses of their power into slots (2 by default) and *lock in*. At any time they may *propose* a use of the power their layer fits, which everyone sees at once. When every player has locked in, all uses take effect together, in a fixed order. Proposals and planned uses pass through a confirmation step. Colour = power (and the layer that fits it), hatched = proposed, everywhere in the interface.
- **Pluggable game rules.** The rules are pure code in `packages/shared/src/game/`, with every number in one object (`LET_IN`). The server resolves each round once and records the whole result in the log (`RoundResolved`); each session records the rule set and version it used, so past sessions never change when the rules do ([GAME-RULES.md](docs/GAME-RULES.md)). The maps come from **board files**, and every name a player sees from a **skin** (`water` or `abstract`), chosen per session.
- **Real or simulated players.** In setup step 03 the facilitator chooses *real participants* or *simulated players*. Simulated sessions are played by agents inside the server, following pluggable **policies** (written in `packages/shared/src/simulation/`; a random baseline plays the water game now). They skip consent, client binding, participant codes and the key sheet, can run in real time or as fast as possible, repeat exactly from a logged seed, and are stored in a **separate simulation database** (`data/wkwa-sim.db`).
- **Fake players for testing.** In a session with real players, the server can put a *fake player* in any seat (the **Fake player** button per seat in setup step 08): test clients that connect like a browser and play at random. They skip consent and the questionnaire, get no participant code, and are marked fake in the log and the exports (`fake_player`, `fakeSeats`). Try a session alone with three fake players and yourself on the fourth seat.
- **Stages and rounds.** A session is an optional practice round, then **Setup 1** and **Setup 2** with 3 rounds each (7 rounds by default). One setup is the *aligned* condition, the other the *separated* one; each starts on a fresh board, and players never see which is which. A round resolves when every player has locked in, when its time limit runs out (240 s by default), or when the facilitator ends it; the last two lock in what each player planned. Rounds can be changed per session (uses and proposals per player, time limits, facilitator-ended rounds, per-round overrides) and extended in code (round rules and validators).
- **Labels.** Each seat gets a power (`Pa`–`Pd`) for the whole session, in setup step 09 (in seat order, shuffled with the seed logged, or per seat). Each stage then gives the seat a knowledge layer (`Ka`–`Kd`): in the aligned condition the layer of its own power, in the separated condition one that fits another seat's power (one of the six 4-cycles D1–D6, chosen in setup step 01, the same for every group). Step 09 shows each seat's layer per stage.
- **Microphone audio, optional.** In a session with audio (setup step 05, off by default) every participant's browser records its own microphone, after a separate required consent section and a mic check. The mic checks wait until every real seat has finished the briefing, so the questionnaire and the briefing are not recorded. A short calibration, which starts by itself once every player has clicked *I'm ready for the calibration*, and the recordings let the server work out **who spoke when** although all four players sit in one room, by comparing loudness across the mics (no voiceprints). Audio is stored in encrypted files (one key per file, erased by deleting the key), and leaves the store only through a registered *Export audio* action. Automatic transcription is researched only. See [docs/AUDIO.md](docs/AUDIO.md) and [docs/AUDIO-TRANSCRIPTION.md](docs/AUDIO-TRANSCRIPTION.md).
- **Every interaction is recorded** in an append-only, event-sourced log with server and clock-corrected client timestamps. Fine-grained UI telemetry is recorded too: hover, inspect, pan/zoom, tool choice, confirm/cancel, focus, idle, and state acknowledgements for exact reaction times.
- **Facilitator manager**, organised in order of use: **Setup | Live · Replay · Database** (keys `1`–`3`).
  - **Setup** opens on a title page (*Who Knows, Who Acts?*, thinning as you scroll on), then 11 steps stacked as a vertical accordion (scenario → rounds → who plays → seats & visibility → onboarding → tags → create session → connect clients → labels → key sheet → start). The current step is expanded; finished steps collapse into a one-line summary on a light green fill, and a wayfinder strip stays pinned under the top bar while you scroll, so you always see where you are. Create session and start onboarding have their own colour.
  - After *Start onboarding* the tab flips to **Live**, and a green **● LIVE** indicator appears. Live has a lifecycle stepper with every stage round, a Next section with the next action, the seats with their power, layer and lock-in state (and **Unlock**), the result of the latest round or stage, a composite map, player views, a timeline, the event log, live telemetry, and wrap-up popups (takedown cards → export → close).
  - **Replay** plays any session back at 1 s per proposal, planned use and lock-in, pausing at each round end (about 2 minutes for a default session), or lets you step and scrub; **Database** stacks its numbered sections in order: sessions (with printables), exports, takedown / erasure and the registers.
- **Two intentional looks:**
  - **The harness** (the facilitator manager, the welcome page and every participant screen around the game) has the look of the [design log](design-log/): a white page with near-black ink and hairlines, the variable font **Allo** (its roundness is the only motion), `[ quiet ]` controls and ruled action boxes (teal `+` adds, red `−` takes out), and Allo's own glyphs as icons.
  - **The play screen** keeps its calm terminal (TUI) look: Catppuccin **Latte**, **JetBrains Mono**, **Iconoir** icons, box-drawn panels and CRT-style animations; the player's game screen is laid out as a game table inside it. The map is drawn the same in both.
  - **One fixed display** on every screen: light, the look's own font, small text, with contrast-tested tokens and keyboard shortcuts; no animation under reduced motion. Dark and high-contrast tokens are kept in the code but not offered.
  - The rules every screen follows are in [AESTHETIC-RULES.md](docs/AESTHETIC-RULES.md); the harness look in detail is in [UI-RULES.md](docs/UI-RULES.md).
- **GDPR by design:**
  - in-game versioned consent, with the hash of the exact text shown, one fold-out section per part of the information letter, each confirmed by its own statement
  - **no telemetry before consent**
  - pseudonymous participant codes with a check character
  - names only on a hand-written paper key sheet
  - the database **encrypted at rest** (SQLCipher)
  - IP-free logs
  - one-step **takedown/erasure** with a register, audio included
  - audio only after a separate consent item, never in anonymised exports, encrypted per file
  - anonymised exports for publication
- **Documented data.** Every export comes with a generated codebook. The docs are generated from the same schemas that validate the data, and tests fail if they drift.

## Quick start

Requirements: **Node.js ≥ 22**. A C/C++ build toolchain (Python 3, make, g++) may be needed for the native SQLCipher module if no prebuilt binary exists for your platform.

```bash
npm install
npm run build        # build the browser clients
npm start            # asks for (or creates) the database passphrase
```

- Facilitator manager: open `https://localhost:3000/facilitator` **on the server laptop**. The SETUP wizard opens automatically.
- Players: open the **welcome page**, one of the `http://<laptop-ip>:8080/` URLs printed first at start-up. Once a session is open it shows **Join live session**, which leads to the game page (`https://<laptop-ip>:3000/`). In `npm run dev` the welcome page is `http://localhost:5173/landing`.
- Microphone recording is off by default. To record audio, tick **Record audio** in setup step 05 (it needs the consent step); see the audio part of the [session runbook](docs/SESSION-RUNBOOK.md#11-sessions-with-audio). `npm run bots -- --count 4 --auto --audio` rehearses a whole audio session.
- The server speaks HTTPS with a **self-signed certificate** it makes itself (browsers only allow the microphone on secure pages), so each browser shows a security warning **once**. The welcome page tells participants beforehand what to click and why; see [SESSION-RUNBOOK.md § 10](docs/SESSION-RUNBOOK.md#10-https-and-the-certificate-warning). The terminal, setup step 08 and the welcome page show the certificate's fingerprint to compare. `WKWA_TLS=off npm start` serves plain HTTP instead (for tests on the laptop itself).

Try it alone: walk the SETUP wizard in the manager, bind your own browser window to one seat in step 08, and click **Fake player** next to each of the other seats. Alternatively, `npm run bots -- --count 4 --auto` plays a whole session by itself. Or choose **Simulated players** in setup step 03 (*Who plays*): agents fill every seat and play while you watch LIVE.

For real sessions, follow the **[session runbook](docs/SESSION-RUNBOOK.md)**.

## Commands

| Command | Purpose |
| --- | --- |
| `npm start` | Run the server (serves the built clients). Env: `PORT`, `HOST`, `WKWA_DATA_DIR`, `WKWA_EXPORTS_DIR`, `ADMIN_TOKEN`, `WKWA_TLS` (`auto`/`off`), `TLS_CERT`/`TLS_KEY`, `LANDING_PORT` (the plain-HTTP welcome page, default `8080`, `off` disables it) (see [NETWORKING.md § 4](docs/NETWORKING.md#4-ports-interfaces-and-configuration)) |
| `npm run dev` | Development mode: server with auto-restart, plus Vite with hot reload on `http://localhost:5173` (separate dev database; the welcome page is at `/landing`, `LANDING_PORT` is off) |
| `npm run build` | Build the player and facilitator clients |
| `npm run bots -- [--count N] [--auto] [--audio] [--url U]` | External test players that connect like browsers (to this laptop over HTTPS or HTTP, whichever the server speaks, unless `--url` says otherwise) (and optionally an automatic facilitator; `--audio` also tests microphone recording with synthetic audio), e.g. for load tests. They are **not** marked in the data: for rehearsals use **fake players** (setup step 08); for agents choose *Simulated players* (step 03). |
| `npm run cli -- <command> [--sim]` | Data management: `sessions`, `lookup`, `export`, `anonymise`, `erase`, `erasures`, `delete-session`, `deletions`, `delete-audio`, `audio-deletions`, `backup`, `rekey`, `verify`; `--sim` works on the simulation database |
| `npm test` | Unit and integration tests (game rules, full 7-round bot games, GDPR guarantees, docs drift) |
| `npm run test:coverage` | The unit tests with a coverage summary (`coverage/`); speed checks are skipped, nothing is enforced |
| `npm run test:e2e` | Playwright: a full session through the real UI (one player browser and three bots, both setups), a simulated session, audio with a fake microphone, the fixed display and the facilitator's title page, plus a render check of every diagram |
| `npm run docs:generate` | Regenerate the schema-derived parts of `docs/` |
| `npx tsx scripts/boards.ts [--check]` | Regenerate the `let-in` board files from their fixed seeds (`--check` fails if the files differ) |
| `npm run screenshots -- <command>` | Versioned documentation screenshots: `plan` (what changed since the last review), `capture` (Playwright plays the sessions needed, on a temporary database), `publish` (new version `name-v2.png` … in `docs/img/`, gallery regenerated), `check`, `mark`. Not part of `test:e2e`; the `/screenshot-app` skill runs the whole workflow |
| `npm run lint` / `npm run typecheck` | Biome / TypeScript |

CI (`.github/workflows/ci.yml`) runs `typecheck`, `lint`, `docs:check` and `npm test` on every push to `main` and every pull request, then the Playwright suite.

## Documentation

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, event sourcing, state machines (session phases, stages, seat onboarding), projections (information asymmetry), rounds and the rules engine, extension guide, testing |
| [GAME-RULES.md](docs/GAME-RULES.md) | The water game: a session's stages (practice, Setup 1, Setup 2), the map, powers and knowledge layers, a round and how it resolves, scores and the collapse line, what players see, rule sets, board files and scenarios, skins, how to change the rules |
| [NETWORKING.md](docs/NETWORKING.md) | LAN topology, hub-and-spoke protocol, connection/reconnect/clock-sync sequences, message catalogue, REST API, security, troubleshooting |
| [DATA-MANAGEMENT.md](docs/DATA-MANAGEMENT.md) | GDPR design: data inventory and flow, pseudonymisation, consent, encryption, takedown procedure, anonymisation, retention, risk table, ethics checklist |
| [DATA-TYPES.md](docs/DATA-TYPES.md) | Field-level catalogue of everything that is logged and exported |
| [SESSION-RUNBOOK.md](docs/SESSION-RUNBOOK.md) | Step by step for running a session (setup wizard, LIVE, wrap-up), plus troubleshooting |
| [AESTHETIC-RULES.md](docs/AESTHETIC-RULES.md) | Colour tokens and reserved meanings, typography, icons, panels, popups, wayfinding, CRT/motion, keyboard, checklist for new UI |
| [UI-RULES.md](docs/UI-RULES.md) | The harness look in detail (every screen but the play screen): Allo type scale and weights, colour use, layout and spacing, hierarchy of information, glyphs, buttons, dropdowns and fields, tabs, accordions and steppers, popups, toasts and tooltips, scrolling, motion, writing, checklist |
| [AUDIO.md](docs/AUDIO.md) | Microphone recording: capture pipeline, timing model, encrypted storage, the hold before the mic checks and the recording lifecycle, calibration, speaker attribution (who spoke when), export and deletion, known limits |
| [AUDIO-TRANSCRIPTION.md](docs/AUDIO-TRANSCRIPTION.md) | **Research, not implemented.** Local transcription engines compared (accuracy on accented speech, timestamps, speed, licence, Node integration), pitfalls, proposed pipeline and data model, per-user and composite document mock-ups, GDPR notes, evaluation plan, recommendation |

Each document has a change log (date, commit, change, reason) in [docs/changelog/](docs/changelog/README.md), maintained with the `/update-docs` skill.

The **game design log** is separate from these: every design change to the game as a rapid Action Research step (Plan, Act, Observe, Reflect), drawn as a tree of branches, with the research variables and the game as it stands. It lives in [design-log/](design-log/Guide.md), a self-contained page (Python 3, no packages) published to GitHub Pages from `main`; double-click its `Edit Design Log` launcher to edit it on the page, or use the `/design-log` skill.

## Repository layout

```
packages/shared/   schemas (zod), the game (game/: rules, boards, uses, resolution, skins), stage plan, event reducer,
                   validators, projections, agent policies, doc generators — used by server and clients
apps/server/       Fastify + Socket.IO server, encrypted store, session manager, REST API, GDPR tooling, CLI, bots
apps/client/       React/Vite: design system (ui/), the map (map/), player app (/) and facilitator manager (/facilitator)
config/            study info, consent, demographics, briefing (filled in per skin), skins (water, abstract),
                   default session settings (placeholders!)
scenarios/         the boards of the water game: let-in (a practice board and the matched boards A and B)
scripts/           doc generator, board generator (boards.ts), dev, e2e and screenshot helpers
docs/              design documentation
design-log/        the game design log: Action Research steps, design tree page and its editor (self-contained, Python)
e2e/               Playwright tests
```

## Building the actual game on top

The water game is built on the harness through its extension points, so it can be changed, or replaced, in the same places. See [ARCHITECTURE.md § 12 Extension guide](docs/ARCHITECTURE.md#12-extension-guide). In short:

- **Game rules:** pure code in `packages/shared/src/game/`: every number in `LET_IN` (`model.ts`), what each power may do (`checkUse` in `uses.ts`), the weather (`weather.ts`) and how a round resolves (`resolveRound` in `resolve.ts`), registered as rule set `let-in` in `rules.ts`. Change a number or a behaviour there, bump `version` and follow [GAME-RULES.md § 12](docs/GAME-RULES.md#12-how-the-rules-are-applied-and-how-to-change-them); a variant that should stay selectable is a new entry in `GAME_RULES`.
- **Stages and rounds:** the practice, Setup 1 and Setup 2 are laid out in `packages/shared/src/stages.ts` from `config.game` (setup step 01); round rules (`quota`, `manual`) are in `rules/roundRules.ts`, intent checks in `rules/validators.ts`.
- **Your maps:** a scenario is `scenarios/<id>/` with a `scenario.json` and three board files (the practice board and boards A and B): rows of characters for the land, water and every layer, easy to read and edit by hand. The `let-in` boards are generated by `npx tsx scripts/boards.ts`. See [GAME-RULES.md § 10](docs/GAME-RULES.md#10-board-files-and-scenarios).
- **Names and the briefing:** every name a player sees is in a skin, `config/skins/<id>.json`; `config/briefing.md` is filled in from the skin, the rules' numbers and the session's settings when a session is created. See [GAME-RULES.md § 11](docs/GAME-RULES.md#11-skins).
- **Simulated players:** write agent policies in `packages/shared/src/simulation/policies.ts` (template at the top of the file; see ARCHITECTURE.md § 14). The agents of the design checks (floor, ceiling, observer) are still to be written.
- **New actions or data:** add event or telemetry types in `packages/shared/src/events.ts` / `telemetry.ts`, with their documentation metadata, then run `npm run docs:generate`.

> **This repository is public.** Research data lives in `data/` and `exports/`, which are git-ignored (a test checks this). Never commit databases, exports, filled-in key sheets or real participant information. Replace the `[placeholders]` in `config/` with your approved texts.

## License

[MIT](LICENSE). The license covers the software only: research data collected with it is not part of this repository and is governed by your study's data management plan.
