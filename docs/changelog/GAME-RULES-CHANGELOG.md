# Change log: GAME-RULES.md

History of [GAME-RULES.md](../GAME-RULES.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### Not yet committed · Rule set let-in v15 tuned for LLM players: the fund and the advisory score 1 more per cell doing well; board B version 7

- **Type:** Feature
- **Change:** § 4 (the powers table) and § 6: the nature fund scores 1 plus the habitat value for each live nature cell of its block at a good level, and the farm advisory 1 plus the yield for each of its live farms at a good level (`perNature`, `perFarm`). The § 4 table also gets last night's board 3 per cell and site well 12, which it had missed. § 10: board B version 7 moves one level from farm B5 to farm D5. § 9 (generated): the points row. § 7: the LLM role figures now come from 60 games (−9 / +7 / −5 / +8 % of the mean), then 120 (−10 / +6 / −5 / +9 %). No rule set number changes: still no session played on v15.
- **Reason:** In 20 LLM games on the tuned v15, players earned 25 % more than the mean with the company and 24 % less with the fund. Re-scoring those games' moves and bot screens picked this change (the user's choice of three): bots +5/−10/+9/−5 % and the estimated LLM gaps −8/+7/−6/+8 %. It made a table caring a little collapse in 68 % of setups on B against 50 % on A; the one-level move on B brings B to 57 %. Log: `data/playtest/v15-tune/LOG.md`.

### Not yet committed · Rule set let-in v15 tuned by bot play: collapse line 50 %, the water board 3 per cell, a site well 12

- **Type:** Feature
- **Change:** § 6: the water board scores 3 (was 2) for each cell at its ground's ideal, and a well on a well site delivers 12 (was 10), so it pays 10 points after its cost (was 8); the worked examples follow. § 7: the collapse line is 50 % (was 45 %), and the boards paragraph gives rule set 15's bot figures (the oracle 88.6 %, greedy 95 % collapse, caring a little 48.5 %, separated tables sharing no layer 7.0 points below the oracle). § 9 (the numbers of the rule set): the same three numbers. No rule set number changes: no session was played on v15 before.
- **Reason:** At 45 % a table caring a little collapsed in only 24 % of setups, under the 40–60 % target. The user asked for round numbers players can read (whole points, a line on a multiple of 10) and for the balance to come from the scoring rather than the line: at 50 % alone it was 38.5 %; the board's 3 per cell brings it to 48.5 %, and the site well's 12 keeps the company level with the board (greedy points +22 % to −19 % of the mean, within ±25 %). Overnight log: `data/playtest/v15-tune/LOG.md`.

### Not yet committed · Game rules code simplified; the playtests call the shared rules

- **Type:** Risk mitigation
- **Change:** § 12, the table of where the rules live: `barsOf` now takes what is known of the board's layers (`KnownBoard`) instead of separate bar weights (`BarWeights`, `barWeightsOf` and `barWeightsFor` are gone), the collapse check is `belowCollapseLine`, a stage round's weather is `weatherOfRound`, and the resolution has seven steps (the recharge was missing from the list). No rule changed.
- **Reason:** A refactor so that the server, the browser and the bot and LLM playtests share one function for each rule, and the table names the functions that exist.

### Not yet committed · Rule set let-in v15: Farms and Nature bars weighted by crop yield and habitat value; a well on a well site pumps only its own cell

