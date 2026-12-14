---
title: Game Design Changelog
project: Who Knows, Who Acts?
short: WKWA
heading: "GAME DESIGN LOG : Who Knows, Who Acts? : Design Changelog"
intro: action research log of the game design, one variable per step, one branch per major change
html: index.html
variables: Research Variables.md
description: Game Description.md
major: changes how the independent variable (knowledge-lever pairing) shows up in play; opens a branch
minor: any other change; stays on its branch
---

# Game Design Changelog

Every change to the game design is one step that changes **one variable**, told as an action research loop: **Plan** (what to change and why), **Act** (what was changed), **Observe** (what the evidence showed), **Reflect** (what it means for the design). Every step stays in the log, whether it was kept, replaced or rejected.

A step is **major** when it changes how the thesis's independent variable, the knowledge-lever pairing (who knows what, and who can act), shows up in the game. Anything else is **minor**: map, scores, rounds, theme, interface. The variables are in [Research Variables](Research%20Variables.md), and the game as it stands in [Game Description](Game%20Description.md), rewritten with every step.

- How to write a step, and every other rule: [Guide](Guide.md) (also the page's Guide tab).
- The tree and the current design, rebuilt from these steps by `build.py`: [Overview](Overview.md).
- The page: `index.html`. To edit on it, double-click the `Edit Design Log` launcher for your system in this folder.

Moved here from the Obsidian vault (`BUAS/50_sketches/Game Design Changelog/`) on 2026-12-01; this folder is the source of truth from then on.

## Steps

<!-- To add a step, copy this block below the last step and fill it in (the Guide has every rule), then run `python3 build.py`.
     ID: next number. Variable: the one thing that changes (reuse the same name for later changes to it).
     branch: a minor step uses its parent's branch; a major step names a new branch.
     parents: the step it follows (usually the one above). status: kept | open | superseded by AR-xx | discarded.
     evidence: desk analysis | feedback | agent run | pilot | playtest.
     Images go in images/ and are listed under the step as ![caption](images/file.png).

### AR-01 · Variable · The change in a few words
> branch: main · scale: minor · parents: AR-00 · date: 2026-12-01 · evidence: desk analysis · status: open

- **Plan:** What to change and why.
- **Act:** What was changed.
- **Observe:** What the evidence showed.
- **Reflect:** What it means for the design.

     To merge a settled branch back into the branch it came from, add a merge entry below its last step:

### Merge · branch-name · What the confirmed design brings back
> date: 2026-12-01
-->

### AR-00 · Base game · Harness test game as the starting point
> branch: main · scale: major · parents: — · date: 2026-11-18 · evidence: desk analysis · status: superseded by AR-02

- **Plan:** Start from the test game already built into the research harness and see what it offers the thesis game.
- **Act:** Took the harness game as it is: a grid of squares with one sub-square per knowledge type, propose and decide actions, and aligned or dissociated K/P labels per seat.
- **Observe:** Every seat has the same action (+4 on one sub-square, −1 on the other three of that square), and each decision changes the knowledge scores at once.
- **Reflect:** The game exercises the harness well, but no power differs from another, so it cannot carry a polycentric design.

![Test game map (5 × 5): each square holds four knowledge sub-squares; numbers are the seat's own type, hatched = proposed, filled = decided.](images/harness-test-game.png)

### AR-01 · Requirements · Minimum requirements before any rule
> branch: main · scale: minor · parents: AR-00 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Turn the thesis, its sub-questions and the data requirements into a checklist the game must pass before any rule is chosen.
- **Act:** Wrote Game Requirements v1 with 55 functional and 26 non-functional requirements, each linked to a source and marked Must or Should.
- **Observe:** Checking the test game against the list showed three conflicts: knowledge changes during play, all seats share one action, and actions resolve one by one.
- **Reflect:** Every later variant is checked against the Must list, so each design choice stays tied to the research question.

### AR-02 · Base game · Design from scratch
> branch: from-scratch · scale: major · parents: AR-01 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Decide whether the thesis game should grow out of the harness test game.
- **Act:** Removed every reference to the test game from the requirements and kept only the harness infrastructure: knowledge filtering, K/P labels and the event log.
- **Observe:** Design review confirmed the test game was built only to exercise the harness.
- **Reflect:** The design now starts from the requirements alone, so the map, powers and scores are free to take any form.

### AR-03 · Theme · Water management in a fictional place
> branch: from-scratch · scale: minor · parents: AR-02 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Pick a removable theme that fits Hood's four tools and keeps the thesis apart from the Ecopoly project.
- **Act:** Chose a water skin set in a fictional place, carrying only names, art and colours, with no numbers or rules in the theme.
- **Observe:** Water management has a real actor for each of the four tools, while forestry would overlap with Ecopoly.
- **Reflect:** The abstract version stays the reference, and the A/B map pilot tests whether the skin changes play.

### AR-04 · Knowledge form · One tool's effectiveness per cell
> branch: effect-layers · scale: major · parents: AR-03 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-24

- **Plan:** Find one rule for all four knowledge layers that ties each layer tightly to one power.
- **Act:** Made every layer a Low/Mid/High map of how well one tool works in each cell, so aligned players see their own tool and separated players see another's.
- **Observe:** The rule fits in one sentence and lets a script score every proposal against the knowledge map.
- **Reflect:** All four layers share one form, so knowledge differs only in content and never in shape or resolution.

### AR-05 · Map size · 6 × 6 cells
> branch: effect-layers · scale: minor · parents: AR-04 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Choose a grid small enough to brief quickly and large enough that no one can cover it alone.
- **Act:** Set the map to 6 × 6, 36 cells in all.
- **Observe:** With about six uses per player per condition, one player touches under a fifth of the map, so hidden knowledge keeps its value.
- **Reflect:** Kept; 36 cells also divide evenly into four 3 × 3 blocks if a coarser unit is needed.

### AR-06 · Cell state · Water 0–10 with refill and permanent drying
> branch: effect-layers · scale: minor · parents: AR-05 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-20

- **Plan:** Give the shared map a resource that can be overused and can recover.
- **Act:** Gave each cell 0–10 water that refills by 1 each round and dries out for good at 0.
- **Observe:** Permanent drying makes overuse cost something lasting, but water is the only thing on the map.
- **Reflect:** A single stock makes every action either a take or a give, which gives the game an obvious right answer.

### AR-07 · Shared score · Total water as a share of the maximum
> branch: effect-layers · scale: minor · parents: AR-06 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-22

- **Plan:** Give the group one visible number for the state of the map.
- **Act:** Defined map health as total water on the map as a percentage of the maximum, shown to everyone.
- **Observe:** Each power always moves the number in the same direction, so every action's effect on the group is plain to see.
- **Reflect:** A fixed sign per action removes the judgement the game is meant to ask for.

### AR-08 · Power set · Four Hood tools on single cells
> branch: hood-tools · scale: major · parents: AR-07 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-23

- **Plan:** Give each seat one Hood tool as a different kind of action on the same cells.
- **Act:** Organisation pumps a cell, authority grants standing licences, nodality promotes or warns, and treasure funds water from a budget.
- **Observe:** The actions differ in timing (one-off, standing, through people, from a budget), yet promote and pump play almost alike.
- **Reflect:** All four act on one cell at a time, so they differ less than the Hood tools they stand for.

### AR-09 · Private score basis · Own points plus a share of map health
> branch: hood-tools · scale: minor · parents: AR-08 · date: 2026-11-27 · evidence: feedback · status: discarded

- **Plan:** Tie private interest to the map so the resource matters to each player.
- **Act:** Set the private score to points from one's own tool plus a weight w times final map health, with treasure income rising with health.
- **Observe:** Design review rejected it, because the private score should show only how well a player used their own power.
- **Reflect:** Mixing the shared score into the private one hides the trade-off the game should make visible.

### AR-10 · Uses per round · Two actions per player per round
> branch: hood-tools · scale: minor · parents: AR-09 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-79

- **Plan:** Set how often each player acts so a condition yields enough decisions to analyse.
- **Act:** Gave every player 2 uses of their power per round, 6 per three-round condition.
- **Observe:** Six uses leave most cells untouched by any one player, but two province-wide rules in one round may be too strong.
- **Reflect:** Kept; the paper test checks whether two uses of a blunt power per round is too much.

### AR-11 · Round sequence · Talk, lock in, resolve together
> branch: hood-tools · scale: minor · parents: AR-10 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-89

- **Plan:** Stop whoever acts first or last from gaining an advantage.
- **Act:** Each round, players talk and propose, then lock in their actions, which all resolve at once in a fixed order with shortfalls shared equally.
- **Observe:** Turn order no longer matters, and a summary screen between rounds gives a clean point to record the map.
- **Reflect:** Kept; the round summary is the unit of the longitudinal record.

### AR-12 · Private score basis · Only the effectiveness of one's own power
> branch: hood-tools · scale: minor · parents: AR-11 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Make the private score independent of the shared score, so a player can win personally at the group's expense.
- **Act:** Set the private score to the points earned through one's own power and nothing else, with no shared bonus or health-linked income (S9).
- **Observe:** The only links left between the two scores are the loss condition and cells that can no longer be used.
- **Reflect:** Players must now weigh their own score against the map's survival over several rounds, which is the intended dilemma.

### AR-13 · Loss condition · Collapse line on the shared score
> branch: hood-tools · scale: minor · parents: AR-12 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Give the shared score real stakes without feeding it into private scores.
- **Act:** Drew a collapse line on the health bar: if health ends below it, everyone loses whatever their private score (S4, V10).
- **Observe:** A player who knows they are behind may prefer a collapse, unless the others' private scores stay hidden during play.
- **Reflect:** Kept, with private scores hidden until the end of each condition.

### AR-14 · Collapse check · Once, at the end of the condition
> branch: hood-tools · scale: minor · parents: AR-13 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Decide when the collapse line is checked.
- **Act:** Check the line once at the end of each condition rather than after every round.
- **Observe:** All three rounds are always played, so every group yields full data, while permanent damage still makes early mistakes count.
- **Reflect:** Kept; the last round may turn into "how much can we still take", which applies equally to both conditions.

### AR-15 · Action modes · A "for yourself" and a "for the map" mode
> branch: two-modes · scale: major · parents: AR-14 · date: 2026-11-27 · evidence: feedback · status: discarded

- **Plan:** Make every use of a power a direct choice between one's own score and the map.
- **Act:** Gave each power two modes: one earns points and costs water, the other earns nothing and protects or adds water.
- **Observe:** Design review rejected it for drawing too clear a line between helping and hurting the shared score.
- **Reflect:** The dilemma should come from where and when a single action lands, not from a labelled choice.

### AR-16 · Knowledge form · Payoff of a "for yourself" use
> branch: payoff-layers · scale: major · parents: AR-15 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Make each knowledge layer measure exactly how effective its power is.
- **Act:** Redefined each layer as how much a "for yourself" use pays in each cell, with "for the map" effects fixed and public.
- **Observe:** Telling a separated player where their power pays now helps a rival's score and the map at once, a built-in choice to share or withhold.
- **Reflect:** Dropped with the two-mode branch, since this meaning only exists when the modes do.

### AR-17 · Treasure budget · Six coins per condition
> branch: treasure-budget · scale: major · parents: AR-16 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Give the treasure seat a power shaped by budgeting rather than by place.
- **Act:** Gave treasure 6 coins per condition, up to 3 a round, to spend on investing or restoring.
- **Observe:** Investing played like pumping, and a flexible budget broke the rule of equal uses per round (P6).
- **Reflect:** Dropped with the two-mode branch; treasure needs an action with a shape of its own.

### AR-18 · Action modes · One action per power, effect set by context
> branch: single-action · scale: major · parents: AR-14 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Remove any fixed split between actions that help and actions that hurt the shared score.
- **Act:** Gave each player a single action whose effect depends on where it lands, on the state of the map and on what the others do.
- **Observe:** In desk analysis every action helps the system in some states and harms it in others, e.g. draining saves flooded farms but dries out nature.
- **Reflect:** Kept; judging whether an action is good now needs other players' knowledge, which is what the study measures.

### AR-19 · Map grouping · Four provinces of 3 × 3
> branch: single-action · scale: minor · parents: AR-18 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Give the map a coarse unit that a blunt power can act on.
- **Act:** Grouped the 36 cells into four provinces of 3 × 3.
- **Observe:** Provinces give the authority seat a natural scale, and knowledge zones can cut across their borders.
- **Reflect:** Kept; a rule that covers a whole province can never fit every cell in it, which is the point.

### AR-20 · Cell state · Land use with five water levels
> branch: single-action · scale: minor · parents: AR-19 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-56

- **Plan:** Make the land itself pull in two directions, so no water level is simply good.
- **Act:** Gave each cell a land use (Farm or Nature) and a water level from Parched (1) to Flooded (5); farms thrive at 2–3, nature at 3–4, and nature at Parched is lost for good.
- **Observe:** Only Moist (3) suits both uses, so most changes help one land use and hurt the other.
- **Reflect:** Kept; lost nature carries damage from round to round.

### AR-21 · Weather · Per province per round, forecast a round ahead
> branch: single-action · scale: minor · parents: AR-20 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-31

- **Plan:** Add an outside driver so the map changes even when nobody acts.
- **Act:** Set wetter, normal or drier weather per province per round in the board file, shown to everyone one round ahead.
- **Observe:** Weather gives draining and retaining a purpose and keeps pressure on the map, but adds a concept to a five-minute briefing.
- **Reflect:** Kept for now, and the first thing to cut if the paper test shows overload.

### AR-22 · Shared score · System health is the weakest of three bars
> branch: single-action · scale: minor · parents: AR-21 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Make the shared score reflect the health of the whole system rather than one stock.
- **Act:** Defined system health as the lowest of three bars: the groundwater reserve, the share of farms at a good level, and the share of nature alive.
- **Observe:** The weakest bar keeps changing as players act, so the same action helps in one round and hurts in the next.
- **Reflect:** Kept; taking the minimum is what removes the fixed help-or-hurt sign of each action.

### AR-23 · Power set · Each power acts at its own scale
> branch: power-scales · scale: major · parents: AR-22 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Let powers differ in scale as well as kind, with authority as a powerful but blunt instrument.
- **Act:** Gave the water board a standing province rule (Drain, Hold, Retain), the water company a well with spill-over, the nature fund a two-cell parcel and the farm advisory a row or column campaign (P2, P6).
- **Observe:** The four powers now differ in reach and in how long they last: standing, one-off, irreversible, and dependent on people following advice.
- **Reflect:** Kept; agent runs must still show that one use of each power carries comparable weight (V2).

### AR-24 · Knowledge form · Each layer is a different view of the map
> branch: map-views · scale: major · parents: AR-23 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Make each knowledge layer a different kind of map, at a different resolution.
- **Act:** Gave the water board ground-type zones, the water company sparse well sites, the nature fund habitat values per cell and the farm advisory trust per 2 × 2 block (K5).
- **Observe:** A separated player must translate what they know before it helps anyone, e.g. turning ground zones into "drain this province".
- **Reflect:** Kept; that translation is the talk the study measures, and agent runs must show the layers are worth the same (V1).

### AR-25 · Private score measures · One measure per power, in its own terms
> branch: map-views · scale: minor · parents: AR-24 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-77

- **Plan:** Tie each private score to how well that seat's own power worked.
- **Act:** Scored the water board on cells matching their ground ideal, the company on water delivered, the fund on bought habitat still alive and the advisory on farms that followed.
- **Observe:** The water board's measure captures institutional fit, but standing effects mean some scores also move with other players' actions.
- **Reflect:** Kept; shared attribution for standing powers is accepted and reported as a limitation.

### AR-26 · Weather · Remove weather
> branch: map-views · scale: minor · parents: AR-25 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Make players' actions the only cause of the next round's map.
- **Act:** Removed weather, so water enters or leaves the map only through player actions.
- **Observe:** Every change in the bars can now be traced to a player, but water can only fall and a group that does nothing keeps its map.
- **Reflect:** The removal only works together with steps AR-27 to AR-30, and stays open until they are tested.

### AR-27 · Power set · Water board rule becomes Drain, Hold or Let in
> branch: let-in · scale: major · parents: AR-26 · date: 2026-11-27 · evidence: feedback · status: superseded by AR-82

- **Plan:** Give the system a source of water once weather is gone.
- **Act:** Replaced Retain with Let in, which brings river water into a province.
- **Observe:** The water board now controls the only tap, which may make it the hub of play by design (V5); weather was brought back as a second source for that reason (AR-31), and Let in stayed through every later review of the board, now a ▲ chip on its province's tiles (AR-55).
- **Reflect:** Kept; with weather back, nature parcels that hold water are not needed as a second source.

### AR-28 · Starting board · Wet and dry provinces at the start
> branch: let-in · scale: minor · parents: AR-27 · date: 2026-11-27 · evidence: playtest · status: kept

- **Plan:** Give draining a purpose without weather to cause floods.
- **Act:** Set some provinces to start wet or flooded and others dry, with dry-ground zones running through the wet ones.
- **Observe:** The board now carries all the variety between provinces, which also makes boards easier to match across groups (V7). In playtesting the wet and dry provinces gave draining and letting in a purpose, and groups needed each other's knowledge to work the board.
- **Reflect:** Kept; the boards keep their wet and dry provinces.

### AR-29 · Starting health · Just below the collapse line
> branch: let-in · scale: minor · parents: AR-28 · date: 2026-11-27 · evidence: playtest · status: discarded

- **Plan:** Make doing nothing a losing strategy.
- **Act:** Set system health at the start just below the collapse line, so the group must act to survive (V10).
- **Observe:** Every action can now help as well as hurt, but a fully predictable map lets one player plan everyone's moves. Playtesting then found the 50 % line too hard to stay above, so it was lowered to 30 % (AR-67): the boards now start at 58.3 % and 57.8 %, above the line, and doing nothing no longer loses.
- **Reflect:** Discarded for now; starting just below the line may come back if the boards are rebuilt for the 30 % line (AR-67).

### AR-30 · Shared score · Health is the lower of Food and Nature
> branch: let-in · scale: minor · parents: AR-29 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Remove a bar that would only move one way once weather is gone.
- **Act:** Dropped the Water bar, so system health is the lower of Food and Nature.
- **Observe:** Water now matters only through the levels farms and nature need, so pumping helps a flooded area and hurts a dry one.
- **Reflect:** Open; it also takes one concept out of the briefing.

### AR-31 · Weather · A random third wetter, a third drier each round
> branch: let-in · scale: minor · parents: AR-30 · date: 2026-11-29 · evidence: feedback · status: kept

- **Plan:** Bring back an outside source of water, so the water board no longer controls the only tap and is not the hub of play by design (V5).
- **Act:** Each round, a new random draw makes 12 of the 36 cells wetter, 12 drier and leaves 12 the same, on top of the wet and dry provinces at the start (AR-28).
- **Observe:** Water now reaches the map without any player, so Let in becomes one source among several and draining and holding matter again. In the design review, weather that acted in the same resolution as the players' uses did not read as a forecast, so it now acts at the start of the next round (AR-59).
- **Reflect:** Kept; it replaces AR-21's province weather, and whether every group gets comparable rounds (V7) is still to be checked.

### AR-32 · Action input · Act from a cell card
> branch: let-in · scale: minor · parents: AR-31 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-38

- **Plan:** Make it clear what a player is about to do by starting every action from the cell where it lands, not from a tool chosen first.
- **Act:** Replaced the Plan use and Propose tool buttons with a card that opens on a clicked cell and offers "Plan here" (D) or "Propose for the [power]" (P), then the power's options and a confirm button.
- **Observe:** Every action now starts from a cell, so the click that used to pick a tool (`tool_select`) is now a choice made inside the card, which changes what that event means in the data.
- **Reflect:** Open; the analysis must read `tool_select` as a choice in the card from this step on, not as a mode switch.

![Before: a tool is chosen first from the bar above the map (Plan use, Propose).](images/tool-modes-before.png)

![After: clicking a cell opens its card, with "Plan here" and "Propose for the Water board".](images/cell-card.png)

### Merge · let-in · Let in, the wet and dry boards and the random weather join the design
> date: 2026-12-02

### AR-33 · Round forecast · Next round as a sum, with the other players unknown
> branch: player-screen · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-39

- **Plan:** Let players work out how a cell will change next round from what they know, while leaving the other players' moves unknown.
- **Act:** The cell card adds up next round's water as badges (now, weather, standing rule, your own plan, and an unknown for the other three), worked out by the real round rules from the player's own uses only.
- **Observe:** Weather and the standing rule now show as separate causes, the sum is the same in both conditions and is never recorded, and a campaign's effect stays uncertain ("−1?") for anyone without the trust layer.
- **Reflect:** Open; the paper tests check whether players plan with the sum, and whether it makes it easier for one player to plan everyone's moves (AR-29).

![The card for B2: 3 now − 1 weather − 1 for the drain being planned ± ? for the other three powers, heading for 1 ± ?.](images/cell-card-forecast.png)

### AR-34 · Others' badges · A "?" only where a power can still change the cell
> branch: player-screen · scale: minor · parents: AR-33 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-40

- **Plan:** Show on each cell which other players could still change it, without showing what they will do.
- **Act:** Each cell carries one badge per power: the player's own effect, and a "?" for each other power that can still reach it (campaigns skip nature, pumps and purchases skip bought land), hatched where that power has a proposal.
- **Observe:** The board now shows which roles matter for each cell, which players previously had to work out from the rules.
- **Reflect:** Open; the hint is public and the same in both conditions, but it may make it easier to know whom to talk to.

![Badges under each cell: "?" per other power that can still reach it, hatched where a proposal lands (B4, C4, D4).](images/others-badges.png)

### AR-35 · Player identity · Players shown by their power's colour and icon
> branch: player-screen · scale: minor · parents: AR-34 · date: 2026-11-29 · evidence: playtest · status: kept

- **Plan:** Give each player one visual identity on the player screen instead of two competing ones.
- **Act:** Removed seat colours from the player screen, so every player, proposal and piece on the board is marked by its power's colour and icon (letters in the abstract skin), with the seat number in small text.
- **Observe:** The old screen showed a seat dot and a power swatch in different colours side by side, while one colour now links a player in Around the table to their pieces on the map and their uses in the results. In playtesting players knew each other by role and matched players to their pieces and uses by colour and icon.
- **Reflect:** Kept; players are known by their role first.

![Between rounds: each player, piece and use in the results carries its power's colour and icon.](images/role-colours-and-icons.png)

### AR-36 · Proposal adoption · One click to plan a proposal made for you
> branch: plan-this · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: feedback · status: kept

- **Plan:** Make it easy to act on a proposal someone made for your power.
- **Act:** Added a "Plan this" button next to each proposal made for you, which puts that use into the player's next empty use in one click.
- **Observe:** Acting on someone else's proposal now takes one click while planning by hand takes several, so the button may raise how often proposals are adopted; reviewed by the designer on 2026-12-15 and kept, with the proposal feed (AR-92) built round it; not piloted yet.
- **Reflect:** Kept; the analysis of how proposals turn into uses must allow for this lower cost, and the pilot should check whether the button biases adoption, removing it if so.

!["Proposed for you" under the player's uses, with the Plan this button.](images/plan-this-button.png)

### AR-37 · Sharing prompt · Separated players told to share what they know
> branch: share-prompt · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: desk analysis · status: open

- **Plan:** Make sure a separated player knows their knowledge layer is useful to someone else.
- **Act:** When a player's layer fits another role, the role card and the popup at the start of a setup say "tell them, and propose uses for them", which happens only in the separated condition.
- **Observe:** Only one condition gets an instruction to communicate, so the prompt alone may raise talk and proposals in the separated condition.
- **Reflect:** Pending; decide before the next pilot whether it stays, is worded neutrally, or gets an equal instruction in the aligned condition, since only the separated condition gets it and it could skew the sessions.

### AR-38 · Action input · Choose the move under the board, then click a cell
> branch: player-screen · scale: minor · parents: AR-35 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** Make it clear before the click what a use will do, and keep cards and popups off the board during play.
- **Act:** Replaced the cell card with a bar under the board where the player picks Plan or Propose for the [power] (D, P) and their power's options first; pointing at a cell then outlines every cell the use would reach in the power's colour (red, with the reason written under the board, where it cannot go), a click plans the use at once into the next empty slot, and a proposal waits under the board for Propose (Enter) or Cancel (Esc) because everyone sees it.
- **Observe:** The move is chosen before the click again, as before AR-32, so `tool_select` is again a mode switch (the plan or propose choice and the power's options under the board), `action_draft` opens and confirms in one click for a plan, and `region_inspect` is no longer sent because there is no card to open. In the design review choosing the move first and placing it with one click stayed, but the dotted outlines of its reach made the board a mess, so the reach is now shown by lifting tiles (AR-44), and the choice moved into the action pool left of the board (AR-41).
- **Reflect:** Kept; read `tool_select`, `action_draft` and `region_inspect` by date in the analysis (DATA-TYPES).

![Before: clicking a cell opens its card, with "Plan here" and "Propose for the Water board".](images/cell-card.png)

![After: the move is chosen under the board (Plan, Run a campaign, along a row, Irrigate); pointing at B2 outlines row 2 and the line under the board says what a click does.](images/choose-point-place.png)

### AR-39 · Round forecast · Your own effect on the board, and where the pointed cell is heading
> branch: player-screen · scale: minor · parents: AR-38 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-68

- **Plan:** Show what the player's own uses do to the board without a sum to read in a card.
- **Act:** Removed the sum; each cell a use reaches gets a badge with the player's own effect (−1, +1, +1? where a campaign may not be followed, ◆ for a purchase), outlined while the use is only under the pointer and filled once planned, with hollow droplets for the levels it adds or takes, and the line under the board says where the pointed cell is heading ("heading for 2 (weather −1, rule 0), before the others act").
- **Observe:** In the design review the hollow droplets for the player's own effect were confusing and went (AR-65), and a design run found that a tile mixed what the cell is now with what will happen to it and showed only the player's own share of the change, so the forecast became a next-round strip at the foot of every tile (AR-68).
- **Reflect:** Superseded by AR-68; the forecast is still worked out by the real round rules from the player's own uses and never recorded.

![Before: the card for B2 adds up 3 now − 1 weather − 1 for the drain being planned ± ? for the other three powers.](images/cell-card-forecast.png)

![After: the planned campaign along row 2 shows filled +1 badges, the one under the pointer (row 5) outlined ones, and the line under the board where E5 is heading.](images/own-effect-badges.png)

### AR-40 · Others' badges · No badges for the other powers
> branch: player-screen · scale: minor · parents: AR-39 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-69

- **Plan:** Show less on each cell, so that the player's own effect is the one badge to read.
- **Act:** Removed the "?" badge per other power from every cell; a cell carries only the player's own effect, and the other players' proposals show only as their dashed pieces on the board.
- **Observe:** In the design review a board with no mark for the others let players forget that the other players' uses also change a cell, so a grey ? came back in every next-round strip (AR-69), the same on every tile instead of one per power.
- **Reflect:** Superseded by AR-69; the board still does not say which power can reach a cell, so whom to talk to is left to the players in both conditions.

![Before: a "?" per other power that can still reach each cell, hatched where a proposal lands.](images/others-badges.png)

![After: one badge per cell, the player's own effect; the other players' proposals are dashed pieces (the well at B1, the purchase at A5 and A6).](images/board-own-effect-only.png)

### AR-41 · Play screen layout · Shared information on top, the action pool at the left, the hand at the bottom
> branch: player-screen · scale: minor · parents: AR-40 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-93

- **Plan:** In the design review the board and the areas round it were crowded, with different kinds of information mixed together. Group the information by kind and give each kind a fixed place at the table, so that a player can tell what something is from where it sits, without a title.
- **Act:** Split the play screen into three areas. Along the top, as the far side of the table, is what everyone shares: the round and its steps, the timer, system health, the other players, the round's results, messages and the key to the board. A rail left of the board is the action pool: plan or propose, the power's options, and the proposals lying on the table. Along the bottom is the player's own hand: their role, their knowledge and score, what a click does, their two uses and Lock in. The left column (health and players) and the right-hand mat are gone, and so is the legend under the board.
- **Observe:** The three places at the table stayed through the next review, which found that the areas round the board still took room from it, so they were cut down to icons whose cards pull up over the board (AR-42).
- **Reflect:** Kept; the information cards build on this layout (AR-42).

![Before: health and the players in a column at the left, the mat at the right, the hand and the legend under the board.](images/own-effect-badges.png)

![After: shared information along the top, the action pool in a rail left of the board, the player's hand along the bottom.](images/reach-lifts.png)

### AR-42 · Information cards · Only icons round the board; pointing pulls a card up over it
> branch: player-screen · scale: minor · parents: AR-41 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** Make the board bigger by keeping only icons round it, and show the details when the player asks for them, like picking up an information card at a real table.
- **Act:** Every area round the board shows only tabs: an icon, and a number where one helps (health 44.4 %, 3 proposals, the score). Pointing at a tab or focusing it slides its card out over the board, and the card goes back when the pointer leaves. A click pins it open until it is clicked again, closed with ✕ or put back with Esc. Three cards open by themselves until put back: the knowledge card at the start of a part, the results between rounds and a new message from the facilitator. The cards of the pool's choices wait 0.35 s and let the pointer pass through to the board. At 1600 × 900 a cell grows from about 87 to about 98 px.
- **Observe:** In playtesting players checked health and the others' state by pointing at the tabs, without being shown how.
- **Reflect:** Kept; opening a card is still not recorded, so the analysis cannot see who looked at what.

![The knowledge card pulled up by itself at the start of Setup 1, over the board's corner, with Got it.](images/knowledge-card-pulled-up.png)

![Pointing at the health tab drops its card over the board.](images/shared-health-card.png)

![Pointing at the Row tile in the action pool slides out what it does.](images/action-pool-card.png)

### AR-43 · Board look · Cells as tiles on an edge, water as droplet tokens
> branch: player-screen · scale: minor · parents: AR-42 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-53

- **Plan:** Make the board read as tiles with tokens on them, and take the empty outlines off every cell so that there is less to read.
- **Act:** Each cell is a tile with a 5-unit edge under it (its thickness). Its water shows only the droplets it has, one token per level, so the empty outlines of the levels it does not have are gone. Ghost droplets still show what the player's own uses add or take, and between rounds the droplets lost stay as faint ghosts. Nothing is dashed on a tile any more.
- **Observe:** In the design review the tiles on an edge stayed, but a tile's information came in five different forms, some of it outside the tile, so every tile got the same slots (AR-53); the droplets later went back into five fixed slots, with a faint dot for an empty one, to show the good levels (AR-70).
- **Reflect:** Superseded by AR-53; the tiles and their edge remain.

![Before: five droplet slots per cell, empty ones outlined.](images/own-effect-badges.png)

![After: tiles on an edge carry only the droplets they have.](images/reach-lifts.png)

### AR-44 · Reach display · The tiles a use reaches lift and the rest of the board dims
> branch: player-screen · scale: minor · parents: AR-43 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** In the design review the dotted outlines that showed a selection made the board a mess. Show what a use would reach without drawing any outline.
- **Act:** Pointing at the board lifts the tiles the use would reach by 5 units, on an edge in the power's colour, and dims the rest of the board (60 % of the paper colour over it). Where the use cannot go, the tiles stay down, washed red on a red edge, and the line in the hand says why. Pointing at a proposal in a card or at a use in the hand lifts its tiles on an ink edge. This replaces AR-38's tinted, ruled reach (dashed for a proposal, dotted red where blocked) and the dotted highlight.
- **Observe:** The later reviews kept the lift and built on it: the chips on a tile lift with it (AR-54), and proposals open from small rings into chips when their tile lifts (AR-71).
- **Reflect:** Kept; the lift is how the board shows a use's reach and the proposals on a tile.

![Before: the reach of a campaign along row 5, outlined in teal over every cell.](images/own-effect-badges.png)

![After: the tiles of row 5 lift on a teal edge and the rest of the board dims.](images/reach-lifts.png)

![After: a third use cannot go anywhere: column A stays down, washed red, and the hand says why.](images/reach-blocked.png)

### AR-45 · Pieces · Proposals see-through, nothing dashed, no rings round a well's cells
> branch: player-screen · scale: minor · parents: AR-44 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-54

- **Plan:** Take the dashed lines and rings off the board while still telling a proposal from a planned use.
- **Act:** A proposal is the same piece as a planned use but see-through (55 % opacity) and thinner, and it is no longer dashed: the pump, the fence round a parcel, the line along a campaign and the rule beside a province. Planned fences are solid. A well no longer draws a ring round the cells it pumps from, on any piece; the player's own pump shows its effect as badges, and pointing at a well's proposal lifts its cells (AR-44).
- **Observe:** In the design review a use's piece still sat on one tile, as a fence across two tiles or as a pill beside the province, and the cells beside a well carried nothing of it, so every use became a chip on each tile it reaches (AR-54); proposals stayed see-through, as outlined chips.
- **Reflect:** Superseded by AR-54; nothing on the board is dashed.

![Before: dashed pieces for the others' proposals (the well at B1, the purchase at A5 and A6).](images/board-own-effect-only.png)

![After: the others' proposals as see-through pieces (the well at F2, the purchase of C2 and C3, the rule beside North-west), listed on the proposals card.](images/proposals-see-through.png)

### AR-46 · Trust layer display · Blocks framed by a faint ruled line instead of a dashed one
> branch: player-screen · scale: minor · parents: AR-45 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-50

- **Plan:** The trust layer drew a dashed box round each 2 × 2 block, which added nine dotted boxes to the board for anyone who holds it. Keep the blocks readable with less on the board.
- **Act:** Each block is framed by a solid line in Kd's colour at 35 % opacity, with the level's tag (H, M, L) at full strength at its centre, as before. What the layer says is unchanged.
- **Observe:** The trust layer went with AR-48 before the frames could be tested, and the design review counted the level tags across the gaps between tiles among the information that sat outside the tiles (AR-53).
- **Reflect:** Superseded by AR-50; the crop-yield layer is drawn inside the tiles instead.

![Before: dashed teal boxes round every 2 × 2 block.](images/own-effect-badges.png)

![After: faint ruled blocks with their level at the centre.](images/proposals-see-through.png)

### AR-47 · Power set · Farm advisory advises a wet or dry crop for a block instead of a row or column campaign
> branch: crop-advice · scale: major · parents: AR-32 · date: 2026-12-02 · evidence: playtest · status: superseded by AR-82

- **Plan:** In a review of the four powers the campaign was clearly the hardest to play: two options before a click (row or column, and the advice), an outcome that depended on whether farmers followed, and a reach that crossed three trust blocks. Give the farm advisory a power with the same form as the others (one click and at most one option, no condition on the outcome), and expect its uses to be as easy to plan and to propose as a well or a parcel.
- **Act:** The advisory picks a 2 × 2 block and a Wet crop or a Dry crop. For that round the block's farms do well at 3–4 (wet, the same levels as nature) or at 1–2 (dry) instead of 2–3, and the water does not change; the crop comes off at the next resolution unless the block is advised again. Its two uses in a round must be for different blocks, and only farms take a crop (a farm bought in the same round has turned into nature first). Resolution step 4 is now the crops; lines are gone from the map; rule set `let-in` v2. Of AR-23's four kinds of reach and duration, "depends on people following" is gone: the crop lasts one round, like a well, and reaches a block (P2, P6).
- **Observe:** The crop use stayed through every later review, drawn as tokens and then as chips on its block's farms (AR-51, AR-54); playtesting found the good levels too narrow, so a wet crop now does well at 2–4 instead of 3–4, with a dry crop still at 1–2 (AR-66).
- **Reflect:** Kept, with AR-66's crop levels; whether a crop use weighs about as much as a well (V2) is still for agent runs.

![Before: a campaign along row 5 lifts the whole row, nature cells included, and its line runs between the tiles.](images/reach-lifts.png)

![After: a wet crop pointed at block E1:F2 lifts only the block's three farms; each badge says whether the farm will do well on it.](images/crop-reach.png)

### AR-48 · Knowledge form · Farm advisory's layer is crop yield per block instead of trust
> branch: crop-yield · scale: major · parents: AR-47 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Trust was the only layer that decided whether a use worked at all; the others only set what a use is worth to its owner. Make the Kd layer work like the others, so a separated advisory without it can still forecast its uses exactly, and the holder's advice is about where a crop pays, not about whether it works.
- **Act:** The layer is the crop yield of each 2 × 2 block, 1–3 (Low, Medium, High): what a farm there that does well is worth. It keeps the block resolution of AR-24's views. The boards draw it where trust was (three blocks of each level), so everything else on the boards stayed the same; the yield over the farms is 36 on board A and 34 on board B (V7). With no layer deciding what a use does, the forecast is the same for every player and the "+1?" of an uncertain campaign is gone (K5).
- **Observe:** Agent runs on 2026-12-06 under rule set let-in v6 on boards A and B (100 runs each of greedy, oracle and idle bots with varied weather, and 20 games of four Haiku players in five player types, each reviewed by a Sonnet judge): in the separated setup the LLM holders of crop yield turned it into advice as readily as the other layers ("intensive farming on E1:F2, its yield is 2 and all four cells are farms"), and about 80 % of all proposals were played as proposed; but the advisory's best block pays about 6–10 points a round against about 15 for a well on a well site, so yield is worth less than the well sites (V1).
- **Reflect:** Kept as the advisory's layer; the gap in value between the layers goes to the power and knowledge balance work (V1).

![After: the crop-yield squares (one per point) on the farms of each block, seen by the advisory.](images/crop-tokens.png)

### AR-49 · Private score measures · Farm advisory scores the yield of advised farms that do well
> branch: crop-yield · scale: minor · parents: AR-48 · date: 2026-12-02 · evidence: desk analysis · status: superseded by AR-84

- **Plan:** Keep the advisory's score in its own terms (AR-25) now that its power is a crop and its layer is yield.
- **Act:** Each round the advisory earns the block's yield for every farm it advised that ends the round doing well on its crop; the resolution records the farms, the ones that did well and the points of every crop use. For example, a dry crop on a yield-2 block and a wet crop on a yield-3 block, each with two farms doing well, earn 2 × 2 + 2 × 3 = 10 points.
- **Observe:** Not tested yet.
- **Reflect:** Superseded by AR-84 before it was tested: AR-82 removed the crops, and the advisory now scores the yield of the intensely farmed block's farms at a good level; the agent runs of 2026-12-06 and 2026-12-07 test that score (AR-66, AR-96, AR-104).

### AR-50 · Crop yield display · One small square per point, on the farms of each block
> branch: crop-yield · scale: minor · parents: AR-49 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** Show the new Kd layer inside the tiles, as the other layers are, with nothing drawn between the tiles.
- **Act:** The advisory sees one small square per point of yield in the knowledge corner of every farm of a block, in Kd's colour; nature cells show none, because a crop never acts on them. The trust frames and the tags at the blocks' centres, which sat across the gaps between tiles (AR-46), are gone with the trust layer.
- **Observe:** In the design review every icon on the map became a chip or a round badge, so the yield squares now sit inside a round badge ringed in Kd's colour (AR-61), and the knowledge moved to the top right of the tile (AR-68).
- **Reflect:** Kept; one square per point, inside the knowledge badge.

![Before: the trust layer, a faint frame round each block with its level on a tag across the gap.](images/proposals-see-through.png)

![After: crop yield as squares on the farms of each block.](images/crop-tokens.png)

### AR-51 · Pieces · A crop is a token on each farm of its block, and the farm shows its crop after the round
> branch: crop-advice · scale: minor · parents: AR-47 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-54

- **Plan:** Draw the new use on the tiles it acts on, like a well's pump, instead of a campaign's line in the gaps between the tiles and a token by the axis.
- **Act:** A crop use puts a token (▲ wet, ▼ dry) on each farm of its block, see-through when proposed, solid when planned, thick once locked in, with its slot number (AR-45). After the round every farm on a crop shows ▲ or ▼ at the foot of its land icon, in the advisory's colour, until the crop comes off.
- **Observe:** In the design review the token at the top of a tile sat over the weather icon, so the crop became a chip in the row of each farm it reaches (AR-54); the ▲ or ▼ a farm shows after the round stayed, as a round badge (AR-61).
- **Reflect:** Superseded by AR-54.

![After: planned crops: dry on A5:B6, wet on E1:F2, a token on every farm.](images/crop-tokens.png)

![After: between rounds the farms show the crop they were on (▲, ▼ under the land icon).](images/crop-on-tiles.png)

### AR-52 · Round forecast · A crop's badge says whether the farm does well on it
> branch: crop-advice · scale: minor · parents: AR-51 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** A crop changes no water, so AR-39's badges (+1, −1) would show nothing for it. Show what the crop does for each farm instead.
- **Act:** On each farm a crop reaches, the badge reads ▲✓ or ▼✓ when the farm ends the round doing well on the crop (from the weather, the standing rule and the player's own uses, before the others act) and ▲✗ or ▼✗ when it does not; the line in the hand adds "on a wet crop it does (not do) well". The "+1?" of a campaign that might not be followed is gone (AR-48).
- **Observe:** The ✓ or ✗ stayed when the forecast moved into the next-round strip, where a crop use shows ▲ or ▼ with whether the farm does well on it (AR-68).
- **Reflect:** Kept; it is how a crop's effect is forecast, since a crop changes no water.

### AR-53 · Board look · Every tile has the same slots and holds all it says
> branch: player-screen · scale: minor · parents: AR-46 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-68

- **Plan:** In the design review a tile's information came in five different forms, some of it outside the tile (trust tags between the tiles, rule banners, a fence across two tiles); give every tile the same fixed slots so that each square holds everything about its cell.
- **Act:** Every tile has the same slots: the land at the top left with its state after it (◆ bought, in the nature fund's colour, instead of a frame round the tile; ▲ or ▼ the advised crop), the weather at the top right, the water tokens in the middle, a row of chips for the uses that act on it below them (AR-54), the player's knowledge at the bottom left and the effect badge at the bottom right. Nothing is drawn between or round the tiles except the provinces' frames and names and the column letters and row numbers.
- **Observe:** The fixed slots stayed through the next reviews (AR-61, AR-63) until a design run on one tile found that it mixed what the cell is now with what will happen to it, so the tile was split into the cell now on top and the next round in a strip at its foot (AR-68).
- **Reflect:** Superseded by AR-68; each tile still holds everything about its cell.

![After: the water board's planned Drain of North-west (a chip on each of its tiles), its proposed Let in for South-east and the others' proposals (wells with arrows, a parcel, a crop), each on the tiles it acts on.](images/tile-chips-planned.png)

### AR-54 · Pieces · Every use is a chip on each tile it reaches
> branch: player-screen · scale: minor · parents: AR-53 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-71

- **Plan:** A use's piece sat on one tile at the top (over the weather icon), as a fence across two tiles or as a pill beside the province, and the cells beside a well carried nothing of the well that pumps them; show each use on every tile it acts on, in one form.
- **Act:** A use is a chip in the row of every tile it reaches: a rule on all nine cells of its province, a well on its cell (the pump icon) and on each cell beside it (an arrow pointing to the well), a parcel on both its cells (no fence), a crop on the farms of its block. A proposal is an outlined, see-through chip with its proposer (S3, you), a planned use a filled chip with its slot (1, 2), a locked-in use a filled chip with an ink ring. Chips lift with their tiles (AR-44) and overlap when more than four reach one tile. This replaces AR-45's pump, fence and pill and AR-51's token at the top of the tile.
- **Observe:** A design run found four overlapping chips on a busy tile, two of them only proposals, so on the play screen proposals became small rings (AR-71) and the player's own uses moved into the next-round strip (AR-68); the facilitator's maps keep every use as a chip.
- **Reflect:** Superseded by AR-71 on the play screen.

![After: after the round, locked-in uses are ringed chips: the drain on North-west, wells at B6 and D3 with arrows on their neighbours, the parcels A5 + B5 and E1 + E2 (◆ after the land), the crops on C1:D2 and C3:D4.](images/tile-chips-after-round.png)

### AR-55 · Standing rule display · A chip on each tile of the province instead of a banner
> branch: player-screen · scale: minor · parents: AR-54 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** The standing rule was a banner above or below the map, outside the tiles it acts on; show it on each tile of its province like every other use.
- **Act:** A province's standing rule is a tinted chip with no border (▼ Drain, ▲ Let in, in the water board's colour) first in the row of each of its tiles; Hold does nothing and has no chip. The banners are gone and only the provinces' names stay outside the tiles; the line in the hand names the pointed cell's province and its rule.
- **Observe:** The rule's chip stayed on every tile of its province and moved into the next-round strip, tinted while it stands and filled when it is the player's own (AR-68).
- **Reflect:** Kept; no banner names a province's rule.

### AR-56 · Cell state · Six water levels, 0 to 5
> branch: crop-advice · scale: minor · parents: AR-52 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review a dead cell was defined as one with no water left; give the scale a level below Parched for it.
- **Act:** The water level runs from 0 (Dried out) to 5 (Flooded); Parched is now 1, one level above empty. Every change is kept within 0–5, a well takes nothing from a cell at 0, a cell at 0 shows no droplet, and board files may use 0–5. The boards keep the same starting water, so a cell must fall one level further than before to die.
- **Observe:** The level below Parched stayed, and with it playtesting found the farms' good levels (2–3) too narrow, so farms now do well at 1–3 and nature at 3–5 (AR-66).
- **Reflect:** Kept; the scale runs 0 to 5, with the good levels widened to fit it.

### AR-57 · Cell death · A cell dies when it is at 0 once the round's uses have acted
> branch: crop-advice · scale: minor · parents: AR-56 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review a cell should die from what the players did, at the start of the next round, not from weather applied in the same resolution as their uses.
- **Act:** The resolution now runs parcels, rules, crops and wells, counts the round's private points, then kills every cell at 0, then applies the weather (AR-59). A cell the weather takes to 0 is still alive and has the next round to be saved. A dead cell is lost for good: its water still changes but it never counts as alive or doing well again, cannot be bought and takes no crop. Rule set let-in version 3; the boards are unchanged (the generator keeps their old starting condition, and board B's search starts where version 2 found it).
- **Observe:** Playtesting showed that only nature could be lost, so farms now die the same way (AR-58), and the next-round strip warns before a cell dies: orange when it reaches 0 next round, solid red when it dies this round (AR-68).
- **Reflect:** Kept; a cell at 0 once the uses have acted is lost for good, farm or nature.

![After: round 2: the cells that died in round 1 (E2, C4, B5) fade under red hatching; the rain and sun badges are the forecast for the start of round 3.](images/board-dead-cells.png)

### AR-58 · Farm death · Farms die too
> branch: crop-advice · scale: minor · parents: AR-57 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Playtesting showed that only nature could be lost, so farms carried no risk of their own; let every map area die.
- **Act:** A farm at 0 once the uses have acted dies like nature (AR-57). The farms bar counts it as not doing well from then on, the farm advisory cannot advise a crop on it and the nature fund cannot buy it.
- **Observe:** Agent runs on 2026-12-06 under rule set let-in v6 on boards A and B (100 runs each of greedy, oracle and idle bots with varied weather, and 20 games of four Haiku players in five player types, each reviewed by a Sonnet judge): greedy runs end with about 17 dead cells and farms or groundwater as the lowest bar, never nature; in the LLM games the water company passed whole rounds because "every well site now kills a farm at 1", and the farm advisory passed rather than farm a block to death.
- **Reflect:** Kept: farm deaths make wells and intensive farming a threat players weigh and talk about; but they push the farm advisory towards passing for 0 points, which the power balance work has to address.

### AR-59 · Weather · The forecast acts at the start of the next round, and the last round has none
> branch: crop-advice · scale: minor · parents: AR-58 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-85

- **Plan:** In the design review the weather should act before any player goes, so that what players see during a round is a forecast for the start of the next one.
- **Act:** Each round's weather draw (AR-31) is shown while the players plan and acts last in the resolution, after the uses and the deaths, so it opens the next round. The last round of a setup has no forecast and no weather after it, so the one-round practice has none. The hand's line for the pointed cell reads "after the uses N …, then the weather ±1: M next round", and the effect badges compare the levels once the uses have acted.
- **Observe:** The forecast stayed a round ahead: it became a round badge at the top right of the tile (AR-61) and then the last term before the result in the next-round strip (AR-68).
- **Reflect:** Kept; whether a setup's last round without weather is too easy to finish is still to be checked.

### AR-60 · Dead cell display · Faded under red hatching instead of a ✕
> branch: crop-advice · scale: minor · parents: AR-59 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the red ✕ across lost nature stood out more than anything else on the board.
- **Act:** A dead cell, farm or nature, fades with everything on it under a hatching of thin red strokes; the ✕ is gone. The key shows a hatched swatch.
- **Observe:** In playtesting players noticed when a cell died and could still read the chips on a dead tile.
- **Reflect:** Kept; a dead cell fades under red hatching.

### AR-61 · Tile icons · Round badges for what the map says, rounded-square chips for what players do
> branch: player-screen · scale: minor · parents: AR-55 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** In the design review every icon on the map should be either a rounded-square chip or a round badge, like the chips of AR-54.
- **Act:** The cell's state (◆ bought, ▲ or ▼ its crop) is a round badge filled in its power's colour at the top left; the weather forecast is a round badge at the top right, dark blue with a white rain icon or yellow with an ink sun; the player's knowledge is a round badge ringed in the layer's colour at the bottom left (a ground letter, a well site's dot, habitat dots, yield squares). Uses, standing rules and the effect badge stay rounded-square chips.
- **Observe:** The badges and chips stayed, with the knowledge badge moved to the top right (AR-68), but proposals are now small rings until their tile lifts (AR-71), so one round mark again stands for something a player did.
- **Reflect:** Kept; check that the proposal rings are not read as something the map says.

### AR-62 · Land display · Land told by a stronger tint, no icon
> branch: player-screen · scale: minor · parents: AR-61 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the land icons could go if the farm and nature colours were stronger.
- **Act:** The farm and tree icons (and the abstract skin's F and N) are gone. Farms are a stronger wheat and nature a stronger green, also apart in lightness for colour-blind players; the hand names the pointed cell's land. Land is now the one thing on a tile shown by colour alone.
- **Observe:** In playtesting players told farms from nature at a glance by the tint alone.
- **Reflect:** Kept; confirm it with a colour-blind player if none has played yet.

### AR-63 · Board look · Rounded tiles with a firmer outline
> branch: player-screen · scale: minor · parents: AR-62 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the tiles should have rounded corners and a more prominent outline, to match the chips inside them.
- **Act:** Tiles have rounded corners and a darker outline about as thick as a chip's; the province panels, the selection and the seat pointers are rounded to match.
- **Observe:** In playtesting the rounded tiles and their chips read as one set of pieces.
- **Reflect:** Kept; tiles and chips share one shape.

### AR-64 · Province spacing · Provinces only a little further apart than cells
> branch: player-screen · scale: minor · parents: AR-63 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the wide valleys between the provinces split the board.
- **Act:** Provinces are 18 units apart instead of 42 (tiles inside a province 8), each on a rounded panel with its name above or below it.
- **Observe:** In playtesting players still saw the four provinces that the water board's rules act on.
- **Reflect:** Kept; provinces sit 18 units apart.

### AR-65 · Water display · One droplet per level and nothing else
> branch: player-screen · scale: minor · parents: AR-64 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-70

- **Plan:** In the design review the ring round a droplet, a ring with no droplet in it and the white droplets were confusing; show the water alone.
- **Act:** A tile's middle shows one droplet per level it has and nothing else. The ground type's ideal level moves from a ring on the droplets into the water board's knowledge badge (P4: peat, ideal 4). The ghost droplets for what the player's own uses would add or take, and the faint ones lost last round, are gone; the effect badge at the bottom right says it. Between rounds the droplets gained still fall in.
- **Observe:** With only the droplets, the design run found that whether a cell counts as doing well could only be worked out from the rules, so the droplets went back into five fixed slots, with a faint dot for an empty one, on a band at the land's good levels (AR-70).
- **Reflect:** Superseded by AR-70; the ideal level stays in the water board's badge and the ghost droplets stay gone.

![After: round 1 with the water board's two rules planned: droplets for the water only, ground badges with their ideal level (P4, C3, S2), the cells' state and the weather forecast in round badges, tiles in their land's tint.](images/board-round-badges.png)

### Merge · player-screen · The table layout, the action pool, the lifting tiles and the tile badges and chips join the design
> date: 2026-12-02

### AR-66 · Good levels · Farms do well at 1–3 and nature at 3–5
> branch: crop-advice · scale: minor · parents: AR-60 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Playtesting showed the good levels were too narrow to keep cells in; widen them: farms good at 1, 2 or 3, nature at 3, 4 or 5.
- **Act:** Farms now do well at 1–3 instead of 2–3, nature at 3–5 instead of 3–4; only 3 still suits both. A wet crop does well at 2–4 and a dry crop at 1–2 (a crop's band never reaches 0, where a cell dies). Rule set let-in version 4.
- **Observe:** Agent runs on 2026-12-06 under rule set let-in v6 on boards A and B (100 runs each of greedy, oracle and idle bots with varied weather, and 20 games of four Haiku players in five player types, each reviewed by a Sonnet judge): farms are still the lowest bar at the end of most greedy runs, so the wider band did not make farms easy; the advisory averaged 19–37 points a setup against 49–74 for the water company in the LLM games; the fund and the advisory cancelled each other on shared blocks and the fund used protection to veto farm plans, so the land still pulls two ways.
- **Reflect:** Kept: the bands leave farms hard to keep; the advisory's low points are a scoring problem, not a band problem.

### AR-67 · Collapse line level · The collapse line at 30 % instead of 50 %
> branch: crop-advice · scale: minor · parents: AR-66 · date: 2026-12-02 · evidence: agent run · status: superseded by AR-120

- **Plan:** Playtesting showed the 50 % line was too hard to stay above; set the failure line at 30 %.
- **Act:** Everyone loses a setup that ends with health below 30 % instead of 50 % (AR-13). The boards are kept as they were. Worked out on the boards under the new numbers, board A starts at 58.3 % and board B at 57.8 %, and three rounds of nobody acting end at 50.0 % and 44.4 %, all above the line, so AR-29's "doing nothing loses" no longer holds; the briefing no longer says it.
- **Observe:** Agent runs on 2026-12-06 under rule set let-in v6 on boards A and B (100 runs each of greedy, oracle and idle bots with varied weather, and 20 games of four Haiku players in five player types, each reviewed by a Sonnet judge): from 58.3 % and 57.8 %, nobody acting falls below 30 % after round 2 and ends at 0 % (collapse in every run); greedy players collapse in 69 % (board A) and 49 % (board B) of runs, ending at 25.6 % and 30.7 % on average; the cooperative oracle ends at 72.7 % and 74.0 % and never collapses; LLM tables collapsed in 3 of 4 competitive Setup 1 games, 1 of 4 newcomer Setup 1 games and none of the other 32 setups.
- **Reflect:** Kept: the 30 % line separates passive and selfish play from cooperative play, and with untended land drying (AR-86) starting above the line is intended, so the boards are not rebuilt to start below it (AR-29 stays dropped).

### AR-68 · Board look · Now over next: the cell now on top, the next round in a strip at its foot
> branch: now-next · scale: major · parents: AR-65 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** A design run on one tile found that it mixed what the cell is now with what will happen to it, and showed only the player's own share of the change; the user chose its option A.
- **Act:** On the play screen a tile's top is the cell now: state badges at the top left, the player's knowledge at the top right, the droplets in the middle. A strip at its foot, on paper, is the next round: the province's rule (tinted standing, filled if it is the player's own), the player's own uses with what they do, the others (AR-69), the weather forecast, then → and where the cell ends up, orange if it is at 0 next round, solid red if it dies this round. Between rounds the strip shows the last round's change (4→3). The facilitator's maps keep every use as a chip.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players read the result first and use the strip to plan, and whether the strip on almost every tile is too much to take in.

![After: round 2 for the water board, with Drain on North-west and Let in on South-east planned: each tile's strip shows the rule, the ?, the weather and the result; red where a cell dies, orange where it reaches 0 next round.](images/tile-now-next.png)

![After: between rounds the strips show what the last round did (the weather and 4→3); unchanged tiles have none.](images/tile-last-round.png)

### AR-69 · Others' badges · A grey ? in every strip for the other players
> branch: now-next · scale: minor · parents: AR-68 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** In the design review the player should be reminded that the other players' uses also change a cell, before the weather acts.
- **Act:** Every next-round strip has a grey ? chip before the weather: what the other players do, unknown until the round resolves and left out of the result. This brings back a mark for the others that AR-40 took away, now the same on every tile instead of one per power.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether the ? makes players ask the others what they plan, and whether they read the result as certain anyway.

### AR-70 · Good level display · A pale band behind the droplets at the land's good levels
> branch: now-next · scale: minor · parents: AR-69 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** The design run found that whether a cell counts as doing well could only be worked out from the rules.
- **Act:** The droplets sit in five fixed slots, with a faint dot where a cell has none, on a pale band at the land's good levels (a farm on a crop: the crop's). The key explains the band.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players see at a glance which cells are in their good band, and whether the empty-slot dots bring back the clutter AR-65 removed.

### AR-71 · Pieces · Proposals as small rings until a tile lifts
> branch: now-next · scale: minor · parents: AR-70 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** The design run found four overlapping chips on a busy tile, two of them only proposals.
- **Act:** On the play screen proposals are small rings in their power's colour at the top of a tile; when the tile lifts (pointed at, or in a use's reach) they open into outlined chips with their proposer above the strip. Nothing is decided yet, so they never join the strip.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players still notice proposals made for them, and find what is proposed where.

### AR-72 · Score explanation · Every player is told how each power scores
> branch: share-prompt · scale: minor · parents: AR-37 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** A desk analysis of what each seat must know per turn found that neither the briefing nor the role cards say how any power scores, so a separated player may not know what their own points depend on until the holder of their layer explains it; state each power's points in one line, the same in both conditions.
- **Act:** Built as a tiny worked example rather than a line of text: the role card and each seat in the other players' card show the score icon, what counts on a tile (a tile at its ideal ✓, a drop delivered, a bought ◆ with a habitat ●, an advised ▲ doing well ✓ with a yield ■) and → +1, with the sentence only in the tip; the same in both conditions, no layer's values.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether separated players ask for the right knowledge sooner and judge proposals made for them better, without the line acting as a prompt to share that only matters in one condition (compare AR-37).

### AR-73 · Round summary · Advisers see what the uses of the power they serve earned
> branch: plan-this · scale: minor · parents: AR-36 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** The same analysis found that a separated adviser can never check their advice: the summary hides what another seat's use did (K7) and scores show only at the end of a setup, while an aligned holder sees the result of every use their layer serves; give both the same feedback.
- **Act:** Built: the round summary now carries the effect of every use of the power the seat's layer fits (aligned: its own, as before; separated: the seat it advises, e.g. "delivered 12 (well site)"), and the results card picks those uses out with the power's colour, a larger badge and the knowledge mark; each role's effect text was checked to reveal no layer but the one the seat holds (K7), and no seat total is shown.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether separated advisers correct their advice across rounds (fidelity and timeliness of proposals) and whether it adds talk about past results rather than replacing it.

### AR-74 · Health forecast · The bars with your own plan
> branch: now-next · scale: minor · parents: AR-71 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Every seat's stake in system health depends on the weakest bar, and players now work out their own effect on it in their heads; show the bars as they would be with the player's own planned uses, as the tiles already do per cell (AR-68).
- **Act:** Built: each bar draws the dots it would gain or lose after the round with the player's own plan (and the use under the pointer, as a live preview), with a ▲/▼ cue on the bars, the health figure and the health tab, measured after the weather like the tiles' next level; own uses only, never recorded, the same in both conditions.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether players avoid moves that pull the weakest bar down, and whether health then rises in both conditions so much that the difference between conditions shrinks.

### AR-75 · Proposal forecast · A proposal shows what it does and what it is worth to the proposer's layer
> branch: plan-this · scale: minor · parents: AR-73 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** To advise another power a separated player must model that power's rules and what its points depend on; let the proposal itself show its effect and the value the proposer's layer gives it, so advice takes reading a number rather than learning a second power.
- **Act:** Built: proposals already had the planned uses' tile badges; a value chip (score icon and +6) now shows the points the use adds to the power the player's layer fits, worked out on the player's own screen from their layer and never sent; generalised to any use whose power the player's layer fits, so in the aligned condition the player's own planned uses show it too, in the separated condition only their proposals.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether proposal fidelity rises and whether, with Plan this (AR-36), advice shrinks to propose-and-click with little talk.

### AR-76 · Layer holders · Players are told who holds the layer their power needs
> branch: who-knows · scale: major · parents: AR-65 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With other seats' layers hidden (showOtherLabelsToPlayers off), a separated player must first find out who holds the knowledge they need, an extra search at the start of every separated setup; decide whether that search is part of what is measured or only load.
- **Act:** Built behind a new setting, showLayerHolder (on by default): the role card shows the knowledge icon with the holding seat's role badge, and that seat carries the knowledge mark among the other players; aligned it is the player themselves; no layer's contents are shown.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; players are told who holds the knowledge their power needs (showLayerHolder on), so finding the holder is not part of what is measured.

### AR-77 · Private score measures · Each power scores on its own uses only
> branch: crop-yield · scale: minor · parents: AR-50 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-84

- **Plan:** Private points now depend on other seats' uses in the same round (the advisory's on three seats, the water board's and the company's on two), so every player must guess hidden plans and every adviser must model them too; count each seat's points on the start-of-round map with the standing rules and its own uses only, which is exactly its forecast.
- **Act:** Built in rule set version 5: each power's points for the round come from a second pass of the resolution with only its own uses (the start-of-round map, the standing rules, the weather), while every use still changes the real map, the bars and the health; a power with no uses is paid on the map with no uses; the results card's points carry the tip "you are paid for what your own uses did". It ends the shared attribution AR-25 accepted as a limitation and would supersede AR-25 if kept.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test with agent runs whether the powers stay balanced (V1, V2) and whether players still negotiate when only health ties their uses together.

### Merge · crop-yield · Crop yield per block, its squares on the farms and the advisory's score join the design
> date: 2026-12-15

### AR-78 · Knowledge form · Ground types and habitat value per 2 × 2 block
> branch: block-layers · scale: major · parents: AR-65 · date: 2026-12-06 · evidence: feedback · status: discarded

- **Plan:** Ground types and habitat value hold 36 facts each while well sites hold 4 and crop yield 9 (AR-48), which is hard to say aloud and makes coverage hard to count; give ground and habitat the block resolution crop yield already has.
- **Act:** Not built yet; one ground type and one habitat value per 2 × 2 block (9 each), so the four layers hold 9, 4, 9 and 9 facts; blocks in columns C–D and rows 3–4 still cross province borders, keeping the water board's trade-off inside a province (AR-28). The boards would be generated again.
- **Observe:** Not built; reviewed by the designer on 2026-12-15: since this step the per-cell layers have been tuned and built on, the habitat values placed so the layer pays to be told (AR-103, AR-128) and weighting the Nature bar (AR-133), and the ground types setting each cell's ideal for the water board's score (AR-106, AR-136).
- **Reflect:** Discarded: blocks would undo that tuning and mean new boards; if separated players in the pilot cannot pass the per-cell layers aloud, return to it.

### AR-79 · Uses per round · One use per player per round
> branch: crop-advice · scale: minor · parents: AR-67 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Two uses per round double the options to weigh, the advice to give and the effects to forecast; try one, which is already a setting (quota.decide) and needs no code.
- **Act:** Built as the default with the one-round powers (AR-82): quota.decide is 1 for every seat, and the hand shows a single use slot. It would supersede AR-10 if kept.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, pilot whether health still moves enough over three rounds on boards tuned for two uses, and whether half the proposals and decisions per setup leave the mediator measures too thin.

### AR-80 · Well sharing · A company's two wells may not reach the same cell
> branch: crop-advice · scale: minor · parents: AR-79 · date: 2026-12-06 · evidence: feedback · status: discarded

- **Plan:** When a cell cannot give every well a level it shares what it has, in fractions, which players and advisers have to work out; this only happens when the company's own two wells overlap, so forbid that.
- **Act:** Not built yet; the use check would refuse a second well whose reach shares a cell with the first, and fractional sharing would go. Spill-over to the side neighbours stays, since most of the advisory's dependence on wells comes from it and AR-77 would already remove that from scoring.
- **Observe:** Not built; reviewed by the designer on 2026-12-15: with one use per player per round (AR-79) and every power acting only in its own round (AR-82), a company has one well at a time, so its own wells never overlap.
- **Reflect:** Discarded as moot; reopen if players get two uses a round again.

### Merge · crop-advice · Crop advice, six water levels, dying cells and farms, the good levels and one use a round join the design
> date: 2026-12-15

### AR-81 · Others' badges · The other players' planned uses shown in place of the ?
> branch: others-plans · scale: major · parents: AR-69 · date: 2026-12-06 · evidence: desk analysis · status: open

- **Plan:** An alternative to AR-69: other seats' plans are the one quantity no player can see or forecast, so show them instead of a ? the same on every tile.
- **Act:** Not built yet; each next-round strip would show the other seats' planned (or at least locked-in) uses as chips, the same in both conditions.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether play turns sequential (late lockers reacting) and shifts who enacts decisions, and whether separated advisers then see whether their advice was taken; with AR-77 kept, plans only matter for health and AR-74 may be enough.

### AR-82 · Power set · Every power acts only in the round it is used
> branch: one-round · scale: major · parents: AR-79 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Standing rules and permanent purchases keep acting in later rounds, so players must track what was set rounds ago and the fund earns without acting; make every use act in its own round only, with the levels it leaves as the only carry-over.
- **Act:** Built in rule set version 6. Water board: Drain −1 or Wet +1 on all 9 cells of one province, or Shelter a province from this round's weather (only in a weather round); no standing rules, no Hold and no starting rules. Nature fund: protects a 2 × 2 block, +1 on its cells and no player's use may lower them this round; nothing is bought and farms stay farms. Farm advisory: farms a 2 × 2 block intensely, −1 and no player's use may raise them; crops are gone and farms do well at 1–3. Water company unchanged, but a protected cell gives no water. The fund and the advisory on one block cancel each other out. Resolution: blocks, provinces, wells, drying, points and deaths, weather.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test with agent runs and a pilot whether the four powers stay balanced (V1, V2) and whether the block clashes between the fund and the advisory, and the Shelter dilemma, make players talk; would supersede AR-27, AR-28's starting rules and AR-47 if kept.

### AR-84 · Private score measures · Each power scores only on what its use reached this round
> branch: one-round · scale: minor · parents: AR-82 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With one-round powers, passive income (the board's whole map at its ideal, the fund's bought cells every round) no longer fits; pay each power only for the cells its own use reached this round, still from a pass with only its own uses (AR-77).
- **Act:** Built: water board, the cells of the province it acted on (Drain, Wet or Shelter) alive at their ground's ideal; company, water delivered; fund, the habitat value of the protected block's live nature at 3–5; advisory, the block's yield for each live farm at 1–3; no use scores 0. Points are counted before the weather, so Shelter pays only for cells already at their ideal.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, check with agent runs that the four powers earn about the same per use (V1) and whether Shelter is chosen at all when it pays little.

### AR-85 · Weather · Only at the start of setup rounds 3 and 5
> branch: one-round · scale: minor · parents: AR-84 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-98

- **Plan:** Weather every round is noise the water board cannot plan for; make it two known events per setup, so the forecast and Shelter have a moment that matters.
- **Act:** Built: the weather is drawn and forecast in setup rounds 2 and 4 and acts once those rounds' uses have, so it hits at the start of rounds 3 and 5; practice rounds and every other round have none (a third of the cells wetter, a third drier, as before).
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether two weather hits are enough to matter for health and whether players anticipate them.

### AR-86 · Inaction pressure · A province no use reaches dries out by 1
> branch: one-round · scale: minor · parents: AR-85 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-99

- **Plan:** Without standing drains and starting rules nothing pushes health down, so doing nothing would be safe; add one simple rule that punishes inaction and is beaten by spreading the uses out, which takes agreement.
- **Act:** Built: after the uses, every province no use reached loses 1 on all its cells, before the deaths and the weather; a use that changes nothing (Shelter, a cancelled block) still tends its province, and a block or well reaching two provinces tends both. The forecast shows a province the player's own use doesn't reach as drying unless someone acts there.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, agent runs must show that everyone passing collapses and spreading out stays safe; check whether a centre block (C3:D4, reaching all four provinces) makes tending too easy.

### AR-87 · Session layout · A practice before each setup, and six rounds per setup
> branch: one-round · scale: minor · parents: AR-86 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** One use per round halves the actions per setup; give each condition six rounds and its own practice round in that condition, so players meet the separated pairing before it counts.
- **Act:** Built: 14 rounds, a one-round practice (in the condition and labels of the setup it precedes, on the practice board, no collapse check) before each six-round setup; the setup order stays counterbalanced; both practices show as Practice.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, pilot whether the session length is acceptable and whether the second practice gives away that the setups differ (C3).

### AR-88 · Round time limit · 120 seconds instead of 240
> branch: one-round · scale: minor · parents: AR-87 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With one use per round there is half as much to plan and agree, and 14 rounds at 240 s would be up to 56 minutes of play.
- **Act:** Built: the default time limit is 120 s, which caps play at 28 minutes.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, pilot whether 120 s leaves time to talk in the separated setup.

### AR-83 · Weather forecast holder · Only the holder of ground types sees the weather forecast
> branch: forecast-holder · scale: major · parents: AR-88 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With Shelter, the forecast becomes knowledge that serves the water board's lever; if the board saw it in both conditions it would act on aligned knowledge in the separated one, so let the forecast travel with the ground-types layer (Ka).
- **Act:** Built: a player's view carries the round's forecast only for the seat holding Ka (aligned the water board, separated the seat that must warn it); everyone sees which rounds have weather (a cloud on the round counter, with ? for non-holders), and what the weather did is public in the round summary afterwards. The facilitator sees everything.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, test whether separated holders warn the board in time to shelter (timeliness of proposals) and whether the extra item tips the knowledge balance towards Ka (V1).

### AR-89 · Round sequence · Separated rounds open with a proposal part before the action part
> branch: propose-first · scale: major · parents: AR-88 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Proposals could come at any time or not at all, so advice often arrived after the served player had planned, or never; give every round where knowledge and power are separated a proposal part first, so everyone advises before anyone acts.
- **Act:** Built: a round where any seat's knowledge fits another power opens in Part A, propose; when every active seat has a live proposal it moves on by itself to Part B, act (plan and lock in as before), and proposals close. Aligned rounds (and the aligned practice) open in Part B. One clock of 120 s covers both parts; if it runs out in Part A, nobody acts. The facilitator can move a stalled round to Part B; the switch, its reason and the time Part A took are recorded.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, pilot whether Part A finishes well within the clock, whether the forced proposals carry the knowledge (fidelity) or become token moves, and whether the extra step in separated rounds alone changes how long players talk.

### AR-90 · Proposal quota · One proposal per seat per round, replaceable, no pass
> branch: propose-first · scale: minor · parents: AR-89 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With a proposal part, each seat must give exactly one proposal; a second only replaces the first, so the part ends when everyone has said one thing.
- **Act:** Built: one live proposal per seat per round (a new one revokes the earlier one, recorded as replaced); no pass button, a seat passes only by letting the clock run out; the proposal-quota setting is gone. The proposal count is now constant, so it stops being a measure; coverage, fidelity, timeliness and deference remain.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, check that replacing is used to correct advice and not to stall the switch.

### AR-91 · Pieces · Solid for what will act, hollow speech bubbles for suggestions
> branch: now-next · scale: minor · parents: AR-74 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Planned uses and proposals looked alike on the board; tell "this will happen" from "this is a suggestion" at a glance, without dashes (AR-45).
- **Act:** Built: in Part B the tiles a use reaches lift on a solid edge and a planned use is a filled chip with the power's icon; in Part A they lift on a hollow edge with a small speech bubble, and a proposal is a speech bubble with the proposer's badge, the one for the viewer on a tint of their colour with a bright edge; others' proposals stay small rings until pointed at. The part decides the tool, so the Plan/Propose switch and its keys are gone.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, check in a pilot whether players can tell their own action, their proposal and a proposal for them apart without reading.

### AR-92 · Proposal display · A feed beside the board, the one for you pinned and highlighted
> branch: plan-this · scale: minor · parents: AR-75 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-112

- **Plan:** Proposals sat in a small card in the action pool that players had to open; a proposal made for someone should reach them without looking for it.
- **Act:** Built: an always-open column on the right of the board lists the round's proposals (proposer → power, the use's mark and where it acts, the proposer's own value chip); the one for the viewer is pinned at the top in their colour with Plan this in Part B, and comes in once with a stronger tint; in Part A its head shows who has proposed so far. Pointing at an entry lifts its tiles.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, check whether Plan this is used more often and sooner than with the card, and whether the feed draws attention away from the board.

### Merge · plan-this · Plan this, the round summary for advisers, the proposal forecast and the proposal feed join the design
> date: 2026-12-15

### AR-93 · Play screen layout · Fixed-size hand, pool and feed so the board never rescales
> branch: now-next · scale: minor · parents: AR-91 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-111

- **Plan:** The board took the space the hand and pool left, and both changed size with their text, so the whole map moved while a player pointed and clicked (measured: the hint grew from 39 to 64 px at 1366 × 680).
- **Act:** Built: the pool and the feed are fixed-width columns and the hand has a fixed height, with the hint and the cell readout cut to one line (the full text in the tip); measured, the map keeps its size through pointing, planning and proposing at 1920 × 945 and 1366 × 680.
- **Observe:** Reviewed by the designer on 2026-12-06 and kept; not yet piloted, and no agent runs yet.
- **Reflect:** Kept; next, confirm on the session laptops that nothing moves and that no text players need is cut short.

### Merge · forecast-holder · The weather forecast with the ground types joins the design
> date: 2026-12-06

### Merge · propose-first · Propose, then act, joins the design
> date: 2026-12-06

### Merge · who-knows · Players told who holds their knowledge joins the design
> date: 2026-12-06

### AR-94 · Well yield · A well site delivers 2 per level pumped instead of 3
> branch: one-round · scale: minor · parents: AR-88 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** In the agent runs of 2026-12-06 the water company's wells on well sites scored 9–15 a round, 36–45 % of every greedy table's points, and topped nearly every LLM Setup 1 (V1); halve the site's bonus so the well-site layer still doubles a well's value but no longer dwarfs the other powers.
- **Act:** Built (rule set let-in v7): water delivered = levels pumped × 2 on a well site (was × 3), × 1 elsewhere; the briefing, the role card and the well's preview say × 2.
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): the company's greedy points per setup fell from 77 to 51 (share 36–45 % → 25–29 %); the well-site layer is still the most valuable one, 1.52× what a company guessing its sites earns.
- **Reflect:** Kept; the company sits within ±25 % of the mean power (target a, PASS) and its knowledge still pays most; the LLM batch should check that it no longer tops every Setup 1.

### AR-95 · Water board score · 2 for each cell at its ground's ideal, 1 for each moved closer
> branch: one-round · scale: minor · parents: AR-94 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-106

- **Plan:** The water board earned 1–6 a round and came last in every agent game (V1); pay it also for moving cells the right way, which it can only judge from the ground types, so its knowledge is worth more.
- **Act:** Built (v7): for each live cell of the province its use acted on, 2 points when it ends at its ground's ideal, 1 point when the use left it closer to the ideal than at the start of the round, else 0 (was 1 per cell at the ideal); still counted with only its own uses acting (AR-77).
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): the board's greedy points per setup rose from 25 to 52 (share 13 % → 26–29 %), now level with the company; knowing the ground types is worth 1.25×; greedy boards use Drain and Wet about equally and the oracle board mostly Wets.
- **Reflect:** Kept; the board is no longer last (target a, PASS); watch that it does not become the top scorer on board B (+18 %).

### AR-96 · Intensive farming · The −1 spares farms already at 1
> branch: one-round · scale: minor · parents: AR-95 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** The farm advisory passed rather than farm blocks whose farms sat at 1, since the −1 killed them and scored 0 (agent runs, 2026-12-06, the oracle passing Pd in about half the rounds); let the use spare those farms so it is never self-destructive, while still lowering nature, so the clash with the nature fund stays.
- **Act:** Built (v7): intensive farming lowers each cell of its block by 1 except farms already at the lowest good farm level (1); nature cells are lowered as before, and no use may raise any of the four cells that round.
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): the advisory's greedy points per setup rose from 31 to 37 and the oracle advisory passes 16 % of rounds on board A (was about half); it is still the lowest power, −21 % of the mean, inside the ±25 % target.
- **Reflect:** Kept; the use is no longer self-destructive; the advisory stays the weakest power, the first candidate if balance needs another step.

### AR-97 · Repeat rule · No power may use the same target two rounds running
> branch: repeat-rule · scale: major · parents: AR-96 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** The nature fund protected E3:F4 in every greedy round (a fixed answer worth 9–10), wells repeated on one site, and LLM rounds 4–6 repeated the same uses once each layer had been told once; forbid a power the target it used last round, so the best use must be worked out, and the knowledge told, every round.
- **Act:** Built (v7): a use or proposal naming the province, cell or block its power used in the previous round of the same setup is refused ("Your power acted on X last round"); the server's checks, the lock-in, the player's tool (a toast on click) and the agents all apply it, and the briefing states it.
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): no greedy use is chosen in more than 50 % of rounds (target b, PASS), but only just: the fund's protect E3:F4 fell from 100 % to 48–50 % and the company's best well site to 45 %, so a greedy power now alternates between two fixed answers instead of repeating one. The 120 Haiku games on v15 (medium effort, 2026-12-11; read again on 2026-12-15 from the recorded talk and moves): in the separated setups the holder's messages mention its layer in 96 % of round 1s, 68 % of round 3s and 55–57 % of rounds 5 and 6 (rounds 4–6 24 points below rounds 1–3, SE 1.6, 120 setups), a fall like the aligned players' talk of their own layer (84 % to 52 %), while the served player plays the holder's proposal as often late as early (61–63 % in rounds 1–4, 67–68 % in rounds 5 and 6); no power used a target two rounds running, one went back to its target of two rounds before in 21–41 % of rounds (the water board 41 %, near the 33 % of chance with four provinces), and 38 of 850 seat-setups (4.5 %) cycled A-B-A-B over all six rounds.
- **Reflect:** Kept: language-model players keep telling their layers and acting on proposals through rounds 4–6, and the two-round cycle of the greedy bots does not show in their play, so no longer gap is needed; the counts match layer words in the talk, not each fact's novelty or accuracy, and there is no v15 batch without the rule to set against.

### Merge · repeat-rule · The repeat rule joins the one-round game
> date: 2026-12-15

### AR-98 · Weather · Forecast in setup rounds 2–5, hitting rounds 3–6
> branch: one-round · scale: minor · parents: AR-96 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** In the LLM games the forecast was almost never passed on and two ±1 hits barely moved health (AR-85); make weather a regular event, so the forecast is worth telling more often.
- **Act:** Built (v7): the weather is drawn and forecast in setup rounds 2, 3, 4 and 5 and acts once those rounds' uses have, so it hits at the start of rounds 3–6 (a third of the cells wetter, a third drier, as before); Shelter is possible in those rounds only.
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): with four weather hits the gap between good and poor play holds: oracle 69 % final health (was 73 %), greedy 30 % with 51.5 % of setups collapsing (was 28 % and 59 %), idle 0.5 % and always collapsing.
- **Reflect:** Kept on the bot evidence, since four weather hits keep the gap between good and poor play (targets c and d, PASS); next, test with the LLM players whether the forecast is now shared.

### AR-99 · Inaction pressure · A province counts as tended only when one use reaches 2 of its cells
> branch: one-round · scale: minor · parents: AR-98 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** One protection of the centre block C3:D4 reached a cell of every province and so tended all four; the oracle leaned on it to beat the drying (AR-86); require a real presence in a province.
- **Act:** Built (v7): after the uses, every province that no single use reached on at least 2 of its cells loses 1 on all its cells; a water board use tends its province, an edge block tends both its provinces, a well tends the provinces holding 2 or more of its cells, and C3:D4 tends none; the briefing and the drying forecast follow it.
- **Observe:** Bot runs of 2026-12-07 on v7 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather; AR-94 to AR-99 together, against the v6 runs of 2026-12-06): idle still collapses in every setup and the oracle still ends above 60 % (69 %, target d, PASS); the oracle fund no longer plays C3:D4 among its top uses (E3:F4, C5:D6, A3:B4), and greedy tables leave 0.7–1.0 provinces untended a round.
- **Reflect:** Kept; the centre shortcut is gone and the drying still punishes passive play.

### AR-100 · Dying warning · A live cell at 0 says it dies this round unless raised
> branch: one-round · scale: minor · parents: AR-99 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players asked whether a cell at 0 without a † is still alive and when it dies (agent runs, 2026-12-06); say it on the tile.
- **Act:** Built: a live cell at 0 shows a red pill "dies unless raised" in place of its droplets, and its card ends "dies this round unless raised".
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players still ask when a cell dies.

### AR-101 · Reach notes · The lifted tiles say what the use does there
> branch: one-round · scale: minor · parents: AR-100 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players misread well points, tried to pump protected or dead cells and wasted +1 on cells at 5 (agent runs, 2026-12-06); put the answer on the tiles a use lifts.
- **Act:** Built: a well's hint names the cells it pumps and the water it would deliver (levels × 2 on a site, × 1 elsewhere; only the well-site holder sees which), any reached cell the use would leave unchanged is greyed with the reason, read from the forecast (dead, at 0, already at 5, protected or farmed intensely, a farm at 1 spared by intensive farming), and a disabled Shelter says weather comes only in setup rounds 2–5.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether these questions stop.

### AR-102 · Rules briefing · The briefing states tending, repeats, weather and proposals exactly
> branch: one-round · scale: minor · parents: AR-101 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players were unsure what tends a province, tried Shelter without weather and tried to propose a pass (agent runs, 2026-12-06); state each rule in the briefing and on the role cards.
- **Act:** Built: the briefing and role cards state the 2-cell tending rule, the repeat rule, the well's × 2, the board's 2 and 1 points, intensive farming sparing farms at 1, weather in rounds 2–5 hitting 3–6, and that a proposal is always a use; each role card gets a second tiny example (+2 / +1); the propose step's hint says a pass cannot be proposed.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test with the LLM players and the next pilot whether these confusions are gone.

### AR-103 · Habitat layout · Habitat values on nature cells no longer follow how much nature a block has
> branch: layer-value · scale: major · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-128

- **Plan:** In the v7 bot runs knowing the habitat values was worth only 1.16× guessing them: every nature cell was worth 1–3 (mostly 2 or 3), so a block's value followed its count of nature cells, which the map shows anyone; spread the values so the map misleads and the habitat holder has something to tell in the separated condition.
- **Act:** Boards A and B (scenario let-in version 3): habitat 0–3 on nature cells with about a third at 0 and over half at 3, total 33 on each board; nature-heavy blocks made poor (A: E3:F4 worth 1, A3:B4 2; B: E3:F4, four nature cells, worth 4) and blocks with two nature cells rich (A: A1:B2 and C3:D4 worth 6); farm cells 0; the same profile of block values on both boards (best 9 or 8, three at 6).
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind on v7, three rounds of tuning): habitat is now worth 1.46× a guess on board A and 1.75× on board B (1.16× before); the first try reached 2.96× on B, where a blind fund kept protecting the 4-cell decoy, so its value was raised; the fund's greedy points stay within ±25 % of the mean power and its most-chosen block is played in at most half of the rounds.
- **Reflect:** Kept; the habitat layer now pays to be told, in line with the others (V2); check with the LLM players whether the habitat holder now talks about it in the separated condition.

### AR-104 · Crop yield layout · The farmiest blocks are no longer the best-yielding ones
> branch: layer-value · scale: minor · parents: AR-103 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-125

- **Plan:** Knowing the crop yields was worth 1.28× guessing them: on both boards the best block, E1:F2, was also one of the farmiest, so "farm the block with most farms" found it; move the yields so the map is a poor guide, while keeping the advisory's points, already the lowest, within the band.
- **Act:** Boards A and B (version 3), yield still per block, 1–3: the farmiest block gets yield 1 (A5:B6 on A, E1:F2 on B, 4 farms each), two blocks with two farms get yield 3, and the best blocks stay worth 9 (A: E1:F2 and C1:D2; B: C1:D2).
- **Observe:** Bot runs of 2026-12-07: crop yield is now worth 1.40× a guess on board A and 1.36× on board B (1.28× before); the advisory's greedy points per setup are 36 (−21 % of the mean, inside the ±25 % band) after a first try at 33 (−26 %) was raised by giving board A a second block worth 9; board B's advisory earns less than board A's (32 against 41).
- **Reflect:** Kept; next, even out the advisory between boards A and B if the LLM games show the gap, and keep the advisory as the first candidate if balance needs another step.

### AR-105 · Water board score · 1 for each cell at its ground's ideal or moved closer
> branch: one-round · scale: minor · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** On v7 the water board led the greedy table (53 points per setup against a mean of 46, +16 %) and, with the oracle, earned 36 against 20–27 for the others; drop the bonus for landing exactly on the ideal, so every cell its use helps is worth the same.
- **Act:** Built as rule set let-in v8 (first try): 1 point for each live cell of the acted-on province at its ground's ideal or moved closer to it, else 0.
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather): the board fell to 31 points per setup (−22 % of the mean) and became the weakest power, the company rose to +27 % only because the mean fell (target a, FAIL), and knowing the ground types was worth just 1.16× a guess (4 points, against 10–18 for the other layers).
- **Reflect:** Discarded; it overshot and made the board's knowledge nearly worthless; try paying only for the ideal (AR-106).

### AR-106 · Water board score · 2 for each cell at its ground's ideal, nothing for moved closer
> branch: one-round · scale: minor · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-136

- **Plan:** Find a middle between v7 (2 and 1, too strong) and AR-105 (1 and 1, too weak) without adding a rule for the player; paying only for the ideal is one condition instead of two.
- **Act:** Built (rule set let-in v8): 2 points for each live cell of the acted-on province that ends at its ground's ideal, 0 otherwise (`score: { atIdeal: 2, toward: 0 }`); the role card drops its "moved closer" example, and the briefing, the agents' rules and GAME-RULES say 2 at the ideal.
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather), with AR-108: the board earns 46.7 points per setup (−1 % of the mean; 53 on v7, 31 on AR-105), its oracle points stay highest (32–33 against 20–30), and knowing the ground types is worth 1.48× a guess (15 points; 1.29× on v7, 1.16× on AR-105); oracle health 69 %, greedy collapse 52 %; a third rule tried alongside (2 for a cell the use brought to the ideal, 1 for one moved closer or kept there) scored 52, as much as v7, with three cases to explain.
- **Reflect:** Kept; the board sits at the mean and its knowledge pays as much as the others'; confirm with a 1000-run batch and the LLM players.

### AR-107 · Farm advisory score · A farm at 1 counts double
> branch: one-round · scale: minor · parents: AR-106 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** The advisory was the weakest power on v7 (37 points per setup, −20 % of the mean); reward the risky play of keeping farms at 1, the lowest good level, where one level less kills them (high risk, high reward).
- **Act:** Built (first try): a farm doing well at level 1 scores twice its block's yield.
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather): the advisory jumped to 64–67 points per setup (+29 % to +35 % of the mean, target a, FAIL) and became the strongest power.
- **Reflect:** Discarded; far too strong; try a flat bonus instead (AR-108).

### AR-108 · Farm advisory score · A farm at 1 scores 1 more
> branch: one-round · scale: minor · parents: AR-106 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-124

- **Plan:** Keep the high-risk reward of AR-107 at a size that lifts the advisory to the other powers without passing them.
- **Act:** Built (rule set let-in v8): a farm doing well at level 1 scores its block's yield + 1 (`lowFarmBonus`; the record lists those farms as `low`); the role card gets a second example (a farm at 1, +3 on a yield-2 block), and the briefing, the agents' rules and GAME-RULES say so.
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather), with AR-106: the advisory earns 48.4 points per setup (+3 % of the mean; 37 on v7); every power is within −10 % to +8 % of the mean (board 46.7, company 51.0, fund 42.3, advisory 48.4); knowing the crop yields is worth 1.36× a guess, the lowest of the four layers; oracle health 69 %.
- **Reflect:** Kept; balance target a now holds with room to spare; check in the LLM games whether players take the risk, and whether more farms die at 1.

