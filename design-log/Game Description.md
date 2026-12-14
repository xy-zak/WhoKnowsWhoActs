---
title: Game Description
as-of: AR-141
updated: 2026-12-15
---

# Who Knows, Who Acts? as it stands

Four players manage water on a shared map. Each has one power and one piece of knowledge, and earns their own score without letting the shared map collapse. Every power acts only in the round it is used (AR-82), and where knowledge and powers are separated, everyone proposes before anyone acts (AR-89).

![The board in round 2, as the water board sees it](images/tile-now-next.png)
*The board under the earlier rules, as the water board sees it: four provinces of farms (wheat) and nature (green). Each tile shows the cell now, with the next round in the strip below it.*

## The map

- **36 cells**, 6 × 6, in four provinces of 3 × 3 and nine blocks of 2 × 2 (AR-05, AR-19).
- **Each cell** is a farm or nature, with water from 0 (dried out) to 5 (flooded) (AR-20, AR-56). Farms stay farms (AR-82).
- **Good levels:** farms 1–3, nature 3–5. Only 3 suits both (AR-66).
- **Dying:** a cell at 0 once the uses and the drying have acted dies for good, farm or nature (AR-57, AR-58).
- **Drying:** a province that no single use reaches on at least 2 of its cells loses 1 on all its cells: an edge block tends both its provinces, the centre block none (AR-86, AR-99).
- **Recharge:** at the end of a round, a province that a use tended and that no use lowered (no Drain, no well pumping it, no intensive farming lowering it) gains +1 on its live nature. It pays nobody: it rewards a group for keeping the lowering uses together (AR-119).
- **Weather:** at the start of setup rounds 3 to 6, forecast the round before: a third of the cells get wetter and a third drier (AR-31, AR-98).
- **Start:** some provinces start wet and others dry (AR-28). No province starts with a rule (AR-82). Boards A and B start at 64.6 % and 65.3 % health (AR-121). Board B is a different map from A, not a mirror: with B's wet and dry corners (NE and SW wet), it was picked from 179 generated maps because bots play it like A (AR-127), and one level moved from a flooded farm to a dry one keeps it so under the current scores (AR-140).

## The players

Every use acts in its own round only; the levels it leaves are the only thing that carries over (AR-82). No power may use the province, cell or block it used the round before (AR-97); language-model players still tell their layers in the later rounds and do not fall into a two-round cycle.

| Role | Power, one use a round | Knowledge | Private score, from that use only (AR-84) |
| --- | --- | --- | --- |
| **Water board** | Drain −1 or Wet +1 a whole province, or Shelter one from the weather in a weather round | Ground types, each with an ideal level, and the weather forecast (AR-83) | 3 for each cell of its province at its ground's ideal (AR-136); a cell moved closer but not there earns nothing (AR-106) |
| **Water company** | Drills a well that pumps its cell and the cells beside it; on a well site, deep water, it pumps only its own cell and tends no province (AR-134) | Well sites | Water delivered: 12 for a site well's one level, so it pays 10 points (AR-137), 1 per level elsewhere, less 2 for each well drilled, so a well in dry land can lose points (AR-129) |
| **Nature fund** | Protects a 2 × 2 block: +1, and no player may lower it this round | Habitat value | For each live nature cell of the block at a good level, 1 plus its habitat value (AR-138) |
| **Farm advisory** | Farms a 2 × 2 block intensely: −1, except farms already at 1 (AR-96), and no player may raise it this round | Crop yield per block (AR-48) | For each of the block's farms at a good level, 1 plus its yield (AR-139); a farm at 1 earns no more than any other (AR-124) |

- **Layer values:** on boards A and B the habitat values do not follow how much nature a block has; on board B they are placed so that a fund guessing them does not find the best blocks (AR-128). Crop yields are 1 or 3, with three blocks at 3 on every board, on blocks with two or three farms, so the map alone is a poor guide to them (AR-125).
- **No use is simply good or bad.** Draining saves flooded farms but dries out nature (AR-18).
- **Clashes:** the fund and the advisory on the same block cancel each other out; a protected cell gives a well no water (AR-82).
- **Aligned:** each player holds the knowledge their own power needs.
- **Separated:** each player holds the knowledge someone else's power needs, and has to tell them. The weather forecast goes with the ground types, so its holder has to warn the water board (AR-83). That conversation is what the study measures.
- **Who knows:** every player is told who holds the knowledge their power needs (AR-76), and how each power scores, as tiny examples on the role card and for every seat (AR-72). The briefing states the tending, repeat, weather and proposal rules exactly (AR-102).

