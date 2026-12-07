# Change log: DATA-MANAGEMENT.md

History of [DATA-MANAGEMENT.md](../DATA-MANAGEMENT.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-07 · `e9e8db2` · Onboarding: the consent form after the institution's template, answered Yes or No; the session plan on the waiting screens

- **Type:** Risk mitigation
- **Change:** § 7: each consent statement is answered Yes or No, and No to a required one offers declining at once; the sections of form v3 follow the institution's informed consent template (informed, voluntary, methods, data collection, audio, data access, publication), all required; the signature lines are replaced by the `ConsentRecorded` record, and the optional future-research item is dropped. Declining and the audio item are worded for Yes and No.
- **Reason:** The consent screen has to match the informed consent form approved for the study; the game stores no names, so it cannot take a signature.

### 2026-12-07 · `8c47121` · Docs: rule set v7, boards v3, the repeat rule, the play screen's notes, the playtests

- **Type:** Risk mitigation
- **Change:** § 3, the data inventory, gets a row for playtest results: bot and LLM games, the LLM players' answers and the judge's reviews, stored as files in `data/playtest/` (git-ignored), with no person, code or audio involved; the LLM players (through `claude -p`) are sent only the rules and the game's state.
- **Reason:** The new playtest tooling (`scripts/playtest/`, used for design steps AR-94–104) writes data outside the databases and calls an outside model; the inventory has to list every place data goes.

### 2026-12-06 · `09ffd34` · Docs: one-round powers, propose before act, the proposal feed, the fixed play screen

- **Type:** Feature
- **Change:** § 13 (generated): the new event `RoundPartChanged`, when a round moves from proposing to acting, is listed as non-personal.
- **Reason:** Separated rounds now open with a proposal part (game design step AR-89).

### 2026-12-01 · `31c3a43` · No display settings

- **Type:** Risk mitigation
- **Change:** The data inventory (§ 3) drops the row "Display settings chosen by a player", and the data-minimisation table (§ 8) adds a row saying there are no display settings, so there is no choice to store or send.
- **Reason:** The inventory must list only what the software handles. A display choice such as high contrast or a dyslexia font could hint at health data; it was kept in the browser only, and is now not made at all.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Risk mitigation
- **Change:** The data inventory (§ 3) and the data-flow diagram (§ 4) list the game's records: powers and layers per stage, proposals, plans and lock-ins, round and stage results, board files and the skin. § 11 lists the new export files (`stages.csv`, `rounds.csv`, `scores.csv`, `cells.csv`, `boards.json`) and which of them are non-personal or pseudonymous (linked to a person only through the participant code); § 10 states that an erasure leaves the round and stage results, so the erased seat's points and the map changes its uses caused remain, keyed by seat number only.
- **Reason:** Every new record needs a personal-data class and a place in the erasure procedure, and the ethics review must see what an erasure does not remove from a shared game outcome.

### 2026-11-29 · `db88031` · Docs and briefing for the water game: GAME-RULES rewritten, briefing composed per skin, generated docs

- **Type:** Feature
- **Change:** The generated table of events by data class (personal or not) lists the new game events: `StageStarted`, `RoundResolved` and `StageCompleted` as non-personal; `UsePlanned`, `SeatLockedIn` and `SeatUnlocked` as pseudonymous (tied to a seat).
- **Reason:** The water game logs plans, lock-ins, the resolution of each round and the end of each stage; every new record needs its personal-data class.

### 2026-11-20 · `2a6c8a1` · Docs: audit fixes (log redaction, failed-export clean-up, admin token storage, offline facilitator commands, action resend, REST errors, verify warning, reason catalogue, layout classes); change logs

- **Type:** Risk mitigation
- **Change:** The **Server log** row of the data inventory (§ 3) and risk 13 (§ 14) add that a participant code in a request path (`/api/participants/:code`) is replaced by `:code`. § 11 adds that an export that fails part-way removes its folder. The `verify` row of the command reference (§ 16) says a header-only orphan audio file, left by a crash at a track's start, is a warning.
- **Reason:** A look-up or erasure request wrote the participant code into the server log, and a failed export could leave an unregistered folder with codes that a takedown would not find (privacy).

### 2026-11-19 · `7f0e859` · Docs: session startup flow (welcome page, eleven setup steps, consent sections, mic check hold until the briefing, calibration readiness); change logs

- **Type:** Risk mitigation
- **Change:** § 1, § 3, § 7, § 8 and § 14 now say that microphones stay closed until every seat has consented and finished the briefing (the **mic check hold**), so the consent form, questionnaire and briefing are not recorded; § 7 describes the consent screen as sections, each confirmed by its own statement. § 4 and § 9 note that the welcome page is plain HTTP and carries no personal data; § 18 updates the fake-player controls.
- **Reason:** Recording less and confirming each part of the information separately strengthens informed consent and data minimisation (privacy).

### 2026-11-19 · `2f030b5` · Erasure: a failed reload or compaction after the commit no longer fails the erasure

- **Type:** Bug fix
- **Change:** The erasure procedure in § 10 adds that a failed vacuum (the compaction of the database file) no longer undoes the erasure: the audio files are still removed, the result says so, and the next erasure or deletion compacts the file.
- **Reason:** An erasure that had already removed the data was reported as failed when only the clean-up afterwards failed.

### 2026-11-19 · `11e83f5` · Erasure: withdraw a seat only while the erased code still holds it; reload a session the code was rebound out of

- **Type:** Bug fix
- **Change:** The erasure procedure in § 10 says a session gets no `ParticipantWithdrawn` event for the erased code if that seat was rebound to someone else since (a replaced player).
- **Reason:** An erasure withdrew the seat even when another person held it by then, which wrongly ended that person's participation (research validity).

### 2026-11-19 · `03fa07e` · Session startup: who-plays step, create step, consent sections, calibration after the room is ready, welcome page

- **Type:** Risk mitigation
- **Change:** The generated classification table lists the new events `CalibrationReady` (pseudonymous: tied to a seat) and `CalibrationRequested` (non-personal).
- **Reason:** Every logged event must have a data class, so the new calibration events are classified.

### 2026-11-19 · `ead1760` · Hover follows the telemetry consent rule; no stale dashboard after a failed switch

- **Type:** Risk mitigation
- **Change:** § 7 adds that the live hover signal (where a player points on the map, never stored) is not shown to the facilitator before consent or after a withdrawal.
- **Reason:** Hover was relayed live before consent and after withdrawal, the one live signal without the consent check (privacy).

### 2026-11-19 · `84c5b37` · Telemetry: none stored or sent from a withdrawn seat

- **Type:** Risk mitigation
- **Change:** The data inventory, the withdrawal paragraph of § 7 and the list of what is not collected say that no telemetry is stored after a withdrawal: the browser stops and drops what it had not sent, and the server discards late batches.
- **Reason:** Before, only consent was checked, so telemetry of a withdrawn participant was still stored (privacy).

### 2026-11-19 · `bee2f52` · Docs: recording controller states, mic-check attempt, session guard

- **Type:** Risk mitigation
- **Change:** § 10 says one session guard decides when the manager refuses erasure and deletion, and when a session counts as running. Session and audio deletion now say that the command-line tool only warns about a session that has not ended, and audio deletion lists the attribution and export refusals.
- **Reason:** The text said running sessions are refused for the command-line tool too, which only warns because it cannot see the running server; the document was wrong about a privacy safeguard.

### 2026-11-19 · `0126dec` · Docs: personal-data map, recording verdict, audio reason catalogue, seat gate

- **Type:** Risk mitigation
- **Change:** § 10 adds *Why no table is missed*: the tables that hold participant codes, session ids and audio files are listed once (the personal-data map), every look-up, erasure and deletion works from that list, and a test fails when a table is missing from it or still holds an erased code.
- **Reason:** The list of tables with participant codes was written in five places with nothing checking that they agreed, so a table added later could have been left out of an erasure (privacy).

### 2026-11-19 · `490686a` · Docs: headset gate engine, speech model, storage fixes

- **Type:** Risk mitigation
- **Change:** § 1, § 2 and § 8 say that who spoke when now combines a speech/non-speech model (Silero VAD) with loudness, and why that is not biometric processing (no voice description, the model's numbers are not stored). § 10 and § 11 add that an erasure removes the erased seat from the other seats' overlap partners and clears the session's job summaries, that erasure and session deletion wait for a running attribution or audio export, and that audio exports are written under a `.partial` name; risks #19, #22 and #26 reflect the headset set-up.
- **Reason:** A model now processes the voices, and the commit closes gaps where an erased seat or an unregistered folder of voice files could remain (privacy, data protection).

### 2026-11-19 · `2428109` · Docs: audio design document (AUDIO.md), docs sweep against the built behaviour and change logs (U14) (#14)

- **Type:** Bug fix
- **Change:** The text written before the build is corrected. The **consent hold** replaces "keep the room quiet during consent" and the open decliner placeholder (no mic opens until every real seat has consented). Raw deletion removes cleaned tracks too, and `--scope all` removes every audio row including speech segments (the text said they stayed). Erasure removes every seat's cleaned track and the session's attribution results (the text said they were kept). Export contents, the register entry, the `audio-deletions` command, the verify checks and the placeholder list are brought in line.
- **Reason:** The document must describe what the software does, because it supports the ethics application and the consent text. Several claims came from the plan, not the code.

### 2026-11-18 · `fefc596` · Docs: microphone audio in the data management and GDPR design (#2)

- **Type:** Risk mitigation
- **Change:** The audio design is added to the hand-written sections: summary, legal basis (separate required consent item, voice as personal data, not biometric by design), inventory rows, data-flow and lifecycle diagrams, consent, minimisation, encryption, erasure, exports, retention placeholders, risks 19 to 30, checklist and CLI.
- **Reason:** Recording voice is the most identifying data the harness collects, so its legal basis, consent, erasure and risks had to be written down before it was built.

### 2026-11-18 · `0f6971a` · Shared audio contracts: config, events, messages, state, projections, REST types (#5)

- **Type:** Feature
- **Change:** The generated data-class summary gains the class **voice · identifying** and the audio events and the `mic_permission` telemetry type.
- **Reason:** The classification is generated from the schema metadata, which now includes audio.

### 2026-11-18 · `fc32ce7` · Grid map with knowledge sub-squares, scores and pluggable game rules

- **Type:** Risk mitigation
- **Change:** The data inventory row for proposals and decisions now names the target sub-square and the score changes, and the minimisation table speaks of sub-squares and squares instead of regions.
- **Reason:** The inventory must list exactly what is stored; score changes are game data tied to a seat, so they share the pseudonymous classification of the actions.

### 2026-11-17 · `a4ddecd` · Document simulated and fake players

- **Type:** Risk mitigation
- **Change:** New § 17 describes the separate simulation database (`data/wkwa-sim.db`, same encryption and passphrase). New § 18 covers fake players, which are marked in the data and get no participant code, consent record or questionnaire answers. The summary, data inventory, data-flow diagram, consent design, encryption, exports, retention, risk table (risks 15–18) and command reference (`--sim`) were updated to match.
- **Reason:** Synthetic and test data must never be mistaken for participants' data (research validity), and an ethics reviewer needs to see that neither feature invents consent or personal data.

### 2026-11-16 · `a8c3221` · Rename to "Who Knows, Who Acts?"; per-screen display settings; card PDFs; session deletion

- **Type:** Feature
- **Change:** A new procedure covers deleting an entire session: what is removed, that running sessions are refused, and a register of hashed codes that lets the deletion be repeated after a backup restore. The data inventory adds rows for this register and for player display settings (colours, font, text size, animations), which are never sent to the server or logged.
- **Reason:** Practice runs and groups that withdraw together need a clean way to be removed. Not logging display choices also avoids recording possible hints of a visual impairment or dyslexia.

### 2026-11-16 · `7998b1f` · UI and labelling update: accordion setup, animations, themes, K–P pairings

- **Type:** Feature
- **Change:** In the data inventory, "terminal number" becomes "client number". The stored field keeps the name `terminal`.
- **Reason:** This matches the new wording in the interface.

### 2026-11-16 · `2f11891` · Docs and screenshots for the UI pass

- **Type:** Risk mitigation
- **Change:** The takedown sequence diagram and the erasure steps now point to the new **DATABASE** tab of the facilitator manager, replacing the old "Sessions & data" page.
- **Reason:** With an outdated screen name, a researcher could struggle to find the erasure screen and delay a participant's takedown request.

### 2026-11-16 · `478d660` · Replace condition with session tags; add player appearance setting

- **Type:** Feature
- **Change:** The inventory row for session configuration now includes session tags and the player-screen appearance (theme and CRT effects). It warns that tags must not contain names.
- **Reason:** Tags replaced the single "condition" label, and appearance became part of the experimental condition. Both are kept so the session can be reproduced.

### 2026-11-16 · `e7871f4` · Add README, session runbook and reconcile docs with the implementation

- **Type:** Risk mitigation
- **Change:** The consent and erasure instructions now name the real dashboard screen (*Sessions & data → Takedown / erasure*). They also note that erasure is refused while the participant's session is still running.
- **Reason:** A wrong screen name in a GDPR procedure can stall a takedown. The running-session rule stops data being erased in the middle of a game.

### 2026-11-16 · `7e7b590` · Add design documentation with diagrams and doc generator

- **Type:** Risk mitigation
- **Change:** Document created. It sets out the GDPR design: roles and legal basis, data inventory, data-flow diagram, pseudonymisation (participants are known only by a random code), consent, encryption, the takedown procedure, anonymisation, retention, a DPIA-style risk table (data protection impact assessment), an ethics checklist and commands.
- **Reason:** The study collects personal data. The ethics committee and privacy officer need one place that shows what is stored, why, and how it can be removed.