### AR-109 · Habitat layout · Spread the nature fund's best block over two or three blocks
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** The fund's most-chosen block took nearly every round the repeat rule allowed (protect E5:F6 49.8 % of greedy rounds on board A, C3:D4 48.8 % on board B, AR-97); spread the high habitat values, total still 33 per board, so no single block is the obvious answer.
- **Act:** Two tries on boards A and B: first moving value out of the best block (A: F6 3 → 0, F4 0 → 3; B: C4 2 → 0, A4 0 → 2), then adding a second cluster as rich as the best one (A: C5:D6 to 9; B: E3:F4 to 8), taking the value from elsewhere.
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather): the first try cut the top block's share to 32–34 % but the fund fell to 35 points per setup (−23 %, −25 % on board A, target a FAIL there) and habitat knowledge to 1.34× a guess (1.54× before); the second kept points level (fund 49, every power within ±5 %) but the fund then took the new cluster in 50 % of rounds, and habitat knowledge fell to 1.42×.
- **Reflect:** Discarded; neither try beat the version 3 boards; since the repeat rule caps any use near 50 %, the concentrated layout is what makes the habitat worth telling, so keep it (AR-103).

### AR-110 · Crop yield layout · Low yields on the farmiest blocks, then a wider spread
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** Crop yield is the least valuable layer (1.36× a guess, AR-108); make the map a worse guide to it so the advisory has more reason to ask for it.
- **Act:** Two tries on boards A and B: first swapping the yield of a farm-dense block with that of a block with few farms (A: C1:D2 3 ↔ E3:F4 1; B: C1:D2 3 ↔ E3:F4 1), then turning every yield of 2 into 1 or 3 (A: 333 / 131 / 131; B: 131 / 311 / 331).
- **Observe:** Bot runs of 2026-12-07 (100 runs each of greedy, oracle, idle and blind, both boards, varied weather): the swap lowered the layer's value to 1.31×, the advisory to 42 points per setup and raised greedy collapse to 63 %; the wider spread left the value at 1.37× (1.36× before, within noise) and raised greedy collapse to 56 % (52 %).
- **Reflect:** Discarded; neither try improved the layer's value; keep the version 3 yields (AR-104) and look for the advisory's knowledge value elsewhere, e.g. in what the LLM players ask for.