## A round

1. **Propose** (only where knowledge and powers are separated). Everyone proposes one use of the power their knowledge fits, and can replace it; when everyone has, the round moves on by itself (AR-89, AR-90).
2. **Plan.** Players talk and plan **one use** each, or take a proposal made for them with one click (AR-79, AR-36). One clock of up to **120 s** covers the whole round; if it runs out while proposing, nobody acts (AR-88, AR-89).
3. **Lock in.** Everyone commits their use (AR-11).
4. **Resolve.** All uses act at once: blocks, provinces, wells. Untended provinces dry, cells at 0 die, then any weather acts, and last the tended provinces no use lowered recharge their nature (AR-82, AR-86, AR-119).

A session has **14 rounds**: a one-round practice in each condition before its setup of **6 rounds**, one setup aligned and one separated, on matched boards, in counterbalanced order (AR-87).

## Scores

- **Private score:** points from your own use only, counted as if the others' uses had not acted, and hidden until the setup ends (AR-12, AR-84).
- **After a round:** advisers also see what the uses of the power they serve did (AR-73).
- **System health:** the lowest of three bars, groundwater, farms doing well and nature alive (AR-22). Each farm counts by its block's crop yield, dead farms included (AR-132), and each nature cell by its habitat value, so a cell of value 0 counts for nothing (AR-133): which land is saved matters, and only the holder of that layer knows which. Groundwater is the water on the map against every cell at level 4, at most 100 %, so a map with every farm at 3 and all nature at 5 is full and health can reach the top of the scale (AR-118).
- **Collapse:** if health ends a setup below **50 %**, everyone loses (AR-13, AR-14, AR-135). Practices are not checked. The boards start above the line on purpose (64.6 % and 65.3 %, AR-121, AR-127): untended land drying takes a passive group below it within a few rounds (AR-67, AR-86), and a group that cares only a little about health ends below it about half the time (AR-135).
- **Knowledge stays private:** the server sends only outcomes (the weighted bars, the provinces that dried out). A player's health forecast weighs only by the layer they hold and shows as a change on the real bars, and only the holder of the well sites sees a site well's one-cell reach (AR-132 to AR-134).

## The screen

- **Layout:** the round along the top, your role always open on the left (its name, how it scores, its actions, and the proposals at its foot), system health and everyone's scores always open on the right, your own hand at the bottom, all fixed in size so the board never moves. Each thing has one place, and nothing is said twice (AR-111, AR-112, AR-113).
- **Acting:** the round's part decides the tool: choose a move, point at the board to lift the tiles it reaches, click to place it (AR-38, AR-44, AR-91).
- **Acting vs proposing:** what will act is solid (a lifted tile on a solid edge, a filled chip); a suggestion is hollow (a hollow edge, a speech bubble) (AR-91).
- **Advising and acting:** roles are named by what you do: in Part A "You advise the …", in Part B "You are the …" (AR-113). The board's frame carries the colour of the role a click plays as, hollow while advising and solid while acting (AR-114); when Part B starts the role panel and the frame come in once in your own colour (AR-115). The points your knowledge earns for the role you advise are hollow squares, and your own score greys while you advise (AR-117). The practice round's guide shows who helps whom as a chain of icons (AR-116).
- **Proposals:** at the foot of the role panel, named by role, the one for you pinned and highlighted, with Plan this (AR-112).
- **Forecasts:** the health bars show what your own plan does to them (AR-74), and a use shows what it is worth to whoever holds the knowledge for its power, on their screen only (AR-75).
- **Warnings:** a live cell at 0 says it dies this round unless raised (AR-100); the tiles a use lifts say what it does there: the water a well delivers and the cells it cannot pump, or a +1 wasted at 5 (AR-101).
- **Tiles:** the cell now on top. The strip below shows the next round: your use, a **?** for the others, a **−1?** where the province dries unless someone acts there, and the weather for its holder (AR-68, AR-69, AR-86).

## Under test

These are in the game now, but their steps are still open:

