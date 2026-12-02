# Game rules

*Change log: [GAME-RULES-CHANGELOG.md](changelog/GAME-RULES-CHANGELOG.md)*

The game the harness plays: four players manage water on a shared map, each with one power and one piece of knowledge. This document says what the rules are, how a session is laid out, what each player sees, and where the rules live in the code. The rules themselves are pure code in [`packages/shared/src/game/`](../packages/shared/src/game/); the table in [§ 9](#9-rule-sets-and-versions) is generated from it.

The design behind it is the game design log (*Game Description*, as of step AR-31: the let-in branch, with Let in, wet and dry starting provinces, health starting just below the collapse line, and random weather). Where the design leaves a number or a detail open, the choice made here is marked *(implementation choice)*.

## Contents

1. [The game in short](#1-the-game-in-short)
2. [A session: practice, Setup 1, Setup 2](#2-a-session-practice-setup-1-setup-2)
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

- **Four seats, four powers.** The water board sets a standing rule for a whole province (Drain, Hold or Let in), the water company drills wells, the nature fund buys parcels of land, and the farm advisory advises a wet or a dry crop for a 2 × 2 block of farms. A person keeps their power for the whole session.
- **Four knowledge layers.** Ground types, well sites, habitat value and crop yield. Each layer *fits* one power (the same letter: Ka fits Pa …). In the **aligned** condition every seat holds the layer of its own power; in the **separated** condition every seat holds a layer that fits someone else's power, so it has to tell that player what it knows.
- **Rounds.** Each round the players see the weather, talk, propose and plan their uses, then lock in. All uses then take effect at once, in a fixed order.
- **Two kinds of score.** Each player earns a private score with their own power. The group shares system health, the lowest of three bars; if it ends a setup below the collapse line, everyone loses that setup.

## 2. A session: practice, Setup 1, Setup 2

One group plays one session. Consent, participant codes, audio and calibration happen once; the game then runs in **stages** *(implementation choice: one session per group)*:

| Stage | Rounds | Board | Condition |
| --- | --- | --- | --- |
| Practice (optional, on by default) | 1 | the practice board | aligned |
| Setup 1 | `roundsPerCondition` (3) | board A or B | aligned or separated |
| Setup 2 | `roundsPerCondition` (3) | the other board | the other condition |

- **Set in setup step 01** (`config.game`): whether there is a practice round, the order of the conditions (`aligned-first` / `separated-first`, to balance across groups), the separated pairing (one of the six 4-cycles D1–D6, the same for every group), which matched board Setup 1 uses (`a-b` / `b-a`), the rounds per setup and the skin.
- **Rounds are numbered through the session.** With the defaults, round 1 is the practice, rounds 2–4 are Setup 1 and rounds 5–7 Setup 2. Every event carries the session round; exports add the stage, the condition and the round within the stage.
- **Each stage starts fresh.** A new board (starting map and all four layers), every province on its starting rule, private scores at 0. The server logs `StageStarted` and then `LabelsAssigned` with the stage's pairing before the stage's first round.
- **People keep their power; the layer changes.** Setup step 09 gives every seat its power (P). Each stage gives the seat the layer K = pairedK(P, pairing): its own layer when aligned, another seat's when separated.
- **Players never see the condition.** They see "Practice", "Setup 1" and "Setup 2" (requirement C3); at the start of each stage they are told which layer they now hold and which power it fits.
- **The end of a stage.** After its last round the server checks the collapse line once and reveals every private score to everyone (`StageCompleted`).

## 3. The map

The map is a grid of **cells**, 6 × 6 on the let-in boards: columns `A`–`F`, rows `1`–`6`. A cell's id (`C3`) is the same in every skin and easy to say aloud.

| Unit | What it is | Ids |
| --- | --- | --- |
| Cell | one square of the map | `A1` … `F6` |
| Province | a quarter of the map, 3 × 3 | `NW` (A–C × 1–3), `NE` (D–F × 1–3), `SW` (A–C × 4–6), `SE` (D–F × 4–6) |
| Block | a 2 × 2 square of cells (crop advice and the crop-yield layer) | named by its corners: `A1:B2`, `C3:D4`, … (blocks in columns C–D and rows 3–4 cross province borders) |

Every cell has a public state, which every player sees:

| Field | Values | Meaning |
| --- | --- | --- |
| land use | farm · nature | Farms do well at levels **1–3**, nature at **3–5** (AR-66). Only level 3 suits both. |
| water level | 0 Dried out · 1 Parched · 2 Dry · 3 Moist · 4 Wet · 5 Flooded | Every change is kept within 0–5 (AR-56). |
| lost (dead) | yes · no | A cell, **farm or nature**, that is at **0 once the round's uses have acted** dies: it is **lost for good** (AR-57, AR-58). A dead cell never counts as alive or doing well again, cannot be bought and takes no crop; its water still changes. A cell the weather takes to 0 is not dead yet: it has the next round to be saved. |
| bought | yes · no | Bought by the nature fund: a bought farm has turned into nature, and drain rules and well spill-over no longer lower the cell. |
| crop | wet · dry · none | The crop the farm advisory advised for the round just resolved: a farm on a wet crop does well at **2–4**, on a dry crop at **1–2** (never at 0, where a cell dies). It comes off at the next round's resolution unless it is advised again. |

Each province also has a **standing rule** (Drain, Hold or Let in; every province starts on Hold), which the water board changes. The map as recorded (`MapState`): the state of every cell and the standing rule of every province, with the decision that set it.

## 4. Powers and knowledge layers

| P | Power (water skin) | One use | K | Layer it needs | Private points per round |
| --- | --- | --- | --- | --- | --- |
| `Pa` | Water board | set a province's standing rule: **Drain** (−1 per cell per round, not bought cells), **Hold** (0) or **Let in** (+1, river water) | `Ka` | **Ground types**: peat, clay or sand under every cell, in zones that cross province borders; each ground has an ideal level (peat 4, clay 3, sand 2) | cells whose level equals their ground's ideal |
| `Pb` | Water company | drill a **well** at a cell: it pumps one level from the cell and from each side neighbour (spill-over), not from cells at 0 or bought cells, and delivers that water | `Kb` | **Well sites**: a few cells where a well delivers 3 water per level pumped instead of 1 | water delivered |
| `Pc` | Nature fund | **buy a parcel**: two side-by-side cells not bought before; it cannot be undone | `Kc` | **Habitat value**: 0–3 per cell | the habitat value of every bought cell that is nature and alive |
| `Pd` | Farm advisory | **advise a crop** for a 2 × 2 block: **Wet crop** or **Dry crop**. For this round the block's farms do well one level higher (2–4) or one lower (1–2: never 0) than the usual 1–3; the water does not change | `Kd` | **Crop yield** per 2 × 2 block: 1–3 | the yield of every advised farm that ends the round doing well |

- **No use is simply good or bad** (AR-18): draining saves flooded farms but dries out nature; a well helps a flooded area and hurts a dry one; a bought farm stops counting for the farms bar but cannot be drained any more.
- **A crop lasts the round** (AR-47): it counts when the round resolves, for the farms bar and the advisory's points, and comes off at the next resolution unless the block is advised again. Only farms take a crop: a farm the nature fund buys in the same round has turned into nature first. No layer changes what a use does; each one only sets what a use is worth to its owner (ground ideals, well sites, habitat values, crop yields), so every player can forecast every use (§ 8).
- **Two uses per round** (setup step 02, `quota.decide`; every seat the same, requirement P6). The water board's two uses must be for different provinces, the advisory's for different blocks; the fund's two parcels cannot share a cell.
- **Proposals** are uses of the power the proposer's **layer fits**: aligned, a player proposes uses of their own power; separated, of the power of the seat their layer serves (holding well sites, you propose wells to the water company). A proposal is shown to everyone at once and changes nothing. Proposals are unlimited by default (`quota.propose`).

## 5. A round

```mermaid
flowchart LR
  S["Round starts<br/>weather shown"] --> T["Talk · propose<br/>plan uses (slots)"]
  T --> L["Lock in<br/>(final for the round)"]
  L -->|every seat locked in<br/>or time limit / facilitator| R["Resolve<br/>RoundResolved"]
  R --> C["Round summary<br/>RoundCompleted"]
  C -->|last round of the stage| E["Collapse check<br/>scores revealed<br/>StageCompleted"]
```

1. **Start.** The facilitator starts the round (`RoundStarted`, with the round's weather forecast). If it is the first round of a stage, the stage starts first (§ 2).
2. **Weather forecast** (AR-31, AR-59): a new draw makes a third of the cells wetter (+1), a third drier (−1) and leaves the rest. The draw comes from the board's weather seed and the round number within the stage, so every group on a board gets the same weather (V7). Players see it while they plan (rain or sun on the tiles), but it acts only **at the start of the next round**: after every use of this round and after the dead cells have died (§ 6), before anyone acts again. The **last round of a stage has no forecast**, and no weather acts after it; so the one-round practice has no weather.
3. **Talk, propose, plan.** Players plan their uses into slots (`UsePlanned`; only they and the facilitator see their plan) and change them freely; they may propose at any time, also after locking in.
4. **Lock in.** "Lock in" commits the plan (`DecisionMade` per use, then `SeatLockedIn`); an empty slot is a pass. Everyone sees *that* a seat has locked in, not what it chose.
5. **Resolve.** As soon as every active seat has locked in, the round resolves (`RoundResolved`). If the time limit runs out (240 s by default; paused time does not count), or the facilitator ends the round, every seat that has not locked in is locked in with what it planned. The facilitator can **unlock** a seat before the round resolves (a misclick: `SeatUnlocked`) and withdraw a proposal (`ActionRevoked`).
6. **Summary.** Players see every use of the round, the cells that changed, the bars before and after, and their own points; the facilitator sees every effect and every seat's points.

## 6. Resolving a round

All locked-in uses take effect at once, in a fixed order, so it never matters who locked in first (AR-11). Inside a step, uses act in seat and slot order. Levels stay within 0–5 after every step. The round's private points are counted once the uses have acted, before the deaths and the weather.

| Step | What happens |
| --- | --- |
| 1. parcels | Each bought cell is marked bought; a bought farm turns into nature. |
| 2. rules | New province rules are set; then every province's standing rule acts on its cells: Drain −1 (not bought cells), Hold 0, Let in +1. |
| 3. crops | Last round's crops come off; the farms of each advised block take this round's crop (§ 4). The water does not change. |
| 4. wells | Each well takes one level from its cell and each side neighbour (not cells at 0, not bought cells). When a cell cannot give every well a level, it **shares what it has equally** (fractions of a level are allowed in the delivery). Delivered = levels pumped × 3 at a well site, × 1 elsewhere. |
| 5. loss | Every cell at 0 now dies, farm or nature: lost for good (AR-57, AR-58). |
| 6. weather | The round's forecast: wetter cells +1, drier cells −1 (bought and dead cells too). It opens the next round (AR-59); a stage's last round has none. |

**Example** (the test board in `packages/shared/test/game.test.ts`): A1 and B1 are farms at 5, A2 a farm at 3. The water board sets NW to Drain while the forecast makes A1 wetter and A2 drier. A1: 5 → drain 4 → wetter 5. A2: 3 → drain 2 → drier 1. B1: 5 → drain 4. Next round the rule still stands: B1 4 → 3, recorded with the seq of the decision that set it.

**Dying:** C1 (nature) and A1 (a farm) are at 1 and NW drains: both reach 0 and die, and rain on C1 afterwards does not save it. D1 is at 1 under Hold and the forecast makes it drier: it ends the round at 0 but alive, and Let in next round saves it.

**Sharing:** two wells at A6 and C6 both reach B6, which is at 1 and can give one level. B6 goes to 0 and each well gets half a level: the A6 well pumps A6 1 + A5 1 + B6 ½ = 2.5 levels.

## 7. Scores and the collapse line

- **The three bars** (0–100 %), recomputed from the map after every round:
  - **Groundwater:** total water on the map ÷ the most it can hold (every cell Flooded). *(implementation choice: derived from the map, no separate stock)*
  - **Farms:** live farms at a good level (1–3, or their crop's) ÷ all farms (bought farms have turned into nature; dead farms count as not doing well).
  - **Nature:** nature that is alive ÷ all nature.
  - An empty share (no farms at all, or no nature) counts as 100 %.
- **System health** is the lowest bar (AR-22). Because the weakest bar keeps changing, the same use can help in one round and hurt in the next.
- **Collapse line: 30 %** (AR-67). It is shown on every bar, and checked **once, at the end of each stage** (AR-14): if health ends below it, everyone loses that setup, whatever their private score (AR-13). All rounds are always played.
- **Private score:** each round every seat earns its power's points (§ 4); the stage's score is the sum over its rounds (AR-12, AR-25). It never reads the shared score. A player sees their own score live and everyone's at the end of the stage (S8/D-4). The water board's points also move with the others' uses: an accepted limitation (AR-25).
- **The let-in boards were built to start with health just below the line** (44.4 % against 50 % under rule set v2), with three rounds of nobody acting still ending below it (AR-29). Under the current numbers (farms 1–3, line 30 %) they start at 58.3 % (board A) and 57.8 % (board B), and three idle rounds end at 50.0 % and 44.4 %: **doing nothing no longer loses**. The boards are kept as they were until that is decided (`scripts/boards.ts` checks them against the numbers they were built with and prints both).

## 8. What players see

| | Player | Facilitator |
| --- | --- | --- |
| The map (land, water, dead, bought), province rules, the round's weather forecast | ✓ | ✓ |
| Bars, system health, the collapse line | ✓ | ✓ |
| Their own knowledge layer, drawn on the map | ✓ | ✓ all four, chosen per layer |
| The other three layers | ✗ never sent | ✓ |
| Every seat's power (its role) | ✓ | ✓ |
| Other seats' layers | only with `showOtherLabelsToPlayers` | ✓ |
| Proposals (and who made them) | ✓ (proposer with `showActorToPlayers`) | ✓ |
| Their own plan | ✓ | ✓ every seat's |
| Whether a seat has locked in | ✓ | ✓ |
| Every use after the round resolved | ✓ (round summary) | ✓ |
| What a use did (e.g. "delivered 12 (well site)") | only for their own uses | ✓ |
| Private scores | their own live; all at the end of a stage | ✓ live |

**The forecast** *(implementation choice, the game UI)*. For the cell under the pointer, the player's screen writes where its level is heading from what that player can know: **level now + the province's standing rule (or the player's own new rule) + the player's own planned uses**, then whether it dies at 0, then **the weather forecast**, which opens the next round; all before anything the other three roles do. On the board, a badge on each cell the player's own uses reach says what they do there (the forecast with them against the forecast without them), and so does the use under the pointer before it is placed. It runs the real resolution (§ 6) on the public map with only the player's own uses (`forecastRound`, `packages/shared/src/game/forecast.ts`), so clamping and the order of the steps match the server. It reads nothing beyond the player's view. No layer changes what a use does, so the forecast is exact for every use the player can make: for a crop, the badge says whether the farm does well on it once the uses have acted (`▲✓`, `▼✗`). It is computed in the browser and never recorded; the same help is there in both conditions. How the board shows it: [UI-RULES.md § 20](UI-RULES.md#20-the-play-screen-a-board-game).

The server builds each player's view (`playerView`, `packages/shared/src/projections.ts`) and never sends what a player may not see. The round summary shows other seats' uses and the net change of each cell, but not the effect of another seat's use, because "delivered 12 (well site)" would give the water company's layer and score away (requirement K7).

## 9. Rule sets and versions

<!-- BEGIN GENERATED: game-rules -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

| Rules (`rules`) | Version | Name | What it does |
| --- | --- | --- | --- |
| `let-in` (default) | 4 | Water game (let-in branch, crop advice AR-47, dead cells AR-57, wider good levels AR-66) | Four seats manage water on a shared 6 × 6 map of farms and nature. The water board sets standing province rules (Drain, Hold, Let in), the water company drills wells, the nature fund buys parcels and the farm advisory advises a wet or dry crop for a 2 × 2 block of farms. Each round every seat plans and locks in its uses, and they all resolve at once after the round's random weather. System health is the lowest of three bars (groundwater, farms at a good level, nature alive); below the collapse line at the end of a setup, everyone loses. |

**`let-in` numbers** (`packages/shared/src/game/model.ts`, `LET_IN`):

| Parameter | Value |
| --- | --- |
| water levels | 0 Dried out, 1 Parched … 5 Flooded |
| dead cells | any cell (farm or nature) at 0 once the round's uses have acted dies for good: it never counts as alive or doing well again, and cannot be bought or advised |
| good level: farm | 1–3 (or its crop's, for the round it is advised) |
| good level: nature | 3–5 |
| ground ideal: peat / clay / sand | 4 / 3 / 2 |
| province rule per round: drain / hold / let in | -1 / 0 / +1 per cell (drain skips bought cells) |
| starting rule | hold |
| well: pumped per cell | 1 level from the well cell and each side neighbour (not dried-out (0) or bought cells) |
| well: water delivered per level | 3 at a well site, 1 elsewhere |
| parcel | two side-by-side cells, not bought before and not dead; a bought farm turns into nature |
| crop: good levels of an advised farm | wet crop 2–4, dry crop 1–2 (the usual 1–3); for the round it is advised |
| crop: reach | the farms of one 2 × 2 block; one crop per block per round |
| weather each round | 33 % of cells +1, 33 % −1 (seeded per board and round) |
| resolution order | parcels → province rules → crops → wells → cells at 0 die (points are counted here) → the weather forecast this round (none after a setup's last round) |
| bars | groundwater = total water ÷ (cells × 5); farms = farms at a good level ÷ farms; nature = live nature ÷ nature |
| system health | the lowest bar |
| collapse line | 30 %, checked once at the end of each setup |
| private points per round | water board: cells at their ground's ideal; water company: water delivered; nature fund: habitat value of live bought cells; farm advisory: the yield of advised farms that end the round doing well |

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
  "id": "board-a", "title": "Board A", "version": "2", "description": "…",
  "size": { "cols": 6, "rows": 6 },
  "land":    ["NFFFFN", "…"],          // F = farm, N = nature
  "water":   ["454222", "…"],          // 0–5
  "ground":  ["SSSSCS", "…"],          // P = peat, C = clay, S = sand   (Ka)
  "habitat": ["211002", "…"],          // 0–3                            (Kc)
  "wellSites": ["B2", "D3", "C5", "E4"],                              // (Kb)
  "yields":  ["213", "121", "233"],    // 1–3 per 2 × 2 block            (Kd)
  "weatherSeed": "board-a-weather",
  "startRules": {}                     // optional: a starting rule per province (default Hold)
}
```

- The server checks every board when it loads a scenario (sizes, characters, well sites on the map; the size must be even both ways); a broken scenario is listed with its error in setup step 01.
- The three board files are stored whole in `SessionCreated.boards`, with a hash of the scenario: a session replays the same even if the files change later.
- **The let-in boards** (`scenarios/let-in/`) are generated by `npx tsx scripts/boards.ts` from fixed seeds (`--check` fails if the files differ). Board A starts with NW and SE wet or flooded and NE and SW dry; board B is its mirror. Sand bands run through the wet provinces (AR-28); health starts just below the collapse line and three idle rounds stay below it (AR-29), checked against the numbers the boards were built with (rule set v2: farms 2–3, the line at 50 %; see § 7); A and B start with nearly the same bars and layer totals. The crop-yield layer (AR-48) is drawn where the trust layer was, three blocks of each yield, so the rest of every board stayed the same; the yield over the farms is 36 on A and 34 on B. **They meet only these constraints: the balance checks of the design (V1–V10: equal value of layers, equal weight of powers, floor and ceiling) still need agent runs.**
- Board files are excluded from the formatter (`biome.json`), so the rows stay one per line.

## 11. Skins

A **skin** (`config/skins/<id>.json`, schema `SkinSchema` in `packages/shared/src/game/skin.ts`) holds every name a player sees and nothing else: the powers (name, what one use is called, one or two sentences), the layers, land uses, levels, provinces, rules, crops, ground types, crop yields, bars, stage names and a few words. No numbers, no rules (requirements T1–T5). Its one non-name field, `mapIcons`, says whether the game screen draws pictures (`themed`: farm, tree, droplets, rain, sun and an icon per role) or only letters and shapes (`plain`).

| Skin | Use |
| --- | --- |
| `water` | the themed version: water board, water company, nature fund, farm advisory; farms and nature (`mapIcons: themed`) |
| `abstract` | the reference version: Player A–D, zone rules, pumps, claims, block modes (Up / Down); F and N cells (`mapIcons: plain`, so the pictures carry no theme either) |

The facilitator picks the skin in setup step 01; the whole skin is recorded in `SessionCreated.skin`. Cell, province and block ids and every number are the same in every skin. The **briefing** (`config/briefing.md`) is written with placeholders that the skin, the rules and the session's settings fill in when a session is created, e.g. `{{skin.powers.Pa.name}}`, `{{numbers.collapseLine}}` or `{{config.game.roundsPerCondition}}`; a placeholder that names nothing stops the session from being created; the hash recorded with `BriefingAcknowledged` is that of the composed text.

## 12. How the rules are applied, and how to change them

The server resolves a round **once**, when it ends, and records the whole result in `RoundResolved`: every change to every cell (step, before, after, and the decisions that caused it), what each power's uses did (`records`, by power: the province rules set, every well's delivery, every purchase, every crop and the farms that did well on it), the losses, the map after the round, the bars, health and every seat's points. The reducer only applies what was recorded, so a past session never changes when the rules change.

| Piece | File | Job |
| --- | --- | --- |
| **Roles** | `packages/shared/src/game/roles/` | **the one place where each seat's power and knowledge layer are defined**: one file per role (`waterBoard.ts`, `waterCompany.ts`, `natureFund.ts`, `farmAdvisory.ts`), each with its numbers, its use (schema, options, reach, checks, every candidate), its resolution step and records, its points, its layer (board-file field, the view the seat is sent, its words) and its rows of the rules table. `role.ts` is the contract every role meets; `index.ts` lists the roles and pairs P ↔ K |
| Geometry | `packages/shared/src/game/geometry.ts` | cells, provinces, blocks, side neighbours |
| Map model | `packages/shared/src/game/model.ts` | land, levels, the map state, the bars; the map's own numbers |
| Numbers | `packages/shared/src/game/numbers.ts` | `LET_IN`: the map's numbers and every role's, in one table |
| Board files | `packages/shared/src/game/boardFile.ts`, `grid.ts` | reading and checking a board (each layer through its role); the starting map |
| Uses | `packages/shared/src/game/uses.ts` | any use: its target, reach, checks (`checkUse`) and every possible use (`possibleUses`), each through the use's role |
| Weather | `packages/shared/src/game/weather.ts` | the seeded draw per board and round |
| Resolution | `packages/shared/src/game/resolve.ts` | `resolveRound`: the six steps in order (each power's step is its role's), bars, health, points; `effectOf` |
| Flow | `packages/shared/src/game/flow.ts` | the payloads of the game's events, shared by the server and the tests |
| Registry | `packages/shared/src/game/rules.ts` | `GAME_RULES`, versions, the docs table (each role adds its rows) |
| Skins | `packages/shared/src/game/skin.ts` | the skin schema; composing the briefing |
| Intents | `packages/shared/src/rules/validators.ts` | propose / plan / lock checks, then `checkUse` |
| Play screen | `apps/client/src/map/roleLook.tsx` | how each role looks: its icon, its options' tiles in the action pool, its chips' glyphs on the board, its layer's mark on a tile and in the key |
| Server | `apps/server/src/session/SessionManager.ts` | stages, lock-ins, the time limit, resolution, the end of a stage |
| Replay | `packages/shared/src/rules/reducer.ts` | applies recorded events; never runs the rules |

**To change a number:** edit it where it is defined (a role's numbers in its role file, the map's in `model.ts`; `numbers.ts` gathers them into `LET_IN`), bump `version` in `rules.ts`, update the tests in `packages/shared/test/game.test.ts`, run `npm test` and `npm run docs:generate`, and update §§ 4–7 of this document. **To change what a power does or a layer holds:** edit its role file, keeping it pure (no clock, no randomness: the server and the tests must get the same answer), then as above. **To add or replace a role:** write a role file that meets `role.ts`, put it in `ROLES` and its use schema in `UseSchema` (`roles/index.ts`), give its names to the skins (`skin.ts`, `config/skins/*.json`) and its look to `roleLook.tsx`; the rest of the code reads the roles and needs no change. Agents for the design checks (floor, ceiling, observer) are written as policies (`packages/shared/src/simulation/policies.ts`); `possibleUses` lists every valid use of a power for them.

## 13. Where the game shows up in the data

| Where | What | Reference |
| --- | --- | --- |
| `SessionCreated` | `boards` (the three board files), `skin`, `rules { id, version }`, `config.game` | [DATA-TYPES.md](DATA-TYPES.md) |
| `StageStarted` / `StageCompleted` | each stage's condition, board and pairing; the collapse check and every private score | [DATA-TYPES.md](DATA-TYPES.md) |
| `RoundStarted` | the stage, the round within it, the weather | [DATA-TYPES.md](DATA-TYPES.md) |
| `ProposalMade` / `UsePlanned` / `DecisionMade` / `SeatLockedIn` | proposals (the power and the seat they are aimed at), plans, locked-in uses and lock-ins | [DATA-TYPES.md](DATA-TYPES.md) |
| `RoundResolved` | the whole resolution of a round | [DATA-TYPES.md](DATA-TYPES.md) |
| `actions.csv` | every proposal and locked-in use: stage, condition, power, `for_seat`, target, option, effect, health after | [DATA-TYPES.md](DATA-TYPES.md) |
| `stages.csv`, `rounds.csv`, `scores.csv`, `cells.csv`, `boards.json` | the stages and their results; the bars and health per round; every seat's points per round; the map cell by cell with all four layers; the board files | [DATA-TYPES.md](DATA-TYPES.md) |
| `events.csv`, `telemetry.csv`, `speech_segments.csv` | a `stage` and `condition` column next to `round` | [DATA-TYPES.md](DATA-TYPES.md) |

Game data is not personal data. It is pseudonymous only in the sense that every action is tied to a seat ([DATA-MANAGEMENT.md](DATA-MANAGEMENT.md)).