- **Type:** Feature
- **Change:** §§ 1 and 4: a layer now also sets how much some cells count for the shared bars (habitat value, crop yield) or what a use does on some cells (on a well site a well pumps only its own cell, delivers 10 and tends no province); §§ 5–6 follow (the wells step, the tending examples, the company's points). § 7: the weighted Farms and Nature bars, why, old sessions left unweighted, the new starting values and a note that the balance of rule set 15 is not checked yet; § 8: the health forecast is a change on the server's bars, weighed only by the player's own layer, and only the holder of the well sites sees a site well's one-cell reach. Generated: rule set `let-in` v15.
- **Reason:** So that health can depend on who knows what: up to rule set 14 the bars were worked out from the public map alone, and bots, LLM games and the power analysis all found health barely differing by knowledge or condition; each layer now also shows where its power helps or harms the shared land (game design steps AR-132 to AR-134).

### 2026-12-10 · `87e0e87` · Rule set let-in v14: every round has Part A; aligned players announce their plan

- **Type:** Feature
- **Change:** § 1, § 4 and § 5 (and the round diagram): every round opens in Part A, in both conditions; separated, a proposal passes knowledge on to the seat it serves; aligned, it is the seat's own planned use, announced to everyone, binding nobody. Proposals are public in both. Generated: rule set `let-in` v14.
- **Reason:** So that the aligned and separated conditions differ only in who holds which knowledge: up to rule set 13 a separated round had an extra part (more time, a fixed moment to talk, four public statements), and the proposal measures (deference, topology) existed in one condition only (game design step AR-130).

### 2026-12-10 · `87e0e87` · Rule set let-in v13: a well costs the water company 2 points

- **Type:** Feature
- **Change:** § 4 and § 6: the water company scores the water its wells deliver less 2 for each well drilled (`well.cost`), so a well that delivers less than 2 loses points. § 7: the v13 bot results (no bot changes its moves; the company's greedy points fall from 52 to 40 per setup). Generated: rule set `let-in` v13, the well's running cost, the company's points.
- **Reason:** In 60 Haiku games on v12 the water company scored about 10 points per setup more than every other role (47–49 against 29–39): its best move is easy to find and pays steadily, and LLM players gave up points for health in the other roles but not in this one. A fixed cost per well closes most of the gap without changing what any well does to the map (game design step AR-129).

### 2026-12-10 · `0f8463b` · Bot runs: a team gradient beside the pro-social one

- **Type:** Docs
- **Change:** § 10: the bot runs measure three gradients from cooperative to selfish; the new one, `team-<w>`, gives the seats the same motive as `pro-<w>` but lets one planner choose for all four, with its v12 results on boards v6.
- **Reason:** To see how much of the gap between caring players and the oracle is closed by planning together rather than caring more (bot runs of 2026-12-09).

### 2026-12-09 · `9c53494` · Boards v6: a new board B that plays like board A

- **Type:** Feature
- **Change:** § 7: board B starts at 65.3 % (farms 72.2 %), with the v12 bot results on boards v6 (a table caring a little collapses in 42 % on each board) § 10: the caring-a-little target is 40–60 %, not 20–40 %. § 10: scenario version 6, board B a new map found with `scripts/playtest/boardSearch.ts`, its habitat values placed by hand and tuned, its crop yields at 3 on A3:B4, E3:F4 and A5:B6; B is no longer described as A's mirror.
- **Reason:** Matched only on starting bars, the old B played far easier than A: a table caring a little collapsed in 15 % of setups on it against 42 % on A, wherever either map was placed, so the board would have weighed more than the condition in the collapse rate (game design steps AR-127, AR-128).

### 2026-12-09 · `9c53494` · Rule set let-in v12: the collapse line at 45 %; new balance targets

- **Type:** Feature
- **Change:** § 7: the collapse line is 45 % (was 33 %), with the v12 bot results, including a table on which every seat cares a little about health. § 10: the bot runs check five balance targets from rule set 12 (greedy collapse ≥ 80 %, caring a little 40–60 %, the planner never, plus the role gap and the top move) instead of four. Generated: rule set `let-in` v12, the collapse line.
- **Reason:** At 33 % only near-total selfishness collapsed (bot gradients of 2026-12-09), so players would not struggle to keep the map alive; at 45 % coordinated play stays safe while half-hearted play often loses (game design step AR-126).

### 2026-12-09 · `2bb63aa` · Rule set let-in v11: the farm advisory scores only its yield; crop yields 1 or 3 (boards v5)

- **Type:** Feature
- **Change:** § 4 and § 6: the farm advisory scores its block's yield for each live farm doing well, nothing more for a farm at 1 (`lowFarmBonus` removed; `records.intensive[].low` only in rounds of rule sets 8–10). § 7: the v11 bot results. § 10: boards version 5, crop yields 1 or 3 with three blocks at 3 on each board (practice board too). Generated: rule set `let-in` v11, the advisory's points.
- **Reason:** The crop-yield layer was worth only 1.28× a guess (the others 1.46–1.73×): the farms doing well and those at 1 are on the public map, so a guess found as many and earned the bonus too, and yields of 1–3 cap what knowing them adds at 1.5×. Bot runs of 2026-12-09: 1.56× now, every power within −10 % to +9 % of the mean, and greedy plays the two boards alike (game design steps AR-124, AR-125).

### 2026-12-09 · `5a53d96` · Rule set let-in v10: groundwater against level 4, recharge, collapse line 33 %, boards v4

- **Type:** Feature
- **Change:** § 4: a province a use tended and no player's use lowered recharges +1 on its live nature, after the weather. § 6: step 7, recharge. § 7: the groundwater bar is total water ÷ (cells × 4), at most 100 %; the collapse line is 33 %; boards A and B v4 start at 64.6 % and 63.2 %, with the bot results. § 10: boards v4, the start water set by hand. Generated: rule set `let-in` v10, the bars, the recharge, the resolution order, the collapse line.
- **Reason:** Perfect play stopped at about 70 % health. Measured against level 5 the groundwater bar could not pass 80 % with the farms at a good level, and there were too few ways to add water. Bot runs of 2026-12-09: the planner now ends at 86.8 % while greedy, random and idle stay where they were (27.8 %, 26.2 %, 0 %), and each power's greedy points stay within ±25 % of the mean; board A's water was moved off its farms so greedy play does about as well on both boards (game design steps AR-118–122).

### 2026-12-07 · `c8bb045` · Rule set let-in v8: the water board scores 2 only at the ideal; a farm at 1 scores 1 more

- **Type:** Feature
- **Change:** § 1 (the powers table), § 4 (points) and the generated parameters: the water board scores 2 per live cell of its province at its ground's ideal and nothing for a cell moved closer (rule set 8; v7 also paid 1 for closer); a farm advisory farm doing well at level 1 scores its block's yield + 1; the Shelter and Drain examples follow, and the points section gives the bot results.
- **Reason:** Bot runs of 2026-12-07 on v7: the water board led and the advisory trailed; v8 puts every power within −10 % to +8 % of the mean (game design steps AR-105–108).

### 2026-12-07 · `8c47121` · Docs: rule set v7, boards v3, the repeat rule, the play screen's notes, the playtests

- **Type:** Feature
- **Change:** § 1, § 4 and § 6: a well site delivers ×2 per level pumped (was ×3); the water board scores 2 per live cell of its province at its ground's ideal and 1 per cell its use moved closer; intensive farming spares farms already at 1; a province is tended only when one use reaches at least 2 of its cells (with a *Tending* example); a new **No repeats** rule (no power on the target it used in the previous round of the stage), also among the refused intents in § 5. § 5, § 6 and § 8: weather forecast in setup rounds 2–5, hitting rounds 3–6, Shelter only then. § 8 adds the reach notes and the dying warning; § 10 describes boards A and B version 3 (habitat 0–3 on nature cells, moved crop yields, totals, kept in `scripts/boards.ts`); § 12 lists the new functions.
- **Reason:** Agent runs of 2026-12-06 and 2026-12-07 (bots and LLM players): the company dominated, the board came last, the advisory passed, fixed best answers repeated, the forecast barely mattered and the centre block tended every province (game design steps AR-94–99); the habitat and yield layers were worth little over a guess from the map (AR-103, AR-104).

### 2026-12-06 · `09ffd34` · Docs: one-round powers, propose before act, the proposal feed, the fixed play screen

- **Type:** Feature
- **Change:** Rewritten for rule set 6: §§ 1–2 (a practice before each setup, 14 rounds), §§ 3–4 (every use acts only in its round; the water board's Drain, Wet and Shelter, protection and intensive farming that cancel out on one block, untended provinces drying out), § 5 (weather only in setup rounds 2 and 4, seen only by the holder of the ground types; a new diagram with Part A, propose, and Part B, act), §§ 6–7 (the resolution steps, each power scoring only on its own use) and § 8 (what players see). §§ 10–13 follow.
- **Reason:** The game design steps AR-77 and AR-82–90 replace standing rules with one-round uses and give separated rounds a proposal part, so that every round needs the knowledge again; AR-72–76 add what players are told.

### 2026-12-02 · `64b7615` · Collapse line at 30 %

- **Type:** Feature
- **Change:** § 7: the collapse line is 30 % instead of 50 %. The boards are kept: § 7 and § 10 say they were built for rule set v2's numbers (`scripts/boards.ts` checks them against those and prints both), and that under the current numbers they start at 58.3 % (A) and 57.8 % (B) with three idle rounds ending at 50.0 % and 44.4 %, so doing nothing no longer loses (AR-29). Generated: rule set `let-in` v4, the collapse line.
- **Reason:** Game design step AR-67.

### 2026-12-02 · `64b7615` · Wider good levels: farms 1–3, nature 3–5

- **Type:** Feature
- **Change:** § 3, § 4 and § 7: farms do well at 1–3 instead of 2–3, nature at 3–5 instead of 3–4; a wet crop at 2–4, a dry crop at 1–2 (a crop's band never includes 0, where a cell dies). Generated: the good levels, the crop's levels.
- **Reason:** Game design step AR-66.

### 2026-12-02 · `64b7615` · Weather is a forecast for the start of the next round

- **Type:** Feature
- **Change:** § 5 and § 6: the round's weather draw is shown while the players plan, and acts last in the resolution, after the uses and the deaths, so it opens the next round before anyone acts (step 6, after loss). The last round of a stage has no forecast and no weather (so the one-round practice has none). § 8: the forecast is level + rule + own uses, then whether the cell dies, then the weather; the effect badges compare the levels once the uses have acted. The private points are counted before the deaths and the weather. Generated: the resolution order, rule set `let-in` v3.
- **Reason:** Game design step AR-59: players act knowing the weather that will follow their uses, instead of reacting to weather that has already been applied in the same resolution.

### 2026-12-02 · `64b7615` · Farms die too

- **Type:** Feature
- **Change:** § 3: a farm at 0 once the uses have acted dies like nature: it never counts as doing well again (the farms bar counts it as not doing well), cannot be bought and takes no crop. Generated: the `dead cells` row, the parcel's reach.
- **Reason:** Game design step AR-58.

### 2026-12-02 · `64b7615` · A cell dies at 0 once the round's uses have acted

- **Type:** Feature
- **Change:** § 3 and § 6: a cell dies (is lost for good) when it is at 0 after every use of the round, in the loss step, before the weather; a cell the weather takes to 0 has the next round to be saved. The example and the sharing example use the new levels. § 10: boards no longer refuse nature starting at 1.
- **Reason:** Game design step AR-57: a cell should die from what the players did, not from weather nobody could answer.

### 2026-12-02 · `64b7615` · Six water levels, 0 to 5

- **Type:** Feature
- **Change:** § 3: the water level runs from 0 (Dried out) to 5 (Flooded); every change is kept within 0–5, and wells take nothing from a cell at 0. Board files may use 0–5. Generated: the `water levels` row.
- **Reason:** Game design step AR-56: a dead cell is one with no water left, which needs a level below Parched.

### 2026-12-02 · `64b7615` · The code map names the chips' glyphs

- **Type:** Clarification
- **Change:** § 12, the code map: `roleLook.tsx` holds the glyphs of each role's chips on the board (it held its pieces' glyphs).
- **Reason:** The board's pieces became chips on every tile a use reaches (UI-RULES § 20.2).

### 2026-12-02 · `f455b71` · Crop advice replaces the campaign; crop yield replaces trust

- **Type:** Feature
- **Change:** § 1, § 3, § 4 and § 6: the farm advisory now advises a wet or a dry crop for a 2 × 2 block; for the round, the block's farms do well at 3–4 or 1–2 instead of 2–3, and the water does not change (game design step AR-47). Its layer is crop yield per block, 1–3, and its points are the yield of the advised farms that end the round doing well (AR-48). The cell gets a `crop` field; resolution step 4 is `crops`; the advisory's two uses must be for different blocks; lines (rows and columns) are gone from the map. § 8: no layer changes what a use does any more, so the forecast is exact for every use (a crop shows `▲✓` / `▼✗`). § 10: board files have `yields` instead of `trust`; the let-in boards are version 2, with the yield drawn where trust was. § 11: skins name crops and yields instead of advice and trust. Generated: rule set `let-in` v2, its crop rows, the resolution order and the points.
- **Reason:** The campaign was much harder to play than the other powers (two options, a conditional outcome, a layer that did not line up with its reach), and its trust layer was the only one that decided whether a use worked at all. The document must describe the rules now played.

### 2026-12-02 · `f455b71` · The roles: one file per power and its layer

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
