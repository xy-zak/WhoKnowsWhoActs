# Playtests: bots and LLM players

Automated playtests of the water game, outside the server. Each one drives the game's own rule functions from `@wkwa/shared` (the stage plan, weather, start map, pairing, move checks and round resolution the server uses). `tests/playtest/playtest.test.ts` plays a whole let-in session through the shared reducer and through this engine side by side, and checks that every round matches. Results go to `data/playtest/` (git-ignored).

| File | What it does |
| --- | --- |
| `engine.ts` | session bookkeeping around the shared rules (seats 1–4 = Pa–Pd): the stage plan, weather, moves and their resolution, stage totals and the final record; the names players see come from `config/skins/water.json` |
| `bots.ts` | arithmetic runs: `greedy`, `oracle`, `idle`, `blind`, `random` (`--policy all` plays all five), the 16 mixed tables `odd-<kind>-<power>` (`--policy odd`), and the three gradients from cooperative to selfish, `sel-<powers>`, `pro-<w>` and `team-<w>` (`--policy grad`) |
| `llm.ts` | one LLM game: each round the four seats talk (and propose, when separated) and may ask each other questions, the seats asked answer, then all lock in and the round resolves; 14 rounds, 28–42 steps |
| `prompts.ts` | rules text (every number read from the shared rules), player types, each seat's view as text, answer schemas |
| `claude.ts` | one isolated `claude -p` call (no tools, no saved session, safe mode, empty folder, low effort) |
| `fake.ts` | a fake model for dry runs |
| `sweep.ts` | batches of games (`pilot`, `haiku`) and the judge, run in parallel, resumable; the `haiku` batch rotates the session layout |
| `judge.ts` | one fresh Sonnet review per game: quarterbacking, information flow, confusion, dull rounds |
| `dashboard.ts` | the results page `data/playtest/results.html`: bundles the small app in `results/` (charts, one module per view) with the data into one self-contained file; also `results-latest.html`, the same app with only the current version's bot runs and LLM games, overwritten by every build |
| `analyse.ts` | aggregates into `summary.json` and `report.md` (bots: layer value and balance targets; LLM: by condition, board, order and layout) |
| `boardSearch.ts` | draws maps for board B's layout and plays bots on them to find one that plays like board A (how board B version 6 was found) |

```sh
# bots: one run each, then 100 (run r > 1 uses weather seed "<board seed>#r")
npx tsx scripts/playtest/bots.ts --policy all --runs 1 --tag single
npx tsx scripts/playtest/bots.ts --policy all --runs 100 --tag runs100-v13-b6
# the caring-a-little table, which the balance targets read from the same folder
npx tsx scripts/playtest/bots.ts --policy pro-0.25 --runs 100 --tag runs100-v13-b6
npx tsx scripts/playtest/analyse.ts bots data/playtest/bots/runs100-v13-b6

# mixed tables: one odd seat out in each role, the other three cooperative (same weather as the oracle's runs),
# and tables that cooperate but share no layer, or only the forecast
npx tsx scripts/playtest/bots.ts --policy odd --runs 100 --tag runs100-v13-b6-odd
npx tsx scripts/playtest/bots.ts --policy share --runs 100 --tag runs100-v13-b6-odd
# from cooperative to selfish: 1–3 selfish seats (14 tables), and 9 weights on health with each seat
# choosing alone (pro-<w>) and with one planner choosing for the team (team-<w>); `--policy team` alone
npx tsx scripts/playtest/bots.ts --policy grad --runs 100 --tag runs100-v13-b6-grad

# matching a board by play (how board B version 6 was found; see the script's header)
npx tsx scripts/playtest/boardSearch.ts screen --from 0 --count 215 --runs 50 --out search.jsonl

# the results page
npx tsx scripts/playtest/dashboard.ts

# LLM: the pilot, then the main batches, then the judge and the report
npx tsx scripts/playtest/sweep.ts --batch pilot
npx tsx scripts/playtest/sweep.ts --batch haiku --per 12 --concurrency 4 --effort medium --out data/playtest/llm/main-v13-b6-medium
npx tsx scripts/playtest/sweep.ts --batch mix --concurrency 4 --effort medium --out data/playtest/llm/main-v15-b7-medium   # gradient + control, into the same folder
npx tsx scripts/playtest/sweep.ts --judge main-v13-b6-medium
npx tsx scripts/playtest/analyse.ts llm data/playtest/llm/main-v13-b6-medium

# checks
npx tsc -p scripts/playtest --noEmit && npx biome check scripts/playtest tests/playtest && npx vitest run tests/playtest
npx tsx scripts/playtest/sweep.ts --batch haiku --fake --out data/playtest/llm/dry   # dry run, no model
```

