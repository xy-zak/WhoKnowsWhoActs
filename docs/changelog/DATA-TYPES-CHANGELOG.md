# Change log: DATA-TYPES.md

History of [DATA-TYPES.md](../DATA-TYPES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### Not yet committed · Bars weighted by crop yield and habitat value (rule set 15)

- **Type:** Feature
- **Change:** Generated: `bars.food` and `bars.nature` of `RoundResolved` and `StageCompleted` are weighted since rule set 15, the farms by each farm's crop yield (dead farms count in the total) and the nature by each cell's habitat value.
- **Reason:** So that health can depend on who knows what: up to rule set 14 the bars were worked out from the public map alone, and bots, LLM games and the power analysis all found health barely differing by knowledge or condition; each layer now also shows where its power helps or harms the shared land (game design steps AR-132 to AR-134).

### 2026-12-10 · `87e0e87` · RoundStarted.part: Part A in both conditions (rule set 14)

- **Type:** Docs
- **Change:** Generated: `RoundStarted` and its `part` field: every round opens in `propose` since rule set 14 (aligned, a seat's proposal is its announced plan); `act` only for aligned rounds up to rule set 13.
- **Reason:** So that the aligned and separated conditions differ only in who holds which knowledge: up to rule set 13 a separated round had an extra part (more time, a fixed moment to talk, four public statements), and the proposal measures (deference, topology) existed in one condition only (game design step AR-130).

### 2026-12-07 · `c8bb045` · Rule set let-in v8: the water board scores 2 only at the ideal; a farm at 1 scores 1 more

- **Type:** Feature
- **Change:** Generated only: `RoundResolved.records.rule[].points` counts 2 per cell at the ideal and 0 per cell moved closer from rule set 8 (`toward` still lists those cells); `records.intensive[]` gains `low`, the farms at the lowest good level that score 1 more.
- **Reason:** Rule set let-in v8 (game design steps AR-106, AR-108).

### 2026-12-07 · `8c47121` · Docs: rule set v7, boards v3, the repeat rule, the play screen's notes, the playtests

- **Type:** Feature
- **Change:** Generated only: `RoundStarted.weather` is empty except in setup rounds 2 to 5 (hitting 3 to 6); `RoundResolved.records.rule[]` gains `toward` (the cells the water board's use moved closer to their ideal) and `points` counts 2 per cell at the ideal and 1 per cell moved closer; `records.intensive[].lowered` leaves out farms already at 1; `untended` lists the provinces no use *tended* (reached on 2 cells).
- **Reason:** Rule set let-in v7 (game design steps AR-95, AR-96, AR-98, AR-99).

### 2026-12-06 · `09ffd34` · Docs: one-round powers, propose before act, the proposal feed, the fixed play screen

- **Type:** Feature
- **Change:** Generated tables: the session config (1 use per round, 120 s, 6 rounds per setup, `showLayerHolder`), the skin's new names (Shelter, protect, farm intensely, untended), `RoundStarted.part`, the new `RoundPartChanged` event, the one-round records in `RoundResolved` and the round-part columns of the exports. The hand-written example *One action, all its traces* now shows a proposal made in Part A.
- **Reason:** Rule set let-in v6 and the proposal part of separated rounds (game design steps AR-79, AR-82–90).

### 2026-12-02 · `64b7615` · Rule set v4: farms 1–3, the line at 30 %

- **Type:** Feature
- **Change:** Generated: the farms bar's description (1–3, or their crop's); rule set `let-in` v4. Sessions recorded under v3 resolve with the old bands and line.
- **Reason:** The rules changed (game design steps AR-66, AR-67); analysis must read the bars and the collapse check with the rule set's version.

### 2026-12-02 · `64b7615` · Water level 0; dead cells; weather as a forecast

- **Type:** Feature
- **Change:** Generated: `Level` runs 0–5 and the skins' `levels` gain `0`; `RoundStarted.weather` is the forecast for the start of the next round (empty in a stage's last round); `RoundResolved` lists the weather step last, after `loss`, and `losses` are the cells (farm or nature) that died; `CellState.lost` means dead. Export columns: `rounds.csv` `wetter` / `losses` and `cells.csv` `water` (0–5) / `lost` reworded. Rule set `let-in` v3: sessions recorded with v2 resolve differently.
- **Reason:** The rules changed (game design steps AR-56 to AR-59); analysis must read `water` 0–5 and the weather as acting at the end of the round it is recorded in.

### 2026-12-02 · `f455b71` · RoundResolved records by power; crops and yields

- **Type:** Feature
- **Change:** Generated: `Use` has a `crop` branch (`block`, `crop`) instead of `campaign`; `RoundResolved` records what each power's uses did in `records` (by power: `rule`, `well`, `parcel`, `crop`) instead of `ruleChanges`, `deliveries`, `follows` and `purchases`; a `CellChange` can be a `crop` change and a cell has a `crop`; board files have `yields` instead of `trust`; skins name `crops` and `yield` (and the term `block`) instead of `advice`, `trust`, `along`, `row`, `column`. Exports: `rounds.csv` gets `crops`, `cells.csv` gets `crop` and `yield` instead of `trust`, and `option` and `region_id` name crops and blocks.
- **Reason:** Crop advice replaces the campaign (game design steps AR-47, AR-48). Sessions recorded before this change keep their old `RoundResolved` shape and cannot be replayed with the new rule set.

### 2026-12-02 · `140c717` · Where the play screen's choices now sit

- **Type:** Risk mitigation
- **Change:** Generated: `tool_select` is now the Plan or Propose tile in the action pool left of the board (under the board on the first board-game screen), a proposal in `action_draft` waits in the player's hand, and `region_inspect` says a cell is described in the hand. *One action, all its traces* follows the new screen (the action pool; the reach lifts).
- **Reason:** These events are research data, and their triggers must name the controls that send them. What they record has not changed.

### 2026-12-02 · `d8724ef` · Telemetry of the board-game play screen

- **Type:** Risk mitigation
- **Change:** Generated: the triggers of `tool_select` (now the hand's mode, switched under the board or with D / P; never null), `action_draft` (a planned use is opened and confirmed at its click; a proposal opens at the click and is confirmed or cancelled under the board) and `region_inspect` (no longer sent: the play screen has no cell card), each with what it meant before 2026-12-02. *One action, all its traces* follows the new flow, without the `region_inspect` rows; the rows are renumbered.
- **Reason:** These events are research data: an analysis that mixes sessions from before and after the redesign must read them by date.

### 2026-11-29 · `c9be1c6` · Game UI as a table: board with droplets, forecast and power chips; cell card; round track; shared health; player mat

- **Type:** Risk mitigation
- **Change:** Generated only: the skin's new `mapIcons` field, and new wording of the triggers of `tool_select`, `action_draft` and `region_inspect` (the choice is now made in a cell's card, not with tool buttons). The events' fields are unchanged.
- **Reason:** Keeps the telemetry definitions true to what the new screen logs, so analyses read the events correctly.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Feature
- **Change:** The overview names the new action and session-flow events with their volume per session (about 170–280 and 30–40), "One action, all its traces" is rewritten around a water-game proposal (Drain North-west) with its diagram and `actions.csv` columns, and the label-pairing text explains powers fixed per session and layers given per stage. In the generated tables, a use and a cell change now appear as the named types `Use` and `CellChange` instead of `any` or a list of unnamed objects.
- **Reason:** Analysts use this document to trace an action from the event to the export; the example and the types must match the game that is played.

### 2026-11-29 · `db88031` · Docs and briefing for the water game: GAME-RULES rewritten, briefing composed per skin, generated docs

- **Type:** Feature
- **Change:** The generated catalogue documents the new and changed game events (`StageStarted`, `RoundStarted` with the weather, `UsePlanned`, `ProposalMade` aimed at a seat, one `DecisionMade` per locked-in use, `SeatLockedIn`, `SeatUnlocked`, `RoundResolved`, `StageCompleted`; `SessionCreated` with the board files, skin and rules), the `game` block of the session configuration, the redesigned `actions.csv` and the new export files `stages.csv`, `rounds.csv`, `scores.csv`, `cells.csv` and `boards.json`; board files, skins and the map are shown as named types linking to GAME-RULES.md.
- **Reason:** The data dictionary is generated from the schemas that validate the data; it changed with the new game so that every field logged or exported stays documented (requirement H1: every use and every change to the map is recorded).

### 2026-11-19 · `7f0e859` · Docs: session startup flow (welcome page, eleven setup steps, consent sections, mic check hold until the briefing, calibration readiness); change logs

- **Type:** Feature
- **Change:** **Label pairings** says that each seat keeps its K (seat order by default) and that the facilitator only picks the pairing in step 09, saved at once; the generated `audio.enabled` row says recording starts at the mic check after the briefing.
- **Reason:** The labels step no longer assigns K per seat, and the recording window moved.

### 2026-11-19 · `03fa07e` · Session startup: who-plays step, create step, consent sections, calibration after the room is ready, welcome page

- **Type:** Feature
- **Change:** The generated event catalogue adds `CalibrationReady` and `CalibrationRequested`, and updates the trigger texts of `CalibrationStarted`, `MicCheckCompleted`, `SeatBound`, `LabelsAssigned` and `OnboardingStarted` to the new onboarding order and setup step numbers; the consent item schema gains the `section` field.
- **Reason:** The schemas changed with the startup redesign; the catalogue is generated from them so it stays exact.

### 2026-11-19 · `bee2f52` · Docs: recording controller states, mic-check attempt, session guard

- **Type:** Risk mitigation
- **Change:** The `audio_tracks` row for `dropped_chunks` says the count is of chunks dropped while the track was recording, which can include an older track's chunks, and links the known limit in AUDIO.md § 13.
- **Reason:** The per-track figure can be shifted between neighbouring tracks, so analysts should not read it as exact.

### 2026-11-19 · `0126dec` · Docs: personal-data map, recording verdict, audio reason catalogue, seat gate

- **Type:** Risk mitigation
- **Change:** The hand-written `audio_tracks.status` row adds `track_ended` to the stop reasons shown as `interrupted` and names the audio reason catalogue as their source, pointing to the generated column text.
- **Reason:** The row was a hand copy of a list the code had changed; the generated text below it cannot drift.

### 2026-11-19 · `dc1a59f` · Audio: a track that ends because the mic went away counts as interrupted

- **Type:** Bug fix
- **Change:** The generated `status` column of `audio_tracks.csv` lists `track_ended` among the stop reasons that make a track `interrupted`.
- **Reason:** The browser reports a lost microphone as `track_ended`, so those tracks were exported as `closed` although the column defines `interrupted` as "the browser or microphone went away".

### 2026-11-19 · `07fcc02` · Audio reason catalogue: one source for start/stop reasons and mic states

- **Type:** Bug fix
- **Change:** In the generated `audio_tracks.csv` table, `start_reason` and `stop_reason` now list all 9 start and 17 stop reasons with their meaning (before: 5 and 9), and `status` names the stop reasons that count as interrupted.
- **Reason:** The codebook texts were typed by hand and had fallen behind the schemas; they are now generated from the audio reason catalogue, so researchers see every value that can occur.

### 2026-11-19 · `490686a` · Docs: headset gate engine, speech model, storage fixes

- **Type:** Feature
- **Change:** The *Audio storage* table describes the new content of the `quality_report` (speech detector, per-seat coverage, clipping, noise floor, speech level, drift, talk time) and `leakage_matrix` results, names the engine version `wkwa-gate-attribution/2.0.0` and says that *Export audio* reuses a stored alignment only from that version. It also states that an erasure strips the erased seat from kept speech segments and clears `audio_jobs.result_json`.
- **Reason:** The new attribution engine stores results of a different shape (an older alignment can no longer be read), and the erasure now changes stored rows of other seats.

### 2026-11-19 · `5c76bd2` · Simplify the audio feature: shared helpers and types, fewer duplicates, cheaper hot paths (#16)

- **Type:** Bug fix
- **Change:** The `audio_tracks.status` row now lists the stop reason `interrupted` among those the REST API shows as `interrupted`.
- **Reason:** The cleanup in #16 merged the two `trackStatusOf` copies; the one REST and CSV now use also counts the stop reason `interrupted` as interrupted, as the shared schema already said.

### 2026-11-19 · `2428109` · Docs: audio design document (AUDIO.md), docs sweep against the built behaviour and change logs (U14) (#14)

- **Type:** Feature
- **Change:** The overview table and the ER diagram add the five audio tables and `exports.details_json`. A new *Audio storage* section gives the `.wka` file layout and a column table for every audio table, and the acknowledgement shape. The *Other tables* rows for `exports` and `erasures` cover audio, and the statements on participant codes and on what is never logged now include the audio tables and microphone names.
- **Reason:** The hand-written part of the catalogue must show where audio and its keys are stored, and that file names never contain a code, so the erasure path stays complete.

### 2026-11-18 · `f7bfd8b` · Audio: attribution jobs, audio REST routes, registered "Export audio", audio CSVs (U10) (#9)

- **Type:** Feature
- **Change:** The generated export-file section adds `audio_tracks.csv` and `speech_segments.csv`.
- **Reason:** Standard and anonymised exports now carry the audio index and the who-spoke-when timing, and the codebook is generated from the export contract.

### 2026-11-18 · `b84158a` · Audio: live recording path on the server (consent hold, mic check, calibration, ingest) (#10)

- **Type:** Feature
- **Change:** The generated event sections update `AudioTrackStarted` and `AudioTrackStopped` with the browser engine reasons, and add the `cancelled` field of `CalibrationSkipped`.
- **Reason:** The server accepts the capture engine's start and stop reasons, so the fields and their meanings changed.

### 2026-11-18 · `0f6971a` · Shared audio contracts: config, events, messages, state, projections, REST types (#5)

- **Type:** Feature
- **Change:** The generated sections add the events `MicCheckCompleted`, `MicCheckSkipped`, `AudioTrackStarted`, `AudioTrackStopped`, `Calibration*`, `RecordingPaused` and `RecordingResumed`, the telemetry type `mic_permission`, the `audio` session setting and the mic check and calibration screens.
- **Reason:** Microphone recording adds records and settings; every one is documented from its schema.

### 2026-11-18 · `fc32ce7` · Grid map with knowledge sub-squares, scores and pluggable game rules

- **Type:** Feature
- **Change:** The generated sections add `board`, `initialScores` and `rules` to `SessionCreated`, `scoreChanges` to `ProposalMade`, `DecisionMade` and `ActionRevoked`, the `rules` setting, and the `square_id`, `target_k`, `score_changes` and `map_score_after` columns of `actions.csv`; region ids are now sub-squares such as `C7-Kb`. The worked example "One action, all its traces" follows one proposal on the grid.
- **Reason:** Analysts need to know what every new field means, and that the recorded score changes, not the current rules, are the record of what happened.

### 2026-11-17 · `a4ddecd` · Document simulated and fake players

- **Type:** Feature
- **Change:** The generated sections add the `AgentBound` event, `fake` and `fakePace` on `SeatBound`, the `players` and `simulation` session settings, the `agent_policy` and `fake_player` columns of `players.csv`, and `fakeSeats` in `session.json`. The storage model describes the second database file for simulations and the new index on `events.type` (schema version 5, i.e. the fifth layout of the database).
- **Reason:** Every new field is documented, so analysts can tell simulated sessions and fake seats apart from participants.

### 2026-11-16 · `a8c3221` · Rename to "Who Knows, Who Acts?"; per-screen display settings; card PDFs; session deletion

- **Type:** Feature
- **Change:** The `appearance` block is removed from the session configuration and from its example event. A new `session_deletions` table is described (database schema v4, i.e. the fourth version of the database layout), with the deleted session, when it was deleted, row counts and hashed participant codes.
- **Reason:** Display settings are now a private choice on each screen, not session data. The deletion register lets a deletion be repeated after a backup is restored.

### 2026-11-16 · `7998b1f` · UI and labelling update: accordion setup, animations, themes, K–P pairings

- **Type:** Feature
- **Change:** A new **Label pairings** section has a generated table of the allowed K–P pairings: *aligned* (Ka–Pa …) or one of six *fully dissociated* pairings, D1–D6, where no seat holds matching letters. `LabelsAssigned` events now store the pairing used, `allowDuplicateLabels` is removed, and player appearance gains a high-contrast theme, with `playerCrt` renamed to `playerAnimations`.
- **Reason:** Allowing only two clear kinds of pairing keeps the experimental manipulation (who knows vs. who acts) unambiguous, and recording the pairing makes every session analysable.

### 2026-11-16 · `478d660` · Replace condition with session tags; add player appearance setting

- **Type:** Feature
- **Change:** The free-text `condition` field is replaced by a list of session tags, in the configuration, the `sessions` table (schema v3, `tags_json`) and the `session.json` export. A player-screen `appearance` setting (theme and CRT effects) is added.
- **Reason:** Tags let researchers label a session with several attributes (e.g. "pilot", "condition-A"). Old condition values are converted automatically, so earlier data stays usable.

### 2026-11-16 · `5a67d17` · Add GDPR tooling: exports, erasure, anonymisation, print, CLI

- **Type:** Risk mitigation
- **Change:** A `last_seq` column (schema v2) is documented, which ensures event sequence numbers are never reused after a participant is erased. `ms_since_round_start` is clarified to count only active time, excluding pauses.
- **Reason:** Without this column, erasing data could let new events take old numbers and confuse the event order. The timing definition was ambiguous for analysis.

### 2026-11-16 · `7e7b590` · Add design documentation with diagrams and doc generator

- **Type:** Feature
- **Change:** Document created. It is a field-level catalogue of every stored record: game events, telemetry, session configuration, database tables (with an ER diagram) and export files, plus one action traced through all of its records. Most tables are generated from the code's schemas, and a test fails if they fall out of date.
- **Reason:** It answers "what exactly is recorded, when, and about whom?" for the ethics application and the analysis scripts.
