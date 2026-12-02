# Change log: GAME-RULES.md

History of [GAME-RULES.md](../GAME-RULES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-02 · (not yet committed) · Crop advice replaces the campaign; crop yield replaces trust

- **Type:** Feature
- **Change:** § 1, § 3, § 4 and § 6: the farm advisory now advises a wet or a dry crop for a 2 × 2 block; for the round, the block's farms do well at 3–4 or 1–2 instead of 2–3, and the water does not change (game design step AR-47). Its layer is crop yield per block, 1–3, and its points are the yield of the advised farms that end the round doing well (AR-48). The cell gets a `crop` field; resolution step 4 is `crops`; the advisory's two uses must be for different blocks; lines (rows and columns) are gone from the map. § 8: no layer changes what a use does any more, so the forecast is exact for every use (a crop shows `▲✓` / `▼✗`). § 10: board files have `yields` instead of `trust`; the let-in boards are version 2, with the yield drawn where trust was. § 11: skins name crops and yields instead of advice and trust. Generated: rule set `let-in` v2, its crop rows, the resolution order and the points.
- **Reason:** The campaign was much harder to play than the other powers (two options, a conditional outcome, a layer that did not line up with its reach), and its trust layer was the only one that decided whether a use worked at all. The document must describe the rules now played.

### 2026-12-02 · (not yet committed) · The roles: one file per power and its layer

- **Type:** Risk mitigation
- **Change:** § 12: the code map starts with `packages/shared/src/game/roles/`, the one place where each seat's power and knowledge layer are defined (a file per role, the contract in `role.ts`, the list in `index.ts`), and names `numbers.ts`, `grid.ts` and the client's `roleLook.tsx`. *To change a number*, *what a power does* and *to add or replace a role* now point at the role files.
- **Reason:** A power's rules were spread over about ten files (numbers, uses, resolution, forecast, board files, player views, skins, the client), so a change to one role was easy to make in some of them and miss in others.

### 2026-12-02 · `d8724ef` · The forecast on the board-game screen

- **Type:** Feature
- **Change:** § 8 *The forecast* says how the new play screen shows it: where a cell is heading is written under the board for the cell under the pointer, and the player's own uses (planned, or under the pointer) show what they do as badges on the cells they reach; the other roles are no longer drawn as `?` chips. It links UI-RULES § 20 instead of AESTHETIC-RULES.
- **Reason:** The forecast is an implementation choice of the game UI that players see in both conditions; its description must match what they see.

### 2026-11-29 · `c9be1c6` · Game UI as a table: board with droplets, forecast and power chips; cell card; round track; shared health; player mat

- **Type:** Feature
- **Change:** § 8 now describes the player's forecast (an implementation choice): level + weather + standing rule + the player's own plan, with the other roles unknown, computed in the browser from the player's own view and never recorded. § 11 names the skin's `mapIcons` field (themed or plain pictures).
- **Reason:** The new game screen shows players where each cell is heading; the rules document says what it uses, that it reveals nothing new and that it is the same in both conditions.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Bug fix
- **Change:** § 11 now names the third kind of briefing placeholder, the session's settings (`{{config.game.roundsPerCondition}}`), and says that a placeholder naming nothing stops the session from being created.
- **Reason:** The briefing written in `db88031` uses these placeholders, but the server did not pass the settings in, so creating a session failed; the fix and this sentence make the rule and the code agree.

### 2026-11-29 · `db88031` · Docs and briefing for the water game: GAME-RULES rewritten, briefing composed per skin, generated docs

- **Type:** Feature
- **Change:** Document rewritten for the water game of the let-in branch (game design step AR-31): a session as practice, Setup 1 and Setup 2; the 6 × 6 map of farm and nature cells with water levels 1–5 in four provinces; the four powers and the four knowledge layers they need; a round (weather, plan, propose, lock in); the fixed resolution order with examples; the three bars, system health and the collapse line; what players see; board files, scenarios and skins; the code map and the data. The generated rule-set table now lists `let-in` v1 and every number of `LET_IN`.
- **Reason:** The placeholder game of squares and sub-squares was replaced by the thesis game; the document must describe the rules actually played, and mark where a detail the design left open was decided in the implementation.

### 2026-11-20 · `00f87ef` · Docs: round rules are two functions, standardRules is a plain object, audio REST shapes are types (wave 1 drift)

- **Type:** Risk mitigation
- **Change:** § 10 says a rules variant is written as another `GameRules` object (like `standardRules`) and added to `GAME_RULES`, instead of calling `defineGameRules`.
- **Reason:** The code refactor removed `defineGameRules`, a helper that only returned its input; the document must name what exists (docs drifting from the code).

### 2026-11-19 · `7f0e859` · Docs: session startup flow (welcome page, eleven setup steps, consent sections, mic check hold until the briefing, calibration readiness); change logs

- **Type:** Risk mitigation
- **Change:** § 3 points to the new step numbers: views chosen per seat are switched on in step 04 and picked in the **Labels** step 09.
- **Reason:** The setup steps were renumbered when **Who plays** became its own step.

### 2026-11-18 · `fc32ce7` · Grid map with knowledge sub-squares, scores and pluggable game rules

- **Type:** Feature
- **Change:** Document created. It describes the grid map (squares of four knowledge-type sub-squares, ids such as `C7-Kb`), who sees which scores, targeting by power type (Pa → Ka …), what a proposal and a decision do to the scores (+4 / −1 within 0–10), the map score, rounds, revoking, how the rules are applied and recorded (flowchart), versioning, how to change the rules, and the scenario format. The rule-set table is generated from the code.
- **Reason:** The game rules are expected to change often during the game design. One document that matches the code, together with rules kept in a single file, lets them change without affecting the rest of the harness or the meaning of data already collected.