**LLM table make-ups.** `--batch haiku` plays the five original types (cooperative, competitive, and one quarterback, withholding or newcomer seat beside three ordinary ones). `--batch mix` adds 60 games to a version's batch, with the same personality lines: 12 each with 1, 2 or 3 competitive seats beside cooperative ones (`mix1`–`mix3`, the competitive seats named in `special`, e.g. `PaPc`, and rotated so every role and every pair takes its turn), so cooperative, mix1–3 and competitive form one gradient from 0 to 4 competitive seats; and 24 with four ordinary seats (`ordinary`), the control that the single-seat types each change by one seat. The results page reads the gradient in the LLM tab.

**Bot policies.** `greedy`: each seat plays its own best-scoring use (it knows its layer). `oracle`: one planner picks all four uses for system health, by coordinate ascent (each profile is resolved once without the private passes; a power's points depend only on its own use, so they are remembered per round by power and use). `idle`: nobody acts. `blind`: like greedy but without the knowledge layer; each seat picks the use with the best *expected* own points over 8 seeded guessed boards in which its layer is shuffled (ground types across the cells, well sites moved to random cells, habitat values across the cells, block yields across the blocks), and is scored on the true board. `random`: every seat plays a use drawn at random from those it may play (no pass). All of them respect the repeat rule (no power on the same target two rounds running).

**Mixed tables** (`--policy odd`). Three seats are the oracle's planner, which plans around the fourth, and one odd seat out takes each of the four roles in turn: `odd-greedy-Px` (one selfish player), `odd-unshared-Px` (all four cooperate but Px's layer is never shared: the planner scores that power on guessed boards, as blind does, and without the water board's layer it does not see the forecast), `odd-idle-Px` (a disengaged player) and `odd-random-Px` (a player with no plan). Run r has the weather of run r of every other policy, so each mixed table is read against the oracle's run on the same weather. They answer three questions: is a role too strong or too weak alone (greedy), which knowledge the group cannot do without (unshared), and whether a player who does nothing or one who does the wrong thing hurts the table more (idle against random).

**From cooperative to selfish** (`--policy grad`): three gradients between the oracle and greedy. `sel-<powers>` makes those powers' seats greedy while the others plan around them for health (every set of 1 to 3 selfish seats, 14 tables; none is the oracle, all four is greedy): it shows whether the game wears down smoothly or falls off a cliff as players defect, and whether two selfish seats cost more than their single-seat losses added up. `pro-<w>` gives every seat the same mixed motive, its own points plus w × system health (%), with the whole board in view; from everyone's greedy use the seats reply to each other in turn until none wants to switch (a seat's points depend only on its own use, so this always ends). w runs from 0.01 (health only breaks ties) to 8; w = 0 is greedy. It asks how much concern for the group a table needs before it stops collapsing. `team-<w>` keeps the same seats and motive but lets one planner choose all four uses for the sum of what they want (all points + 4 × w × health), searching as the oracle does; w = 0 plays greedy's uses and w = 8 comes close to the oracle. Beside `pro-<w>` at the same w it shows what planning together adds to caring: chiefly that each seat's concern for health counts for all four. The page reads all three against the version's oracle and greedy runs; a batch needs a `grad:` folder on its VERSIONS entry in `dashboard.ts`.

**What a bot knows (rule set 15).** Since let-in v15 each layer also says where its power helps or harms system health: on a well site (Kb) a well pumps only its own cell (10 per level, so 8 points; no spill-over, so it tends no province), the farms bar counts each farm by its block's crop yield (Kd) and the nature bar each nature cell by its habitat value (Kc); groundwater counts every cell alike. A planner plans on the board as it knows it (`planView`, `boardKnowing` in engine.ts): a layer it holds or is told is the true one; without it, every well pumps its cell and its side neighbours and that bar counts every cell 1, as a player's forecast shows it. Every round is resolved on the true board with the true weights, so recorded bars and health are the real ones. `oracle`, `pro-<w>`, `team-<w>`, `sel-<powers>` and `odd-greedy/idle/random-Px` know every layer. `greedy` knows its own and `blind` guesses its own, for points only (neither weighs health). In `odd-unshared-Px`, `share-none`, `share-none-sep` and `share-forecast` the table's plan lacks every unshared layer (equal weights, off-site footprint for an unknown Kb; points expected over guessed boards); the seat holding a layer then adjusts its own use knowing it: aligned, the water company's seat with the well sites, the fund's with the habitat weights, the advisory's with the yield weights; separated (D1), whichever seat holds them. `random` and `idle` plan nothing. So oracle against `share-none-sep` measures what knowing (and sharing) the layers is worth in health.

**Bot report** (`analyse.ts bots`). The existing per-policy sections, plus:
- *Value of each layer*: per power and board, mean points per setup of greedy (knows its layer) and blind (guesses it), the difference and the ratio. Needs both `greedy.jsonl` and `blind.jsonl`.
- *Balance targets*, PASS/FAIL for both boards together (and per board, for diagnosis): (a) each power's mean greedy points per setup within ±25 % of the mean of the four; (b) no single use in more than 50 % of greedy rounds, for any power (top use and share are listed); (c) greedy collapse rate between 40 % and 70 %; (d) oracle mean final health at least 60 %.

**Layouts and counterbalancing.** `stagesOf(layout)` takes the order of the conditions (`aligned-first` or `separated-first`) and of the boards (`a-b` or `b-a`). The 4 games of each archetype in the `haiku` batch rotate through `LAYOUT_ROTATION` (engine.ts): aligned-first/A first, separated-first/A first, aligned-first/B first, separated-first/B first; the layout tag (`af-ab`, `sf-ab`, `af-ba`, `sf-ba`) ends the game id and the layout is stored in `game.json`. `llm.ts` takes `--order` and `--board-order` for a single game. The LLM report breaks results down by condition, by board, by condition and board, by condition and order of play, and by layout, so the condition effect is not confounded with board or order. Games recorded before layouts rotated count as aligned-first, board A first.

**What a seat sees.** Its own layer, the forecast only if it holds Ground types, the map, the bars, the live cells at 0, which target the repeat rule closes to its power (and, for an adviser, to the power it proposes for: last round's uses are public), the public talk and proposals, and the round summaries the app would show it (its own points and effects, plus the effects of the use its layer serves). It also gets its own private notes from its last turn. Hidden information is rendered between `[LAYER Kx]` and `[FORECAST]` markers. Every prompt is checked against them, and a leak stops the game.

**Conversation (protocol 2, 2026-12-10).** Every round is talk → answers → act. In the talk step all four seats speak at once and may each ask up to two particular players a short question; in separated rounds this is also where they propose. Only the seats that were asked something are called again, to answer with the whole table's talk in view (skipped when nobody asked). Then everyone locks in having heard it all, with an optional last remark heard after the round. Before, an aligned round spoke and acted at once, so its talk was heard only after the uses. A seat's private notes now start empty on every new board, so details of the practice map cannot carry over. Since protocol 3 (the same day) each seat also notes the use it intends in the talk step (private), and before it locks in it sees what the game screen shows for that use: the real resolution with only its own use (`runForecast`, shared/game/forecast.ts), so the cells it changes, the provinces left drying, the cells that would die, the farms leaving 1–3, the bars and health (since rule set 15 as the browser works them out: the seat's own layer only, so a well on a well site pumps only its cell for the seat holding the well sites, and the real bars now moved by a change weighted by that layer alone); the same health if it passes or takes a proposal made to it; the weather only for the seat holding Ground types. In a paired test on the same two layouts this took moves within one farm of the seat's best from 28 % to 42 %. `game.json` records `protocol: 3`, the intents per round, and the `effort`; questions are talk lines with a `to` seat.

**Models and effort.** `--model haiku` (default) or `sonnet` runs through `claude -p`; `--effort low|medium|high` (default low) sets how long it may reason per call. `--model provider/model#variant` runs through `opencode run` (`opencode.ts`) for any model OpenCode is connected to, for example `subq/subq-savant-1.4#low`; OpenCode cannot force the answer schema, so the schema is given in the prompt and the answer is checked. Paired tests on two games (2026-12-10): Haiku low 46.9 % mean final health, Haiku medium 56.9 %, Sonnet low 57.1 %, at about 8, 14 and 5 minutes and $0.34, $0.51 and $3.28 per game; Savant through OpenCode took 19–46 s per call, too slow for the batch.

**Limits.** No clock, and one exchange per round (questions, then answers), every seat answering each step at once, at low effort. The same model plays every seat. Results are design probes, not participant data.
