# Game rules

*Change log: [GAME-RULES-CHANGELOG.md](changelog/GAME-RULES-CHANGELOG.md)*

The game the harness plays: four players manage water on a shared map, each with one power and one piece of knowledge. This document says what the rules are, how a session is laid out, what each player sees, and where the rules live in the code. The rules themselves are pure code in [`packages/shared/src/game/`](../packages/shared/src/game/); the table in [§ 9](#9-rule-sets-and-versions) is generated from it.

The design behind it is the game design log (*Game Description*, as of step AR-31: the let-in branch, with Let in, wet and dry starting provinces, health starting just below the collapse line, and random weather). Where the design leaves a number or a detail open, the choice made here is marked *(implementation choice)*.

## Contents

1. [The game in short](#1-the-game-in-short)
2. [A session: a practice and a setup, twice](#2-a-session-a-practice-and-a-setup-twice)
3. [The map](#3-the-map)
4. [Powers and knowledge layers](#4-powers-and-knowledge-layers)
5. [A round](#5-a-round)
6. [Resolving a round](#6-resolving-a-round)
7. [Scores and the collapse line](#7-scores-and-the-collapse-line)
8. [What players see](#8-what-players-see)
9. [Rule sets and versions](#9-rule-sets-and-versions)
10. [Board files and scenarios](#10-board-files-and-scenarios)
11. [Skins](#11-skins)
12. [How the rules are applied, and how to change them](#12-how-the-rules-are-applied-and-how-to-change-them)
13. [Where the game shows up in the data](#13-where-the-game-shows-up-in-the-data)

## 1. The game in short

- **Four seats, four powers.** The water board drains, wets or shelters a whole province, the water company drills wells, the nature fund protects a 2 × 2 block and the farm advisory farms a 2 × 2 block intensely. **Every use acts only in the round it is used** (rule set 6): the water levels and dead cells it leaves carry over, nothing else does. A province that no single use reaches on at least 2 of its cells dries out. No power may use the same target two rounds running (rule set 7). A person keeps their power for the whole session.
- **Four knowledge layers.** Ground types, well sites, habitat value and crop yield. Each layer *fits* one power (the same letter: Ka fits Pa …). A layer says what the power's uses are worth to its owner and, since rule set 15, also where that power helps or harms the shared land: the habitat values and crop yields set how much each cell counts for the Nature and Farms bars, and on a well site a well pumps only its own cell. In the **aligned** condition every seat holds the layer of its own power; in the **separated** condition every seat holds a layer that fits someone else's power, so it has to tell that player what it knows.
- **Rounds.** Every round has two parts, in both conditions (rule set 14): in **Part A (propose)** every player makes one public proposal: separated, a use for the seat their layer serves; aligned, the use they plan for themselves. Once all have, **Part B (act)** begins: every player plans their own use and locks in. Up to rule set 13 aligned rounds had only Part B. All uses then take effect at once, in a fixed order.
- **Two kinds of score.** Each player earns a private score with their own power. The group shares system health, the lowest of three bars (groundwater, farms doing well weighted by crop yield, nature alive weighted by habitat value; § 7); if it ends a setup below the collapse line, everyone loses that setup.

## 2. A session: a practice and a setup, twice

One group plays one session. Consent, participant codes, audio and calibration happen once; the game then runs in **stages** *(implementation choice: one session per group)*:

| Stage | Rounds | Board | Condition |
| --- | --- | --- | --- |
| Practice (optional, on by default) | 1 | the practice board | that of Setup 1 |
| Setup 1 | `roundsPerCondition` (6) | board A or B | aligned or separated |
| Practice 2 (with the practice) | 1 | the practice board | that of Setup 2 |
| Setup 2 | `roundsPerCondition` (6) | the other board | the other condition |

A practice is played in the condition of the setup it precedes (same labels, same pairing), so the players rehearse the arrangement they are about to play. With the default order (aligned first) a session is: aligned practice (1 round), aligned setup (6), separated practice (1), separated setup (6): 14 rounds. With `separated-first` it is separated practice, separated setup, aligned practice, aligned setup. A practice has no weather and no collapse check; its scores are still shown at its end.

- **Set in setup step 01** (`config.game`): whether there are practice rounds (one before each setup), the order of the conditions (`aligned-first` / `separated-first`, to balance across groups), the separated pairing (one of the six 4-cycles D1–D6, the same for every group), which matched board Setup 1 uses (`a-b` / `b-a`), the rounds per setup and the skin.
- **Rounds are numbered through the session.** With the defaults, round 1 is the first practice, rounds 2–7 are Setup 1, round 8 is the second practice and rounds 9–14 Setup 2. Stage ids are `practice` (before Setup 1), `setup1`, `practice2` (before Setup 2) and `setup2`; a stage's condition and pairing are recorded in `StageStarted`, so the data says which labels each practice used. Every event carries the session round; exports add the stage, the condition and the round within the stage.
- **Each stage starts fresh.** A new board (starting map and all four layers), every province on its starting rule, private scores at 0. The server logs `StageStarted` and then `LabelsAssigned` with the stage's pairing before the stage's first round.
- **People keep their power; the layer changes.** Setup step 09 gives every seat its power (P). Each stage gives the seat the layer K = pairedK(P, pairing): its own layer when aligned, another seat's when separated.
- **Players never see the condition.** They see "Practice", "Setup 1" and "Setup 2" (both practices are just "Practice"; requirement C3); at the start of each stage they are told which layer they now hold and which power it fits.
- **The end of a stage.** After its last round the server reveals every private score to everyone and, for a setup, checks the collapse line once (`StageCompleted`; a practice is not checked: `checked` is false).

## 3. The map

The map is a grid of **cells**, 6 × 6 on the let-in boards: columns `A`–`F`, rows `1`–`6`. A cell's id (`C3`) is the same in every skin and easy to say aloud.

| Unit | What it is | Ids |
| --- | --- | --- |
| Cell | one square of the map | `A1` … `F6` |
| Province | a quarter of the map, 3 × 3 | `NW` (A–C × 1–3), `NE` (D–F × 1–3), `SW` (A–C × 4–6), `SE` (D–F × 4–6) |
| Block | a 2 × 2 square of cells (protection, intensive farming and the crop-yield layer) | named by its corners: `A1:B2`, `C3:D4`, … (blocks in columns C–D and rows 3–4 cross province borders) |

Every cell has a public state, which every player sees:

| Field | Values | Meaning |
| --- | --- | --- |
| land use | farm · nature | Farms do well at levels **1–3**, nature at **3–5** (AR-66). Only level 3 suits both. |
| water level | 0 Dried out · 1 Parched · 2 Dry · 3 Moist · 4 Wet · 5 Flooded | Every change is kept within 0–5 (AR-56). |
| lost (dead) | yes · no | A cell, **farm or nature**, that is at **0 once the round's uses and the drying have acted** dies: it is **lost for good** (AR-57, AR-58). A dead cell never counts as alive or doing well again; its water still changes. A cell the weather takes to 0 is not dead yet: it has the next round to be saved. |
| bought | always no | Kept for sessions recorded under rule sets before 6, when the nature fund bought land. |

Nothing else carries over from one round to the next: no province rule stands, no block stays protected or farmed. The map as recorded (`MapState`) is the state of every cell. *(Before rule set 6 it also held each province's standing rule and a farm's crop; old records keep them, and the reducer only replays what was recorded.)*

## 4. Powers and knowledge layers

| P | Power (water skin) | One use (this round only) | K | Layer it needs | Private points per round |
| --- | --- | --- | --- | --- | --- |
| `Pa` | Water board | one province (all 9 cells): **Drain** −1 on every cell, **Wet** +1 on every cell (river water), or **Shelter**: the weather does not act on its cells at the end of this round (only in a round that has weather) | `Ka` | **Ground types**: peat, clay or sand under every cell, in zones that cross province borders; each ground has an ideal level (peat 4, clay 3, sand 2) | per live cell of the province: 2 at its ground's ideal (rule set 8; rule set 7 also paid 1 if its use moved it closer to the ideal) |
| `Pb` | Water company | drill a **well** at a cell: it pumps one level from the cell and from each side neighbour (spill-over), not from cells at 0 or protected cells, and delivers that water; **on a well site it pumps only its own cell** (rule set 15) | `Kb` | **Well sites**: a few cells on deep water, where a well pumps only its own cell and that one level delivers 10 water instead of 1 (rule set 15; up to rule set 14 a site well pumped its cell and its side neighbours like any well and delivered 2 per level, 3 before rule set 7) | water delivered, less 2 per well (rule set 13) |
| `Pc` | Nature fund | **protect** a 2 × 2 block: +1 on its 4 cells, and this round no player's use may lower them | `Kc` | **Habitat value**: 0–3 per nature cell (farm cells 0); since rule set 15 also what each nature cell counts for in the Nature bar (§ 7) | the habitat value of the block's live nature at a good level (3–5) |
| `Pd` | Farm advisory | **farm** a 2 × 2 block **intensely**: −1 on its nature cells and on its farm cells above 1 (a farm at 1 is spared, rule set 7), and this round no player's use may raise any of its 4 cells | `Kd` | **Crop yield** per 2 × 2 block: 1–3 (1 or 3 on the boards since version 5); since rule set 15 also what each farm counts for in the Farms bar (§ 7) | the block's yield × its live farms at a good level (1–3) (rule set 11; rule sets 8–10 paid 1 more for each of those farms at 1) |

The blocks are the nine 2 × 2 blocks `A1:B2` … `E5:F6`, the same for the fund and the advisory.

- **Every use acts in its round and no other** (rule set 6). Nothing stands: a drained province is not drained again next round, a protected block is not protected next round. Only the water levels and the dead cells it leaves carry over.
- **Blocking.** On the cells it covers, **protection blocks every lowering by a player's use** (the board's Drain, a well pumping the cell, intensive farming) and **intensive farming blocks every raising by a player's use** (the board's Wet, the fund's +1). So the fund and the advisory on the **same block cancel each other out**: neither changes those cells. The drying of untended land and the weather are nobody's use and are never blocked.
- **Land that is tended and left alone recharges** (rule set 10). At the very end of the round, after the weather, every province that a use tended (as below) and that **no player's use lowered** (no Drain, no well pumping one of its cells, no intensive farming lowering one) gains +1 on its live nature cells (`recharge` in `LET_IN`; `RoundResolved.recharged` lists them). Farms are not recharged. It comes after the points, so it pays nobody: it rewards the group for keeping the lowering uses together, in as few provinces as it can. A Shelter or a Wet tends a province without lowering it.
- **Land nobody tends dries out.** After the players' uses, every province that **no single use reached on at least 2 of its cells** (`tendCells` in `LET_IN`; any power, any seat; a use reaches the cells of its province, its well and side neighbours (a well on a well site only its own cell, rule set 15), or its block) loses 1 on all its cells (AR-99). Two uses that reach one cell each do not add up. So a water board use tends its province, a block on the edge between two provinces (two cells in each) tends both, a well tends the provinces holding 2 or more of the cells it reaches (a well on a well site, reaching one cell, tends none), and the centre block `C3:D4` (one cell in each province) tends none. Then cells at 0 die. A use that changes nothing, such as a Shelter or a block whose effect is cancelled, still tends what it reaches. *(Rule set 6 counted a province as tended when any use reached any of its cells.)*
- **No repeats** (AR-97, rule set 7). A power may not use the target (province, cell or block) that it used in the previous round of the same stage, whatever the option: a water board that drained `NW` may not drain, wet or shelter `NW` next round. The rule applies to proposals too (a proposal is a use of that power), and it starts afresh with each stage. Last round's uses are public in the round summary, so every player can see which target is closed to each power.
- **No use is simply good or bad** (AR-18): draining saves flooded farms but dries out nature; a well helps a flooded area and hurts a dry one; protection keeps a block wet and blocks the others' uses there; intensive farming keeps a block dry and blocks them too. Each layer sets what a use is worth to its owner (ground ideals, well sites, habitat values, crop yields) and, since rule set 15, also where its power helps or harms the shared land: the habitat values (Kc) and crop yields (Kd) set how much each nature cell and each farm counts for the Nature and Farms bars (§ 7), and the well sites (Kb) change what a well does on those cells (it pumps only its own cell, so it leaves the cells beside it alone and tends no province). The ground types (Ka) weigh nothing; the weather forecast goes with them (§ 5). Up to rule set 14 no layer changed what a use did or what a cell counted for, so health could not depend on knowledge: only the weather forecast did. So a player can forecast a use exactly only as far as their own layer goes (§ 8).
- **One use per round** (setup step 02, `quota.decide`, default 1; every seat the same, requirement P6). With more than one use per round (up to 5), a seat's uses must be for different targets (provinces, blocks).
- **Proposals** are uses of the power the proposer's **layer fits**: the power of the seat their layer serves (holding well sites, you propose wells to the water company). They are made in **Part A** of every round (§ 5): every seat makes **exactly one**, and a new proposal replaces its earlier one. A proposal is shown to everyone at once and changes nothing. Aligned, a seat's layer fits its own power, so its proposal is the use it plans for itself, announced to the table (rule set 14, AR-130: so that both conditions have the same parts, the same time and one public statement per seat per round; up to rule set 13 aligned rounds had no proposals). `quota.propose` is no longer a setting: one live proposal per seat, fixed (`PROPOSALS_PER_SEAT` in `rules/roundRules.ts`); older configs keep the key, and it is ignored.

## 5. A round

```mermaid
flowchart LR
  S["Round starts<br/>weather shown"] --> A["Part A · propose<br/>every seat proposes 1 use, public<br/>(aligned: its own plan)<br/>(a new one replaces it)"]
  A -->|every active seat has proposed<br/>or the facilitator moves on| T["Part B · act<br/>plan uses (slots)<br/>proposals closed"]
  T --> L["Lock in<br/>(final for the round)"]
  A -->|time limit / facilitator ends the round| R
  L -->|every seat locked in<br/>or time limit / facilitator| R["Resolve<br/>RoundResolved"]
  R --> C["Round summary<br/>RoundCompleted"]
  C -->|last round of the stage| E["Collapse check<br/>scores revealed<br/>StageCompleted"]
```

1. **Start.** The facilitator starts the round (`RoundStarted`, with the round's weather forecast). If it is the first round of a stage, the stage starts first (§ 2).
2. **Weather forecast** (AR-31, AR-59): a new draw makes a third of the cells wetter (+1), a third drier (−1) and leaves the rest. **The weather hits at the start of setup rounds 3 to 6**: it is drawn and forecast in setup rounds 2, 3, 4 and 5 (`WEATHER_SETUP_ROUNDS` in `stages.ts`; AR-98, rule set 7; rule set 6 had rounds 2 and 4) and acts at the end of those rounds, after every use of the round and after the dead cells have died (§ 6), before anyone acts again. Every other round, and every practice round, has no weather, and the water board's Shelter can be used only in a round with weather. The draw comes from the board's weather seed and the round number within the setup, so every group on a board gets the same weather (V7). **The forecast is knowledge held with the ground-types layer (Ka, the layer that fits the water board):** only the seat holding Ka sees it in its `PlayerView` (`map.weather`); everyone else gets `null`, as does the holder in a round without weather. Aligned, that seat is the water board itself; separated, it is the seat that must warn the board (the water board's Shelter protects a province from the weather). The facilitator sees it, and so does the facilitator's mirror of that player's screen. After the round resolves, what the weather did is public map history: the round summary (`RoundSummary.weather`) shows it to everyone.
3. **Part A: propose** (every round since rule set 14, AR-130). Every round opens in Part A (`RoundStarted.part` = `propose`; `openingPartOf`), aligned or separated, practice or setup, so both conditions have the same two parts under the same clock. Every active seat must make **exactly one proposal**: a use of the power its layer fits, aimed at the seat holding that power (`ProposalMade`). **Separated**, that is another seat's power: the proposal passes knowledge on. **Aligned**, it is the seat's own power: the proposal **announces the use it plans**, to everyone; it binds nobody, and in Part B the seat may plan something else. Up to rule set 13 an aligned round had no Part A and opened in Part B. **Proposals are public in both conditions**: every seat sees every proposal at once (§ 8). A seat may replace its proposal while Part A lasts: a new proposal revokes its earlier one (`ActionRevoked`, `by` = `replaced`). Nobody plans or locks in yet, and there is no pass button. Players talk throughout.
   **The moment every active seat** (bound and not withdrawn; a disconnected seat still counts) **has a live proposal**, the round moves to Part B on its own (`RoundPartChanged`, `reason` = `all_proposed`). The facilitator can move it on earlier, for a seat that has stalled (`round:act`, logged with `reason` = `facilitator`, their note and the seats that had not proposed). A withdrawal can complete Part A too.
   **One clock.** The round's time limit (120 s by default) covers both parts; Part A has no limit of its own. If it runs out during Part A (or the facilitator ends the round then), the round ends as usual and nobody has acted: every use is a pass. That is the only way to pass Part A.
4. **Part B: plan.** Players plan their uses into slots (`UsePlanned`; only they and the facilitator see their plan) and change them freely. **Proposals are closed.** Up to rule set 13 an aligned round opened here (`part` = `act`); a round where no seat holds a layer still does.
5. **Lock in.** "Lock in" commits the plan (`DecisionMade` per use, then `SeatLockedIn`); an empty slot is a pass. Everyone sees *that* a seat has locked in, not what it chose.
6. **Resolve.** As soon as every active seat has locked in, the round resolves (`RoundResolved`). If the time limit runs out (120 s by default; paused time does not count), or the facilitator ends the round, every seat that has not locked in is locked in with what it planned (in Part A nothing: every use is a pass). The facilitator can **unlock** a seat before the round resolves (a misclick: `SeatUnlocked`) and withdraw a proposal (`ActionRevoked`; in Part A the seat then has to propose again before the round moves on).

**Refused intents** (`IntentRejected`): a proposal in Part B is refused with `proposals_closed` ("Proposals are closed: plan your own use now"); a plan or lock-in in Part A with `propose_first` ("First propose a use for seat …: you plan your own use once everyone has proposed"); a use or proposal on the target its power used last round with `rule` ("Your power acted on NW last round: choose another target this round"). A proposal is always a use: there is no pass to propose. Old logs, recorded before the two parts, have no `part` in `RoundStarted`: they replay as Part B rounds (as they were played).
7. **Summary.** Players see every use of the round, the cells that changed, the provinces that dried out (`untended`, as the server resolved them: since rule set 15 a site well tends nothing, which only the holder of the well sites could tell from the uses), the bars before and after, and their own points, and the effect of every use of the power their layer fits (in separated, the seat they advise: the use is marked as served by their knowledge); the facilitator sees every effect and every seat's points.

## 6. Resolving a round

All locked-in uses take effect at once, in a fixed order, so it never matters who locked in first (AR-11). Inside a step, uses act in seat and slot order. Levels stay within 0–5 after every step. Every use acts in this round only.

**Before any step acts**, the resolution gathers what the round's uses shield (each role's `guards`): the protected cells (no player's use may lower them), the intensely farmed cells (no player's use may raise them) and the sheltered provinces (the weather skips them). Because the guards are known before anything moves, they hold whatever the order of the steps, and protection and intensive farming on the same block cancel each other out.

| Step | What happens |
| --- | --- |
| 1. blocks | The nature fund's protection (+1 on its block's 4 cells) and the farm advisory's intensive farming (−1 on its block's nature cells and on its farm cells above 1; a farm at 1 is left alone, AR-96), each blocked on the cells the other covers. |
| 2. provinces | The water board's Drain (−1) or Wet (+1) on all 9 cells of its province (Drain not on protected cells, Wet not on intensely farmed cells). Shelter changes no water. |
| 3. wells | Each well takes one level from its cell and each side neighbour (not cells at 0, not protected cells); **a well on a well site takes one level from its own cell only**, with no spill-over (rule set 15). When a cell cannot give every well a level, it **shares what it has equally** (fractions of a level are allowed in the delivery). Delivered = levels pumped × 10 at a well site (rule set 15: its one level; × 2 from up to 5 cells in rule sets 7–14, AR-94; × 3 before), × 1 elsewhere. |
| 4. drying | Every province that no single use of the round reached on at least 2 of its cells loses 1 on all its cells (`drying` in `LET_IN`; `RoundResolved.untended` lists them). Not a player's use: no guard blocks it. |
| 5. loss | The round's private points are counted (below); then every cell at 0 dies, farm or nature: lost for good (AR-57, AR-58). |
| 6. weather | The round's forecast: wetter cells +1, drier cells −1 (dead cells too), except in sheltered provinces. It opens the next round (AR-59); only setup rounds 2 to 5 have one. |
| 7. recharge | Every province a use tended and no player's use lowered (no cell of it went down in steps 1–3): +1 on its live nature cells (rule set 10; `RoundResolved.recharged` lists them). Not a player's use: no guard blocks it, and no one scores it. |

**Why this order** *(implementation choice)*: the block uses are the most local and go first, the province-wide uses next; the wells go last among the uses, so a well pumps what the round's other uses left (a well in a wetted province pumps the river water). The drying comes once every use has acted, since only then is it known which provinces nobody tended. Points and deaths read the map the uses and the drying made; the weather comes last, as the next round's opening. With the guards gathered first, the order of blocks and provinces matters only at the ends of the scale (0 and 5).

**Points: each power scores only on what its own use reached, and only from its own uses** (AR-77). They are counted after the drying, before the deaths and the weather, on the map as **only that power's own uses would leave it** (the map at the start of the round and that power's uses; the other powers' uses left out, so in that pass every province its uses do not tend dries out). Everyone's uses still make the real map, the bars and health; a player's points can therefore differ from what the final map shows (a well's delivery, for one, when the fund protects a neighbour of the well the same round).

| Power | Points this round |
| --- | --- |
| Water board | for each live cell of the province it acted on (Drain, Wet or Shelter): **3** if it is at its ground's ideal (peat 4, clay 3, sand 2), else 0 (3 since rule set 15's tuning: with 2, a table caring a little about health collapsed in too few setups; 2 in rule sets 8–15; rule set 8: `score` in its numbers, `records.rule[].ideal` lists the cells, `records.rule[].toward` those moved closer, which no longer score). Rule set 6 paid 1 per cell at the ideal; rule set 7 (AR-95) paid 2 at the ideal and 1 for closer, and the board outscored the other powers (greedy bots: 53 points per setup against a mean of 46); 1 for either made it the weakest (31 against 40) and its layer worth little (greedy minus blind 4 points, against 10–18 for the others) |
| Water company | the water its wells deliver, **less 2 for each well drilled** (rule set 13, AR-129; `well.cost` in its numbers). Since rule set 15 a well on a well site delivers 12 for its one level and so pays **10 points** (12 since the tuning, beside the board's 3 per cell; at first 10, paying 8, what a well on an inner site paid before: 5 levels × 2 = 10 water). Off a site a well delivers 1 per level, as before. A well that delivers less than 2 loses points, so drilling in dry land can cost more than passing (0). Up to rule set 12 the company scored the water delivered: greedy bots earned 52 points per setup against 45–52 for the others, and LLM players, who give up points for health in the other roles but not in this one (they drilled on a well site in 88 % of rounds), 47–49 against 29–39. The cost changes no bot's choice (every well loses the same 2), so health and collapse rates are unchanged; only the company's points fall (greedy 40, −12 % against the mean). `records.well[].delivered` is still the water; the per-cell points on the play screen show the water and leave the cost out |
| Nature fund | the habitat value of the protected block's nature cells that are alive and at a good nature level (3–5) |
| Farm advisory | the block's yield for each of its farm cells that is alive and at a good farm level (1–3). Its −1 never lowers a farm out of that band, since a farm at 1 is spared. Rule sets 8–10 paid **1 more** for each of those farms at 1 (`lowFarmBonus`; `records.intensive[].low` lists them in those rounds); rule set 11 drops it (AR-124): the farms at 1 are on the public map, so a guess earned the bonus as easily as the layer did, and with it the crop yields were worth only 1.28× a guess |

A power with no use in a round scores nothing that round. Since the points are counted before the weather, a Shelter pays the board 3 for each of the province's cells at its ideal now (it moves no water, so nothing is moved closer); it keeps them there for the next round. A Drain on a province with peat at 5, clay at 5 and sand at 2 earns 3 (peat 5 → 4, its ideal) + 0 (clay 5 → 4, closer to 3 but not there) + 0 (sand 2 → 1, further away) on those three cells.

**Example** (the test board in `packages/shared/test/game.test.ts`): A1 and B1 are farms at 5, A2 a farm at 3. The water board drains NW while the forecast makes A1 wetter and A2 drier. A1: 5 → drain 4 → wetter 5. A2: 3 → drain 2 → drier 1. B1: 5 → drain 4. Next round the drain does not act again: if no use tends NW, it dries (B1 4 → 3, recorded under `drying`, with no decision). Nor may the board drain, wet or shelter NW in that round: the repeat rule closes NW to it.

**Blocking:** the fund protects C1:D2 and the board drains NW: A1 goes 3 → 2, but C1 and C2 (NW) go up to 4, like D1 and D2 (NE); the drain is blocked on them. The advisory farming A1:B2 while the board wets NW leaves A1:B2 at 2 and wets C1 to 4. If the fund protects A1:B2 and the advisory farms it in the same round, A1:B2 does not change at all.

**Dying:** C1 (nature) and A1 (a farm) are at 1 and NW drains: both reach 0 and die, and rain on C1 afterwards does not save it. D1 (NE) is at 1, NE is tended (the fund protects E1:F2) and the forecast makes D1 drier: it ends the round at 0 but alive, and a Wet on NE next round saves it. Had no use tended NE, it would have dried to 0 before the weather and died.

**Tending:** the fund protects the centre block C3:D4: it reaches one cell of each province and tends none, so all four dry out unless other uses tend them. Protecting C1:D2 instead (two cells in NW, two in NE) tends NW and NE. A well at C3 reaches C3, B3 and C2 (NW), D3 (NE) and C4 (SW): it tends NW only. Were C3 a well site, the well would reach C3 alone and tend no province (rule set 15).

**Sharing:** two wells at A6 and C6, neither on a well site, both reach B6, which is at 1 and can give one level. B6 goes to 0 and each well gets half a level: the A6 well pumps A6 1 + A5 1 + B6 ½ = 2.5 levels.

## 7. Scores and the collapse line

- **The three bars** (0–100 %), recomputed from the map after every round:
  - **Groundwater:** total water on the map ÷ a full aquifer, every cell at level 4 (`groundwaterFull`), at most 100 % (rule set 10; before, ÷ every cell Flooded, at 5). With every farm at 3 and all nature at 5 it is full, so health can reach 100 %; measured against 5 that map was 80 % and health could not pass about 83 %. *(implementation choice: derived from the map, no separate stock)*
  - **Farms:** the crop yield of the live farms at a good level (1–3) ÷ the crop yield of all farms, dead ones included (dead farms count as not doing well). Each farm counts its 2 × 2 block's yield, 1 or 3 on the boards, so a farm on a high-yield block counts three times as much (rule set 15). Up to rule set 14 every farm counted 1: farms at a good level ÷ all farms.
  - **Nature:** the habitat value of the nature that is alive ÷ the habitat value of all nature (rule set 15). Each nature cell counts its value, 0–3, so a nature cell of value 0 counts for nothing. Up to rule set 14 every nature cell counted 1: live nature ÷ all nature.
  - An empty share (no farms at all, or no nature, or a total weight of 0) counts as 100 %.
  - **Why the weights** (rule set 15): the study's independent variable is the knowledge–power pairing, but up to rule set 14 the bars were worked out from the public map alone, so health could not depend on who knew what (only the weather forecast, held with Ka, touched it). Bots barely differed in health by knowledge (oracle 86.7 %, sharing nothing 84.1 %, sharing nothing in the separated condition 82.5 %), nor did the LLM games by condition (v12: aligned 54.8 %, separated 55.3 %; v13: 53.9 % and 52.9 %), and the power analysis found a health effect near zero, which no realistic number of groups can detect. Now each layer also says where its power helps or harms the shared land, with no new actions or screens. In those LLM games the Farms bar was the lowest at the end of 101 of 120 setups (v12) and 35 of 40 (v13), groundwater in the rest and Nature never; so the Nature weights can move health only once Nature can be the lowest bar. Health stays the lowest bar: making it the mean of the bars was discussed and not adopted, and is kept as an option.
  - **Old sessions** keep bars that count cells: the weights apply only to sessions recorded with rule set 15 or later (`weightsBars` in `rules.ts`), so the bars worked out again from a map (the round summary's "before", the health now, the forecast) read as the rounds were played. The well rule is not tied to the version: like the well's cost (rule set 13), it follows the current rules.
- **System health** is the lowest bar (AR-22). Because the weakest bar keeps changing, the same use can help in one round and hurt in the next.
- **Collapse line: 50 %** (rule set 15, tuned by bot play together with the scoring, § 6: at 45 % caring a little collapsed in only 24 % of setups; 45 % in rule sets 12–15 before tuning, AR-126; 33 % in rule sets 10–11, AR-123; 30 % since AR-67, 50 % before). The boards start above it (below), so a group that does nothing, or cares only a little about health, ends below it; a group that coordinates stays clear. It is shown on every bar, and checked **once, at the end of each setup** (AR-14; never after a practice): if health ends below it, everyone loses that setup, whatever their private score (AR-13). All rounds are always played.
- **Private score:** each round every seat earns its power's points (§ 4, § 6), only on what its use reached that round; the stage's score is the sum over its rounds (AR-12, AR-25). It never reads the shared score. A player sees their own score live and everyone's at the end of the stage (S8/D-4). Since rule set version 5 a seat's points no longer move with the others' uses (AR-77), which lifts the AR-25 limitation; sessions on version 4 keep their recorded points.
- **Boards A and B start at 64.6 % (A) and 65.3 % (B)**, groundwater the lowest bar (farms 82.4 % and 65.6 % with the rule set 15 weights, 77.8 % and 72.2 % counting cells; nature 100 %): board A since board version 4 (rule set 10), with 12 levels less water than before, all from the wet provinces (§ 10; AR-121, AR-122), and board B since version 6, a new map matched to A by bot play (§ 10; AR-127, AR-128; the old B started at 63.2 %). Three idle rounds end at 15.3 % (A) and 18.8 % (B), and six at 0. Bot runs on v12 with boards v6 (2026-12-09, 100 runs, 200 setups each; collapse line 45 %): the planner (oracle) ends at 86.7 % on average (no setup collapsing), greedy at 25.5 % (97 % collapse; 94 % on A, 100 % on B), random at 26.8 % (98 %), blind at 21.1 % (100 %), idle at 0 % (100 %), and a table on which every seat wants its points + 0.25 × health ("caring a little", bot `pro-0.25`) at 47.8 % (42 % collapse, 42 % on each board; with boards v5 28.5 %, 42 % on A and 15 % on B). At the v11 line of 33 % (boards v5) greedy collapsed in 60 %, random in 70 % and blind in 91 %; under v9 they were 70.1, 25.6, 24.6, 20.6 and 0.5 %, with 73 %, 81 %, 89 % and 100 % collapsing at the 30 % line. Greedy points per setup: water board 45, company 52, fund 52, advisory 45 (all within −8 % to +8 % of the mean); each layer is worth 1.48× (crop yield) to 1.71× (ground types) a guess, the ground types 1.97× on A and 1.50× on B. **Rule set 13** (the well's running cost, AR-129) leaves every bot's moves and every health and collapse figure above as it was; the company's greedy points fall to 40 (−12 % of the mean; −18 % on B), and the well sites, still worth the same 17–21 points over a guess, are now 1.87× (A) and 1.93× (B) a guess, since the company's points are smaller. **Rule set 15** (layers weigh health, AR-132–134), tuned by bot play to a collapse line of 50 %, the water board's 3 per cell and a site well's 12 (2026-12-11, 100 runs, 200 setups each, boards v6): the oracle ends at 88.6 % (no setup collapsing), greedy at 28.3 % (95 %; 92 % on A, 98 % on B), random at 26.4 % (97 %), blind at 22.2 % (100 %), idle at 0 % (100 %), and caring a little at 49.7 % (48.5 % collapse; 50 % on A, 47 % on B; 24 % at the old line of 45 % with the old scores). Separated tables that share no layer end 7.0 points below the oracle (81.6 %), aligned ones 3.9, and tables sharing only the forecast 1.2: the first rule set in which what the players share moves health. Greedy points per setup: water board 70, company 59, fund 52, advisory 46 (+22 % to −19 % of the mean; on B alone +24.5 % and −24.3 %); each layer is worth 1.50× (habitat value, crop yield) to 2.99× (well sites) a guess, the ground types 1.77×. The practice board is unchanged (it starts at 50 %, farms the lowest bar; at the line since rule set 15, but a practice is never checked).
- **Rule set 15** (the weighted bars and the well sites on deep water, above and § 6) changes where the boards start, without changing a board file:

  | Board | Groundwater | Farms (rule set 14 → 15) | Nature | Health (the lowest bar) |
  | --- | --- | --- | --- | --- |
  | A | 64.6 % | 77.8 → 82.4 % | 100 % | 64.6 % (groundwater) |
  | B | 65.3 % | 72.2 → 65.6 % | 100 % | 65.3 % (groundwater; Farms only 0.3 above) |
  | Practice | 81.3 % | 50.0 → 50.0 % | 100 % | 50.0 % (farms) |

  **Its balance is not checked yet.** Every bot and LLM figure above was measured on rule sets 12–14, with bars that count cells and wells on sites that pump their neighbours; a bot run on rule set 15 is the next check (the five balance targets of § 10, and the gap in health between the oracle and a table that shares nothing in the separated condition).
- **The let-in boards were built to start with health just below the line** (44.4 % against 50 % under rule set v2), with three rounds of nobody acting still ending below it (AR-29). Under the current numbers (farms 1–3, line 30 %) they start at 58.3 % (board A) and 57.8 % (board B). Under rule set 6 untended land dries every round, so three rounds of nobody acting (with the weather every round) end at 16.7 % and 17.2 %: **doing nothing loses again**, now by a wide margin. The start maps are kept as they were until they are retuned for the one-round rules (`scripts/boards.ts` checks them against the numbers they were built with, the drying off, and prints both). Scenario version 3 changed only two layers of boards A and B, by hand, after bot runs (habitat values and crop yields, § 10; AR-103, AR-104), so these health figures still hold.

## 8. What players see

| | Player | Facilitator |
| --- | --- | --- |
| The map (land, water, dead) | ✓ | ✓ |
| The round's weather forecast (setup rounds 2 to 5) | only the seat holding Ka | ✓ |
| What the weather did (round summary, after the round) | ✓ | ✓ |
| Bars, system health, the collapse line (worked out on the server with every layer: since rule set 15 weighted, § 7) | ✓ | ✓ |
| The provinces that dried out in the round (round summary `untended`, as the server resolved it) | ✓ | ✓ |
| Their own knowledge layer, drawn on the map | ✓ | ✓ all four, chosen per layer |
| A well's reach on a well site (its own cell only, rule set 15) | only the seat holding Kb; everyone else sees every well reach its cell and its side neighbours | ✓ |
| The other three layers | ✗ never sent | ✓ |
| Every seat's power (its role) | ✓ | ✓ |
| Other seats' layers | only with `showOtherLabelsToPlayers` | ✓ |
| Which seat holds the layer that fits their own power (themselves when aligned) | with `showLayerHolder` (default on) | ✓ |
| How each power scores (one line each, no layer values) | ✓ every seat's | ✓ |
| The part of the round (Part A propose / Part B act; `roundPart`) | ✓ | ✓ |
| Proposals of the round (and who made them; only live ones, a replaced one disappears) | ✓ (proposer with `showActorToPlayers`) | ✓ |
| Which seats have proposed this round (`proposed`) | ✓ (also when proposers are hidden) | ✓ |
| Their own plan | ✓ | ✓ every seat's |
| Whether a seat has locked in | ✓ | ✓ |
| Every use after the round resolved, and so the target each power may not use next round (the repeat rule) | ✓ (round summary) | ✓ |
| What a use did (e.g. "delivered 8 (well site)") | only for their own uses | ✓ |
| Private scores | their own live; all at the end of a stage | ✓ live |

**The forecast** *(implementation choice, the game UI)*. For the cell under the pointer, the player's screen writes where its level is heading from what that player can know: **level now + the player's own planned uses − the drying** (a province none of the player's own uses tends, by reaching 2 of its cells, shows as drying: it **dries unless someone acts there**), then whether it dies at 0, then **the weather forecast** if the player sees it (not on a province the player shelters), which opens the next round; all before anything the other three roles do. Each cell's forecast (`CellForecast`) gives these terms (`mine`, `dry`, `weather`, and since rule set 10 `recharge`: +1 on live nature in a province the player's own use tends without lowering it, which another player's lowering use there would still stop), the level once the uses and the drying have acted (`acted`: it decides death and the points) and after the weather and the recharge (`next`), and flags for the board: `untended` (no known use tends the cell's province), `protected` and `intensive` (the player's own block use covers it: no use may lower / raise it this round), `sheltered` (the player's own Shelter keeps the weather off), `touched` (the player's own plan reaches it), `lost` and `good`. On the board, a badge on each cell the player's own uses reach says what they do there (the forecast with them against the forecast without them), and so does the use under the pointer before it is placed; a reached cell the use would leave as it was is greyed with the reason, read from the same two forecasts (dead, at 0, already at 5, protected or farmed intensely, a farm at 1 spared; AR-101), and a live cell at 0 says it dies unless raised (AR-100). It runs the real resolution (§ 6) on the public map with only the player's own uses (`forecastRound`, `packages/shared/src/game/forecast.ts`), so clamping and the order of the steps match the server. It reads nothing beyond the player's view: the public map, the weather forecast if they hold it, their own plan and **their own layer** (requirement K7). Since rule set 15 a layer changes what some uses do and what some cells count for (§ 4), so the forecast works with what the player's layer tells and nothing more:
  - **Wells.** The seat holding the well sites (Kb) sees a well on a site pump only its own cell. Everyone else sees every well pump its cell and its side neighbours (5 cells), since without the layer the board holds no sites, and the well's line in the hand adds the same note on every cell, "(on a well site only C3: 1 level × 10)", so pointing at a cell never gives a site away. For the cells the player's layer covers the forecast is exact, as long as nobody else acts.
  - **The bars.** The same run gives **the three bars and system health after the round** with only the player's own plan (`forecastBars`: the player's uses, the drying of every province they do not tend and the weather forecast, the others unknown; measured after the weather like the round summary), shown on the health card and as a ▲/▼ on the health tab, with the use under the pointer as a live preview (AR-74). Since rule set 15 it is shown as **a change on the server's real bars**: the forecast's bars after the round less its bars now, both weighed only by the layer the player holds (crop yield for the Farms bar, habitat value for the Nature bar; every cell 1 in a bar their layer does not weigh), added to the real bars now that the server sends (kept within 0–100 %). So the bars a player sees are always the true ones, and only the change is the player's estimate; a player without Kc or Kd moves those bars by an unweighted estimate.
  - **Outcomes give some knowledge away**, after the round, and that is accepted: the round summary shows a site well leave its neighbours untouched and tend no province, and a jump in a bar when a cell dies shows that cell's weight.

**A use shows its value to the player whenever they hold the layer for its power** (AR-75): its power's private points with the use against without it, worked out from the player's own layer view (`valueOfUse`, `packages/shared/src/game/value.ts`, through each role's `layer.toBoard`). So in the aligned condition the player's own hovered and planned uses show their value, and in the separated condition only the proposals they prepare (the pointer, and the one waiting to be confirmed) do. The value is computed on the player's own screen and is not sent with a proposal, so it does not carry the layer to the others without the conversation. It is computed in the browser and never recorded; the same help is there in both conditions. How the board shows it: [UI-RULES.md § 20](UI-RULES.md#20-the-play-screen-a-board-game).

The server builds each player's view (`playerView`, `packages/shared/src/projections.ts`) and never sends what a player may not see. The round summary shows other seats' uses and the net change of each cell, but not the effect of another seat's use, except for the power the player's own layer fits (AR-73: an effect only shows the layer that fits its own power, so it reveals nothing the player does not hold). Otherwise "delivered 8 (well site)" would give the water company's layer and score away (requirement K7).

## 9. Rule sets and versions

<!-- BEGIN GENERATED: game-rules -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Rules (`rules`) | Version | Name | What it does |
| --- | --- | --- | --- |
| `let-in` (default) | 15 | Water game, one-round uses | Four seats manage water on a shared 6 × 6 map of farms and nature. Every use acts only in the round it is used; the water levels and dead cells it leaves carry over. The water board drains, wets or shelters one province from the weather, the water company drills wells (on a well site a well pumps only its own cell), the nature fund protects any 2 × 2 block (+1, and no use may lower it) and the farm advisory farms any 2 × 2 block intensely (−1, and no use may raise it); on the same block the two cancel out. A province no use tends dries out; a province a use tends and no use lowers recharges its nature. Each round every seat plans and locks in its use, and all uses resolve at once, before the round's weather. System health is the lowest of three bars (groundwater, farms at a good level weighted by crop yield, nature alive weighted by habitat value); below the collapse line at the end of a setup, everyone loses. |

**`let-in` numbers** (`packages/shared/src/game/model.ts`, `LET_IN`):

| Parameter | Value |
| --- | --- |
| water levels | 0 Dried out, 1 Parched … 5 Flooded |
| every use | acts in the round it is used and no other; only the water levels and the dead cells carry over |
| dead cells | any cell (farm or nature) at 0 once the round's uses and the drying have acted dies for good: it never counts as alive or doing well again |
| good level: farm | 1–3 |
| good level: nature | 3–5 |
| ground ideal: peat / clay / sand | 4 / 3 / 2 |
| water board: points per cell | 3 for a live cell of the province at its ground's ideal |
| water board: one province, this round | drain -1 / wet +1 on its 9 cells (not protected cells for drain, not intensely farmed cells for wet), or shelter: the weather skips its cells (only in a round with weather) |
| well: pumped per cell | 1 level from the well cell and each side neighbour, the round it is drilled (not dried-out (0) cells, nor cells protected this round); on a well site 1 level from its own cell only (no spill-over), so it tends no province |
| well: water delivered per level | 12 at a well site, 1 elsewhere |
| well: running cost | 2 points per well drilled, taken from the water it delivers (so a well delivering less loses points) |
| nature fund: protect a block, this round | +1 on the 4 cells of any 2 × 2 area, and no player's use may lower them that round (drain, wells, intensive farming); the drying and the weather still act |
| farm advisory: farm a block intensely, this round | -1 on the nature cells and the farm cells above level 1 of any 2 × 2 area (a farm at 1 is not lowered), and no player's use may raise any of its 4 cells that round (wet, protection); the weather still acts |
| blocking | on the cells it covers, protection blocks every lowering by players' uses and intensive farming every raising; on one block the two cancel out; the drying and the weather are nobody's use and are not blocked |
| untended land dries out | every province no use tended this round (any power, any seat; a use tends a province when it reaches at least 2 of its cells, so a block in the centre of the map, with one cell in each of 4 provinces, tends none): -1 on all its cells, after the uses |
| recharge | every province a use tended this round (as above) and no player's use lowered (none of its cells went down by a use): +1 on its live nature cells, after the weather; it pays no points |
| weather | in the rounds that have it: 33 % of cells +1, 33 % −1 (seeded per board and round); sheltered provinces are skipped |
| resolution order | protection and intensive farming (2 × 2 blocks) → drain and wet (provinces) → wells → untended provinces dry out → cells at 0 die (points are counted just before, each power's from its own uses only) → the round's weather, if any (not on sheltered provinces) → tended provinces no use lowered recharge their nature |
| bars | groundwater = total water ÷ (cells × 4), at most 100 %; farms = crop yield of the farms at a good level ÷ crop yield of all farms (dead ones included; each farm counts its block's yield); nature = habitat value of the live nature ÷ habitat value of all nature (an empty total counts as 100 %) |
| system health | the lowest bar |
| collapse line | 50 %, checked once at the end of each setup |
| private points per round | each power scores only on what its own uses reached, on the map as only its own uses would leave it (the other powers' uses left out, so every province its uses do not tend dries), counted before the deaths, the weather and the recharge; water board: per live cell of the province it acted on: 3 at its ground's ideal; water company: water delivered, less 2 per well; nature fund: 1 plus its habitat value for each live nature cell of the protected block at a good level (3–5); farm advisory: 1 plus its yield for each of its live farms at a good level (1–3) |

<!-- END GENERATED: game-rules -->

- Every session records the id and version of its rule set in `SessionCreated.rules`, chosen in setup step 01 (disabled while there is only one).
- **Bump `version`** whenever the behaviour changes, even if only one number in `LET_IN` changes. **Add a rule set** (a new `id`) for a variant that should stay selectable next to this one.
- A stored session opened with a different version logs a warning: its recorded rounds stay as they were, and any new rounds use the current rules.

## 10. Board files and scenarios

A **scenario** is the set of boards one group plays: a practice board and two matched boards, A and B (requirement M4).

```
scenarios/<id>/scenario.json   { id, title, version, description,
                                 boards: { practice: "practice.json", a: "board-a.json", b: "board-b.json" } }
scenarios/<id>/<board>.json    one board file
```

A **board file** (`BoardFile`, `packages/shared/src/game/boardFile.ts`) holds the starting map and all four layers as rows of characters, top row first, column A first, so it can be read and edited by hand. Each layer's field, and how it is read, is its role's (`packages/shared/src/game/roles/`):

```jsonc
{
  "id": "board-a", "title": "Board A", "version": "3", "description": "…",
  "size": { "cols": 6, "rows": 6 },
  "land":    ["NFFFFN", "…"],          // F = farm, N = nature
  "water":   ["454222", "…"],          // 0–5
  "ground":  ["SSSSCS", "…"],          // P = peat, C = clay, S = sand   (Ka)
  "habitat": ["300000", "…"],          // 0–3                            (Kc)
  "wellSites": ["B2", "D3", "C5", "E4"],                              // (Kb)
  "yields":  ["333", "231", "122"],    // 1–3 per 2 × 2 block            (Kd)
  "weatherSeed": "board-a-weather"
}
```

- The server checks every board when it loads a scenario (sizes, characters, well sites on the map; the size must be even both ways); a broken scenario is listed with its error in setup step 01.
- The three board files are stored whole in `SessionCreated.boards`, with a hash of the scenario: a session replays the same even if the files change later.
- **The let-in boards** (`scenarios/let-in/`) were generated by `npx tsx scripts/boards.ts` from fixed seeds (`--check` fails if the files differ). Since scenario version 3 the habitat and crop-yield layers of boards A and B are set by hand (below); the script keeps them in its `TUNED` table and writes them over the searched layers. Board A starts with NW and SE wet or flooded and NE and SW dry; board B has the opposite corners wet and dry (since version 6 on a different map, below). Sand bands run through the wet provinces (AR-28); health starts just below the collapse line and three idle rounds stay below it (AR-29), checked against the numbers the boards were built with (rule set v2: farms 2–3, the line at 50 %, no drying; see § 7; they have not been retuned for rule set 6); A and B start with nearly the same bars and layer totals. **Version 3** (2026-12-07, after bot runs of `scripts/playtest`): habitat values are 0–3 on nature cells and 0 on farms, about a third of the nature at 0 and over half at 3, 33 on each board, and no longer follow how many nature cells a block has (a nature-heavy block can be poor, a block with two nature cells rich; AR-103); crop yields are still 1–3 per block, but the farmiest block has yield 1 and the best blocks are worth 9 (AR-104); the yield over the farms is 41 on A and 38 on B. The land, water, ground types and well sites are unchanged. **Version 5** (rule set 11, AR-125): the crop yields are 1 or 3 only, three blocks at 3 on every board, on blocks with two or three farms (A: C1:D2, E1:F2, C3:D4; B: C1:D2, A3:B4, C5:D6, and since version 6 A3:B4, E3:F4, A5:B6; the practice board keeps its three 3s), so a guess averages 1.67 and knowing the yields can be worth up to 1.8× a guess (1.5× with three blocks at each of 1, 2 and 3). The board format still allows 1–3. **Version 4** (rule set 10): the start water of A and B is also set by hand (`TUNED.water`), so they start at 64.6 % and 63.2 % health (§ 7). On B every cell at 4 or 5 is one level lower (13 cells, all in the wet provinces). On A the same at first left greedy bots with fewer farms than on B (22.8 % against 29.5 % final health), so A's farms keep their water: its wet provinces' nature gives up the 12 levels instead (A1, C2, F4, D5, D6, F6 −2; A2, F5, E6 −1) and the dry SW's farms C4, B5 and C5 start at 2 instead of 1 (AR-122; greedy then 26.2 % on A, 29.5 % on B). **Version 6** (rule set 12, 2026-12-09; AR-127, AR-128): board B is a new map. Matched only on its starting bars, the old B played far easier than A (a table caring a little collapsed in 15 % of setups on it against 42 % on A, wherever either map was placed and with either board's weather). `scripts/playtest/boardSearch.ts` drew 215 maps for B's layout, screened the 179 that passed its checks with that table, profiled the twelve closest to A with six bots and checked the best four on weather the screen never saw; board B is candidate 95, at most 9 of 36 cells alike with A in land, water and ground in any orientation. Its habitat values are A's, placed by hand and then tuned with the script so that the fund's layer is worth as much as on A (1.48× a guess) without cutting its points. `scripts/boards.ts` writes B from its `BOARD_B` table; board A, the practice board and the generator's search are unchanged. **The bot runs (`scripts/playtest`) check five balance targets since rule set 12 (AR-126): each power's greedy points within ±25 % of the mean, no use in more than half the greedy rounds, greedy play collapsing in at least 80 % of setups, a table caring a little about health (`pro-0.25`) in 40–60 % (first set at 20–40 %, corrected by the designer after the boards v6 runs), and the planner never; until rule set 11 the targets were a greedy collapse rate of 40–70 % and a planner ending at 60 % health or more. They also measure the value of each layer, tables with one odd seat out, tables that cooperate without sharing, and three gradients from cooperative to selfish: 1 to 3 selfish seats, and a weight w on health (each seat wants its points + w × health) with each seat choosing alone (`pro-<w>`) or one planner choosing for all four (`team-<w>`). On v12 with boards v6 (100 runs per weight), the seats alone end at 47.8 % health at w = 0.25 (42 % of setups collapsing) and 80.2 % at w = 8; as a team they end at 73.3 % at w = 0.25 (none collapsing) and 85.5 % from w = 2, beside the oracle's 86.7 %. Most of the difference is that a seat's concern for health counts for all four in the team (a team at w is close to the seats alone at 4 × w), the rest the planner's wider search. The other balance checks of the design (V1–V10) still need the LLM games and the pilot.**
- Board files are excluded from the formatter (`biome.json`), so the rows stay one per line.

## 11. Skins

A **skin** (`config/skins/<id>.json`, schema `SkinSchema` in `packages/shared/src/game/skin.ts`) holds every name a player sees and nothing else: the powers (name, what one use is called, one or two sentences), the layers, land uses, levels, provinces, the water board's rules (Drain, Wet, Shelter), ground types, crop yields, bars, stage names and a few words (among them the fund's and the advisory's uses, `protect` and `intensive`, and `untended` for a province no use tends). No numbers, no rules (requirements T1–T5). Its one non-name field, `mapIcons`, says whether the game screen draws pictures (`themed`: farm, tree, droplets, rain, sun and an icon per role) or only letters and shapes (`plain`).

| Skin | Use |
| --- | --- |
| `water` | the themed version: water board, water company, nature fund, farm advisory; farms and nature (`mapIcons: themed`) |
| `abstract` | the reference version: Player A–D, zone uses (Lower / Raise / Cover), pumps, locking a block, pushing a block down; F and N cells (`mapIcons: plain`, so the pictures carry no theme either) |

The facilitator picks the skin in setup step 01; the whole skin is recorded in `SessionCreated.skin`. Cell, province and block ids and every number are the same in every skin. The **briefing** (`config/briefing.md`) is written with placeholders that the skin, the rules and the session's settings fill in when a session is created, e.g. `{{skin.powers.Pa.name}}`, `{{numbers.collapseLine}}` or `{{config.game.roundsPerCondition}}`; a placeholder that names nothing stops the session from being created; the hash recorded with `BriefingAcknowledged` is that of the composed text.

## 12. How the rules are applied, and how to change them

The server resolves a round **once**, when it ends, and records the whole result in `RoundResolved`: every change to every cell (step, before, after, and the decisions that caused it), what each power's uses did (`records`, by power: each province drained, wetted or sheltered, its cells at their ideal and those moved closer to it (`toward`), every well's delivery, each protected block with the cells it raised and its nature doing well, each intensely farmed block with the cells it lowered and its farms doing well), the provinces that dried out (`untended`), the losses, the map after the round, the bars, health and every seat's points. The reducer only applies what was recorded, so a past session never changes when the rules change.

| Piece | File | Job |
| --- | --- | --- |
| **Roles** | `packages/shared/src/game/roles/` | **the one place where each seat's power and knowledge layer are defined**: one file per role (`waterBoard.ts`, `waterCompany.ts`, `natureFund.ts`, `farmAdvisory.ts`), each with its numbers, its use (schema, options, reach, checks, every candidate), its resolution step, its guards (what it shields this round) and records, its points, its layer (board-file field, the view the seat is sent, its words) and its rows of the rules table. `role.ts` is the contract every role meets; `index.ts` lists the roles and pairs P ↔ K |
| Geometry | `packages/shared/src/game/geometry.ts` | cells, provinces, blocks, side neighbours |
| Map model | `packages/shared/src/game/model.ts` | land, levels, the map state, the bars; the map's own numbers |
| Numbers | `packages/shared/src/game/numbers.ts` | `LET_IN`: the map's numbers and every role's, in one table |
| Board files | `packages/shared/src/game/boardFile.ts`, `grid.ts` | reading and checking a board (each layer through its role); the starting map |
| Uses | `packages/shared/src/game/uses.ts` | any use: its target, reach, checks (`checkUse`, with the round's `RoundInfo`: its weather and last round's uses; `closedTargets` for the repeat rule) and every possible use (`possibleUses`), each through the use's role |
| Weather | `packages/shared/src/game/weather.ts`, `stages.ts` | the seeded draw per board and round, and a stage round's weather (`weatherOfRound`: drawn only in the weather rounds); `forecastHasWeather`; the weather rounds (`WEATHER_SETUP_ROUNDS`, in words `WEATHER_ROUNDS_TEXT`) |
| Resolution | `packages/shared/src/game/resolve.ts` | `resolveRound`: the guards, the seven steps in order (each power's step is its role's; drying, loss, weather and recharge are the map's; `tendedProvinces`), bars (`barsOf`, weighed by the crop yields and habitat values it is given, rule set 15), the collapse check (`belowCollapseLine`), health, points (`privatePoints: false` skips the private passes, for searches that need only the map); `effectOf`. A use's reach, `tendedProvinces` and `barsOf` take what the caller knows of the layers (`KnownBoard`): the whole board on the server, only the player's own layer in a browser |
| Flow | `packages/shared/src/game/flow.ts`, `session.ts` | the payloads of the game's events, shared by the server and the tests; `roundInfoFor` (what the checks may know of the round: its weather and the previous round's uses); `barsIn` (a session's bars, weighted or not by its rule set) |
| Registry | `packages/shared/src/game/rules.ts` | `GAME_RULES`, versions (`weightsBars`: whether a session's rule set weighs the bars), the docs table (each role adds its rows) |
| Skins | `packages/shared/src/game/skin.ts` | the skin schema; composing the briefing |
| Intents | `packages/shared/src/rules/validators.ts` | propose / plan / lock checks (the part of the round: `rightPartOfRound`), then `checkUse` with `roundInfoFor` |
| Round parts | `packages/shared/src/rules/roundRules.ts` | the part a round opens in (`openingPartOf`: Part A whenever a seat holds a layer), when Part A is done (`everyoneHasProposed`), one live proposal per seat |
| Play screen | `apps/client/src/map/roleLook.tsx` | how each role looks: its icon, its options' tiles in the action pool, its chips' marks on the board, the badges of what its uses shield (guards), its entries in the key, how it scores, its layer's mark on a tile and in the key |
| Server | `apps/server/src/session/SessionManager.ts` | stages, replacing a proposal, moving to Part B, lock-ins, the time limit, resolution, the end of a stage |
| Replay | `packages/shared/src/rules/reducer.ts` | applies recorded events; never runs the rules |

**To change a number:** edit it where it is defined (a role's numbers in its role file, the map's in `model.ts`; `numbers.ts` gathers them into `LET_IN`), bump `version` in `rules.ts`, update the tests in `packages/shared/test/game.test.ts`, run `npm test` and `npm run docs:generate`, and update §§ 4–7 of this document. **To change what a power does or a layer holds:** edit its role file, keeping it pure (no clock, no randomness: the server and the tests must get the same answer), then as above. **To add or replace a role:** write a role file that meets `role.ts`, put it in `ROLES` and its use schema in `UseSchema` (`roles/index.ts`), give its names to the skins (`skin.ts`, `config/skins/*.json`) and its look to `roleLook.tsx`; the rest of the code reads the roles and needs no change. Agents for the design checks (floor, ceiling, observer) are written as policies (`packages/shared/src/simulation/policies.ts`); `possibleUses` lists every valid use of a power for them. The playtests in `scripts/playtest/` (bot policies and LLM players, outside the server; [ARCHITECTURE.md § 13](ARCHITECTURE.md#13-testing-strategy-and-bots)) drive these same functions, so a rule change reaches them without a copy.

## 13. Where the game shows up in the data

| Where | What | Reference |
| --- | --- | --- |
| `SessionCreated` | `boards` (the three board files), `skin`, `rules { id, version }`, `config.game` | [DATA-TYPES.md](DATA-TYPES.md) |
| `StageStarted` / `StageCompleted` | each stage's condition, board and pairing; the collapse check and every private score | [DATA-TYPES.md](DATA-TYPES.md) |
| `RoundStarted` / `RoundPartChanged` | the stage, the round within it, the weather, the part it opened in; when and why it moved to Part B | [DATA-TYPES.md](DATA-TYPES.md) |
| `ProposalMade` / `UsePlanned` / `DecisionMade` / `SeatLockedIn` | proposals (the power and the seat they are aimed at), plans, locked-in uses and lock-ins | [DATA-TYPES.md](DATA-TYPES.md) |
| `RoundResolved` | the whole resolution of a round | [DATA-TYPES.md](DATA-TYPES.md) |
| `actions.csv` | every proposal and locked-in use: stage, condition, power, `for_seat`, target, option, effect, health after | [DATA-TYPES.md](DATA-TYPES.md) |
| `stages.csv`, `rounds.csv`, `scores.csv`, `cells.csv`, `boards.json` | the stages and their results; the bars and health per round, the part it opened in, when Part B began and how long Part A took (`opened_in`, `part_b_ts`, `propose_ms`, `part_b_by`); every seat's points per round; the map cell by cell with all four layers; the board files | [DATA-TYPES.md](DATA-TYPES.md) |
| `events.csv`, `telemetry.csv`, `speech_segments.csv` | a `stage` and `condition` column next to `round` | [DATA-TYPES.md](DATA-TYPES.md) |

Game data is not personal data. It is pseudonymous only in the sense that every action is tied to a seat ([DATA-MANAGEMENT.md](DATA-MANAGEMENT.md)).