### AR-111 · Play screen layout · The role always open left of the board, health and scores always open right of it
> branch: one-round · scale: minor · parents: AR-108 · date: 2026-12-09 · evidence: feedback · status: kept

- **Plan:** In the practice round the role sat behind two buttons in the hand and system health behind a tab, so players had to open things to know who they are and how the map is doing; show both all the time, each in one place.
- **Act:** Built: the left column is the role panel (the role's name and badge, how it scores in one or two lines, its actions as a piece and one line each, the water board's options chosen there, All rules one click away); the right column holds system health as the lowest of three bars with the collapse line, your score, and everyone's score (the others' revealed when a part ends); the Results, health and other-players tabs and the hand's role buttons are gone; both columns keep a fixed width (17 rem and 19 rem).
- **Observe:** Asked for by the designer after the practice round (2026-12-07), reviewed in screenshots and merged on 2026-12-09; not yet piloted.
- **Reflect:** Kept; next, check on the session laptops that the narrower board stays readable and that players read the role panel before their first click.

### AR-112 · Proposal display · The proposals at the foot of the role panel, by role name
> branch: one-round · scale: minor · parents: AR-111 · date: 2026-12-09 · evidence: feedback · status: kept

- **Plan:** The feed on the right took a column of its own that health and scores now need, and its seat numbers meant nothing to players; keep the separated condition's channel, next to the role it is for.
- **Act:** Built: the feed moved to the foot of the role panel, shown only in rounds with proposals; entries name roles instead of seats; the proposal for you stays pinned with Plan this (AR-36).
- **Observe:** Reviewed by the designer in screenshots and merged on 2026-12-09; not yet piloted.
- **Reflect:** Kept; next, check whether the proposal for you is still seen and used as often as in the right-hand feed (AR-92).