- **AR-37** (`share-prompt`): separated players are told to share what they know. Decide before the next pilot.
- **AR-68 to AR-71** (`now-next`): the now-over-next tiles, the **?**, the good-level band and proposals as rings.
- **AR-100 to AR-102** (`one-round`): the dying warning, the reach notes and the exact briefing, from the LLM players' questions; not piloted yet.
- **AR-113 to AR-117** (`one-round`): telling advising from acting: role names by what you do, the board's frame, the cue when Part B starts, the guide's chain of who helps whom, and hollow points for the role you advise; built, not piloted yet.
- **AR-130** (`matched-parts`): every round opens with the proposal part, aligned ones too, where each player announces the use they plan for themselves, public and binding nobody; so both conditions have the same two parts under the same clock, and differ only in who holds which knowledge. Built (rule set v14); language-model players kept their announced plan in 73 % (cooperative) to 88 % (competitive) of moves; the clock is for the pilot.
- **AR-131** (`matched-parts`): proposals stay in the feed and show on the board only while their entry is pointed at (and your own while you place it). Built, not tested yet.

## Proposed, not built yet

- **The other players' plans shown** in place of the **?** (AR-81, `others-plans`), an alternative to AR-69; the language-model players shown the plans on the table in their forecast did no better (AR-141).

## Still open

