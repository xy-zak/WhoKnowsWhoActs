# Change log: SESSION-RUNBOOK.md

History of [SESSION-RUNBOOK.md](../SESSION-RUNBOOK.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-10 · `87e0e87` · Every round opens in Part A

- **Type:** Docs
- **Change:** The round status line: every round opens in Part A and moves to Part B once all four have proposed; aligned, each player announces their own plan.
- **Reason:** So that the aligned and separated conditions differ only in who holds which knowledge: up to rule set 13 a separated round had an extra part (more time, a fixed moment to talk, four public statements), and the proposal measures (deference, topology) existed in one condition only (game design step AR-130).

### 2026-12-07 · `e9e8db2` · Onboarding: the consent form after the institution's template, answered Yes or No; the session plan on the waiting screens

- **Type:** Feature
- **Change:** What players see in onboarding: the consent sections are answered Yes or No (No to a required one offers *I do not want to take part* in place), and the waiting and lobby screens show the 50-minute session plan.
- **Reason:** Participants should know how long the session takes before it starts, and the consent screen now follows the institution's template.

### 2026-12-07 · `8c47121` · Docs: rule set v7, boards v3, the repeat rule, the play screen's notes, the playtests

- **Type:** Risk mitigation
- **Change:** The game paragraph names tending (one use on 2 cells of a province), the repeat rule and the weather rounds; preparation and troubleshooting say version 3 set two layers of boards A and B by hand (kept in `scripts/boards.ts`) and how to restore the files. The play-screen description drops marks removed with rule set 6 (bought land, crops, a proposal to confirm, two uses) and adds "dies unless raised", the reach notes and the well's hint; a new troubleshooting row explains the repeat-rule refusal.
- **Reason:** Rule set let-in v7 and scenario let-in v3 (game design steps AR-97–102); without the warning a facilitator could replace the tuned boards before a session.

### 2026-12-06 · `09ffd34` · Docs: one-round powers, propose before act, the proposal feed, the fixed play screen

- **Type:** Feature
- **Change:** The session diagram and the game paragraph show a practice before each setup (14 rounds); the default settings and setup steps 01, 02 and 09 give 1 use per round and 120 s for both parts. LIVE explains Part A's NEXT line, **Move to Part B** and withdrawing a proposal; new troubleshooting rows cover a mistaken proposal and a stalled Part A, and the checklist follows.
- **Reason:** A practice before each setup, a shorter round and the proposal part of separated rounds (game design steps AR-87–90).

### 2026-12-02 · `64b7615` · What players see: the next round's strip

- **Type:** Feature
- **Change:** *What players see*: a tile's top part is the cell now (the good levels as a pale band behind the droplets), and the strip at its foot is the next round, with a grey `?` for the other players and the result; between rounds it shows the change.
- **Reason:** The play screen's tiles changed (game design steps AR-68 to AR-71).

### 2026-12-02 · `64b7615` · What players see: badges, chips, dead cells, the forecast

- **Type:** Feature
- **Change:** *What players see*: tiles in their land's tint with no land icon; round badges for bought land, crops, the weather forecast and the player's layer (`P4`: ground letter and ideal level); droplets only for the water; dead cells hatched. *The game in one paragraph*: the weather is a forecast that acts after the uses and the deaths. Troubleshooting: boards are no longer refused for nature starting at 1.
- **Reason:** The play screen and the rules changed (game design steps AR-56 to AR-65); facilitators explain them from this document.

### 2026-12-02 · `64b7615` · What players see: chips on every tile

- **Type:** Feature
- **Change:** *What players see*: the board's tiles now hold everything: bought land is a `◆` after the land, and every use and standing rule is a chip on each tile it acts on (outlined proposed, filled planned, ringed locked in); the rule banners and the parcel fence are gone.
- **Reason:** The play screen's board changed (game design steps AR-53–55); facilitators explain it from this section.

### 2026-12-02 · `f455b71` · The farm advisory's crop on the play screen

- **Type:** Feature
- **Change:** What players see: the pool's options are the rule, the wet or dry crop and the parcel's direction; a farm on an advised crop shows `▲` / `▼`; a crop's piece is a token on each farm of the block, and its badge `▲✓` when the farm does well on it.
- **Reason:** Crop advice replaces the campaign (game design steps AR-47, AR-48).

### 2026-12-02 · `140c717` · What players see: the table with cards

- **Type:** Feature
- **Change:** *What players see in the game* describes the new layout: shared tabs along the top (health, the other players, results, messages, the key), the action pool left of the board (Plan or Propose, the options, the proposals with Plan this) and the hand along the bottom (role, knowledge, score, the click line, the two uses, Lock in), with cards that pull up over the board. Tiles a use would reach lift and the rest dims; proposals are see-through. *Between rounds* and *Between setups* name the results card and the knowledge card that open by themselves, and the composite map's plans are no longer described as dashed.
- **Reason:** The facilitator explains the screen to participants and answers their questions in the room, so the runbook must match it.

### 2026-12-02 · `d8724ef` · What players see: the board game

- **Type:** Feature
- **Change:** *What players see in the game* describes the new play screen: the top bar with the round's steps, the shared health and players at the left, the board with effect badges instead of power chips, the hand under the board (plan or propose, the options, point and click; a proposal confirmed with Enter), and the mat (uses with `✕`, Lock in asked in place, Proposed for you, the start-of-stage note). *Between rounds* and *Between setups* say the results appear on each player's mat and the board, with no popup to close; the background line links UI-RULES.md.
- **Reason:** The facilitator explains the screen to participants and answers their questions in the room, so the runbook must match it.

### 2026-12-01 · `31c3a43` · No display settings; title page; setup wayfinder; Database order

- **Type:** Feature
- **Change:** The tab table and § 4.1 say SETUP opens on a title page (scroll down or press **Go to session setup**), and DATABASE lists its numbered sections in order (1 Sessions to 5 Session deletions; the simulation database has four). Wayfinding describes the paper strip without the step line, the open step's heavy rule and the green fill of filled-in steps. The `D`, `T`, `F`, `S`, `A` keys leave the keyboard line; step 04 and the troubleshooting row for distracting animations or hard-to-read text now say there are no display settings and point to the OS's reduced-motion setting and the browser's zoom.
- **Reason:** The facilitator follows this runbook during a session, so it must match the screens; telling a participant to use a Display button that no longer exists would waste time in the room.

### 2026-11-29 · `c9be1c6` · Game UI as a table: board with droplets, forecast and power chips; cell card; round track; shared health; player mat

- **Type:** Feature
- **Change:** "What players see in the game" now describes the table layout: the round track, shared health and the other roles, the board (droplets, weather, chips, forecast, pieces), the cell card, the role card and use cards, and the stage popup; between rounds the board shows each cell's change.
- **Reason:** The facilitator explains the screen to participants and must recognise what they see.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Feature
- **Change:** The procedures follow the new session: practice, Setup 1 and Setup 2 in the overview diagram; preparing boards and skins and balancing the setup order across groups (§ 2); setup step 01 for boards, skin and setup order, step 02 for uses per round and the time limit, and step 09 for powers only. LIVE (§ 4.4) explains the stage stepper, what players see during and between rounds, **Withdraw** for a proposal and **Unlock** for a seat (replacing Revoke); the troubleshooting table (§ 6) adds a mistaken lock-in, uses locked in by the time limit, and a broken scenario, skin or briefing.
- **Reason:** Facilitators run sessions from this document; it must match the new screens and the mistakes that can now happen during a round.

### 2026-11-20 · `2a6c8a1` · Docs: audit fixes (log redaction, failed-export clean-up, admin token storage, offline facilitator commands, action resend, REST errors, verify warning, reason catalogue, layout classes); change logs

- **Type:** Risk mitigation
- **Change:** The troubleshooting table in § 6 says the `ADMIN_TOKEN` link is kept for one tab only, and adds a row for **Not connected to the server**: the command was not sent and will not run later, so repeat it once the connection is back.
- **Reason:** The facilitator must know that a refused command has not happened, and why a token link has to be opened again in a new tab.

### 2026-11-19 · `7f0e859` · Docs: session startup flow (welcome page, eleven setup steps, consent sections, mic check hold until the briefing, calibration readiness); change logs

- **Type:** Feature
- **Change:** The setup tables and diagram now show eleven steps (§ 1, § 4.2–4.3, § 8, § 9): a separate **Who plays** step 03, **Create session** in place of the review table, fake players added per seat at the normal pace, and labels that only take the pairing and save at once. § 10 and § 11 add the welcome page that participants open first, and the new audio order: briefing, mic check, **I'm ready for the calibration**, then a calibration that starts by itself.
- **Reason:** The facilitator follows this runbook during a session, so it must match the screens after the startup redesign; recording now starts later, after the briefing (less audio recorded).

### 2026-11-19 · `311f714` · Wrap-up: an offline recorded seat counts as still uploading, not "All audio uploaded"

- **Type:** Bug fix
- **Change:** The **Wrap-up audio check** in § 11 adds the message *Seat 3 offline: audio it still holds arrives when it reconnects* and says a seat whose browser closed early reads *offline* until it reconnects.
- **Reason:** The check said *All audio uploaded* while an offline seat could still hold unsent audio, so the facilitator might close the session too early (data loss).

### 2026-11-19 · `490686a` · Docs: headset gate engine, speech model, storage fixes

- **Type:** Risk mitigation
- **Change:** § 2, § 3, § 7 and § 11 now ask for one wired single-ear USB headset per player (no Bluetooth), describe the new mic-check instructions, the 12 dB calibration pass margin with headset advice, the speech-detector line of the DATABASE result (the Lag column is gone), the refusal of erasure while a job runs, and `WKWA_SPEECH_MODEL=off` for bot dry runs; § 6 gets a row for a seat with a low calibration margin.
- **Reason:** Attribution now depends on headsets worn close to the mouth (research validity), and bot audio would otherwise give an empty attribution.

### 2026-11-19 · `2428109` · Docs: audio design document (AUDIO.md), docs sweep against the built behaviour and change logs (U14) (#14)

- **Type:** Feature
- **Change:** A new § 11 *Sessions with audio* (flow diagram) covers preparation, setup step 04, the consent hold, the mic check, the calibration, pausing recording, a failing microphone, a withdrawing participant, the wrap-up audio check and the DATABASE audio actions (attribution, export, delete raw audio). §§ 2 to 7 get matching checklist items, NEXT rows and troubleshooting rows.
- **Reason:** Audio adds steps the facilitator must do in the right order and decisions to make live (pause for crosstalk, skip a mic, wait for uploads). The runbook is how those are done the same way at every session.

### 2026-11-18 · `fe15759` · Self-signed HTTPS by default (WKWA_TLS=auto) for microphone access (#6)

- **Type:** Risk mitigation
- **Change:** A new § 10 explains the certificate warning for Chrome, Edge, Firefox and Safari, how to compare the fingerprint, when the warning returns, and how participants can remove the exception afterwards. Setup, session-day and troubleshooting steps use `https://` URLs.
- **Reason:** Each participant must accept the certificate knowingly, because accepting it blindly would let an impostor on the network capture audio. Nothing is installed on their laptops.

### 2026-11-18 · `fc32ce7` · Grid map with knowledge sub-squares, scores and pluggable game rules

- **Type:** Feature
- **Change:** The preparation checklist describes the new scenario files (`scenario.json`, `scores.json`) and both demos. Step 01 explains the starting-score preview, the start map score and the game-rules choice; step 08 says the P label decides which sub-square a seat acts on. LIVE describes the composite map with scores and the square comparison, and revoking restores the scores.
- **Reason:** Facilitators must check the right things in setup and understand what revoking does to the scores.

### 2026-11-17 · `a4ddecd` · Document simulated and fake players

- **Type:** Feature
- **Change:** New § 8 *Simulated sessions* and § 9 *Testing without people: fake players* describe both procedures step by step, with a flowchart, what the data records and how to clean up afterwards. The overview mentions the DATABASE switch and the `–` glyph for skipped steps, and steps 03 and 07 point to the new sections.
- **Reason:** Facilitators need a procedure for each new mode. Fake players replace `npm run bots` for rehearsals because their data is marked as fake.

### 2026-11-16 · `a8c3221` · Rename to "Who Knows, Who Acts?"; per-screen display settings; card PDFs; session deletion

- **Type:** Feature
- **Change:** Player-screen appearance is removed from setup step 03, because each participant now sets colours, font, text size and animations on their own screen. Takedown cards are downloaded as one A6 PDF per seat. New instructions cover deleting practice or failed sessions, and the keyboard shortcuts are updated.
- **Reason:** The steps must match the screens the facilitator actually sees.

### 2026-11-16 · `7998b1f` · UI and labelling update: accordion setup, animations, themes, K–P pairings

- **Type:** Feature
- **Change:** Setup steps are described as collapsible panels instead of popups. Step 08 explains how to choose an aligned or dissociated (D1–D6) K–P pairing, and "Terminal" becomes "Client". Replay speed (1 s per action) and the new theme and animation keys are added.
- **Reason:** This keeps the runbook in line with the redesigned setup and labelling, so every session is run the same way.

### 2026-11-16 · `2f11891` · Docs and screenshots for the UI pass

- **Type:** Feature
- **Change:** The runbook is rewritten for the restructured facilitator manager. It covers the SETUP|LIVE, REPLAY and DATABASE tabs, the ten setup steps, the LIVE lifecycle with its NEXT panel (which always shows the one next action), the wrap-up popups, tags and shortcuts.
- **Reason:** The old instructions referred to screens that no longer existed.

### 2026-11-16 · `e7871f4` · Add README, session runbook and reconcile docs with the implementation

- **Type:** Risk mitigation
- **Change:** Document created. It has checklists for before the study and for the day before, session-day steps with a flow diagram, wrap-up, a troubleshooting table and a printable checklist.
- **Reason:** A fixed procedure means every session is run the same way, and key steps such as consent, handing out takedown cards and exporting data are not forgotten.