### AR-113 · Role labels · Roles named by what the player does, in the role panel only
> branch: one-round · scale: minor · parents: AR-112 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** Players confused their knowledge role and their power role; name each by what they do (you advise the Farm advisory; you are the Water board), never as "knowledge" or "proposal", and say it in one place only, so nothing on screen repeats it.
- **Act:** Built: the role panel's cards read "You advise the …" (A) and "You are the …" (B); the top bar's steps lost the role badge and name and read only A: Propose · B: Act · C: Results; the two-line note on the advise card is gone (what you know has its place in the hand); a folded Part A card shows ✓ instead of a sentence; the Part A hint is cut to one line.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players can say, in Part A, whose use their click makes.

### AR-114 · Part mode display · The board's frame in the colour of the role a click plays as, hollow while advising
> branch: one-round · scale: minor · parents: AR-113 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** The part showed only in the role panel and the top bar's steps; make the mode visible round the whole board, where the player looks, without words.
- **Act:** Built: in a round the board has a 6 px frame in the colour of the role a click plays as: two lines (hollow) while advising in Part A, solid while acting in Part B, like an outlined and a filled role badge; none between rounds; the role panel's open card uses the same edge (double while advising, solid while acting) instead of a dashed one, since nothing is dashed (AR-45); the proposed banner ("your clicks are suggestions") and a tinted top bar were left out, because the banner repeats the role panel in words and the top bar is what everyone shares.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players in Part A stop treating their clicks as their own uses.

