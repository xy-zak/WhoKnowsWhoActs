# Architecture

*Change log: [ARCHITECTURE-CHANGELOG.md](changelog/ARCHITECTURE-CHANGELOG.md)*

This document describes how the ***Who Knows, Who Acts?* harness** is built: the parts of the system, how a player's click becomes research data, how game state is derived, how the water game sits on top of the harness, and how to change or extend it. It is written as a standalone design reference that can be cited or adapted for a thesis methods chapter.

Related documents: [GAME-RULES.md](GAME-RULES.md) (the water game itself), [AUDIO.md](AUDIO.md) (microphone recording and speaker attribution), [NETWORKING.md](NETWORKING.md) (network and protocol), [DATA-MANAGEMENT.md](DATA-MANAGEMENT.md) (GDPR and research data management), [DATA-TYPES.md](DATA-TYPES.md) (field-level catalogue of everything logged).

## Contents

1. [Purpose and scope](#1-purpose-and-scope)
2. [Glossary](#2-glossary)
3. [System overview](#3-system-overview)
4. [Code layout](#4-code-layout)
5. [Event sourcing: from click to data](#5-event-sourcing-from-click-to-data)
6. [Session lifecycle](#6-session-lifecycle)
7. [Seat onboarding](#7-seat-onboarding)
8. [Projections: who sees what](#8-projections-who-sees-what)
9. [Rounds and the rules engine](#9-rounds-and-the-rules-engine)
10. [Timing model](#10-timing-model)
11. [Persistence, recovery and reproducibility](#11-persistence-recovery-and-reproducibility)
12. [Extension guide](#12-extension-guide)
13. [Testing strategy and bots](#13-testing-strategy-and-bots)
14. [Simulated players](#14-simulated-players)
15. [Microphone audio](#15-microphone-audio)

---

## 1. Purpose and scope

The harness is the **infrastructure** for a 4-player, round-based, map-interaction research game played on a local network (LAN). It provides the parts that every game variant needs. The game it plays now, a water-management game on a 6 × 6 map (the let-in branch, AR-31; [GAME-RULES.md](GAME-RULES.md)), is built on top of it as pure rules code, board files and skins:

| The harness provides | The water game adds ([GAME-RULES.md](GAME-RULES.md)) | Still open |
| --- | --- | --- |
| Networking (hub-and-spoke, server-authoritative) | | |
| Sessions, seats, participant codes, K/P labels | **Stages** (a practice before each of Setup 1 and Setup 2) and the **aligned** and **separated** conditions: a seat keeps its power, its layer changes per stage | |
| A grid map; each player is sent only their own knowledge layer | The 6 × 6 map of farms and nature, water levels and four provinces; four layers: ground types, well sites, habitat value, crop yield | |
| Intents `propose`, `plan` and `lock` with quotas | Four powers and their uses: province rule, well, parcel, crop | |
| Pluggable **game rules**, run once per round on the server and recorded (`RoundResolved`) | The `let-in` rule set: weather, resolution order, bars, system health, the collapse line, private points | The balance checks of the boards (V1–V10) |
| Configurable rounds (default: 1 use per player, 120 s, 6 rounds per setup; separated rounds open with a proposal from every player) | | Final numbers |
| Scenarios (sets of board files) and skins | The `let-in` boards; the `water` and `abstract` skins; the briefing filled in per skin | |
| Facilitator dashboard, composite view, replay | Lock-in states, round and stage results, layers and plans on the composite map | |
| Complete event + telemetry logging, exports, codebook | `stages.csv`, `rounds.csv`, `scores.csv`, `cells.csv`, `boards.json` | Analysis scripts |
| GDPR tooling: consent, pseudonymisation, encryption, erasure | | Ethics approval, consent text, retention policy |
| Optional microphone recording of every participant, encrypted storage, who-spoke-when attribution ([AUDIO.md](AUDIO.md)) | | Transcription (researched only: [AUDIO-TRANSCRIPTION.md](AUDIO-TRANSCRIPTION.md)), what to analyse in the talk |
| Simulated players: pluggable agent policies, a runner, a separate simulation database | A random baseline that plays the water game | The agents of the design checks (floor, ceiling, observer) |

Design principles:

- **Server-authoritative.** Clients only send *intents*. The server decides what happens and is the single source of truth.
- **Event-sourced.** Every state change is an immutable event in an append-only log. Game state is always *derived* from the log and never stored separately. The game rules run once per round, on the server, and their whole result is recorded, so a replay never runs them again.
- **Asymmetry enforced on the server.** A player's browser never receives another seat's knowledge layer or plans, nor the other seats' private scores before the stage ends.
- **Privacy by design.** No names, IP addresses or device data (microphone names and ids included) are recorded. Participant codes live in one indexed column, so erasure is a single delete.
- **One source of truth for documentation.** Schemas carry their own descriptions. The tables in DATA-TYPES.md, NETWORKING.md and the per-export codebook are generated from them.

## 2. Glossary

| Term | Meaning |
| --- | --- |
| **Session** | One play-through with 4 participants, identified by `S-YYYYMMDD-XXXX`, or with 4 agents (a *simulated session*), identified by `SIM-YYYYMMDD-XXXX`. |
| **Client** | A player browser that connected to the server, shown as "Client N" until it is bound. In events, exports and the protocol the number is stored in fields named `terminal` (e.g. `SeatBound.terminal`, `players.csv.terminal`), kept for compatibility. |
| **Seat** | One of the 4 player positions (1–4). A client is *bound* to a seat by the facilitator. |
| **Participant code** | Random pseudonymous id (`WK-XXXX-XXXX-C`) generated when a seat is bound. Used for takedown requests. |
| **Labels** | Each seat gets one power type (`Pa`–`Pd`), kept for the whole session, and in each stage one knowledge type (`Ka`–`Kd`): K = `pairedK(P, the stage's pairing)`. |
| **Power** | What a seat can do (P label), one use acting in its round only: `Pa` water board (drain, wet or shelter a province), `Pb` water company (a well), `Pc` nature fund (protect a 2 × 2 block), `Pd` farm advisory (farm a 2 × 2 block intensely). No power may use the target it used in the previous round of the stage (the repeat rule). Each power is defined with its layer in one role file (`packages/shared/src/game/roles/`). The names come from the skin. |
| **Knowledge layer (view)** | What a seat knows about the board (K label): `Ka` ground types, `Kb` well sites, `Kc` habitat value, `Kd` crop yield per 2 × 2 block. A seat sees only its own layer; events still call it the seat's *view*, which always equals its K label. A layer *fits* the power with the same letter. |
| **Stage** | A part of a session: a practice before each setup (optional), Setup 1 and Setup 2 (`stages.ts`: `practice`, `setup1`, `practice2`, `setup2`). Each starts on a fresh board with its own pairing; private scores belong to one stage and the collapse check to a setup. A practice has the condition of the setup it precedes. Rounds are numbered through the session (default 14). |
| **Condition** | How layers are paired with powers in a stage: *aligned* (every seat holds the layer of its own power) or *separated* (a fixed 4-cycle D1–D6: every layer fits another seat's power). Setup 1 and Setup 2 have one condition each; players never see which. |
| **Scenario** | The set of boards one group plays: a practice board and two matched boards, A and B (`scenarios/<id>/`). |
| **Board** | One board file: the starting map (land use and water level of every cell) and all four knowledge layers, plus the seed of its weather. |
| **Cell** | One square of the map, e.g. `C3` (column C, row 3). Every cell has a public state: land use, water level 0–5, lost (dead: at 0 once a round's uses have acted, farm or nature). Four 3 × 3 *provinces* (`NW` … `SE`); a province no single use reaches on at least 2 cells dries out (−1) that round. |
| **Use (region)** | One use of a power, e.g. a well at `B2`. Its target is a text id that is the same in every skin: a province (`NW`), a cell (`C3`) or a 2 × 2 block (`A1:B2`); older sessions also have parcels (`C3+C4`) and lines (`row 3`, `col C`). Events, exports and the `action_draft` telemetry call the target the *region id*; hover and inspect telemetry name the cell. |
| **Plan, lock in** | A seat *plans* uses of its power into its slots (1 per round by default) and changes them freely, then *locks in* (`DecisionMade` per use, then `SeatLockedIn`). A locked-in use is a *decision*. |
| **Proposal** | A use of the power the proposer's layer fits, shown to everyone at once (`ProposalMade`). It changes nothing. Made in Part A of a separated round only: exactly one live proposal per seat (a new one replaces it). |
| **Round part** | `GameState.roundPart`: `propose` (Part A: every active seat proposes once; no plans, no lock-in) or `act` (Part B: plan and lock in; proposals closed); null outside an active round. Since rule set 14 every round opens in `propose`, aligned too (an aligned seat's proposal is its own announced plan; up to rule set 13 an aligned round opened in `act`), and moves to `act` (`RoundPartChanged`) once every active seat has proposed or the facilitator moves it on. One time limit covers both parts. |
| **Game rules** | The rule set of a session (`let-in`): which uses are allowed, how a round resolves, the bars, system health and private points ([GAME-RULES.md](GAME-RULES.md)). |
| **Resolution** | The result of one round, worked out once by the server when the round ends and recorded in `RoundResolved`: every change to the map and why, the bars, system health and every seat's points. |
| **System health** | The lowest of three bars (groundwater, farms at a good level, nature alive; since rule set 15 the farms weighted by crop yield and the nature by habitat value). Checked against the collapse line (45 %) once, at the end of each setup. |
| **Skin** | Every name a player sees, and nothing else (`config/skins/<id>.json`): `water` (themed) or `abstract`. Chosen per session and recorded in `SessionCreated`. |
| **Intent** | A request from a client: propose a use, plan a use into a slot, or lock in. It may be accepted or rejected. |
| **Event** | An immutable record in the session log (`ProposalMade`, `RoundStarted`, …). |
| **Telemetry** | Fine-grained UI behaviour (hover, inspect, focus …). Stored separately and never changes game state. |
| **Seat monitor** | The volatile per-seat figures of the facilitator's dashboard: telemetry counts, focus and visibility, hover, round trip, the mic meter merged with the stored track figures, and the last 500 live telemetry items. Owned by the `SessionManager` (`session/SeatMonitor.ts`), never stored, never sent to a player, and cleared by the events that end them (unbinding, withdrawal, mic check skipped, session closed or aborted). A new session starts with a new one. |
| **Reducer** | Pure function `applyEvent(state, event)` that derives game state from events. |
| **Projection** | The filtered part of the state that one recipient may see. A player gets `playerView`; the facilitator is sent the full `GameState` (including its derived audio fields). |
| **Recording verdict** | Whether a seat's microphone records now and, if not, the one reason why (paused, mic check skipped, mic check held, withdrawn, …). Worked out in one shared function, so the server, the player's browser and the facilitator's views always give the same answer ([§ 15](#15-microphone-audio)). |
| **Mic check hold** | In a session that records audio, no seat may start its mic check (so no microphone opens) until every real participant has finished the onboarding steps before it: consent, the questionnaire and the briefing ([§ 7](#7-seat-onboarding), [AUDIO.md § 8](AUDIO.md#8-recording-lifecycle)). Earlier called the consent hold. |
| **Audio reason catalogue** | The single list of why an audio track started or stopped and of the states a microphone reports, with each one's label and meaning. The message schemas, the codebook and the screens all take their text from it. |
| **Personal-data map** | The one list of which database tables and columns hold participant codes, session ids and audio files. Look-up, erasure, session deletion and audio deletion all work from it, so none of them can miss a table ([DATA-MANAGEMENT.md § 10](DATA-MANAGEMENT.md#10-takedown-and-erasure-procedure)). |
| **Delivery policy** | How the player's browser sends one kind of message that needs an answer: whether it waits for its seat, how long it waits for the answer, and whether it sends again after a refusal or a reconnect (`once`, `whileSeated`, `attempt`, `retry`, `resend`). |
| **Round rule** | The `rule` of a round spec (`quota` or `manual`): what counts as a round and when it is complete. With `quota` a round resolves once every active seat has locked in. |
| **Validator** | Plug-in that accepts or rejects an intent (a game-design hook). |
| **Composite** | The facilitator's map: the public map with any of the four layers, every seat's plan and every proposal drawn on it. |
| **Fake player** | A test client the server creates itself in a session with real players (setup step 08, **Connect**). It connects over the network like a browser and plays at random, but its seat is logged as fake, gets no participant code and skips onboarding. |
| **Simulated session** | A session where software agents play every seat instead of people (setup step 03 **Who plays**: *Simulated players*). |
| **Agent** | The simulated player in one seat. It sees what a player of that seat would see and acts through the same rules. |
| **Agent policy** | The code that decides what an agent does on its turn (`PlayerPolicy`, § 14). The rules for simulations are written as policies. |
| **Welcome page** | The plain-HTTP page participants open first (`LANDING_PORT`, default 8080). It explains the certificate warning before the browser shows it and, while a session with real participants is open, links to the game page with **Join live session** ([NETWORKING.md § 11](NETWORKING.md#11-security-on-the-lan)). |
| **Simulation database** | `data/wkwa-sim.db`: where simulated sessions are stored, separate from the participant database `data/wkwa.db`. |

## 3. System overview

```mermaid
flowchart LR
  subgraph Players["Player PCs (browsers)"]
    P1["Player client<br/>seat 1"]
    P2["Player client<br/>seat 2"]
    P3["Player client<br/>seat 3"]
    P4["Player client<br/>seat 4"]
  end
  subgraph Laptop["Facilitator laptop"]
    F["Facilitator dashboard<br/>browser on localhost"]
    subgraph Server["Node.js server process"]
      NET["net<br/>Socket.IO namespaces<br/>player and facilitator"]
      API["api<br/>REST endpoints"]
      SM["SessionManager<br/>validate, append, reduce, broadcast"]
      SIM["SimulationRunner<br/>agents of a simulated session"]
      RULES["rules engine (shared)<br/>game rules, stage plan,<br/>validators, round rules,<br/>reducer, projections"]
      STORE["db<br/>eventStore, telemetryStore"]
      GDPR["export and gdpr<br/>CSV/JSON, codebook,<br/>erase, anonymise, print"]
      AUD["audio<br/>live ingest, encrypted files,<br/>attribution worker, export"]
      LAND["landing<br/>welcome page, plain HTTP<br/>second listener"]
    end
    DB[("data/wkwa.db<br/>participants<br/>SQLCipher-encrypted")]
    SDB[("data/wkwa-sim.db<br/>simulations<br/>SQLCipher-encrypted")]
    AFILES[("data/audio/<br/>encrypted .wka files<br/>one key per file")]
    EXP(["exports/ folder"])
  end
  P1 <-->|WebSocket| NET
  P2 <-->|WebSocket| NET
  P3 <-->|WebSocket| NET
  P4 <-->|WebSocket| NET
  F <-->|WebSocket| NET
  F -->|HTTP| API
  P1 -.->|"plain HTTP, first visit"| LAND
  LAND -.->|"session open? (nothing else)"| SM
  NET --> SM
  SIM -->|"intents, like a player"| SM
  SIM <-->|"playerView, policies"| RULES
  SM <--> RULES
  SM --> STORE
  API --> GDPR
  API --> AUD
  SM -->|"audio chunks, only if the session records"| AUD
  AUD --> AFILES
  AUD -->|"keys and metadata"| STORE
  GDPR -->|"erase: keys first, then files"| AFILES
  API --> STORE
  STORE --> DB
  STORE -->|"simulated sessions"| SDB
  GDPR --> EXP
```

| Component | Technology | Responsibility |
| --- | --- | --- |
| Player client | React + Vite, SVG map | Shows the public map with the player's own knowledge layer, sends intents (propose, plan, lock in), collects telemetry, syncs its clock. |
| Facilitator dashboard | React + Vite (same app, second page) | Session setup (boards, rules, skin, conditions), seat binding, powers, composite map with every layer and plan, live mirrors, controls (start and end rounds, unlock a seat, withdraw a proposal), replay, data management. |
| `net` | Socket.IO 4 on Fastify 5, over HTTPS (self-signed certificate by default) | Namespaces `/player` and `/facilitator`. Validates every incoming payload with zod. |
| `api` | Fastify REST | Session listing, scenarios and skins for setup (`GET /api/scenarios`, `GET /api/skins`), exports, printables (key sheet page, takedown-card PDFs), erasure, session deletion. |
| Welcome page | Fastify (second instance, plain HTTP on `LANDING_PORT`) + React page `landing.html` | The page participants open first. It serves only `landing.html`, `/assets/*` and `GET /api/landing` (`LandingStatus`: whether a session with real participants is open, the join link, the certificate kind and fingerprint; nothing about the session itself). Every other path redirects to `/`. The page asks every 2 s and shows **Join live session** and why the certificate warning appears. The game server also serves `/landing` and `/api/landing`. |
| `SessionManager` | TypeScript | Owns the live `GameState`. Turns intents and commands into events, appends them, then pushes projections. For the game it starts each stage (`StageStarted`, then `LabelsAssigned` with the stage's pairing), locks seats in, and when a round ends runs the game rules once and records the result (`RoundResolved`); the payloads come from `game/flow.ts`. The hub hands it the scenario and the session's skin (`ScenarioLibrary`, `SkinLibrary` in `content.ts`). Audio ingest (`LiveAudio`), the calibration (`CalibrationRunner`) and the seat monitor (`SeatMonitor`) are parts it owns; their events go through its `append`. Everything a seat sends goes through one of its `submit*` methods (consent, mic check, telemetry, audio, mic level, presence) or `sayCalibrationReady`, and it decides which seats may get a fake player. At the end of each command it starts the calibration by itself once the room is ready for it. |
| Rules engine | `packages/shared` (pure TS) | The game rules (`game/`: uses, weather, resolution, skins), the stage plan, validators, round rules, reducer, projections. The server, the client (replay, the player's own checks while drafting a use, the player's forecast) and the tests share the same code. |
| `db` | better-sqlite3-multiple-ciphers | Encrypted SQLite (SQLCipher). Append-only `events`, `telemetry`, plus `sessions`, `erasures`, `exports`, `meta`. Two files with the same schema and passphrase: the participant database and the simulation database (`SessionStores` knows which session is where). |
| `FakePlayers` | TypeScript + socket.io-client | Starts and stops the fake players of a real session: network clients of this same server whose terminal keys the server registers before they connect, so their seats are marked fake. |
| `SimulationRunner` | TypeScript | Plays the agents of an attached simulated session: gives each agent a turn, asks its policy for an action and passes it to `SessionManager.intent` (§ 14). |
| `audio` | TypeScript (server), Web Audio (browser), onnxruntime-node (attribution worker only) | Browser capture engine, live ingest with the mic check hold, a calibration that starts once every player is ready, pause, encrypted file store, offline speaker attribution in a worker thread (Silero VAD speech model plus a level gate between the headset mics), *Export audio* ([AUDIO.md](AUDIO.md)). |
| `export` / `gdpr` | TypeScript | CSV/JSON exports with a generated codebook, anonymisation, erasure, backups, printable key sheet and cards. |

## 4. Code layout

The repository is an npm-workspaces monorepo. All shared logic lives in one pure package, without I/O, so the browser and the server run identical rules.

```mermaid
flowchart TB
  subgraph shared["packages/shared (pure TypeScript, no I/O)"]
    S1["config, stages, scenario,<br/>labels, ids"]
    S2["events, telemetry, protocol<br/>zod schemas + doc metadata"]
    S3["rules<br/>reducer, validators, roundRules"]
    S4["projections<br/>playerView"]
    S5["docgen, exportColumns"]
    S6["simulation<br/>PlayerPolicy, registry,<br/>built-in policies"]
    S7["game<br/>geometry, model, boardFile, uses,<br/>weather, resolve, flow, session,<br/>rules registry, skin"]
    S3 --> S2
    S3 --> S7
    S4 --> S3
    S4 --> S7
    S5 --> S2
    S6 --> S4
    S6 --> S7
    S7 --> S1
  end
  server["apps/server<br/>Fastify, Socket.IO, SQLCipher, CLI, bots"] --> shared
  client["apps/client<br/>React, Vite<br/>player page + facilitator page"] --> shared
  gen["scripts/generate-docs.ts"] --> S5
  gen --> docs["docs/*.md<br/>generated blocks"]
  boards["scripts/boards.ts"] --> S7
  boards --> scen["scenarios/let-in/<br/>board files"]
  server -->|codebook.md| exports["exports/"]
```

| Path | Contents |
| --- | --- |
| `packages/shared/src/config.ts` | Session config (`game`: practice, condition order, separated pairing, board order, rounds per setup, skin; round specs and quotas, visibility flags; `roundCountOf`), study/consent/demographics schemas; `consentSections` splits the consent text into its `## ` sections, each with its one statement |
| `packages/shared/src/board.ts` | The board size schema only (cells, provinces, blocks and lines are in `game/geometry.ts`) |
| `packages/shared/src/game/` | The water game, pure code: **`roles/`** (the one place each seat's power and knowledge layer are defined: a file per role, `waterBoard.ts`, `waterCompany.ts`, `natureFund.ts`, `farmAdvisory.ts`, meeting the contract in `role.ts`; `index.ts` lists them, builds `UseSchema` and pairs P ↔ K), `geometry.ts` (cells, provinces, blocks, side neighbours), `model.ts` (land, levels, the map state, the bars), `numbers.ts` (`LET_IN`: the map's and every role's numbers), `grid.ts` (rows of characters in board files), `boardFile.ts` (reading and checking a board file, each layer through its role; the starting map), `uses.ts` (any use's target, reach, `checkUse`, `possibleUses`, through its role; `closedTargets`: the repeat rule), `weather.ts` (the seeded draw per board and round), `resolve.ts` (`resolveRound`: the six steps in order, each power's through its role, bars, health, points; `tendedProvinces`; `effectOf`), `forecast.ts` (`forecastRound`: the player's next-round forecast from what they can see, by running `resolveRound` with only their own uses; `forecastBars` the bars after it; `value.ts`: `valueOfUse`, a use's points to the holder of the layer for its power, through each role's `layer.toBoard`), `flow.ts` (the payloads of the game's events, shared by the server and the tests), `session.ts` (glue between the rules and the session state; `roundInfoFor`: the round's weather and the previous round's uses, for the checks), `rules.ts` (registry `GAME_RULES`: `let-in` v15), `skin.ts` (`SkinSchema`, `composeBriefing`). See [GAME-RULES.md § 12](GAME-RULES.md#12-how-the-rules-are-applied-and-how-to-change-them) |
| `packages/shared/src/stages.ts` | The stage plan: `stagePlan(config)` gives each stage (practice, Setup 1, practice 2, Setup 2) with its condition, board, pairing and rounds; `stageOfRound`, `stageRound`, `isPracticeStage`, the weather schedule (`WEATHER_SETUP_ROUNDS`, `hasWeather`, in words `roundsText` / `WEATHER_ROUNDS_TEXT`) |
| `packages/shared/src/scenario.ts` | A scenario = a set of boards: `ScenarioFileSchema` (the practice board and boards A and B), `readScenarioBoards` |
| `packages/shared/src/events.ts` | All game event types with payload schemas and documentation metadata |
| `packages/shared/src/telemetry.ts` | All telemetry types |
| `packages/shared/src/protocol.ts` | Socket message schemas, the schema table of each namespace (`PLAYER_SCHEMAS`, `FACILITATOR_SCHEMAS`) and the catalogue |
| `packages/shared/src/socket.ts` | Typed Socket.IO event maps derived from the schema tables (payloads, acknowledgements, server→client messages); used by every socket ([NETWORKING.md § 9](NETWORKING.md#9-message-catalogue)) |
| `packages/shared/src/rest.ts` | The REST response types of the DATABASE pages (sessions, exports, look-up, erasure, deletions), used by the server and the client |
| `packages/shared/src/state.ts` | `GameState` (with the stages, the map, this round's weather and plans, every resolution) and derived helpers (`currentStage`, `currentBoard`, `lastResolution`); the onboarding order (`ONBOARDING_STEPS`, `nextOnboardingStep`) and the mic check hold (`micCheckHoldSeats`) |
| `packages/shared/src/rules/` | `reducer.ts`, `validators.ts` (the propose / plan / lock checks), `roundRules.ts` |
| `packages/shared/src/projections.ts` | `playerView(state, seat, onboarding, now)`: the public map, the seat's own layer, plan and score, the round summary and the stage result (the facilitator is sent the full `GameState`) |
| `packages/shared/src/simulation/` | `policy.ts` (the `PlayerPolicy` interface, registry, helpers for writing policies: `ownUses`, `proposableUses`, `randomTurn`), `policies.ts` (built-in policies `random` and `idle`) |
| `packages/shared/src/audio.ts` | Audio constants, settings and ack schemas, REST response types; `state.ts` holds the mic check hold and the calibration gate |
| `packages/shared/src/audioReasons.ts` | The audio reason catalogue: every track start and stop reason and every mic state, with label, description, whether a stop is clean or interrupted, and whether a state is capturing; the enums, schema descriptions and codebook texts are derived from it |
| `packages/shared/src/recordingVerdict.ts` | `recordingVerdict(state, seat)`: whether a seat records and, if not, why; `shouldRecord` is its yes/no; per reason, the catalogue `NOT_RECORDING_REASONS` holds the track's stop reason, the player's indicator state, the facilitator's mic-column tooltip, the server's refusal text and whether a closed track's late chunks are still stored; so do the calibration's readiness rules (`calibrationSeats`, `calibrationNotReadySeats`, `calibrationWaitsIn`, `calibrationReadyToStart`, `canSayCalibrationReady`) |
| `packages/shared/src/docgen.ts`, `exportColumns.ts` | Documentation and codebook generation; export file contract |
| `apps/server/src/` | `index.ts` (boot), `cli.ts`, `app.ts`, `content.ts` (loading scenarios, skins and the onboarding texts; the briefing is composed with the session's skin), `db/` (SQLCipher, store, `stores.ts`: participant and simulation database, `personalData.ts`: the personal-data map with look-up, erasure, session and audio deletion), `session/SessionManager.ts`, `session/CalibrationRunner.ts` (the timed calibration turns, the quick check and the redo), `session/SeatMonitor.ts` (the seat monitor), `session/sessionGuard.ts`, `simulation/SimulationRunner.ts` (agents), `fake/FakePlayers.ts` (fake players), `net/hub.ts` (Socket.IO), `api/` (REST; `audioRoutes.ts`, `gdprRoutes.ts`; `http.ts`: one `HttpError`, answered as `{ error }` with its status, and `requireSession`), `audio/` (live ingest, encrypted `.wka` store, attribution, jobs; the speech model file is `apps/server/models/silero_vad.onnx`), `gdpr/` (exporter, print pages), `tls.ts` (self-signed certificate), `landing.ts` (the welcome page on `LANDING_PORT`), `tools/` (bots) |
| `apps/client/src/ui/` | Design system: `tokens.ts` (the design log's palette → semantic colour tokens, contrast-tested), `theme.css` (the one stylesheet: tokens, recipes, components, motion), components (`Panel`, `Button`, `Segmented`, `Popup`, `useConfirm`, `Stepper`, `StatusTag`, `AsciiProgress`, …), `Icon.tsx` + `icons.ts` (one table of concepts: Allo glyphs, and Iconoir line icons inside `<LineIcons>`), `prefs.ts` (`motionAllowed()`). Rules: [UI-RULES.md](UI-RULES.md) |
| `apps/client/src/facilitator/` | Manager shell (`App.tsx`: top bar, LIVE indicator, tabs, status bar, shortcuts), `setup/` (11-step wizard: 01 Scenario, 02 Rounds, 03 Who plays, 04 Seats & visibility, 05 Onboarding, 06 Tags, 07 Create session, 08 Connect, 09 Labels, 10 Key sheet, 11 Start; steps are addressed by key), `TitlePage.tsx` (the title page above the setup), `live/` (lifecycle per stage round, NEXT, tools, the result of the latest round or stage, wrap-up), `seats.tsx` (the seats table with power, layer, this round's proposals and plan, lock-in and **Unlock**; the powers of setup step 09), `Composite.tsx` (the composite map with layer checkboxes and plans; the player views), `EventLog.tsx`, `Timeline.tsx`, `Replay.tsx`, `Database.tsx` |
| `apps/client/src/player/` | Player screens (waiting, onboarding with stepper: consent as an accordion of sections, **Mic check & calibration** in two parts; game, a board game on the page: `Game.tsx` holds the state and telemetry, `game/` the shared band along the top (`TopBar.tsx`, `Shared.tsx`: health, the players, results, messages, the key), the action pool left of the board (`Pool.tsx`; `tool.ts`: the use under the pointer, its checks (with last round's uses for the repeat rule) and its effect, the reach notes on the cells it leaves as they were, a well's hint), the player's hand along the bottom (`Hand.tsx`), the cards that pull up over the board (`Card.tsx`) and the results; end: the last stage's result) |
| `apps/client/src/landing/` | The welcome page (`Landing.tsx`, entry `apps/client/landing.html`): title, welcome, **Join live session** and the certificate note; it reads `GET /api/landing` every 2 s |
| `apps/client/src/audio/` | Browser capture engine (`MicRecorder`, AudioWorklet, resampler, chunker, send queue, speech detector); no socket or UI code. `player/recording.ts` connects it to the socket; its states and transitions are in `player/recordingMachine.ts`, and `player/micCheckAttempt.ts` runs one mic-check attempt (pass, hold, submit, give up) for `MicCheckScreen.tsx` |
| `apps/client/src/` (other) | `map/` (`MapView.tsx` + `map.css`: the board in SVG with land, water droplets, dead cells and live cells at 0 ("dies unless raised"), provinces, the weather, knowledge layers, every use as a chip on each tile it acts on, the reach and effect of the player's use under the pointer with a note on each reached cell it leaves as it was, and its legend; `HealthBars.tsx`: the three bars and the collapse line; `names.ts`: names from the skin; themed via CSS variables), `net/` (typed sockets, `delivery.ts`: the seat gate and its delivery policies, clock sync, telemetry, `storage.ts`), `player/connection.ts` (the player's socket, seat and onboarding requests; it is given its socket and storage, so tests run it on a fake socket) |
| `config/` | `study.json`, `consent.json` + `consent.md` (each statement names the `## ` section it confirms; audio item and section only in audio sessions), `demographics.json`, `briefing.md` (with `{{skin.…}}`, `{{numbers.…}}` and `{{config.…}}` placeholders, filled by `composeBriefing`), `skins/` (`water.json`, `abstract.json`), `audio.json` (mic-check phrase, calibration sentences), `session.default.json` |
| `scenarios/<id>/` | `scenario.json` (names the three board files), `practice.json`, `board-a.json`, `board-b.json` (board files). Only `let-in` ships |
| `scripts/boards.ts` | Generates the `let-in` boards from fixed seeds (`npx tsx scripts/boards.ts`; `--check` fails if the files differ). It writes scenario version 3: the search finds the boards, then boards A and B take the habitat and crop-yield layers set by hand after bot runs (`TUNED`; [GAME-RULES.md § 10](GAME-RULES.md#10-board-files-and-scenarios)) |
| `scripts/playtest/`, `tests/playtest/` | Playtests outside the server (§ 13): bot policies, LLM games through `claude -p`, a judge and reports; results in `data/playtest/` (git-ignored). Its own `README.md` |

## 5. Event sourcing: from click to data

Clients send **intents**. The server validates them against the current state and records the outcome as an **event**, *including rejections*. State is the fold of all events: `state = events.reduce(applyEvent, initialState())`.

A player has three intents: `propose` a use (appends `ProposalMade`, after an `ActionRevoked` with `by` = `replaced` for the seat's earlier proposal; only in Part A), `plan` a use into a slot or clear it (`UsePlanned`), and `lock` in the plan for the round (both only in Part B). The last proposal of Part A also appends `RoundPartChanged` (`reason` = `all_proposed`): the round moves to Part B in the same command. The diagram follows a lock-in, the intent that can end a round:

```mermaid
sequenceDiagram
  autonumber
  participant P as Player client (seat 2)
  participant N as net (/player)
  participant SM as SessionManager
  participant R as Rules (shared)
  participant DB as Event store (SQLCipher)
  participant O as Other clients and facilitator
  P->>N: intent (clientSeq 7, lock, clientTs)
  N->>N: validate payload with zod
  N->>SM: handleIntent(seat 2, intent)
  SM->>SM: clientSeq 7 seen before? then repeat the earlier ack
  SM->>R: validateIntent(state, seat, intent)
  alt accepted
    R-->>SM: ok
    SM->>DB: append DecisionMade per planned use, then SeatLockedIn (seq 58)
    SM->>R: applyEvent(state, event)
    SM->>R: roundIsComplete(state)? (every active seat locked in)
    opt round complete
      SM->>R: resolveRound (the game rules, run once)
      SM->>DB: append RoundResolved, RoundCompleted
      SM->>DB: append StageCompleted (last round of a stage) and GameCompleted (last round)
    end
    SM-->>P: ack ok, seq 58
    SM->>O: push playerView per seat and dashboard
    SM-->>P: push own playerView
  else rejected
    R-->>SM: rejected (locked)
    SM->>DB: append IntentRejected (state unchanged)
    SM-->>P: ack not ok, reason and detail
    SM->>O: facilitator log update
  end
```

Properties that follow from this design:

- **Complete audit trail.** Nothing is ever updated or deleted in normal operation. Undo is a new event that marks the original as revoked: `ActionRevoked` for a proposal (revoked by the facilitator, or replaced by the seat's new one), `SeatUnlocked` for a seat's locked-in uses.
- **Deterministic replay.** The reducer is pure: no clock, no randomness. The randomness of the game (the weather) is drawn on the server from the board's seed and recorded in `RoundStarted`, and the result of the rules is recorded in `RoundResolved`, so the reducer only applies records and never runs the rules. Replaying the log reproduces every intermediate state exactly. The facilitator's replay view and the tests rely on this.
- **Only the reducer changes state.** Everything outside `rules/reducer.ts` sees the state as `ReadonlyGameState` (a deep read-only type): `SessionManager.state`, the projections, rules, validators, `LiveAudio`, `CalibrationRunner` and the facilitator UI. The compiler rejects a write anywhere else. `SessionManager` holds the one mutable copy privately and hands it only to `applyEvent` and `afterReplay` (which marks every human seat disconnected after a load, until its browser says hello again).
- **Idempotency.** Each intent carries a per-seat `clientSeq`. The browser resends an unanswered intent, unchanged, after every reconnect; the resend returns the original acknowledgement and appends nothing, also after a server restart (the answers are rebuilt from the log). See [NETWORKING.md § 7](NETWORKING.md#7-disconnects-and-reconnects).
- **Facilitator commands are events too** (`SeatBound`, `LabelsAssigned`, `RoundStarted`, `SeatUnlocked`, `GamePaused`, …), so the log also documents how the session was run.

## 6. Session lifecycle

```mermaid
stateDiagram-v2
  [*] --> lobby: SessionCreated
  lobby --> lobby: SeatBound, SeatUnbound, LabelsAssigned
  lobby --> onboarding: OnboardingStarted
  onboarding --> round_active: StageStarted, LabelsAssigned, RoundStarted (round 1)
  round_active --> round_complete: RoundResolved, RoundCompleted
  round_complete --> round_complete: StageCompleted (last round of a stage)
  round_complete --> round_active: RoundStarted (next round, after StageStarted and LabelsAssigned when a stage begins)
  round_complete --> game_complete: GameCompleted (after the last round)
  game_complete --> closed: SessionClosed
  lobby --> aborted: SessionAborted
  onboarding --> aborted: SessionAborted
  round_active --> aborted: SessionAborted
  round_complete --> aborted: SessionAborted
  closed --> [*]
  aborted --> [*]
  state round_active {
    [*] --> propose: RoundStarted part = propose (separated)
    [*] --> act: RoundStarted part = act (aligned)
    propose --> act: RoundPartChanged (every active seat proposed, or round:act)
  }
```

Inside `round_active` the game can also be **paused** (`GamePaused` / `GameResumed`) in either part; a pause stops the round's one clock and refuses every intent. `roundPart` is null outside `round_active`.

| Phase | What happens | Who moves it on |
| --- | --- | --- |
| `lobby` | Clients connect and are bound to seats. Each seat is given its power (P) for the whole session; its layer (K) follows from the first stage's pairing. | Facilitator: *Start onboarding* (all seats bound and labelled) |
| `onboarding` | Each player completes consent → demographics → briefing → (**Mic check & calibration**, in sessions that record audio). Steps can be disabled in config. In an audio session the mic checks wait until every seat is through the briefing, and the calibration starts by itself once every recorded player has said they are ready. Powers can still be changed until round 1. | Facilitator: *Start round 1* (only once every seat is ready, and the calibration is done or skipped) |
| `round_active` | **Part A** (`roundPart` = `propose`, every round since rule set 14): every active seat proposes one use; a new one replaces it. **Part B** (`act`; aligned rounds opened here up to rule set 13): players plan their uses into slots and lock in; proposals are closed. Can be **paused** (by the facilitator, or automatically on disconnect). | Part A → B: the last active seat's proposal (or a withdrawal) makes every active seat have one, or facilitator *Move to Part B* (`round:act`). The round ends when every active seat locked in (round rule `quota`), the time limit runs out, or facilitator *End round*; the last two lock in what each remaining seat planned (in Part A nothing: every use is a pass). The round then resolves (`RoundResolved`). |
| `round_complete` | Break between rounds. Players see the round summary and, after the last round of a stage, the stage result: every private score and, after a setup, the collapse check (`StageCompleted`). | Facilitator *Start round* (or auto-advance after `autoAdvanceDelaySec`) |
| `game_complete` | End screen: the last stage's result. Each player sees their participant code (takedown card). | Facilitator *Close session* |
| `closed` / `aborted` | Archived. Only erasure markers can still be appended. | — |

When the facilitator ends the game early, the server records `RoundCompleted` (reason `facilitator`) followed by `GameCompleted` (reason `facilitator`). A round in progress is then not resolved, and its stage gets no `StageCompleted`.

A **simulated session** (§ 14) follows the same phases and stages. Its seats are filled by agents when it is created, and *Start simulation* records `OnboardingStarted` with no steps, the first stage's `StageStarted` and `LabelsAssigned`, and `RoundStarted` for round 1 in one command, so the `onboarding` phase lasts zero time.

### Stages within the game

The phases do not change from stage to stage: a **stage** is a run of rounds inside the game. `stagePlan(config)` (`stages.ts`) lays them out from `config.game`, and rounds are numbered through the session (shown with the defaults):

```mermaid
flowchart LR
  O(["onboarding"]) --> P1["Practice (optional)<br/>round 1<br/>practice board<br/>condition of Setup 1"]
  P1 --> S1["Setup 1<br/>rounds 2–7<br/>board A or B<br/>aligned or separated"]
  S1 --> P2["Practice 2 (optional)<br/>round 8<br/>practice board<br/>condition of Setup 2"]
  P2 --> S2["Setup 2<br/>rounds 9–14<br/>the other board<br/>the other condition"]
  S2 --> G(["game_complete"])
```

- **Start.** When the first round of a stage starts, the server first records `StageStarted` (condition, board, pairing, its first and last round) and `LabelsAssigned` (method `condition`): every seat keeps its power and gets the layer `pairedK(P, pairing)`. The reducer puts the stage's fresh starting map in the state.
- **End.** After the stage's last `RoundCompleted`, the server records `StageCompleted`: every private score is revealed and, for a setup, the collapse line is checked once (`checked` is false for a practice: nothing is lost).
- **Defaults.** Practice on (one before each setup), `aligned-first`, separated pairing D1, boards `a-b`, 6 rounds per setup: 14 rounds. The second practice is a new stage id (`practice2`) beside the old `practice`, which keeps meaning "the practice before Setup 1", so sessions recorded with one practice still read; both practices use the practice board and the labels of the setup that follows (recorded in `StageStarted.condition` and `.pairing`). `roundCountOf(config)` gives the total; `roundOverrides` are keyed by the session's round number.
- Players see only "Practice", "Setup 1" and "Setup 2" (both practices are "Practice"), never the condition. The rules of a stage are in [GAME-RULES.md § 2](GAME-RULES.md#2-a-session-a-practice-and-a-setup-twice).
- **Weather schedule.** `WEATHER_SETUP_ROUNDS` in `stages.ts` (`[2, 3, 4, 5]` since rule set 7; `[2, 4]` before) names the setup rounds that draw a forecast; it acts at the end of those rounds, so it hits at the start of setup rounds 3 to 6. `WEATHER_ROUNDS_TEXT` gives both sets in words ("2 to 5", "3 to 6") for the screens. `roundStartFor` (`game/flow.ts`) draws it through `weatherOfRound` (`game/weather.ts`, which asks `hasWeather(stage, stageRound)`; the playtests call the same function); every other round and every practice round records `NO_WEATHER`.

## 7. Seat onboarding

```mermaid
stateDiagram-v2
  [*] --> unbound
  unbound --> agent: AgentBound (simulated session, at creation)
  agent --> playing: RoundStarted
  unbound --> fake: SeatBound with fake true (no code)
  fake --> playing: RoundStarted
  unbound --> bound: SeatBound (code generated)
  bound --> unbound: SeatUnbound (lobby only)
  bound --> consent: OnboardingStarted
  consent --> declined: ConsentRecorded, not consented
  consent --> demographics: ConsentRecorded, consented
  demographics --> briefing: DemographicsSubmitted
  briefing --> ready: BriefingAcknowledged, no audio
  briefing --> held: BriefingAcknowledged, audio session, another real seat not through the briefing
  briefing --> micCheck: BriefingAcknowledged, audio session, every real seat through the briefing
  held --> micCheck: the last real seat finishes the briefing, or is withdrawn
  micCheck --> ready: MicCheckCompleted (passed) or MicCheckSkipped
  ready --> playing: RoundStarted
  playing --> finished: GameCompleted
  consent --> withdrawn: ParticipantWithdrawn
  demographics --> withdrawn: ParticipantWithdrawn
  briefing --> withdrawn: ParticipantWithdrawn
  held --> withdrawn: ParticipantWithdrawn
  micCheck --> withdrawn: ParticipantWithdrawn
  ready --> withdrawn: ParticipantWithdrawn
  playing --> withdrawn: ParticipantWithdrawn
  note right of ready
    Audio session: part 2 of Mic check and calibration,
    CalibrationReady, then the turns start by themselves
  end note
  declined --> [*]
  withdrawn --> [*]
  finished --> [*]
```

- **Order.** A new session runs consent → demographics (**About you**) → briefing → mic check (`ONBOARDING_STEPS`). The session logs its steps in `OnboardingStarted`, and `nextOnboardingStep` follows that list, so a session started before this order (consent → mic check → demographics → briefing) keeps its own.
- **Consent** is an accordion: one sub-section per `## ` section of `config/consent.md`, each with the one statement that confirms it (`section` in `config/consent.json`). The participant goes through every sub-section before **I agree — continue**. `consentSections` splits the text, and the server refuses to create a session unless every section has exactly one statement and every statement a section.
- **Mic check & calibration (audio sessions only).** The last step. It applies only to real participants who ticked the audio item. **No seat may start its mic check, and so no microphone opens, until every real seat has finished the steps before it**: consent, the questionnaire and the briefing (the mic check hold, `micCheckHoldSeats`, [AUDIO.md § 8](AUDIO.md#8-recording-lifecycle)). In an older session only consent holds. A decliner keeps the hold until the facilitator withdraws that seat. Part 1 is the player's own mic check, which ends the onboarding for that seat. Part 2 is the button **I'm ready for the calibration** (`CalibrationReady`). Once every seat is through its onboarding and every recorded seat is ready, the server starts the calibration by itself ([AUDIO.md § 9](AUDIO.md#9-calibration)). The facilitator can skip one seat's mic check (`MicCheckSkipped`), and that seat is then not recorded. Fake players and agents have no mic check.
- A disabled onboarding step is skipped (consent then shows status `skipped`). **Keep consent enabled for real sessions.**
- **No telemetry before consent, nor after a withdrawal.** UI telemetry for a seat starts only once its consent is `given` (or `skipped`), and stops when the seat is withdrawn. Outside that span only operational events are recorded. The live hover signal (`presence`, never stored) follows the same rule, so the facilitator does not see it either.
- If a player **declines** consent, the seat is blocked and the facilitator is alerted. Round 1 cannot start until every active seat is ready. The decliner's remaining records can be erased afterwards (see [DATA-MANAGEMENT.md § 7](DATA-MANAGEMENT.md#7-consent-design)).
- A **withdrawn** seat is excluded from round completion and its intents are rejected (`seat_inactive`).
- *Unbound → bound* happens only in the lobby. Once onboarding has started, seats are locked.
- A **fake player** (a test client the server created, § 13) goes *unbound → fake*: `SeatBound` with `fake: true` and no participant code. It skips consent, demographics and briefing, so no answers are ever made up, and counts as ready as soon as onboarding starts.
- In a **simulated session** every seat goes *unbound → agent* when the session is created (`AgentBound`). Agents have no participant code and no onboarding, and a browser can never be bound to their seats.

## 8. Projections: who sees what

The full `GameState` exists only on the server. Each recipient gets a **projection**:

```mermaid
flowchart LR
  LOG[("Event log")] -->|reduce| GS["GameState<br/>all seats, codes, plans,<br/>actions, resolutions"]
  SC["Boards of the session<br/>(from SessionCreated)<br/>public map + layers<br/>Ka, Kb, Kc, Kd"]
  GS --> V1["playerView seat 1"]
  GS --> V2["playerView seat 2"]
  GS --> V3["playerView seat 3"]
  GS --> V4["playerView seat 4"]
  GS --> FV["full GameState<br/>+ seat monitor figures"]
  SC -->|public map + seat 1's own layer only| V1
  SC -->|public map + seat 2's own layer only| V2
  SC -->|public map + seat 3's own layer only| V3
  SC -->|public map + seat 4's own layer only| V4
  SC -->|all four layers| FV
  V1 --> B1["Seat 1 browser"]
  V2 --> B2["Seat 2 browser"]
  V3 --> B3["Seat 3 browser"]
  V4 --> B4["Seat 4 browser"]
  FV --> FD["Facilitator dashboard<br/>composite + mirrors"]
```

| Information | Own player | Other players | Facilitator |
| --- | --- | --- | --- |
| Public map (land, water, lost and bought cells), province rules, the skin | ✓ | ✓ | ✓ |
| This round's weather forecast (`map.weather`; setup rounds 2 to 5 only) | ✓ only the seat holding layer Ka (aligned: the water board; separated: the seat that must warn it), otherwise `null` | ✗ `null` | ✓ |
| What the weather did, after the round (`summary.weather`, public map history) | ✓ | ✓ | ✓ |
| Bars, system health, the collapse line | ✓ | ✓ | ✓ |
| The player's own knowledge layer (`map.layer`) | ✓ | ✗ never sent | ✓ (all four layers) |
| The player's power (its role) | ✓ | ✓ | ✓ |
| The player's layer | ✓ | if `showOtherLabelsToPlayers` | ✓ |
| The K/P codes next to them | if `showOwnLabels` | if `showOtherLabelsToPlayers` | ✓ |
| The power the player proposes for, and who holds it (`me.proposesFor`) | ✓ | ✗ | ✓ |
| The seat holding the layer that fits the player's own power (`me.layerHolder`, AR-76) | if `showLayerHolder` | ✗ | ✓ |
| The part of the round (`roundPart`: `propose` / `act` / null) | ✓ | ✓ | ✓ (`GameState.roundPart`) |
| Proposals (hatched marks; only live ones: a replaced or revoked proposal leaves the list) | ✓ | ✓ (proposer only if `showActorToPlayers`) | ✓ with seat and time |
| Whether the player has a live proposal this round (`me.proposed`, `others[].proposed`) | ✓ | ✓ (also when proposers are hidden) | ✓ (`seatsYetToPropose`) |
| Planned uses | ✓ | ✗ never sent | ✓ |
| Whether the player has locked in | ✓ | ✓ | ✓ (and who locked it in) |
| Locked-in uses | ✓ | in the round summary, once the round resolved (seat only if `showActorToPlayers`) | ✓ |
| What a use did (e.g. "delivered 8 (well site)") | own uses only | ✗ | ✓ |
| Private score | ✓ live | at the end of the stage | ✓ live |
| Proposal counts | ✓ | if `showOthersProgress` | ✓ |
| Connection / ready status of seats | ✓ | ✓ | ✓ (+ focus, idle, latency, hover) |
| Participant code (+ study contact for takedown) | only on the end / withdrawn screen | ✗ | ✓ |
| Demographic answers | ✗ (only sends them) | ✗ | ✗ live (only "submitted ✓"); in exports only |
| Consent answers | ✗ | ✗ | consent status only |

`playerView` is the **only** code path that builds a message for a player. The round summary in it shows the other seats' uses and the net change of each cell, but not what another seat's use did, because "delivered 8 (well site)" would give that seat's layer and score away ([GAME-RULES.md § 8](GAME-RULES.md#8-what-players-see)). The automated tests check that no player's messages ever contain another seat's layer, plans or effects, or a board file.

Since rule set 15 a layer also changes the shared outcome: the crop yields and habitat values weigh the Farms and Nature bars, and a well on a well site pumps only its own cell ([GAME-RULES.md § 4](GAME-RULES.md#4-powers-and-knowledge-layers)). The server, which holds every layer, still sends only outcomes: the weighted bars (`health`) and, in the round summary, the provinces that dried out (`untended`). The browser works out a use's reach, the drying and the health forecast with `KnownBoard`, the fields of the player's own layer and nothing else (`knownOf`, `knownOfLayer`), and shows the forecast as a change on the server's bars.

The facilitator's `dashboard` message carries the full `GameState`, including fields the reducer derives for the server's own use (`audio.pauses`, `audio.gameCompleteTs`, `audio.calibrationRuns`), plus the seat monitor's live figures per seat. Demographic answers are redacted from the events it is sent.

## 9. Rounds and the rules engine

**What counts as a round** is set per session (`SessionConfig.defaultRound`, overridable per round via `roundOverrides`, keyed by the session's round number):

| Rule | Ends when | Quotas |
| --- | --- | --- |
| `quota` (default) | every active seat has locked in | `decide`: uses each player plans and locks in per round (default 1, 1–5, the same for every seat). Proposals have no quota: one live proposal per seat in Part A, fixed (`PROPOSALS_PER_SEAT`); `quota.propose` is kept in the schema (default 1) so older configs read, and is ignored |
| `manual` | the facilitator ends it | the same slots |
| *(any)* + `timeLimitSec` | additionally when the time limit (default 120 s, paused time excluded) elapses | — |

**The two parts of a round.** Whichever the rule, a round opens in **Part A** (`RoundStarted.part` = `propose`; `openingPartOf` in `rules/roundRules.ts`, after the stage's `LabelsAssigned`) whenever an active seat holds a layer: since rule set 14 in both conditions (aligned, each seat's proposal is a use of its own power: its announced plan); up to rule set 13 only when some seat's layer fit another seat's power. Every active seat (bound, not withdrawn; a disconnected one still counts) must hold a live proposal; a new one replaces its earlier one (`ActionRevoked` `by` = `replaced`, then `ProposalMade`). After each proposal and each withdrawal, `SessionManager.afterAction` asks `everyoneHasProposed`; when it holds, it appends `RoundPartChanged` (`reason` = `all_proposed`, with `msSinceRoundStart`: how long Part A took). The facilitator's `round:act` appends it at once (`reason` = `facilitator`, with their note and `waitingFor`). Part B (`act`) is the round as before: plan, lock in, resolve. Only a round where no seat holds a layer opens in Part B. **One clock:** `timeLimitSec` covers both parts; the round timer is armed once at `RoundStarted` and is not touched by the part change. If it fires in Part A, the round ends as below with no plans: every use is a pass.

```mermaid
flowchart LR
  RS["RoundStarted"] -->|part = propose| A["Part A<br/>ProposalMade<br/>(+ ActionRevoked: replaced)"]
  RS -->|part = act| B
  A -->|everyoneHasProposed<br/>or round:act| PC["RoundPartChanged"] --> B["Part B<br/>UsePlanned · DecisionMade · SeatLockedIn"]
  A -->|time limit / End round| E["round ends: every use a pass"]
  B --> E2["round ends (below)"]
```

A round never ends with seats left hanging: the time limit and the facilitator's *End round* first lock in every active seat that has not locked in, with what it planned (`lockedBy` `time_limit` or `facilitator`; an empty slot is a pass). Then the server resolves the round:

```mermaid
flowchart TB
  A["the last active seat locks in<br/>(rule quota)"] --> R
  T["the time limit runs out<br/>(paused time excluded)"] --> L
  F["facilitator: End round"] --> L
  L["every seat not locked in is locked in<br/>with what it planned<br/>DecisionMade + SeatLockedIn"] --> R
  R["resolveCurrentRound<br/>the game rules, run once"] --> RR["RoundResolved"]
  RR --> RC["RoundCompleted"]
  RC -->|last round of a stage| SC["StageCompleted<br/>collapse check, scores revealed"]
  SC -->|last round of the session| GC["GameCompleted"]
```

**Validation pipeline.** Every intent (`propose`, `plan`, `lock`) passes an ordered list of validators (`rules/validators.ts`). The first rejection wins and is logged as `IntentRejected` with a machine-readable reason:

| # | Validator | Rejection reason |
| --- | --- | --- |
| 1 | `roundIsActive` | `round_not_active` |
| 2 | `notPaused` | `paused` |
| 3 | `seatIsActive` (bound, not withdrawn) | `seat_inactive` |
| 4 | `notLockedIn`: no plans or lock-ins once the seat has locked in | `locked` |
| 5 | `rightPartOfRound`: proposals only in Part A; plans and lock-ins only in Part B | `proposals_closed` / `propose_first` |
| 6 | `targetOnBoard`: every cell and line of the use is on the map | `unknown_region` |
| 7 | `quotaAllows`: a planned use goes into one of the round's slots (proposals have no quota: a new one replaces the seat's earlier one) | `quota_exhausted` |
| 8 | `useAllowed`, the game's check: a proposal is a use of the power the proposer's layer fits, a planned use one of the seat's own power, and a lock-in's uses hold together; each through `checkUse` (`game/uses.ts`) with `roundInfoFor` (`game/session.ts`): a Shelter needs a round with weather, and no power may use the target it used in the previous round of the stage (the repeat rule; the lock-in drops such a use like any other invalid one) | `rule` |

A planned use never needs a proposal first. `DecisionMade.priorProposals` records which seats had proposed that same use earlier in the round, so the relationship can still be analysed.

**Resolution.** Uses change nothing while the round runs. When it ends, the server runs the session's game rules once (`resolveCurrentRound` → `resolveRound`: the round's weather and every locked-in use, in a fixed order) and records the whole result in `RoundResolved`: every change to every cell with its step and the decisions that caused it, the map after the round, the bars, system health and every seat's points. The reducer only applies that record, so a past session never changes when the rules do. Undo is a new event: `ActionRevoked` withdraws a proposal (the facilitator's, or the seat's own replacement), and `SeatUnlocked` marks a seat's locked-in uses revoked before the round resolves, so they never reach the resolution. Details and the rule set itself: [GAME-RULES.md](GAME-RULES.md).

## 10. Timing model

| Timestamp | Clock | Precision | Use |
| --- | --- | --- | --- |
| `serverTs` | server, `performance.timeOrigin + performance.now()` | sub-ms, monotonic within one server run | Ordering and durations of events (authoritative) |
| `serverWall` | server wall clock (ISO-8601 UTC) | ms | Human-readable copy |
| `clientTs` | client clock **corrected to server time** | ~RTT/2 (≈ 1–5 ms on a LAN) | When the player actually clicked or hovered |
| `durationMs` | measured on the client | ms | Time spent on screens and panels, hover durations |

Clients estimate their clock offset with an NTP-style exchange (5 samples on connect, again every 60 s; see [NETWORKING.md § Clock synchronisation](NETWORKING.md#8-clock-synchronisation)). Each push of state is acknowledged with `state_received` telemetry. That makes the **reaction time** (from seeing the latest state to acting) computable exactly; `actions.csv` includes it as `reaction_ms`. The time a round's Part A took is `RoundPartChanged.msSinceRoundStart` (active time, pauses excluded), exported as `propose_ms` in `rounds.csv` next to `part_b_ts` (the server time Part B began).

## 11. Persistence, recovery and reproducibility

- The **event log is the database of record.** `GameState` is never persisted; it is rebuilt from the log whenever a session is loaded.
- **Two database files.** Sessions with participants live in `data/wkwa.db`, simulated sessions in `data/wkwa-sim.db` (same schema, same passphrase). Every API call and *Resume* finds the right file from the session id.
- **Server restart:** start the server again, enter the passphrase, then use *Resume* on the dashboard (`session:resume`). The server broadcasts `rehello`, and every player browser re-claims its seat with the reconnect token stored in `localStorage` (see [NETWORKING.md § 7](NETWORKING.md#7-disconnects-and-reconnects)). Durations keep counting from the logged timestamps.
- **Switching sessions** (create or resume another, an erasure's reload, a deletion) sends `detached` to the seated browsers: they keep their tokens, so resuming the session again gives every player their seat back.
- **Reproducibility:** `SessionCreated` stores the full effective configuration, the scenario id, version and **SHA-256 hash**, the three board files whole (`boards`), the skin, the id and version of the game rules, and the harness version and git commit. Each round's weather is recorded in `RoundStarted` and its resolution in `RoundResolved`. Together with the event log, that is enough to replay exactly what every participant saw, even after the scenario files, the skin or the rules have changed.
- **Encryption at rest:** the SQLite file is encrypted with SQLCipher. The passphrase is typed at start-up and never stored (see [DATA-MANAGEMENT.md](DATA-MANAGEMENT.md#9-encryption-and-key-management)).

## 12. Extension guide

The harness is meant to be extended; the water game is built on it through these same extension points. For each one: **where** to change it, and what to keep in sync.

### Change the game rules

The water game's rules are pure code in `packages/shared/src/game/`. **Each seat's power and knowledge layer are defined in one role file in `game/roles/`** (its numbers, its use and checks, its resolution step and points, its layer's board-file field and view; the contract is `roles/role.ts`, the list `roles/index.ts`); the map's numbers are in `model.ts`, all of them together in `LET_IN` (`numbers.ts`), the weather in `weather.ts`, and the order of the steps in `resolveRound` (`resolve.ts`). Keep them pure and deterministic (no clock; randomness only from a seed, as in `weather.ts`), so the server and the tests get the same answer. Bump `version` of the rule set in `rules.ts`, or add a rule set to `GAME_RULES` for a variant that should stay selectable; update the tests in `packages/shared/test/game.test.ts`, run `npm run docs:generate`, and update [GAME-RULES.md](GAME-RULES.md) (step by step in its § 12). A change of numbers or of the resolution needs nothing else in the harness: the server records each round's result, so past sessions stay as they were. A new or changed power or layer is a role file, its names in every skin, and its look on the play screen in `apps/client/src/map/roleLook.tsx` (icon, option tiles, piece glyph, layer mark); the action pool, the tool, the board and the facilitator's maps read the roles and need no change. The player's forecast (`forecastRound` in `game/forecast.ts`) runs `resolveRound` itself, so it follows any change of the resolution without edits.

### Change the stages or the conditions

The stage plan is in `packages/shared/src/stages.ts` (`stagePlan`), driven by `config.game` (setup step 01). The events that start and end a stage are built in `game/flow.ts` (`stageStartFor`, `stageCompletionFor`). A new setting goes in `GameSetupSchema` in `config.ts`; run `npm run docs:generate` (the config table and the `StageStarted` payload).

### Add a harness validator

Restrictions on what a use may be (e.g. "the water board's two uses must be for different provinces") belong in `checkUse` in `game/uses.ts` (above). A check on the intent itself goes in `packages/shared/src/rules/validators.ts`:

1. Write a `Validator`: `(state, seat, intent)`, where `intent` is `{ kind: "propose" | "plan" | "lock", use, slot }`. Return `{ ok: false, reason: "rule", detail }` to reject.
2. Add it to `DEFAULT_VALIDATORS` (order matters; the first rejection wins).
3. Add a unit test in `packages/shared/test/rules.test.ts`.

Labels and the stage are available in the state (`state.seats[seat].k` / `.p`, `currentStage(state)`), so rules like "in the practice, only proposed uses may be planned" are validators too.

### Add an agent policy (simulated players)

1. Write a policy with `definePolicy({ id, version, name, description, params, act })` in `packages/shared/src/simulation/policies.ts` (a commented template is at the top of the file). `act(view, ctx)` gets the seat's `PlayerView` and returns one action, `{ kind: "propose", use }`, `{ kind: "plan", slot, use }` or `{ kind: "lock" }`, or `null`. `ownUses(view, slot)` and `proposableUses(view)` list every valid use; `randomTurn` is the random baseline.
2. Add it to `BUILT_IN_POLICIES` in the same file. It then appears in setup step 03.
3. Use `ctx.random()` for every random choice (never `Math.random()`), and `ctx.memory` for anything to remember between turns.
4. Add a unit test in `packages/shared/test/simulation.test.ts` and run `npm run docs:generate` (§ 14 lists every policy and its parameters).
5. Bump `version` whenever the behaviour changes. Each seat logs the version it ran with in `AgentBound`.

### Add a round rule

1. Add its completion test to `roundIsComplete` in `packages/shared/src/rules/roundRules.ts`.
2. Add its id to the `rule` enum of `RoundSpecSchema` in `config.ts`.
3. Run `npm run docs:generate` (the config table and the `RoundStarted` payload change).

The two parts of a round (Part A propose, Part B act) work beside the rule, not as one: which part a round opens in is `openingPartOf`, when Part A is done is `everyoneHasProposed` (both in `roundRules.ts`), which intents each part allows is the `rightPartOfRound` validator, and the payloads are `roundStartFor` (`part`), `partChangeFor` and `replacedProposalsFor` in `game/flow.ts`. To change a part (e.g. a limit of its own), change those and the reducer's `RoundStarted` / `RoundPartChanged` cases, and keep a missing `part` meaning `act` so old logs replay.

### Add a new action type (e.g. `veto`)

1. Add the kind to the `intent` message's `kind` in `protocol.ts`, to `IntentKind` in `rules/validators.ts` and to `IntentRejected.kind`. If it is recorded as an action, add it to `ACTION_KINDS` in `labels.ts`, and a quota field to `RoundSpecSchema.quota` if it needs a cap.
2. Add an event definition (`VetoMade`) to `EVENT_DEFS` with metadata and an example, and build its payload in `game/flow.ts`.
3. Handle it in `SessionManager.processIntent` and in the reducer. TypeScript's exhaustiveness check flags the missing `case`.
4. Give it a choice in the player's action pool and a glyph for its chips on the map (`map/roleLook.tsx`: `OPTION_LOOK`, `chipGlyph`), with a colour or pattern from [UI-RULES.md § 3.5](UI-RULES.md#35-reserved-meanings).
5. Include it in `actions.csv` (`exportColumns.ts` `kind` description and the exporter).
6. Regenerate the docs and update the briefing text (`config/briefing.md`).

### Add an event type

1. Add an entry to `EVENT_DEFS` in `events.ts`: summary, trigger, actors, data class, frequency, payload schema with `.describe()` on every field, and an example.
2. Handle it in `applyEvent`, even if it does not change state.
3. Emit it from `SessionManager`. For an event about one seat, set `seat` **and** `participantCode` in the envelope so erasure finds it. **Never put a participant code in a payload.**
4. Run `npm run docs:generate`. DATA-TYPES.md and the codebook pick it up automatically.

### Add a telemetry type

1. Add an entry to `TELEMETRY_DEFS` in `telemetry.ts`.
2. Emit it from the client (`apps/client/src/net/` telemetry batcher).
3. Run `npm run docs:generate`. Weigh the addition against the data minimisation principle ([DATA-MANAGEMENT.md](DATA-MANAGEMENT.md#8-data-minimisation-decisions)).

### Add a socket message

1. Write its zod schema in `packages/shared/src/protocol.ts` (`.describe()` the fields) and add it to the namespace's schema table (`PLAYER_SCHEMAS` or `FACILITATOR_SCHEMAS`).
2. If it has an acknowledgement, add its type to `PlayerAcks` (or a result to `FacilitatorResults`) in `socket.ts`. A server→client message goes in `PlayerServerToClient` / `FacilitatorServerToClient`.
3. Add its entry to `MESSAGES`, under its namespace and direction (description, acknowledgement, what is logged; the schema is taken from the table). Until steps 1–3 agree, the shared package does not compile.
4. Handle it in `net/hub.ts` (`seatCmd`, `cmd` or `act`: the schema is looked up from the table) and send it from the client; the compiler checks the name, the payload and the acknowledgement at both ends.
5. Run `npm run docs:generate` (the message catalogue in NETWORKING.md).

### Add a scenario / map

A scenario is the set of boards one group plays: a practice board and two matched boards, A and B.

```
scenarios/<id>/
  scenario.json   { id, title, version, description,
                    boards: { practice: "practice.json", a: "board-a.json", b: "board-b.json" } }
  practice.json   a board file: { id, title, version, description, size: { cols, rows },
  board-a.json      land, water, ground, habitat (rows of characters, top row first, column A first),
  board-b.json      wellSites, yields (one character per 2 × 2 block), weatherSeed, startRules? }
```

- The three boards must have the same size, even in both directions (provinces are quarters, crop yield is per 2 × 2 block), at most 26 × 26 cells. The `let-in` boards are 6 × 6.
- The server checks every board when it loads the scenario (sizes, characters, well sites on the map). A broken scenario is listed with its error in setup step 01 and cannot be chosen.
- The `let-in` boards were generated by `npx tsx scripts/boards.ts` from fixed seeds; edit the script rather than the files, and run it with `--check` to compare. Version 3's habitat and crop-yield layers of boards A and B were set by hand after bot runs; the script keeps them in its `TUNED` table and writes them over the searched layers. Board files are excluded from the formatter (`biome.json`), so the rows stay one per line.
- Details: [GAME-RULES.md § 10](GAME-RULES.md#10-board-files-and-scenarios).
- Bump `version` whenever you change a board or the scenario. The board files are stored whole in `SessionCreated`, with the scenario's hash, anyway.

### Change a skin or the briefing

1. A skin is `config/skins/<id>.json` (schema `SkinSchema` in `game/skin.ts`, the file named after its `id`): every name a player sees, and no numbers or rules. The server lists it in setup step 01 (`GET /api/skins`); a broken skin file is left out with a warning in the server log.
2. The briefing `config/briefing.md` uses placeholders that `composeBriefing` fills when a session is created: `{{skin.…}}` (e.g. `{{skin.powers.Pa.name}}`), `{{numbers.…}}` (the rules' numbers, e.g. `{{numbers.collapseLine}}`) and `{{config.…}}` (the session's settings). A placeholder that names nothing stops the session from being created, so a typo never reaches a participant.
3. `packages/shared/test/skins.test.ts` checks every skin: names only, every use named, the briefing composed with no placeholder left. `apps/server/test/content.test.ts` composes the shipped briefing the way the server does at **CREATE SESSION**, with every skin and a session's settings.

### Keeping documentation and data contracts in sync

| Changed | Run / update |
| --- | --- |
| Any schema in `packages/shared` | `npm run docs:generate` (tests fail if you forget) |
| The game rules (a number in `LET_IN` or a behaviour) | bump `version` in `game/rules.ts` → `npm run docs:generate` (the rules table in GAME-RULES.md § 9) → update GAME-RULES.md §§ 4–7 |
| The `let-in` boards | edit `scripts/boards.ts` (it also writes `scenario.json`: bump the versions there) → `npx tsx scripts/boards.ts` (hand-set layers of A and B: the `TUNED` table) → a bot run of `scripts/playtest` to check the balance targets |
| A skin or the briefing's placeholders | `npm test` (`skins.test.ts` composes the briefing with every skin) |
| Export columns | `exportColumns.ts` → exporter → `npm run docs:generate` |
| Consent text | bump `version` in `config/consent.json` (the text hash is logged anyway) |
| Demographic questions | bump `version` in `config/demographics.json` |
| Data collected (new field/type) | update the inventory in DATA-MANAGEMENT.md and check it against your ethics approval |

## 13. Testing strategy and bots

| Layer | Tool | What is checked |
| --- | --- | --- |
| Rules | Vitest (`packages/shared/test`, mainly `rules.test.ts`) | Powers and onboarding; stages (rounds numbered through the session, a fresh board per stage, the stage's layer for each power, the collapse check once per stage); plans only of one's own power and in the round's slots, lock-ins and round completion, proposals aimed at the seat holding the power, the time limit and the facilitator locking in what was planned, unlock, revoke, pause, the `manual` rule, overrides and 1–5 uses per round, withdrawn seats, custom validators; deterministic replay (the resolution replayed, never recomputed); projection asymmetry (own layer only, other seats' plans and the effects of their uses hidden, proposers and layers per visibility setting); participant-code checksums |
| Game | Vitest (`packages/shared/test/game.test.ts`, `skins.test.ts`) | Geometry (provinces, 2 × 2 blocks, side neighbours); board files (every layer read, broken boards refused with a readable error); uses checked against the power and the map; the seeded weather; each step of the resolution (one-round uses, protection and intensive farming cancelling out, intensive farming sparing farms at 1, well sites and a cell's last level shared between wells, tending only by a use that reaches 2 cells of a province, dead cells, the weather rounds), bars, health and points (the water board's 2 at the ideal and 1 moved closer, each power from its own uses only), the repeat rule, what each decision did; skins hold names only, name every use and compose the briefing with no placeholder left |
| Documentation | Vitest + `npm run docs:check` | Generated blocks are up to date; every event, telemetry type and message is documented |
| Server integration | Vitest + `socket.io-client` bots | A full default game (a practice before each of 2 setups × 6 rounds = 14 rounds, 1 use per round) with 4 bots on a temporary encrypted DB: event counts (uses, lock-ins, one resolution per round, the stages in order), powers and the layer of the first stage, rejections, reconnect + auto-pause, intent deduplication (also across a server restart), the transient "Not seated" refusal, revoke, resume from the log, **no cross-seat data leakage** (each player only ever received its own layer, and nobody else's plans or scores), no codes in payloads, logs without IPs or participant codes (a code in a request path is redacted) |
| Protocol | Vitest (`packages/shared/test/protocol.test.ts`, `apps/client/test/connection.test.ts`, `delivery.test.ts`) and the compiler | The catalogue documents exactly the schema tables' messages with the same schemas; the typed event maps check every emit and listener; the player connection, run on an in-memory fake socket, goes through `hello`, `bound`, reconnects, `detached` and `unbound`: actions are sent only while seated, resent unchanged after a reconnect and given up after their deadline, a "Not seated" refusal of a request is sent again once seated, and telemetry waits for the seat; the facilitator connection refuses a command while offline instead of queuing it, and a failed download shows the server's `error` text (`facilitator-connection.test.ts`); every REST refusal answers its status with `{ error }`, and every registered `/api` route except `/api/health` and `/api/landing` refuses a request from another computer with 403 (`apps/server/test/restErrors.test.ts`) |
| GDPR | Vitest | Wrong passphrase fails; no plaintext codes in the DB file; export files match `EXPORT_FILES` column by column; anonymised exports contain no codes; erasure removes every row, adds the register entry (the erasure and session-deletion registers are checked field by field) and never reuses seq numbers, every `reaction_ms` in the export matches the stored telemetry, and leaves `secure_delete` on with no freed pages in the file; a failed export leaves no folder; the session guard refuses each operation in each session state and busy state with the documented message (`apps/server/test/sessionGuard.test.ts`); the personal-data map covers every table of the schema that holds a code, a session id or an audio file, and after an erasure no table holds the code (`apps/server/test/personalData.test.ts`); backups are encrypted; rekey works; data folders are git-ignored |
| Live figures | Vitest (`apps/server/test/seatMonitor.test.ts` on a `SessionManager` driven directly, `apps/server/test/dashboard.test.ts` over sockets) | Telemetry is stored, and hover shown, only after consent and never after a withdrawal; what clears a seat's figures in the seat monitor (unbinding, withdrawal, mic check skipped, disconnect, end of session); mic readings kept only for a seat that may be recorded; the rule for fake players (real session, lobby, a free seat); a session switch leaves no live figures of the previous session; a pending dashboard refresh ends with its session; a session switch that fails shows that no session is attached |
| Fake players | Vitest (`apps/server/test/fake.test.ts`) | Fake players in a real session: seats logged as fake without codes, no consent or demographics recorded for them, they plan and lock in every round over the network, `fake_player` / `fakeSeats` in exports, FAKE PLAYER on the key sheet and no takedown card, refused outside the lobby and in simulated sessions, a browser can never count as fake, restored after a server restart with their pace |
| Simulated players | Vitest (`packages/shared/test/simulation.test.ts`, `apps/server/test/simulation.test.ts`) | Policy registry and parameters, the random policy (proposes, plans a valid use of its own power into each slot, locks in; `passBias`; reproducible from its seed); a whole default game with agents (7 rounds, 2 uses per seat per round) in the simulation database only, agents see only their own layer, no participant codes or consent, a run repeats exactly from its seed, per-seat policies, a failing policy is stopped and noted, simulation exports, resume after a restart |
| Browser | Playwright (`npm run test:e2e`) | That the screens drive what the server tests prove over sockets (fresh temporary DB per run): the welcome page (no button before a session, **Join live session** once one is open); the facilitator's eleven setup steps → one real player browser and three socket bots bound to the seats → consent (every accordion section gone through before **I agree — continue**) → demographics → briefing → Setup 1 (plan and propose from the action pool and the board, lock in, the round's results and the stage result on the results card) → Setup 2 on a fresh map with another layer → end screen with code → export → DATABASE → replay; a simulated session through setup (onboarding and key sheet skipped) → LIVE → export → DATABASE › Simulations; the one look (no display settings or switches) and the facilitator's title page; every Mermaid diagram in the docs parses and renders. The specs and the screenshot scenarios share `e2e/flows.ts`: `setupSession()` walks the setup by each step's `data-step` key, so a new step with defaults needs no test change |
| Audio | Vitest (`apps/server/test/liveAudio.test.ts`, `audioProcessing.test.ts`, `audioRoutes.test.ts`, `tls.test.ts`, attribution and file-store suites; `apps/client/test/audio-*.test.ts`; `packages/shared/test/audio.test.ts`, `recordingVerdict.test.ts`, `audioReasons.test.ts`), Playwright (`e2e/app-audio.spec.ts`) | The recording verdict as a table of cases, and that a seat counts as paused only when the pause is all that stops it, the reason catalogue against the schemas and the codebook, every not-recording reason's answer to an audio message (accepted or refused, with its text; `audioRefusal.test.ts`), the recording controller's transitions as a table (state and input → next state and the track start or stop it causes), the mic-check attempt on a fake clock, the encrypted store (round trip, tampering, truncation, no plaintext on disk), every ingest gate, the onboarding order and the mic check hold (until every seat is through the briefing; by consent only in an older session), the ready seats and the automatic calibration start, calibration timers, pause and resume, track lifecycle, attribution against synthetic headset and laptop-like mixes with known truth, the export of a clean track with a damaged record, the `.partial` export folder and its clean-up at start, erasure (overlap partners stripped) and the busy check; the welcome page and `LANDING_PORT` (`tls.test.ts`); a real Chromium with a fake microphone that plays a synthetic voice goes through the hold, mic check, **I'm ready for the calibration**, the automatic calibration, a round, pause and game complete, with fake players on the other seats (tracks only for real seats, takedown cards only for them, the session marked in DATABASE) |
| Playtests | `scripts/playtest/` (`npx tsx`), Vitest (`tests/playtest/playtest.test.ts`) | Not a test of the code but of the game's balance: bot policies (`greedy`, `oracle`, `idle`, `blind`) and LLM games (four `claude -p` players, then a judge) play whole let-in sessions with the shared rule functions, outside the server, and `analyse.ts` reports each layer's value and four balance targets. The Vitest suite plays a session through the shared reducer and through the playtest engine side by side and checks that every round matches. Results go to `data/playtest/` (git-ignored); design probes, not participant data. Details: `scripts/playtest/README.md` |
| Screenshots | Playwright (`npm run screenshots -- capture`, own project, not run by `test:e2e`) | Not a test: five scenarios (a full session with 4 player browsers, one player PC with three fake players, a simulation, microphone problems, a session played by bots with audio) take the shots listed in `e2e/screenshots/catalogue.ts` at 1920 × 1080 and compare them with the published versions. `publish` files a real change as a new version (`name-v2.png`, …) in `docs/img/server/` (facilitator) or `docs/img/client/` (players), so old versions stay; the gallery [docs/img/SCREENSHOTS.md](img/SCREENSHOTS.md) is generated from the version history `docs/img/screenshots.json`. Setup shots are named by step key (`server/setup-<key>`). Workflow: the `/screenshot-app` skill |

`npm run test:coverage` runs the unit tests with a coverage report (`coverage/`); it is not enforced, and the speed checks of the attribution tests are skipped under it.

Three kinds of non-human players exist, for different purposes:

| | Bots (`npm run bots`) | Fake players | Simulated players (agents) |
| --- | --- | --- | --- |
| Started by | a separate command | the server, from setup step 08 (one per seat) | the server, when a simulated session is created |
| Connect over the network | yes, like a browser | yes, like a browser (loopback) | no, they run inside the server |
| Session type | real | real | simulated |
| Onboarding | consent, demographics, briefing (made-up answers) | skipped | none |
| Participant code | yes (`WK-…`) | none | none |
| Marked in the data | **no**: indistinguishable from a person | `SeatBound.fake`, `players.csv` `fake_player`, `session.json` `fakeSeats` | `AgentBound`, simulation database |
| Stored in | participant database | participant database | simulation database |
| Use | load tests, `--auto` rehearsals | trying a real session without a group of people | testing game rules with policies |

A fourth kind, the **playtest** bots and LLM players of `scripts/playtest/`, never touches the server or a database: they call the shared rule functions directly and write files to `data/playtest/` (row *Playtests* above).

Prefer fake players over bots for rehearsals: their data is marked, and no consent or demographic answers are invented.

**Bots** (`npm run bots -- --count 3`) are test players for **real** sessions. They connect like real browsers, complete onboarding and play at random (`randomTurn`, as the random policy): in Part A of a separated round each proposes once, in Part B it plans and locks in. Use them to rehearse a session alone: run 3 bots, play the fourth seat yourself, and watch the dashboard. They are not the same as **simulated players** (§ 14): bots test the network path of a real session and are stored in the participant database, while agents run inside the server, follow a policy and are stored in the simulation database.

| Flag | Default | Meaning |
| --- | --- | --- |
| `--url` | this laptop: `https://localhost:3000` if the server speaks HTTPS, else `http://` (port from `PORT`) | Server to connect to. Over HTTPS the bots accept the server's self-signed certificate without checking it. |
| `--insecure` | off | Accept an unchecked (self-signed) certificate from a server on **another** machine; on this laptop (`localhost`, `127.0.0.1`, `[::1]`) it is accepted anyway |
| `--count` | `3` | Number of simulated players |
| `--delay` | `1500-5000` | Random pause between a bot's actions (ms, `min-max`) |
| `--auto` | off | Also act as facilitator: create a session if none is attached, bind every client (bots **and** humans) to the next free seat, shuffle the powers, start onboarding and each round. **Never use during a real session.** |
| `--audio` | off | Test microphone recording: tick the audio consent item, pass the mic check and upload synthetic 16 kHz audio (a noise floor with speech-like bursts, louder in the bot's own calibration turn, with 22 dB of crosstalk). With `--auto` it also creates an audio session. Each bot clicks **I'm ready for the calibration** after its mic check (and again after a redo), so the calibration starts by itself. Without it, a bot in an audio session declines the audio item and waits. The bursts are not a real voice, so the speech model finds no speech in them: start the server with `WKWA_SPEECH_MODEL=off` to attribute bot audio by energy (the e2e server does this). |
| `--seats` | `4` | Seat count of the session `--auto` creates |
| `--round-pause` | `3000` | Pause (ms) `--auto` waits between rounds |
| `--admin-token` | – | `ADMIN_TOKEN` when the server is on another machine |

## 14. Simulated players

A **simulated session** is played by software **agents** instead of people. The facilitator chooses *Simulated players* in setup step 03 (**Who plays**, with the agents' settings); consent, client binding, participant codes and the key sheet are then skipped, and the session is stored in the **simulation database** (`data/wkwa-sim.db`, see [DATA-MANAGEMENT.md § 17](DATA-MANAGEMENT.md#17-simulated-sessions-and-the-simulation-database)).

The agents of the design checks (floor, ceiling, observer) are not written as server policies yet; the balance runs so far use the playtest bots outside the server (§ 13, *Playtests*). The harness provides the frame for them: a small interface (`PlayerPolicy`), a registry, a runner that plays the agents, and two baseline policies (`random` plays the water game at random, `idle` never acts).

### How an agent takes a turn

```mermaid
sequenceDiagram
  autonumber
  participant T as Timer (pause from minDelayMs to maxDelayMs)
  participant RUN as SimulationRunner
  participant P as Agent policy (seat 2)
  participant SM as SessionManager
  participant DB as Simulation database
  participant F as Facilitator dashboard
  T->>RUN: seat 2's turn
  RUN->>RUN: round active, not paused, seat active?
  RUN->>P: act(playerView of seat 2, context)
  alt returns an action
    P-->>RUN: plan slot 1, a well at B2
    RUN->>SM: intent(seat 2, plan slot 1, well B2), like a player's click
    SM->>SM: same validators and quotas
    SM->>DB: append UsePlanned or IntentRejected
    SM-->>RUN: ack
    RUN->>P: onFeedback(accepted or rejected) [optional]
    SM->>F: push dashboard
  else returns null (pass)
    P-->>RUN: null
  end
  RUN->>T: schedule seat 2's next turn
```

- **Same information as a person.** The policy gets the seat's `PlayerView`: the projection a player's browser would receive (§ 8), with the public map and only its own knowledge layer. Information asymmetry between seats holds for agents too.
- **Same rules as a person.** An agent cannot change the state; it can only return one action per turn (propose, plan or lock in), which goes through `SessionManager.intent`, the validators and quotas, and is logged with the same event types (`ProposalMade`, `UsePlanned`, `DecisionMade`, `SeatLockedIn`, `IntentRejected`). It plays the same two-part rounds: an agent must propose in Part A (or the round waits for it, like a person) and plan and lock in in Part B; the `random` policy does both. Facilitator controls (pause, end round, move to Part B, unlock, revoke, withdraw, powers) work as in a real session.
- **Turns.** While a round is running and not paused, each agent gets a turn after a pause drawn between `simulation.minDelayMs` and `maxDelayMs`. After a pass (or an error) it is asked again after at least 250 ms. Rounds end as usual: once every agent has locked in, by the time limit, or by the facilitator; later rounds and stages start by the facilitator or automatically (`roundAdvance`).
- **Errors.** If a policy throws three times in a row, its agent stops and a `SessionNote` (actor `system`) records why. The rest of the session carries on.
- **Dashboard.** Agents can act many times a second, so while they play the server sends the facilitator's full `dashboard` at most every 100 ms. New events still reach the event log one batch at a time.

### Lifecycle of a simulated session

```mermaid
flowchart LR
  C["session:create<br/>players = simulated"] --> E1["SessionCreated<br/>config with seed"]
  E1 --> E2["AgentBound × seats<br/>policy, version, params, seed"]
  E2 --> L["LabelsAssigned<br/>(powers, step 09, as usual)"]
  L --> S["simulation:start"]
  S --> E3["OnboardingStarted (no steps)<br/>StageStarted, LabelsAssigned<br/>RoundStarted 1"]
  E3 --> R["agents propose, plan and lock in<br/>through every stage and round"]
  R --> G["GameCompleted"]
  G --> X["export to exports/simulations/<br/>SessionClosed"]
```

### Reproducibility

| What | Where it is logged |
| --- | --- |
| Policy, its version and effective parameters per seat | `AgentBound` |
| Session seed (drawn at creation when left empty) | `SessionCreated.config.simulation.seed` |
| Seed of one agent | `AgentBound.seed` = session seed + `:` + seat |
| Pause range | `SessionCreated.config.simulation` |

Each agent's random choices come from its own seeded stream (`ctx.random`); the pauses use a separate stream, so the pace never changes the choices. With both pauses set to **0** the agents take turns in a fixed seat order, and a run with the same seed, settings and policy versions **repeats exactly** (a test checks this). With real-time pauses the choices are still seeded, but which agent acts first can depend on timer precision. After a server restart the agents continue with fresh streams and empty memory.

### Writing a policy

```ts
export const cautiousPolicy = definePolicy({
  id: "cautious",
  version: "1",
  name: "Cautious",
  description: "What it does, in one or two sentences.",
  params: z.object({ threshold: z.number().min(0).max(1).default(0.3).describe("…") }),
  act(view, ctx) {
    if (!canAct(view)) return null;            // round running, not paused, not withdrawn
    // view.map.cells: the public map · view.map.layer: this seat's OWN knowledge layer
    // view.me.power, view.me.plan, view.me.lockedIn · view.me.proposesFor: the power its layer fits
    // view.roundPart: "propose" (Part A: propose once, view.me.proposed) or "act" (Part B: plan, lock in)
    // ownUses(view, slot), proposableUses(view), inProposePart(view): what it may do now
    // ctx.params, ctx.random(), ctx.memory, pick(list, ctx.random)
    return null;                               // or { kind: "plan", slot: 1, use }, { kind: "propose", use }, { kind: "lock" }
  },
});
```

See [§ 12 Add an agent policy](#add-an-agent-policy-simulated-players) for where to register it. The table below is generated from the registered built-in policies.

<!-- BEGIN GENERATED: simulation-policies -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Policy | Version | Name | What it does |
| --- | --- | --- | --- |
| `random` | 4 | Random | Baseline. In Part A of a round it proposes a random use of the power its layer fits (and may replace it); in Part B it plans a random valid use of its own power into each slot, then locks in. It ignores the map and its layer. |
| `idle` | 1 | Idle | Never acts. Use it for a seat that only watches, or to test time limits and rounds the facilitator ends. |

**`random` parameters** (`simulation.params.random`):

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `proposeBias` | `number 0–1` | `0.5` | Chance, on each turn in Part A after it has proposed, of replacing its proposal with a new one (while it has made fewer than `proposals`) |
| `proposals` | `integer 0–20` | `1` | Most proposals per round, replacements included (0 or 1 = it never replaces its proposal; it always makes the one Part A asks for) |
| `passBias` | `number 0–1` | `0` | Chance of leaving a slot empty (a pass) |

**`idle` parameters** (`simulation.params.idle`): none.

<!-- END GENERATED: simulation-policies -->

## 15. Microphone audio

In a session with audio on (setup step 05), each participant's browser records its own microphone from the mic check until the game is complete, and uploads it to the server. The full design is in [AUDIO.md](AUDIO.md); this section shows where it fits.

```mermaid
flowchart LR
  subgraph Browser["Player browser"]
    REC["RecordingController<br/>starts and stops from PlayerView.audio"]
    ENG["MicRecorder<br/>worklet, 16 kHz, 5 s chunks"]
    REC --> ENG
  end
  subgraph Server["Server"]
    HUB["net/hub.ts<br/>audio:start, chunk, stop, level,<br/>calibration:ready"]
    SM["SessionManager<br/>submitAudio*, submitMicLevel,<br/>mic check hold, pause,<br/>sayCalibrationReady, auto start<br/>(CalibrationRunner: calibration)"]
    LIVE["audio/live.ts<br/>gates, dedupe, acks"]
    FS["audio/fileStore.ts<br/>encrypted .wka files"]
    DB[("SQLCipher<br/>tracks, chunks, keys")]
    JOB["audio/jobs.ts<br/>attribution worker"]
    VAD[("models/silero_vad.onnx<br/>SHA-256 checked")]
  end
  ENG -->|"chunks, acked"| HUB
  HUB --> SM
  SM <--> LIVE
  LIVE --> FS
  LIVE --> DB
  FS --> JOB
  VAD -.->|"onnxruntime-node"| JOB
  JOB --> DB
  SM -->|"AudioTrackStarted, RecordingPaused, Calibration…"| LOG[("Event log")]
```

| Topic | How it works |
| --- | --- |
| State | `GameState.audio` holds whether audio is on, whether calibration is required, whether recording is paused, every pause so far and when the game was complete (no audio captured in them is stored), how many calibrations were started, and the calibration (status, order, turns, quality; `ready`: the seats that said they are ready for the next run; `requested`: a run was asked for again). `recordingVerdict(state, seat)` is the single rule for when a seat's mic may be open, and names the reason when it may not. It is pure and shared, so the browser, the server and the facilitator views agree on both. |
| Events | Audio adds events to the same log: `MicCheckCompleted`, `MicCheckSkipped`, `AudioTrackStarted`, `AudioTrackStopped`, `Calibration*` (`CalibrationReady` from a player, `CalibrationRequested` on a redo, `CalibrationStarted` with actor `system` when the server starts it), `RecordingPaused`, `RecordingResumed` (generated list: [DATA-TYPES.md](DATA-TYPES.md)). **The audio itself is never an event.** It goes to the encrypted store, so the event log stays free of voice and its replay stays small. |
| Projection | A player's `PlayerView.audio` says whether to record and, if not, why (`notRecording`), whether the mic check is held, whether recording is paused, whether the player may say they are ready for the calibration (`canSayReady`) and whom it waits for (`waitingFor`) and, during calibration, only that player's own sentence and only in their turn. |
| Timers | The calibration starts when the room is ready: at the end of each command `SessionManager` checks `calibrationReadyToStart` and calls `CalibrationRunner.start("system")`. The turns run on **server** timers (`session/CalibrationRunner.ts`) and are logged, so they survive a slow browser and can be analysed afterwards. A redo (`CalibrationRequested`) or a restart ends a running calibration (a restart logs `CalibrationSkipped`, `cancelled: true`); everyone then says again that they are ready. |
| Processing | Attribution is a job in a `worker_thread`, started from the DATABASE tab after the session. It reads the encrypted tracks, detects speech per mic with the Silero VAD model and decides per 10 ms which seats speak by comparing the mics' levels (a gate, [AUDIO.md § 10](AUDIO.md#10-speaker-attribution)), writes derived results and cleaned tracks, and never touches the raw audio. The model (`apps/server/models/silero_vad.onnx`, MIT licence) ships in the repository and is checked against its SHA-256 before use; `onnxruntime-node` is loaded only inside the worker, never by the game server. If the model cannot be loaded, or `WKWA_SPEECH_MODEL=off`, speech is detected by energy and the quality report says so. |
| Session guard | `session/sessionGuard.ts` decides, for session deletion, participant erasure, audio deletion, starting an attribution and exporting audio, whether the session's stored data may change now. Every operation checks first whether the session is still running (attached and not yet game complete, closed or aborted), then whether an attribution of it is queued or running or an audio export of it is being written, and is refused over REST (409) if so, so no job reads files that are being deleted. The guard also releases the session before a deletion and reloads it after an erasure (if the reload fails, the session is detached and the erasure is still reported as done). |
| Who never records | Simulated sessions (audio is forced off), fake players and agents. A seat without the audio consent item is never recorded either, and `skipped` consent never counts as audio consent. |
| Recovery | Tracks still open after a restart are closed with `interrupted`. Browsers resend unacknowledged chunks for up to 35 minutes after a track closed. |
