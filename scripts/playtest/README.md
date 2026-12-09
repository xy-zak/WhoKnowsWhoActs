# Playtests: bots and LLM players

Automated playtests of the water game, outside the server. Each one drives the game's own rule functions from `@wkwa/shared` (the stage plan, weather, start map, pairing, move checks and round resolution the server uses). `tests/playtest/playtest.test.ts` plays a whole let-in session through the shared reducer and through this engine side by side, and checks that every round matches. Results go to `data/playtest/` (git-ignored).

| File | What it does |
| --- | --- |
| `engine.ts` | session bookkeeping around the shared rules (seats 1–4 = Pa–Pd): the stage plan, weather, moves and their resolution, stage totals and the final record; the names players see come from `config/skins/water.json` |
| `bots.ts` | arithmetic runs: `greedy`, `oracle`, `idle`, `blind`, `random` (`--policy all` plays all five), the 16 mixed tables `odd-<kind>-<power>` (`--policy odd`), and the two gradients from cooperative to selfish, `sel-<powers>` and `pro-<w>` (`--policy grad`) |
| `llm.ts` | one LLM game: four seats answer each step at once (propose, act), then resolve; 14 rounds, 21 steps |
| `prompts.ts` | rules text (every number read from the shared rules), player types, each seat's view as text, answer schemas |
| `claude.ts` | one isolated `claude -p` call (no tools, no saved session, safe mode, empty folder, low effort) |
| `fake.ts` | a fake model for dry runs |
| `sweep.ts` | batches of games (`pilot`, `haiku`) and the judge, run in parallel, resumable; the `haiku` batch rotates the session layout |
| `judge.ts` | one fresh Sonnet review per game: quarterbacking, information flow, confusion, dull rounds |
| `dashboard.ts` | the results page `data/playtest/results.html`: bundles the small app in `results/` (charts, one module per view) with the data into one self-contained file |
| `analyse.ts` | aggregates into `summary.json` and `report.md` (bots: layer value and balance targets; LLM: by condition, board, order and layout) |
| `boardSearch.ts` | draws maps for board B's layout and plays bots on them to find one that plays like board A (how board B version 6 was found) |

```sh
# bots: one run each, then 100 (run r > 1 uses weather seed "<board seed>#r")
npx tsx scripts/playtest/bots.ts --policy all --runs 1 --tag single
npx tsx scripts/playtest/bots.ts --policy all --runs 100 --tag runs100-v12-b6
# the caring-a-little table, which the balance targets read from the same folder
npx tsx scripts/playtest/bots.ts --policy pro-0.25 --runs 100 --tag runs100-v12-b6
npx tsx scripts/playtest/analyse.ts bots data/playtest/bots/runs100-v12-b6

# mixed tables: one odd seat out in each role, the other three cooperative (same weather as the oracle's runs),
# and tables that cooperate but share no layer, or only the forecast
npx tsx scripts/playtest/bots.ts --policy odd --runs 100 --tag runs100-v12-b6-odd
npx tsx scripts/playtest/bots.ts --policy share --runs 100 --tag runs100-v12-b6-odd
# from cooperative to selfish: 1–3 selfish seats (14 tables) and 9 pro-social weights
npx tsx scripts/playtest/bots.ts --policy grad --runs 100 --tag runs100-v12-b6-grad

# matching a board by play (how board B version 6 was found; see the script's header)
npx tsx scripts/playtest/boardSearch.ts screen --from 0 --count 215 --runs 50 --out search.jsonl

# the results page
npx tsx scripts/playtest/dashboard.ts

# LLM: the pilot, then the main batches, then the judge and the report
npx tsx scripts/playtest/sweep.ts --batch pilot
npx tsx scripts/playtest/sweep.ts --batch haiku --concurrency 3
npx tsx scripts/playtest/sweep.ts --judge main
npx tsx scripts/playtest/analyse.ts llm data/playtest/llm/main

# checks
npx tsc -p scripts/playtest --noEmit && npx biome check scripts/playtest tests/playtest && npx vitest run tests/playtest
npx tsx scripts/playtest/sweep.ts --batch haiku --fake --out data/playtest/llm/dry   # dry run, no model
```