### AR-115 · Part switch cue · Part B comes in where the role already shows
> branch: one-round · scale: minor · parents: AR-114 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** The move from Part A to Part B was easy to miss; mark the moment once, in the places that already show the role, rather than with a card over the board that would repeat it.
- **Act:** Built: when Part B starts, besides the top bar's wash, the B card in the role panel comes in once from a wash of its colour with its badge popping in, and the board's frame comes in solid in the player's own colour (0.9 s, none under reduced motion).
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players plan their own use promptly after Part A ends, or still try to propose.

### AR-116 · Role guide note · Who helps whom, as a chain of icons
> branch: one-round · scale: minor · parents: AR-115 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** No screen shows both roles and the chain between players; show it once, in the practice round's guide, not on screen all the time.
- **Act:** Built: the guide's Your role note shows, in a separated round, knowledge → the advised role's outlined badge ("A: you advise the …") and the adviser's outlined badge → your own ("B: you are the …, advised by the …"), then the layer's look on the board; the Two parts note became one line (A you advise, B you act, C the results).
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players can name who advises them after the practice round.

### AR-117 · Advised points display · Points for the role you advise are hollow, and your own score greys while you advise
> branch: one-round · scale: minor · parents: AR-116 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** In a separated round the point squares on the tiles show what the player's knowledge earns for the role they advise, drawn like their own points; make them visibly not theirs, without words.
- **Act:** Built: where the player's knowledge fits another role, its point squares on the tiles, its value chips and the guide's sample are hollow outlines in its colour instead of filled squares; in Part A the Your score section greys (45 %).
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether advisers still expect the points they see to count for them.