- **Knowledge and health (rule set v15):** for bots, a table that shares nothing in the separated condition ends 7.2 points below the oracle (4.2 on v12), so sharing matters (AR-132, AR-140). For language-model players the condition makes little difference: in 120 Haiku games after AR-138 to AR-140 separated tables end 1.6 points higher (53.5 % against 51.8 %, not significant). The first 60 games showed 4.6 (p ≈ 0.03), all of it at competitive and newcomer tables; the table of four ordinary players, the control, and tables mixing cooperative and competitive players show no difference. Aligned players earn more with their own power, so perhaps a player holding their own layer uses it for their own points. Check in the pilot. Nature is never the lowest bar, so its weighting (AR-133) does not yet move health; health as the mean of the bars stays an option.
- **Role gap for language-model players:** closed by paying the fund and the advisory 1 per cell doing well (AR-138, AR-139): the four roles end within −10 % to +9 % of the mean in 120 games (on the tuned v15 the company was 25 % above and the fund 24 % below, AR-137). The judge still finds the company's site well a flat 10 points a round whatever happens to health.
- **Cooperative against competitive players (AR-140, 120 Haiku games):** health wears down smoothly as competitive players replace cooperative ones (57, 55, 52, 49, 42 % for 0 to 4) and collapse jumps only when all four compete. With a collapsed setup lost by everyone, the game is a social dilemma for these players: a competitive player keeps more points than a cooperative one at the same table, but a table of four competitive players keeps the fewest. The nature fund gains the most by competing, so a cooperative fund gives up the most for the group.
- **Balance:** on rule set v15 with board B version 7 and the fund and advisory paid 1 per cell doing well (AR-138 to AR-140; bot runs of 2026-12-11, 100 runs per bot): greedy points per setup board 69, company 60, fund 72, advisory 61 (+5 % to −9 % of the mean), greedy collapses in 96 % of setups, the oracle never (88.9 %), a table caring a little in 53.5 % (50 % on A, 57 % on B), and no table with one odd seat out. Before, with boards v6, tuned by bot play to round numbers (AR-135 to AR-137): the oracle ended at 88.6 % final health, greedy at 28.3 %, random at 26.4 %, blind at 22.2 % and idle at 0 %; at the 50 % line greedy collapses in 95 % of setups and the oracle in none, a table caring a little in 48.5 % (50 % on A, 47 % on B), and no table with one odd seat (greedy, idle, random or keeping its layer) collapses; greedy points per setup are board 70, company 59, fund 52, advisory 46 (+22 % to −19 % of the mean), and each layer is worth 1.50× (habitat value, crop yield) to 2.99× (well sites) a guess. Before: on rule set v13 with boards v6 (AR-118 to AR-129; bot runs of 2026-12-09 and 2026-12-10, 100 runs per bot) coordinated play ended far above uncoordinated play: the oracle at 86.7 % final health, greedy at 25.5 %, random at 26.8 %, blind at 21.1 % and idle at 0 % (v9: 70.1 %, 25.6 %, 24.6 %, 20.6 % and 0.5 %). Every power's greedy points are within ±25 % of the mean (board 45, company 40, fund 52, advisory 45; the company at 52 before its wells cost 2 points, AR-129, which changed no bot's moves), and in 20 language-model games the four roles end within −7 % to +6 % of the mean (on v12 the company was +26 %, the others −16 % to +1 %, AR-129); each layer is worth 1.48× (crop yield) to 1.71× (ground types) a guess, and the well sites 1.9× since the company's points fell (the same 19 points over a guess as before, AR-129); the ground types are worth more on board A (1.97×) than on B (1.50×). With the line at 45 % (AR-126), greedy collapses in 97 % of setups, random in 98 %, blind and idle in (nearly) all, and the oracle in none; a table on which every seat cares a little about health (its points plus 0.25 × health) collapses in 42 % on each board (AR-127; 42 % on A and 15 % on the old B before), within its 40–60 % target (first set at 20–40 %, AR-126, then corrected, AR-127). On the old boards v5, tables with one, two or three selfish seats beside cooperative ones collapsed in 0 %, 1 % and 32 %. At the earlier 33 % line greedy collapsed in 60 % of setups, within the then target of 40–70 % (AR-123), but only near-total selfishness collapsed at all. Earlier: the v6 agent runs showed the company far ahead and the board last (V1, V2). On rule set v7 (AR-94 to AR-99) the board led and the advisory trailed (board 53, company 51, fund 42, advisory 36 points per setup). Rule set v8 pays the board only for the ideal (AR-106) and the advisory 1 more for a farm at 1 (AR-108): every power is now within −10 % to +8 % of the mean (board 47, company 51, fund 42, advisory 48), and the gap between good and poor play holds (oracle 69 % final health, greedy 52 % of setups collapsing). On v8 every kind of knowledge was worth 1.36× to 1.54× a guess (crop yield 1.36×, ground types 1.48×, well sites 1.52×, habitat 1.54×), so in the separated condition each holder has something to tell. Crop yield was then the least valuable layer; neither moving nor widening the yields helped (AR-110) until the bonus for a farm at 1 was dropped and the yields made 1 or 3 (AR-124, AR-125), and spreading the habitat values cost more than it gained (AR-109). On boards v5, board B paid less than board A (mean 44 against 50 points per setup).
- **Passing on the forecast (AR-141):** the health forecast weighs only your own layer, so your own use can look harmful and passing safe. Language-model players shown the forecast with the plans on the table passed more often (cooperative players in 12 to 17 % of moves) and those passes cost health, most in the separated condition; that forecast was dropped and the forecast stays your own plan only (AR-74). Whether real players pass on their forecast is for the pilot.
- **Shelter:** it pays only for cells already at their ideal (AR-84). Agent players did choose it in weather rounds, and also tried it in rounds without weather, where it is refused.
- **Steps about crops:** AR-52 (kept) describes crops, which AR-82 removed; it still needs closing or superseding (AR-49 is superseded by AR-84).
- **Evidence:** AR-48, AR-58, AR-66 and AR-67 are backed by agent runs (bots and LLM players, 2026-12-06), AR-94 to AR-96, AR-98, AR-99, AR-103, AR-104, AR-106 and AR-108 by bot runs only (2026-12-07; v8 on 100 runs per bot type, not yet the 1000-run batch), AR-118 to AR-128 by bot runs only (2026-12-09; v10 to v12 on 100 runs per bot type); no LLM games have been played on v7 or the version 3 boards yet. In the v6 LLM games the condition went with the board and the order (aligned always first, on board A); later LLM batches rotate both, so that the condition effect can be told apart. Whether the forecast is now shared (AR-98) needs those LLM players. The other steps kept on 2026-12-06 rest on the designer's review and have not been piloted. AR-132 to AR-140 rest on bot runs, 20 Haiku games on the tuned v15 and 120 after AR-138 to AR-140 (2026-12-11), 60 of them at mixed cooperative and competitive tables or the ordinary control. Language-model players find board B much harder than A (about 8 points lower; 63 of 120 setups collapsing on B, 16 on A), which the bots do not show as strongly (AR-140). Where real players land between the bots' caring-a-little table and the oracle at the 50 % line, and whether the two boards also play alike for them, is unchecked (AR-135, AR-127).