**Bot policies.** `greedy`: each seat plays its own best-scoring use (it knows its layer). `oracle`: one planner picks all four uses for system health, by coordinate ascent (each profile is resolved once without the private passes; a power's points depend only on its own use, so they are remembered per round by power and use). `idle`: nobody acts. `blind`: like greedy but without the knowledge layer; each seat picks the use with the best *expected* own points over 8 seeded guessed boards in which its layer is shuffled (ground types across the cells, well sites moved to random cells, habitat values across the cells, block yields across the blocks), and is scored on the true board. `random`: every seat plays a use drawn at random from those it may play (no pass). All of them respect the repeat rule (no power on the same target two rounds running).

**Mixed tables** (`--policy odd`). Three seats are the oracle's planner, which plans around the fourth, and one odd seat out takes each of the four roles in turn: `odd-greedy-Px` (one selfish player), `odd-unshared-Px` (all four cooperate but Px's layer is never shared: the planner scores that power on guessed boards, as blind does, and without the water board's layer it does not see the forecast), `odd-idle-Px` (a disengaged player) and `odd-random-Px` (a player with no plan). Run r has the weather of run r of every other policy, so each mixed table is read against the oracle's run on the same weather. They answer three questions: is a role too strong or too weak alone (greedy), which knowledge the group cannot do without (unshared), and whether a player who does nothing or one who does the wrong thing hurts the table more (idle against random).

**From cooperative to selfish** (`--policy grad`): two gradients between the oracle and greedy. `sel-<powers>` makes those powers' seats greedy while the others plan around them for health (every set of 1 to 3 selfish seats, 14 tables; none is the oracle, all four is greedy): it shows whether the game wears down smoothly or falls off a cliff as players defect, and whether two selfish seats cost more than their single-seat losses added up. `pro-<w>` gives every seat the same mixed motive, its own points plus w × system health (%), with the whole board in view; from everyone's greedy use the seats reply to each other in turn until none wants to switch (a seat's points depend only on its own use, so this always ends). w runs from 0.01 (health only breaks ties) to 8; w = 0 is greedy. It asks how much concern for the group a table needs before it stops collapsing. The page reads both against the version's oracle and greedy runs; a batch needs a `grad:` folder on its VERSIONS entry in `dashboard.ts`.

**Bot report** (`analyse.ts bots`). The existing per-policy sections, plus:
- *Value of each layer*: per power and board, mean points per setup of greedy (knows its layer) and blind (guesses it), the difference and the ratio. Needs both `greedy.jsonl` and `blind.jsonl`.
- *Balance targets*, PASS/FAIL for both boards together (and per board, for diagnosis): (a) each power's mean greedy points per setup within ±25 % of the mean of the four; (b) no single use in more than 50 % of greedy rounds, for any power (top use and share are listed); (c) greedy collapse rate between 40 % and 70 %; (d) oracle mean final health at least 60 %.

**Layouts and counterbalancing.** `stagesOf(layout)` takes the order of the conditions (`aligned-first` or `separated-first`) and of the boards (`a-b` or `b-a`). The 4 games of each archetype in the `haiku` batch rotate through `LAYOUT_ROTATION` (engine.ts): aligned-first/A first, separated-first/A first, aligned-first/B first, separated-first/B first; the layout tag (`af-ab`, `sf-ab`, `af-ba`, `sf-ba`) ends the game id and the layout is stored in `game.json`. `llm.ts` takes `--order` and `--board-order` for a single game. The LLM report breaks results down by condition, by board, by condition and board, by condition and order of play, and by layout, so the condition effect is not confounded with board or order. Games recorded before layouts rotated count as aligned-first, board A first.

**What a seat sees.** Its own layer, the forecast only if it holds Ground types, the map, the bars, the live cells at 0, which target the repeat rule closes to its power (and, for an adviser, to the power it proposes for: last round's uses are public), the public talk and proposals, and the round summaries the app would show it (its own points and effects, plus the effects of the use its layer serves). It also gets its own private notes from its last turn. Hidden information is rendered between `[LAYER Kx]` and `[FORECAST]` markers. Every prompt is checked against them, and a leak stops the game.

**Limits.** No clock, and no back-and-forth inside a step: every seat answers each step at once (one step per aligned round, two per separated round), at low effort. The same model plays every seat. Results are design probes, not participant data.