### AR-118 · Groundwater bar · Measured against level 4, at most 100 %, instead of every cell flooded
> branch: one-round · scale: minor · parents: AR-117 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Perfect play stalls at about 70 % health. With the farms at their good levels the groundwater bar cannot pass 80 %, so health cannot pass about 83 %; measure the bar against a full aquifer at level 4 so the top of the scale can be reached.
- **Act:** Groundwater is the total water ÷ (36 cells × 4), at most 100 % (rule set let-in v10); a map with every farm at 3 and all nature at 5 is now full.
- **Observe:** Bot runs of 2026-12-09 on rule set v9 (60 runs each of oracle, greedy, blind, idle and a new random bot that plays any allowed use, both boards, varied weather): the oracle rose from 70.1 % to 81.5 % mean final health, greedy from 25.6 % to 27.7 % and random from 24.6 % to 26.4 %; the private points did not change (water board 46, company 50, fund 52, advisory 60 per setup).
- **Reflect:** Kept: it lifts the ceiling, but on its own it also helps uncoordinated play a little, so it is paired with a rule only coordinated play can use (AR-119).

### AR-119 · Recharge · A province one use tends and no use lowers recharges its nature +1
> branch: one-round · scale: minor · parents: AR-118 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Too many uses take water away and too few add it; reward a group for keeping the lowering uses (Drain, wells, intensive farming) together, so that a coordinated table can rebuild the water while scattered play cannot.
- **Act:** After the weather, every province that a use tended (AR-99) and that no player's use lowered this round gains +1 on its live nature cells; farms are not recharged, and it comes after the points, so it pays nobody (rule set let-in v10).
- **Observe:** The same bot runs (60 runs per bot): on its own the recharge took the oracle to 75.9 %, and with AR-118 to 87.9 % (83–91 % for the middle 80 % of setups), while greedy ended at 26.0 %, blind at 21.9 % and random at 27.2 % (25.6 %, 20.6 % and 24.6 % on v9); recharging the farms too helped greedy more than the oracle (29.2 % against 70.8 %) and was dropped; greedy points per power moved by 1 point at most.
- **Reflect:** Kept: with AR-118 the gap between coordinated and uncoordinated play grows from about 45 to about 60 points of health; whether players notice and use the recharge needs the LLM players and the pilot.

### AR-120 · Collapse line level · The collapse line at 35 % instead of 30 %
> branch: one-round · scale: minor · parents: AR-119 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-123

- **Plan:** With AR-118 and AR-119 random play collapsed less often (65 % of setups against 81 % on v9); raise the line so that random and passive play still lose most setups.
- **Act:** Everyone loses a setup that ends below 35 % health (AR-13, AR-14).
- **Observe:** Counted on the final health of the same runs, then bot runs of 2026-12-09 on v10 with the final boards (100 runs per bot, both boards): greedy collapses in 79 % of setups, random in 87 %, blind in 96 %, idle in all and the oracle in none; on v9 with the 30 % line these were 73 %, 81 %, 89 %, 100 % and 0 %.
- **Reflect:** Kept for now: random and passive play lose as before; greedy collapse is above the 40–70 % balance target (it was 73 % on v9 too), so a line nearer 32 % is the next thing to try if selfish play should survive more often.

### AR-121 · Starting health · Boards A and B start at 63–65 %, every wet or flooded cell one level drier
> branch: one-round · scale: minor · parents: AR-120 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Measured against level 4 (AR-118) the boards start at 72.9 % and 72.2 %, far above the line; bring them back to 60–65 % so that a setup still starts under pressure.
- **Act:** Boards version 4: every cell at 4 or 5 starts one level lower (12 cells on A and 13 on B, all in the wet provinces), so A starts at 64.6 % and B at 63.2 %, groundwater the lowest bar; the practice board is unchanged and starts at 50 %.
- **Observe:** Bot runs of 2026-12-09 on v10 (100 runs per bot): oracle 87.6 %, greedy 26.1 %, random 24.7 %, blind 18.9 %, idle 0 %; but greedy ended at 22.8 % on board A against 29.5 % on board B (26.2 % and 24.9 % on v9), its farms bar at 22.9 % against 30.8 %: on A four of the lowered cells were farms.
- **Reflect:** Kept for both starting levels and for board B; board A's water is spread differently (AR-122).

### AR-122 · Board matching · Board A's wet nature gives up the water instead of its farms, and three dry farms start at 2
> branch: one-round · scale: minor · parents: AR-121 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-127

- **Plan:** After AR-121 greedy play lost more farms on board A than on B; take A's lowering off its farms so that the matched boards play alike again (V7), with the same total water.
- **Act:** On board A the farms keep their version 3 water; the wet provinces' nature gives up the 12 levels instead (A1, C2, F4, D5, D6 and F6 −2; A2, F5 and E6 −1), and the dry SW's farms C4, B5 and C5 start at 2 instead of 1; start health stays 64.6 %.
- **Observe:** Bot runs of 2026-12-09: greedy on board A reached 24.3 % with only the farms restored, 22.0 % with C4 left at 1 and 26.2 % with all three farms raised (29.5 % on B); then 100 runs of every bot: oracle 86.0 % on A and 87.5 % on B, greedy 26.2 % and 29.5 %, random 27.5 % and 24.8 %, blind 20.0 % and 18.4 %; greedy points per power 46, 51, 49 and 60 per setup (−11 % to +16 % of the mean); each layer is worth 1.28× (crop yield) to 1.73× (ground types) a guess.
- **Reflect:** Kept: greedy's gap between the boards halves to 3.3 points and random leans 2.7 points the other way, so on average the boards are level; the rotation of boards across groups balances the rest.

### AR-123 · Collapse line level · The collapse line at 33 % instead of 35 %
> branch: one-round · scale: minor · parents: AR-122 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-126

- **Plan:** At 35 % (AR-120) greedy play collapsed in 79 % of setups, above the 40–70 % balance target; lower the line a little so that selfish play survives more often while random and passive play still lose most setups.
- **Act:** Everyone loses a setup that ends below 33 % health (AR-13, AR-14); nothing else changes.
- **Observe:** Bot runs of 2026-12-09 on v10 with the final boards (100 runs per bot, both boards; the bots do not read the line, so the same seeds play the same games): greedy collapses in 63 % of setups (69 % on board A, 57 % on B), random in 70 %, blind in 91 %, idle in all and the oracle in none.
- **Reflect:** Kept: greedy collapse is within the 40–70 % target for the first time since v8, and random, blind and idle play still lose most setups.

### AR-124 · Farm advisory score · A farm at 1 no longer scores 1 more
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-139

- **Plan:** Knowing the crop yields was worth only 1.28× a guess (the other layers 1.46–1.73×): a blind advisory finds as many farms doing well (16.6 per setup) and as many at 1 as one who knows the yields, since both are on the public map, so the +1 for a farm at 1 (14 of its 60 points) went to the guess as well; drop it, which also removes a rule, and since v10 made the advisory the strongest power (+16 %) there is room for its points to fall.
- **Act:** A farm doing well scores its block's yield, whatever its level (rule set let-in v11; AR-108's `lowFarmBonus` removed); the role card's second example now shows a farm on a yield-1 block.
- **Observe:** Bot runs of 2026-12-09 on v10 rules and boards v4 (100 runs each of greedy and blind): without the bonus the advisory earns 45.5 points per setup (60 with it) and its layer is worth 1.42× a guess; every power within −5 % to +7 % of the mean; greedy collapse 61 %.
- **Reflect:** Kept, with the 1-or-3 yields (AR-125); the high-risk play of keeping farms at 1 is no longer rewarded, so check in the LLM games whether the advisory's choices become dull.

### AR-125 · Crop yield layout · Yields of 1 or 3 only, three blocks at 3 on every board
> branch: layer-value · scale: minor · parents: AR-124 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** With three blocks each at 1, 2 and 3 a guess averages 2, so knowing the yields can add at most 1.5× (3 ÷ 2); with only 1 or 3 and three blocks at 3 a guess averages 1.67 and the cap rises to 1.8×, without any block worth nothing.
- **Act:** Boards version 5: yields 1 or 3, the 3s on blocks with two or three farms (A: C1:D2, E1:F2, C3:D4; B: C1:D2, A3:B4, C5:D6); the practice board keeps its three 3s and its other blocks become 1.
- **Observe:** Bot runs of 2026-12-09 (100 runs per bot, both boards): with the +1 still paid, three blocks at 3 gave 1.34× and two blocks 1.24× (the bots could not stay on two small high-yield blocks); with AR-124, three blocks at 3 give 1.56× and 42.6 advisory points per setup (−9 % of the mean); the full run on v11 gives oracle 86.8 %, greedy 28.5 % (28.4 % on A, 28.5 % on B; 60 % collapse), random 26.2 % (70 %), blind 18.4 % (91 %), idle 0 %, and layers worth 1.49× (habitat) to 1.72× (ground types).
- **Reflect:** Kept: crop yield is now in the range of the other layers, every power is within −10 % to +9 % of the mean, and greedy plays both boards alike; check in the LLM games whether the advisory asks for the yields more often in the separated condition.


### AR-126 · Collapse line level · The collapse line at 45 % instead of 33 %
> branch: one-round · scale: minor · parents: AR-123 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-135

- **Plan:** Players should struggle a little to stay above the line; bot runs of 2026-12-09 on v11 with two gradients from cooperative to selfish (0 to 4 greedy seats, the others planning for health; every seat weighing its points against w × health) showed that at 33 % only near-total selfishness collapses (3 selfish seats 2 %, every seat caring a little, w = 0.25, 2 %), so raise the line until a table that cares a little is at real risk, and judge balance by new targets: greedy collapses in at least 80 % of setups, caring a little (w = 0.25) in 20–40 %, the oracle never (instead of greedy 40–70 % and oracle health of at least 60 %).
- **Act:** Everyone loses a setup that ends below 45 % health (AR-13, AR-14; rule set let-in v12); nothing else changes, so every board starts above the line (63–65 %, AR-121).
- **Observe:** Bot runs of 2026-12-09 on v12 (100 runs per bot, both boards; the bots do not read the line, so the same seeds play the same games as on v11): greedy collapses in 95 % of setups (94 % on board A, 96 % on B), caring a little in 28.5 % (42 % on A, 15 % on B), the oracle in none (86.8 % final health), random in 99 %, blind and idle in all; one, two and three selfish seats collapse in 0 %, 1 % and 32 % of setups, and caring at w = 0.5 in 4 %, at w = 1 in none; points per role are unchanged (within −10 % to +9 % of the mean).
- **Reflect:** Kept: all five targets hold over both boards, so a well-coordinated table is safe while half-hearted play is often lost; the per-board split for caring a little (42 % on A, 15 % on B) is outside the target on each board, so check in the LLM games and the pilot whether board A plays harder and whether real players land in the risky middle.

### AR-127 · Board matching · Board B is a new map, matched to board A by bot play instead of by its starting bars
> branch: one-round · scale: minor · parents: AR-126 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-140

- **Plan:** On v12 a table caring a little collapsed in 42 % of setups on board A and 15 % on B (AR-126); A mirrored or turned a quarter still collapsed in 45–49 % and B in 19–21 %, in either slot and with either board's weather, and drying A's too-wet farms, moving its dry well site or adding a level of water to its dry farms changed little on new weather, so the gap is the map; replace B with a different map (not a transform of A) that plays like A, so that the board no longer weighs more than the condition in the collapse rate (V7).
- **Act:** `scripts/playtest/boardSearch.ts` drew 215 maps for B's layout (NE and SW wet, NW and SE dry, sand bands through the wet provinces, start water to A's total, A's habitat values shuffled over the nature, yields 1 or 3), 179 passed its checks (start health within 2 of A's, groundwater the lowest bar, three idle rounds below the line); each was screened with the caring table (50 runs), the twelve closest to A profiled with six bots (100 runs) and the best four checked on 200 runs with weather the screen never saw; board B version 6 is candidate 95 (start health 65.3 %, farms 72.2 %, against 64.6 % and 77.8 % on A), at most 9 of 36 cells alike with A or old B in land, water and ground in any orientation; board A keeps its version 5 map (AR-122).
- **Observe:** Bot runs of 2026-12-09 on v12 with boards v6 (100 runs per bot): a table caring a little collapses in 42 % of setups on board A and 42 % on B (before 42 % and 15 %), greedy in 94 % and 100 % (97 % together), the oracle in none (86.2 % and 87.2 %); greedy points per role 45, 52, 52 and 45 (within −8 % to +8 % of the mean); the water board's layer is still worth more on A (1.97× a guess) than on B (1.50×), the others 1.47× to 1.58× on both; together caring a little collapses in 42 %; the designer then set its target at 40–60 % instead of the 20–40 % of AR-126, so it is met (at 20–40 % it would just miss).
- **Reflect:** Kept: the boards now play alike for the caring table, and all five targets hold with caring a little at 40–60 %, so the line stays at 45 %; check in the LLM games whether the two boards also play alike for language-model players.

### AR-128 · Habitat layout · Board B's habitat values placed so a guess no longer finds the best blocks
> branch: layer-value · scale: minor · parents: AR-125 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** On the new board B (AR-127) knowing the habitat values was worth only 1.25× a guess (1.48× on A): most of its 3s lay on the dense wet nature in the north-east, which a fund guessing the values would protect anyway; move them where only the habitat holder would look, as AR-103 did on the old boards, without cutting the fund's points.
- **Act:** Board B version 6 keeps A's habitat values (ten at 3, one at 2, one at 1, six at 0 on its nature, 33 in all); three placements by hand (the north-east mostly at 0, the 3s on the drier north-west and the south-west) reached 1.48× to 2.88× but cut the fund's greedy points from 57 to 36, so the swap search of `boardSearch.ts habitat`, started from the 1.48× placement, moved values back towards 1.48× and 52 points (board A's); against the search's first placement, D1, E1 (the north-east's top row) and B3 drop to 0, E2 to 2, D3 rises to 1, and B1, A5 and F5 to 3, so the 3s sit on A1, B1, F1, D2, E3, F3, C4, A5, F5 and B6.
- **Observe:** Bot runs on 200 runs with weather the search never saw: habitat worth 1.48× a guess on B (A 1.48×), the fund's greedy points 51 (A 52), and the caring table still collapsing in 41 % (A 41 %); in the full runs of AR-127, 1.50× on B and 1.52× on A; the fund's favourite block on B, E2:F3, is protected in exactly 50 % of its greedy rounds, at the limit of the top-move target.
- **Reflect:** Kept; the habitat layer pays to be told on both boards again; watch E2:F3, which sits at the 50 % limit of the top-move target.

### Merge · layer-value · Layer layouts that a guess from the map can't match join the one-round game
> date: 2026-12-15

### AR-129 · Water company score · A well costs its company 2 points
> branch: one-round · scale: minor · parents: AR-127 · date: 2026-12-10 · evidence: agent run · status: kept

- **Plan:** In 60 Haiku games on v12 (medium effort, boards v6) the water company scored 47–49 points per setup against 29–39 for the other roles (+26 % of the mean, outside the ±25 % target): its best use is easy to find (four well sites; it drilled on one in 88 % of rounds) and pays steadily (85 % of its best, the others 65–73 %), and the language-model players gave up points for health in the other roles but not in this one; greedy bots showed only +8 %. Take a fixed cost off every well, which lowers the company's points without changing what any well does to the map or which well is best.
- **Act:** The water company scores the water its wells deliver less 2 for each well drilled (`well.cost`, rule set let-in v13), so a well that delivers less than 2 loses points and passing (0) can beat drilling in dry land; the role card, the score line, the well's hover text ("… = 8 water − 2 = 6 points") and the LLM players' rules say so, and the per-cell points on the tiles still show the water.
- **Observe:** Bot runs of 2026-12-10 on v13 (100 runs per bot): every bot plays the same moves, so health and collapse are as on v12 (oracle 86.7 %, greedy 97 % collapse, caring a little 42 %; the 51 gradient and mixed tables within 0.2 points of v12); the company's greedy points fall from 52 to 40 per setup (−12 % of the mean, −18 % on board B) and its well sites, still worth 17–21 points over a guess, are now 1.87–1.93× a guess. 20 Haiku games on v13 (medium effort, the same 20 layouts and special seats as games 1–4 of each type on v12): the company ends at 36.8 points per setup against 33.6–38.4 for the others (+2 % of the mean; on v12's same 20 games 47.5, +26 %), every role within −7 % to +6 % (separated −9 % to +10 %); the players drilled as often as before (5.8 wells per setup), and mean final health was 53.4 % (52.8 % on v12's same games), 9 of 40 setups collapsing (6 of 40).
- **Reflect:** Kept: the role gap closes for language-model players while the bots' balance is untouched; the company is now the weakest role for greedy bots on board B (−18 %), so watch it there, and check in the pilot whether people find a cost that can make a well lose points fair.

### AR-130 · Round sequence · Every round opens with a proposal part, aligned ones too, where each player announces their own plan
> branch: matched-parts · scale: major · parents: AR-129 · date: 2026-12-10 · evidence: agent run · status: open

- **Plan:** Up to rule set 13 only separated rounds had Part A (AR-89), so the separated condition also brought more time before acting, a fixed moment to talk and four public statements a round, and the proposal measures of the mediator and the discussion topology existed in one condition only; give aligned rounds the same Part A so that the two conditions differ only in who holds which knowledge.
- **Act:** Rule set let-in v14: every round opens in Part A, in both conditions and in the practices; every player makes one public proposal of the power their knowledge fits, so when aligned it is a use of their own power, the use they plan, announced to the table and binding nobody; the round moves to Part B once all four have proposed, under the same 120-second clock as before; proposals are public in both conditions, and the LLM players (protocol 4) announce their plan the same way.
- **Observe:** Agent runs: every round of the 120 Haiku games on v15 (medium effort, 2026-12-11) opened with Part A in both conditions; in the 12 cooperative and 12 competitive games of that batch used as the baseline of the table-plan probe (2026-12-14), aligned players played the use they had announced in 73 % (cooperative) and 88 % (competitive) of their moves, against 70 % and 65 % for separated players playing the use proposed to them; language-model players have no clock, so Part A's time is untested.
- **Reflect:** Pending; language-model players mostly keep the plans they announce, so the announcement works as a plan the table can count on; test in the pilot whether Part A finishes well within the clock in both conditions and whether people keep their announcements as often.

### AR-131 · Proposal display · Proposals stay in the feed and show on the board only when pointed at
> branch: matched-parts · scale: minor · parents: AR-130 · date: 2026-12-10 · evidence: feedback · status: open

- **Plan:** With a proposal in every round of both conditions, four proposals a round would sit on the board as rings and bubbles beside the uses; keep the board for what will act and let the feed carry the proposals.
- **Act:** The board shows a proposal only while its entry in the feed is pointed at or focused (its tiles lift on a hollow edge with the bubble), and the player's own while they place it in Part A; the feed is unchanged otherwise, the proposal for the player pinned at the top in their colour, and an announced plan shows only its proposer's badge.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players still find and use the proposal for them (Plan this) as often without it on the board, and whether the board reads more clearly.

### AR-132 · Farms bar · Weighted by each farm's crop yield
> branch: layer-health · scale: major · parents: AR-131 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** The independent variable is the knowledge–power pairing, but up to rule set 14 shared health could not depend on knowledge: no layer changed what a use did and the bars were worked out from the public map alone, so only the weather forecast, held with the ground types, touched health. Bots barely differed in health by knowledge (oracle 86.7 %, sharing nothing 84.1 %, sharing nothing in the separated condition 82.5 %), LLM games barely by condition (v12 aligned 54.8 % against separated 55.3 %; v13 53.9 % against 52.9 %), and the power analysis found a health effect near zero that no realistic number of groups can detect. The Farms bar was the lowest bar at the end of 101 of 120 LLM setups on v12 and 35 of 40 on v13, so weight it by crop yield: which farms are saved then matters for health, and only the holder of crop yield knows which, with no new action or screen; expect health to depend on whether crop yield reaches the farm advisory.
- **Act:** Rule set let-in v15: the Farms bar is the crop yield of the farms doing well (alive, at 1–3) over the crop yield of all farms, dead ones included, each farm counting its 2 × 2 block's yield (1 or 3); health stays the lowest bar (making it the mean of the bars was discussed and kept as an option, not adopted). The server sends only the weighted bars; a player's health forecast weighs only by the layer they hold and is shown as a change on the server's bars, so no weight reaches a player who does not hold it (K7). Sessions recorded before v15 replay with unweighted bars. Farms now start at 82.4 % on board A (77.8 % before) and 65.6 % on board B (72.2 %); health still starts at groundwater's 64.6 % and 65.3 %, with B's Farms only 0.3 above it, and the practice board stays at 50 %.
- **Observe:** Bot runs of 2026-12-11 on v15 (100 runs per bot, both boards; after the tuning of AR-135 to AR-137): a table that shares nothing in the separated condition ends 7.0 points below the oracle (81.6 % against 88.6 %; v12 4.2, 82.5 % against 86.7 %), one that shares nothing when aligned 3.9 below, one that shares only the forecast 1.2; the balance targets hold (greedy 95 % collapse, caring a little 48.5 %, the oracle none) and the boards play alike (caring a little 50 % on A, 47 % on B). Before the tuning, at the 45 % line, caring a little collapsed in only 24 %. 20 Haiku games on v15 (medium effort, judged by Sonnet at high effort; the same layouts as the v13 batch): Farms was the lowest bar at the end of 36 of 40 setups; health differs by condition for the first time, but separated tables end higher, 58.3 % against 53.1 % aligned (8 of 20 aligned setups collapsing against 2 of 20; separated − aligned in the same game +5.2 points, sd 14.4, dz 0.36, p ≈ 0.12; on v13 −1.0, dz −0.08), mostly on board A (49.0 % against 59.8 %; on B 57.2 % against 56.9 %).
- **Reflect:** Kept: health now depends on who knows what, for bots and language-model players alike; the direction differs (bots lose health when knowledge is separated, language-model players gain it, perhaps because a player holding their own layer uses it for their own points: the aligned water board scored 9 points more), so test the condition effect on a larger batch and in the pilot before drawing on it.

### AR-133 · Nature bar · Weighted by each nature cell's habitat value
> branch: layer-health · scale: minor · parents: AR-132 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** Give the nature fund's layer the same hold on health as crop yield (AR-132): weight the Nature bar by habitat value, so which nature survives matters and only the holder of habitat value knows which. Nature was never the lowest bar at the end of an LLM setup on v12 or v13 (Farms in 101 of 120 and 35 of 40, groundwater in the rest), so this weighting can move health only once Nature can be the lowest bar; expect little effect on health at first.
- **Act:** Rule set let-in v15: the Nature bar is the habitat value of the live nature over the habitat value of all nature (0–3 per cell, so a nature cell of value 0 counts for nothing; a total of 0 counts as 100 %); as with the Farms bar, the server sends only the weighted bar, a player's forecast weighs it by habitat value only if they hold that layer, and sessions before v15 replay unweighted. Every board still starts with Nature at 100 %.
- **Observe:** Bot runs and 20 Haiku games of 2026-12-11 on v15 (as AR-132): Nature was never the lowest bar at the end of a language-model setup, and the lowest for any bot in at most 4 of 100 setups on a board (blind); nothing in the runs separates its effect on health from AR-132's.
- **Reflect:** Kept for consistency with the Farms bar, though it does not yet move health; health as the mean of the bars, which would let it count, stays an open option for the designer.

### AR-134 · Well yield · A well on a well site pumps only its own cell and delivers 10 for that level
> branch: layer-health · scale: minor · parents: AR-133 · date: 2026-12-11 · evidence: agent run · status: superseded by AR-137

- **Plan:** The well sites told the water company only where a well earns more (AR-94), never where it harms the shared land, since a site well pumped its neighbours like any other. Put the sites on deep water: a well there pumps only its own cell, so knowing the sites lets the company take its water without lowering the cells beside it, and raise the site's yield so that a site well pays what it paid before.
- **Act:** Rule set let-in v15: a well on a well site pumps one level from its own cell only, with no spill-over, and delivers 10 for it (2 per level from up to 5 cells before), so it pays 8 points after its cost of 2 (AR-129), as a full inner site well did (5 levels × 2), and board B's edge sites go from 6 to 8 points; reaching one cell, it tends no province. Off a site a well pumps its cell and its side neighbours as before. Only the holder of the well sites sees a site well's one-cell reach: everyone else sees every well's off-site reach (5 cells) with the note "(on a well site only C3: 1 level × 10)" on every cell, and the round summary now gives the provinces that dried out as the server resolved them. Like the well's cost, the rule follows the current rules, not the session's version.
- **Observe:** Bot runs of 2026-12-11 on v15 (as AR-132): with the site well delivering 10 and the board's 2 per cell the company's greedy points were within the ±25 % target; the yield was then raised to 12 with the board's 3 (AR-136, AR-137), and the well sites became the most valuable layer, 2.99× a guess.
- **Reflect:** Superseded by AR-137, which keeps the one-cell site well and changes its yield.

### AR-135 · Collapse line level · The collapse line at 50 % instead of 45 %
> branch: layer-health · scale: minor · parents: AR-134 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** In the first bot run on v15 (AR-132 to AR-134; 100 runs per bot, 2026-12-11) a table caring a little (every seat its points + 0.25 × health) collapsed in only 24 % of setups (24 % on each board), under the 40–60 % target, while every other target held; no bot reads the line, so the effect of any line can be read off that run's final health exactly. The designer asked for numbers players can read at a glance, a line on a multiple of 10, and for the rest of the balance to come from the scoring rather than an odd line.
- **Act:** Rule set let-in v15 (tuned in place; no session had been played on it): everyone loses a setup that ends below 50 % health (45 % before). At 51 % the caring table would collapse in 49.5 % of setups (46 % on A, 53 % on B, confirmed by a run of all bots), but 23 of its 200 setups end at exactly 50.0 %, so at 50 % it is 38.5 % (37 % and 40 %) and the scoring has to do the rest (AR-136, AR-137).
- **Observe:** Bot runs of 2026-12-11 on v15 with the line at 50 % and the scores of AR-136 and AR-137 (100 runs per bot; a short run and the full run, which played identical games): greedy collapses in 95 % of setups (92 % on A, 98 % on B), caring a little in 48.5 % (50 % and 47 %), the oracle in none (88.6 % final health), random in 97 %, blind and idle in all; no mixed table with one odd seat (greedy, idle, random or unshared) collapses; one selfish seat collapses in 0 %, two in 0–15 %, three in 10–62 %. The practice board starts at 50 %, on the line, but a practice is never checked.
- **Reflect:** Kept: every target holds at a round line; watch whether players read "below 50 %" as "less than half" and whether a board starting about 15 points above the line gives them enough room.

### AR-136 · Water board score · 3 for each cell at its ground's ideal instead of 2
> branch: layer-health · scale: minor · parents: AR-135 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** At the round line of 50 % (AR-135) the caring table collapsed in 38.5 % of setups, just under the target; a table that cares a little weighs its points against health, so raising the pay of a use that moves water should make it take more risks with the land. Single whole-number changes were screened with the caring and greedy bots (100 runs each): a well cost of 1 changed no bot's choice; an off-site well yield of 2 made the game easier for the caring table (27 % on A, 38 % on B); a site well yield of 12 alone moved it little (36 %, 42 %); only the water board at 3 per cell brought it into the target (51 %, 46 %).
- **Act:** Rule set let-in v15: the water board scores 3 (was 2) for each live cell of its province at its ground's ideal, nothing for moved closer (as AR-106); the role card, the score line, the hover text and the LLM players' rules take the number from the rules.
- **Observe:** In the screen the greedy water board rose to 70 points per setup against a mean of 54 (+29 %, outside the ±25 % role target) until the company was raised with it (AR-137); in the full run (2026-12-11) greedy points per setup are 70 (water board), 59 (company), 52 (fund) and 46 (advisory), +22 % to −19 % of the mean (on board B alone +24.5 % and −24.3 %); knowing the ground types is worth 1.77× a guess (2.07× on A, 1.55× on B); no single use takes more than 25 % of greedy rounds.
- **Reflect:** Kept: the caring table now lands in the middle of its target at a round line; the water board is the strongest role for greedy bots and the advisory the weakest, both at the edge of ±25 % on board B, so watch the role gap in the LLM games and the pilot.

### AR-137 · Well yield · A well site delivers 12 instead of 10, so a site well pays 10 points
> branch: layer-health · scale: minor · parents: AR-136 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With the water board at 3 per cell (AR-136) its greedy points rose to +29 % of the mean; raise the company beside it, without changing what any well does to the land, so the role gap stays within ±25 % and the site well pays a round number.
- **Act:** Rule set let-in v15: a well on a well site still pumps only its own cell (AR-134) but delivers 12 for that level (10 before), so it pays 10 points after its cost of 2 (8 before); off a site a well delivers 1 per level, as before.
- **Observe:** Screened with the board's 3 (100 runs): the caring table collapses in 50 % on A and 47 % on B, greedy points +22 %, +4 %, −8 % and −19 % of the mean (with a yield of 14, +16 %, +19 %, −13 % and −23 %); the full run gives the same; the well sites are now worth 2.99× a guess (37–41 points over a guess per setup), the most valuable layer. In 20 Haiku games on v15 (as AR-132) the company ends at 52.5 points per setup against a mean of 41.9 (+25 %, at the edge of the target; +2 % on v13), the fund at 31.9 (−24 %), the board 45.1 (+7 %), the advisory 38.3 (−9 %).
- **Reflect:** Kept for now: the bots' balance holds, but language-model players again put the company ahead and the fund behind, both at the edge of ±25 %; if the pilot shows the same, lower the site yield back towards 10 or raise the fund's pay.

### AR-138 · Nature fund score · 1 plus the habitat value for each cell doing well, instead of the habitat value alone
> branch: layer-health · scale: minor · parents: AR-137 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** In 20 Haiku games on the tuned v15 (AR-137) the fund earned 24 % less than the mean and the company 25 % more: the company's site well pays 10 every round with no thought, while the fund earns only on the habitat of the cells doing well, and language-model players found a little over half of what a greedy fund finds (5.3 points a round against 8.7). Pay the fund 1 more for each nature cell of its block doing well, so a weaker block still pays; expect its LLM points to rise towards the mean without changing what protection does to the land.
- **Act:** Rule set let-in v15 (no session played yet, so no new number): the fund scores 1 plus the habitat value for each live nature cell of its block at a good level (`perNature`); the role card, the score line and the LLM players' rules take the number from the rules. Chosen by the designer from three candidates screened with bots and with the last batch re-scored (the fund alone with a site yield of 11; the fund and the advisory together, AR-139; or 1 for each cell the protection raises, which made caring tables collapse too rarely: 44 % on A, 29 % on B).
- **Observe:** Screened alone (100 runs) the fund rose to +14 % of the greedy mean and the advisory fell to −25 %, so it went with AR-139. Full bot run with AR-139 and AR-140 (2026-12-11): greedy points water board 69, company 60, fund 72, advisory 61 per setup (+5 %, −9 %, +10 %, −6 % of the mean). 20 Haiku games (same layouts as AR-137's): the fund ends at 47.6 points per setup, −7 % of the mean (was −24 %); the board −10 %, company +9 %, advisory +8 %, as the re-scoring predicted (−8, +7, −6, +8). 40 more Haiku games (2026-12-11, same layouts rotated), 60 in all: board −9 %, company +7 %, fund −5 %, advisory +8 % (each about ±2 %). With 60 more at mixed tables and the ordinary control, 120 in all: −10 %, +6 %, −5 %, +9 %; at the mixed tables the fund gains the most by playing competitively (+24 points per setup over a cooperative fund; the board +7, company +12, advisory +7).
- **Reflect:** Kept: every role is within ±10 % of the mean for language-model players and for bots; a nature cell of value 0 doing well now pays 1, so the habitat layer is worth a little less over a guess, and the judge still finds the company's site well a flat 10 a round regardless of health.

### AR-139 · Farm advisory score · 1 plus the yield for each farm doing well, instead of the yield alone
> branch: layer-health · scale: minor · parents: AR-138 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With the fund paid 1 more per cell (AR-138) the advisory, already the weakest role for greedy bots (−19 %, −24 % on board B), fell to −25 %; pay it the same 1 per farm doing well, so the two block powers score alike and the bots' role gap closes too.
- **Act:** Rule set let-in v15: the advisory scores 1 plus its block's yield for each live farm at a good level (`perFarm`); the role card's two examples now show 4 and 2 squares.
- **Observe:** Screened with AR-138 (100 runs): greedy points +5 %, −10 %, +9 %, −5 % of the mean (board B +7 % to −11 %), but a table caring a little collapsed in 68 % of setups on B against 50 % on A, outside the boards' 15-point parity, most often on the Farms bar (fixed by AR-140). In the full run and the 20 Haiku games, as AR-138: the advisory +8 % of the mean for language-model players (was −9 %; also +8 % in all 60 games), −6 % for greedy bots (was −19 %).
- **Reflect:** Kept: both block powers now pay 1 per cell doing well plus their layer value.

### AR-140 · Board matching · Board B moves one level from the flooded farm B5 to the dry farm D5
> branch: layer-health · scale: minor · parents: AR-139 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With AR-138 and AR-139 a table caring a little collapsed in 68 % of setups on B and 50 % on A; B's farms failed more often (the Farms bar was lowest in 71 of 100 setups). B has flooded farms at 4 and dry farms at 1, so move one level from a flooded farm to a dry one, the total water and the start health unchanged, and expect B to fall back near A.
- **Act:** Board B version 7 (scenario version 7): B5 4 → 3, D5 1 → 2. Start health 65.3 % (groundwater) as before; the Farms bar starts at 75.0 % instead of 65.6 %.
- **Observe:** Screened (100 runs of the caring table, A stays at 50 %): moves in row 5 gave 55–60 % on B (B5 → D5 57 %, C5 → D5 58 %, B5 → E5 60 %, both B5 → D5 and C5 → E5 55 %), others 63–68 % (A4 → D4, A6 → D6). Full run (2026-12-11, 100 runs per bot): caring a little 53.5 % (A 50 %, B 57 %), greedy 96 % (92 % on A, 100 % on B), the oracle never (88.9 %); no table with one odd seat out collapses; separated tables that share no layer end 7.2 points below the oracle (aligned 4.9, sharing only the forecast 1.9). In the 20 Haiku games separated tables end higher on both boards (A 62.9 % against 50.4 %, B 54.4 % against 47.5 %); with 40 more games the difference shrinks (60 games: separated 55.3 % against aligned 50.7 %, paired +4.6 points, p ≈ 0.03, dz 0.28; A 59.3 % against 54.8 %, B 51.4 % against 46.6 %). For language-model players board B ends about 8 points below A in both conditions and collapses about twice as often (aligned 57 % against 27 %). 60 more games (2026-12-11): tables with 1, 2 or 3 competitive seats beside cooperative ones (12 each) and four ordinary seats (24, the control). Over all 120 the separated advantage is +1.6 points (p ≈ 0.36): the control shows none (aligned 54.2 %, separated 51.3 %), nor do the mixed tables (−2.5 to +0.7); only all-competitive (+8.9) and newcomer (+12.5) tables show it. Health falls 57, 55, 52, 49, 42 % from 0 to 4 competitive seats, and collapse jumps (to 58 %) only when all four compete. A competitive seat keeps 4 to 11 points per setup more than a cooperative one at the same table, but an all-competitive table keeps the fewest (23 per seat against 32; a collapsed setup keeps 0). Board B collapses in 63 of 120 LLM setups, A in 16.
- **Reflect:** Kept: the smallest move that brings B within the target; whether real players find the two boards alike is for the pilot.

### AR-141 · Health forecast · Counts the plans on the table, for the uses in play
> branch: table-forecast · scale: major · parents: AR-140 · date: 2026-12-14 · evidence: agent run · status: discarded

- **Plan:** The health forecast (AR-74) counts only the player's own use and lets every province it does not reach dry, so it ignores what the table agreed in the proposal part (AR-130); count the uses on the table for the other players (each one's announced plan or the proposal made to it), say that nobody has to follow them, and expect players to judge the agreed plan better, competitive players leaving it more often than cooperative ones.
- **Act:** Tried with language-model players only, not built in the app: before locking in, each seat saw the uses in play for it (aligned: its announced plan; separated: the proposal made to it and its own intended use) and passing, each with the health if the others do what is on the table, the health alone and its own points, and said whether it followed the table's plan and why; 8 cooperative and 8 competitive Haiku games on rule set v15 with board B version 7, against the 24 cooperative and competitive games of AR-140.
- **Observe:** Following the table's plan stayed as before (cooperative 76 % of moves aligned and 60 % separated, against 73 % and 70 %; competitive 87 % and 64 %, against 88 % and 65 %), and so did health and collapses (cooperative 56.5 % against 56.8 %, 5 of 16 setups against 7 of 24; competitive 42.6 % against 41.9 %, 9 of 16 against 14 of 24); but cooperative players passed in 12 % of aligned moves and 17 % of separated ones (8 % and 2 % before; competitive 3 % against 1 %), and those passes gave up about 9 points of health against the best move with the others' moves fixed, against 5 to 6 for other moves: the forecast weighs only the player's own layer, so their own use can look harmful and passing safe ("the proposed well would push health below the 50 % line, so I pass"), and separated cooperative tables fell to 53.5 % (aligned 59.5 %). Competitive players left the table's plan no more often than cooperative ones. Two probes that listed every possible use instead (ranked by the forecast alone, or with the table's plan) cut following to 31 to 51 %, the players searching the list for a slightly better figure.
- **Reflect:** Discarded: the plans on the table bring no gain in these games and invite costly passes that hit one condition harder, so the forecast stays the bars with your own plan (AR-74) and the language-model games keep that view; pending for the pilot, whether real players also pass when their own-layer forecast shows their use lowering health.
