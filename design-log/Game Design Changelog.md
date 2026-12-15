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

- **Plan:** Start from the test game already in the research harness and see what it offers the thesis.
- **Act:** Took it as it is: a grid of squares with one sub-square per knowledge type, propose and decide actions, and aligned or dissociated K/P labels per seat.
- **Observe:** Every seat has the same action (a big gain on one sub-square, a small loss on the other three), and each decision changes the knowledge scores at once.
- **Reflect:** Good for exercising the harness, but no power differs from another, so it can't carry a polycentric design.

![Test game map (5 × 5): each square holds four knowledge sub-squares; numbers are the seat's own type, hatched = proposed, filled = decided.](images/harness-test-game.png)

### AR-01 · Requirements · Minimum requirements before any rule
> branch: main · scale: minor · parents: AR-00 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Turn the thesis, its sub-questions and the data needs into a checklist the game must pass before I pick any rule.
- **Act:** Wrote Game Requirements v1: about eighty functional and non-functional requirements, each tied to a source and marked Must or Should.
- **Observe:** The test game clashed with the list in three places: knowledge changes during play, all seats share one action, and actions resolve one by one.
- **Reflect:** Every later variant gets checked against the Must list, which keeps each design choice tied to the research question.

### AR-02 · Base game · Design from scratch
> branch: from-scratch · scale: major · parents: AR-01 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Decide whether the thesis game should grow out of the harness test game.
- **Act:** Cut every reference to the test game from the requirements, keeping only the harness plumbing: knowledge filtering, K/P labels and the event log.
- **Observe:** Design review confirmed the test game was only ever built to exercise the harness.
- **Reflect:** The design now starts from the requirements alone, so map, powers and scores can take any form.

### AR-03 · Theme · Water management in a fictional place
> branch: from-scratch · scale: minor · parents: AR-02 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Pick a theme that can be stripped off, fits Hood's four tools and keeps the thesis clear of the Ecopoly project.
- **Act:** Chose water management in a fictional place, as a skin of names, art and colours only; no numbers or rules live in the theme.
- **Observe:** Water management has a real actor for each of the four tools, while forestry would overlap with Ecopoly.
- **Reflect:** The abstract version stays the reference, and the A/B map pilot tests whether the skin changes play.

### AR-04 · Knowledge form · One tool's effectiveness per cell
> branch: effect-layers · scale: major · parents: AR-03 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-24

- **Plan:** Find one rule for all four knowledge layers that ties each layer tightly to one power.
- **Act:** Made every layer a Low/Mid/High map of how well one tool works in each cell; aligned players see their own tool, separated players someone else's.
- **Observe:** The rule fits in one sentence, and a script can score any proposal against the knowledge map.
- **Reflect:** All four layers share one form, so knowledge differs only in content, never in shape or resolution.

### AR-05 · Map size · 6 × 6 cells
> branch: effect-layers · scale: minor · parents: AR-04 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Pick a grid small enough to brief quickly but too big for anyone to cover alone.
- **Act:** Set the map to 6 × 6, 36 cells.
- **Observe:** With the handful of uses each player gets per condition, one player touches under a fifth of the map, so hidden knowledge keeps its value.
- **Reflect:** Kept; 36 cells also split evenly into four 3 × 3 blocks if a coarser unit is needed.

### AR-06 · Cell state · Water 0–10 with refill and permanent drying
> branch: effect-layers · scale: minor · parents: AR-05 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-20

- **Plan:** Give the shared map a resource that can be overused and can recover.
- **Act:** Each cell holds 0–10 water, refills by 1 a round and dries out for good at 0.
- **Observe:** Permanent drying makes overuse cost something lasting, but water is the only thing on the map.
- **Reflect:** With a single stock every action is either a take or a give, so the game has an obvious right answer.

### AR-07 · Shared score · Total water as a share of the maximum
> branch: effect-layers · scale: minor · parents: AR-06 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-22

- **Plan:** Give the group one visible number for the state of the map.
- **Act:** Defined map health as total water as a share of the maximum, shown to everyone.
- **Observe:** Each power always pushes the number the same way, so every action's effect on the group is obvious.
- **Reflect:** A fixed sign per action removes the judgement the game is meant to ask for.

### AR-08 · Power set · Four Hood tools on single cells
> branch: hood-tools · scale: major · parents: AR-07 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-23

- **Plan:** Give each seat one Hood tool, as a different kind of action on the same cells.
- **Act:** Organisation pumps a cell, authority grants standing licences, nodality promotes or warns, and treasure funds water from a budget.
- **Observe:** The actions differ in timing (one-off, standing, through people, from a budget), but promote and pump play almost alike.
- **Reflect:** All four hit one cell at a time, so they differ less than the Hood tools they stand for.

### AR-09 · Private score basis · Own points plus a share of map health
> branch: hood-tools · scale: minor · parents: AR-08 · date: 2026-11-27 · evidence: feedback · status: discarded

- **Plan:** Tie private interest to the map so the resource matters to each player.
- **Act:** Set the private score to one's own tool points plus a weighted share of final map health, with treasure income rising with health.
- **Observe:** Design review rejected it: the private score should only show how well a player used their own power.
- **Reflect:** Mixing the shared score into the private one hides the trade-off the game should make visible.

### AR-10 · Uses per round · Two actions per player per round
> branch: hood-tools · scale: minor · parents: AR-09 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-79

- **Plan:** Set how often each player acts so a condition gives enough decisions to analyse.
- **Act:** Every player gets 2 uses of their power per round, so 6 over a three-round condition.
- **Observe:** Six uses leave most cells untouched by any one player, but two province-wide rules in one round may be too strong.
- **Reflect:** Kept; the paper test checks whether two uses a round of a blunt power is too much.

### AR-11 · Round sequence · Talk, lock in, resolve together
> branch: hood-tools · scale: minor · parents: AR-10 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-89

- **Plan:** Stop whoever acts first or last from getting an edge.
- **Act:** Each round players talk and propose, then lock in, and everything resolves at once in a fixed order with shortfalls shared equally.
- **Observe:** Turn order no longer matters, and the summary screen between rounds is a clean point to record the map.
- **Reflect:** Kept; the round summary is the unit of the longitudinal record.

### AR-12 · Private score basis · Only the effectiveness of one's own power
> branch: hood-tools · scale: minor · parents: AR-11 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Make the private score independent of the shared one, so a player can win personally at the group's expense.
- **Act:** The private score is now only the points earned through one's own power, with no shared bonus and no health-linked income (S9).
- **Observe:** The only links left between the two scores are the loss condition and cells that can no longer be used.
- **Reflect:** Players now have to weigh their own score against the map's survival over several rounds, which is the intended dilemma.

### AR-13 · Loss condition · Collapse line on the shared score
> branch: hood-tools · scale: minor · parents: AR-12 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Give the shared score real stakes without feeding it into private scores.
- **Act:** Drew a collapse line on the health bar: if health ends below it, everyone loses, whatever their private score (S4, V10).
- **Observe:** A player who knows they're behind may prefer a collapse, unless the others' private scores stay hidden during play.
- **Reflect:** Kept, with private scores hidden until the end of each condition.

### AR-14 · Collapse check · Once, at the end of the condition
> branch: hood-tools · scale: minor · parents: AR-13 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Decide when the collapse line is checked.
- **Act:** Check it once at the end of each condition, not after every round.
- **Observe:** All three rounds always get played, so every group gives full data, and permanent damage still makes early mistakes count.
- **Reflect:** Kept; the last round may turn into "how much can we still take", but that applies to both conditions equally.

### AR-15 · Action modes · A "for yourself" and a "for the map" mode
> branch: two-modes · scale: major · parents: AR-14 · date: 2026-11-27 · evidence: feedback · status: discarded

- **Plan:** Make every use of a power a direct choice between one's own score and the map.
- **Act:** Gave each power two modes: one earns points and costs water, the other earns nothing and protects or adds water.
- **Observe:** Design review rejected it for drawing too clear a line between helping and hurting the shared score.
- **Reflect:** The dilemma should come from where and when a single action lands, not from a labelled choice.

### AR-16 · Knowledge form · Payoff of a "for yourself" use
> branch: payoff-layers · scale: major · parents: AR-15 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Make each knowledge layer measure exactly how effective its power is.
- **Act:** Each layer now shows how much a "for yourself" use pays in each cell; "for the map" effects are fixed and public.
- **Observe:** Telling a separated player where their power pays now helps a rival's score and the map at once, so sharing or withholding becomes a built-in choice.
- **Reflect:** Dropped with the two-mode branch, since this meaning only exists when the modes do.

### AR-17 · Treasure budget · Six coins per condition
> branch: treasure-budget · scale: major · parents: AR-16 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Give the treasure seat a power shaped by budgeting rather than by place.
- **Act:** Treasure gets 6 coins per condition, at most 3 a round, to spend on investing or restoring.
- **Observe:** Investing played like pumping, and a flexible budget broke the rule of equal uses per round (P6).
- **Reflect:** Dropped with the two-mode branch; treasure needs an action with a shape of its own.

### AR-18 · Action modes · One action per power, effect set by context
> branch: single-action · scale: major · parents: AR-14 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Get rid of any fixed split between actions that help and actions that hurt the shared score.
- **Act:** Each player has one action whose effect depends on where it lands, the state of the map and what the others do.
- **Observe:** On paper every action helps the system in some states and harms it in others: draining saves flooded farms but dries out nature.
- **Reflect:** Kept; judging whether an action is good now takes other players' knowledge, which is what the study measures.

### AR-19 · Map grouping · Four provinces of 3 × 3
> branch: single-action · scale: minor · parents: AR-18 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Give the map a coarse unit that a blunt power can act on.
- **Act:** Grouped the 36 cells into four provinces of 3 × 3.
- **Observe:** Provinces give the authority seat a natural scale, and knowledge zones can cross their borders.
- **Reflect:** Kept; a rule covering a whole province can never fit every cell in it, and that's the point.

### AR-20 · Cell state · Land use with five water levels
> branch: single-action · scale: minor · parents: AR-19 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-56

- **Plan:** Make the land itself pull two ways, so no water level is simply good.
- **Act:** Each cell has a land use (Farm or Nature) and a water level from Parched (1) to Flooded (5); farms do best at 2–3, nature at 3–4, and parched nature is lost for good.
- **Observe:** Only Moist (3) suits both, so most changes help one land use and hurt the other.
- **Reflect:** Kept; lost nature carries damage from round to round.

### AR-21 · Weather · Per province per round, forecast a round ahead
> branch: single-action · scale: minor · parents: AR-20 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-31

- **Plan:** Add an outside driver so the map changes even when nobody acts.
- **Act:** The board file sets wetter, normal or drier weather per province per round, shown to everyone a round ahead.
- **Observe:** Weather gives draining and retaining a purpose and keeps pressure on the map, but it's one more concept in a five-minute briefing.
- **Reflect:** Kept for now, and the first thing to cut if the paper test shows overload.

### AR-22 · Shared score · System health is the weakest of three bars
> branch: single-action · scale: minor · parents: AR-21 · date: 2026-11-27 · evidence: desk analysis · status: kept

- **Plan:** Make the shared score reflect the whole system, not one stock.
- **Act:** System health is the lowest of three bars: the groundwater reserve, the share of farms at a good level and the share of nature alive.
- **Observe:** The weakest bar keeps changing as players act, so the same action helps one round and hurts the next.
- **Reflect:** Kept; taking the minimum is what removes each action's fixed help-or-hurt sign.

### AR-23 · Power set · Each power acts at its own scale
> branch: power-scales · scale: major · parents: AR-22 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Let powers differ in scale as well as kind, with authority as a strong but blunt instrument.
- **Act:** Gave the water board a standing province rule (Drain, Hold, Retain), the water company a well with spill-over, the nature fund a two-cell parcel and the farm advisory a row or column campaign (P2, P6).
- **Observe:** The four powers now differ in reach and in how long they last: standing, one-off, irreversible, and reliant on people taking advice.
- **Reflect:** Kept; agent runs still have to show that one use of each power carries comparable weight (V2).

### AR-24 · Knowledge form · Each layer is a different view of the map
> branch: map-views · scale: major · parents: AR-23 · date: 2026-11-27 · evidence: feedback · status: kept

- **Plan:** Make each knowledge layer a different kind of map, at a different resolution.
- **Act:** The water board sees ground-type zones, the water company sparse well sites, the nature fund habitat value per cell and the farm advisory trust per 2 × 2 block (K5).
- **Observe:** A separated player has to translate what they know before it helps anyone, e.g. turning ground zones into "drain this province".
- **Reflect:** Kept; that translation is the talk the study measures, and agent runs must show the layers are worth the same (V1).

### AR-25 · Private score measures · One measure per power, in its own terms
> branch: map-views · scale: minor · parents: AR-24 · date: 2026-11-27 · evidence: desk analysis · status: superseded by AR-77

- **Plan:** Tie each private score to how well that seat's own power worked.
- **Act:** The water board scores cells that match their ground ideal, the company water delivered, the fund bought habitat still alive and the advisory farms that followed advice.
- **Observe:** The water board's measure captures institutional fit, but with standing effects some scores also move with other players' actions.
- **Reflect:** Kept; shared attribution for standing powers is accepted and reported as a limitation.

### AR-26 · Weather · Remove weather
> branch: map-views · scale: minor · parents: AR-25 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Make players' actions the only cause of the next round's map.
- **Act:** Removed weather, so water only enters or leaves the map through player actions.
- **Observe:** Every change in the bars can now be traced to a player, but water can only fall, and a group that does nothing keeps its map.
- **Reflect:** The removal only works together with steps AR-27 to AR-30, so it stays open until they're tested.

### AR-27 · Power set · Water board rule becomes Drain, Hold or Let in
> branch: let-in · scale: major · parents: AR-26 · date: 2026-11-27 · evidence: feedback · status: superseded by AR-82

- **Plan:** Give the system a source of water now that weather is gone.
- **Act:** Replaced Retain with Let in, which brings river water into a province.
- **Observe:** The water board now holds the only tap, which may make it the hub of play by design (V5), so weather came back as a second source (AR-31). Let in survived every later review of the board and is now a ▲ chip on its province's tiles (AR-55).
- **Reflect:** Kept; with weather back, nature parcels that hold water aren't needed as a second source.

### AR-28 · Starting board · Wet and dry provinces at the start
> branch: let-in · scale: minor · parents: AR-27 · date: 2026-11-27 · evidence: playtest · status: kept

- **Plan:** Give draining a purpose without weather to cause floods.
- **Act:** Some provinces start wet or flooded and others dry, with dry-ground zones running through the wet ones.
- **Observe:** The board now carries all the variety between provinces, which also makes boards easier to match across groups (V7). In playtests the wet and dry provinces gave draining and letting in a purpose, and groups needed each other's knowledge to work the board.
- **Reflect:** Kept; the boards keep their wet and dry provinces.

### AR-29 · Starting health · Just below the collapse line
> branch: let-in · scale: minor · parents: AR-28 · date: 2026-11-27 · evidence: playtest · status: discarded

- **Plan:** Make doing nothing a losing strategy.
- **Act:** Set starting health just below the collapse line, so the group has to act to survive (V10).
- **Observe:** Every action can now help as well as hurt, but a fully predictable map lets one player plan everyone's moves. Playtests then found a 50 % line too hard to stay above, so it came down to 30 % (AR-67); the boards now start well above it, but doing nothing still loses once untended provinces dry out (AR-86).
- **Reflect:** Discarded for now; starting just below the line may come back if the boards are rebuilt for the 30 % line (AR-67).

### AR-30 · Shared score · Health is the lower of Food and Nature
> branch: let-in · scale: minor · parents: AR-29 · date: 2026-11-27 · evidence: desk analysis · status: discarded

- **Plan:** Remove a bar that would only move one way once weather is gone.
- **Act:** Dropped the Water bar, so system health is the lower of Food and Nature.
- **Observe:** Water now matters only through the levels farms and nature need, so pumping helps a flooded area and hurts a dry one.
- **Reflect:** Open; it also takes one concept out of the briefing.

### AR-31 · Weather · A random third wetter, a third drier each round
> branch: let-in · scale: minor · parents: AR-30 · date: 2026-11-29 · evidence: feedback · status: kept

- **Plan:** Bring back an outside source of water, so the water board no longer holds the only tap and isn't the hub of play by design (V5).
- **Act:** Each round a fresh random draw makes a third of the cells wetter, a third drier and leaves the rest alone, on top of the wet and dry starting provinces (AR-28).
- **Observe:** Water now reaches the map without any player, so Let in is one source among several and draining and holding matter again. In design review, weather resolving together with the players' uses didn't read as a forecast, so it now hits at the start of the next round (AR-59).
- **Reflect:** Kept; it replaces AR-21's province weather, and whether every group gets comparable rounds (V7) is still to be checked.

### AR-32 · Action input · Act from a cell card
> branch: let-in · scale: minor · parents: AR-31 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-38

- **Plan:** Make it clear what a player is about to do by starting every action from the cell where it lands, not from a tool picked first.
- **Act:** Swapped the Plan use and Propose tool buttons for a card that opens on a clicked cell and offers "Plan here" (D) or "Propose for the [power]" (P), then the power's options and a confirm button.
- **Observe:** Every action now starts from a cell, so the click that used to pick a tool (`tool_select`) is now a choice inside the card, which changes what that event means in the data.
- **Reflect:** Open; from this step on the analysis must read `tool_select` as a choice in the card, not a mode switch.

![Before: a tool is chosen first from the bar above the map (Plan use, Propose).](images/tool-modes-before.png)

![After: clicking a cell opens its card, with "Plan here" and "Propose for the Water board".](images/cell-card.png)

### Merge · let-in · Let in, the wet and dry boards and the random weather join the design
> date: 2026-12-02

### AR-33 · Round forecast · Next round as a sum, with the other players unknown
> branch: player-screen · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-39

- **Plan:** Let players work out how a cell will change next round from what they know, leaving the other players' moves unknown.
- **Act:** The cell card adds up next round's water as badges (now, weather, standing rule, your own plan, and an unknown for the other three), using the real round rules and only the player's own uses.
- **Observe:** Weather and the standing rule show as separate causes, the sum is the same in both conditions and never recorded, and a campaign's effect stays uncertain ("−1?") for anyone without the trust layer.
- **Reflect:** Open; the paper tests check whether players plan with the sum, and whether it makes it easier for one player to plan everyone's moves (AR-29).

![The card for B2: 3 now − 1 weather − 1 for the drain being planned ± ? for the other three powers, heading for 1 ± ?.](images/cell-card-forecast.png)

### AR-34 · Others' badges · A "?" only where a power can still change the cell
> branch: player-screen · scale: minor · parents: AR-33 · date: 2026-11-29 · evidence: desk analysis · status: superseded by AR-40

- **Plan:** Show on each cell which other players could still change it, without showing what they'll do.
- **Act:** Each cell carries one badge per power: the player's own effect, and a "?" for each other power that can still reach it (campaigns skip nature, pumps and purchases skip bought land), hatched where that power has a proposal.
- **Observe:** The board now shows which roles matter for each cell; before, players had to work that out from the rules.
- **Reflect:** Open; the hint is public and the same in both conditions, but it may make it easier to know whom to talk to.

![Badges under each cell: "?" per other power that can still reach it, hatched where a proposal lands (B4, C4, D4).](images/others-badges.png)

### AR-35 · Player identity · Players shown by their power's colour and icon
> branch: player-screen · scale: minor · parents: AR-34 · date: 2026-11-29 · evidence: playtest · status: kept

- **Plan:** Give each player one visual identity on the player screen instead of two competing ones.
- **Act:** Removed seat colours from the player screen, so every player, proposal and piece is marked by its power's colour and icon (letters in the abstract skin), with the seat number in small text.
- **Observe:** The old screen put a seat dot and a power swatch in different colours side by side; now one colour links a player in Around the table to their pieces on the map and their uses in the results. In playtests players knew each other by role and matched players to pieces and uses by colour and icon.
- **Reflect:** Kept; players are known by their role first.

![Between rounds: each player, piece and use in the results carries its power's colour and icon.](images/role-colours-and-icons.png)

### AR-36 · Proposal adoption · One click to plan a proposal made for you
> branch: plan-this · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: feedback · status: kept

- **Plan:** Make it easy to act on a proposal someone made for your power.
- **Act:** Added a "Plan this" button next to each proposal made for you, which puts that use into your next empty use in one click.
- **Observe:** Taking up someone's proposal now costs one click while planning by hand takes several, so the button may raise adoption. I reviewed it later and kept it, building the proposal feed (AR-92) round it; not piloted yet.
- **Reflect:** Kept; the analysis of how proposals turn into uses must allow for this lower cost, and the pilot should check whether the button biases adoption and remove it if so.

!["Proposed for you" under the player's uses, with the Plan this button.](images/plan-this-button.png)

### AR-37 · Sharing prompt · Separated players told to share what they know
> branch: share-prompt · scale: major · parents: AR-32 · date: 2026-11-29 · evidence: desk analysis · status: open

- **Plan:** Make sure a separated player knows their knowledge layer is useful to someone else.
- **Act:** When a player's layer fits another role, the role card and the popup at the start of a setup say "tell them, and propose uses for them"; this only happens in the separated condition.
- **Observe:** Only one condition gets an instruction to communicate, so the prompt alone may raise talk and proposals there.
- **Reflect:** Pending; before the next pilot, decide whether it stays, gets neutral wording, or gets a matching instruction in the aligned condition, since as it stands it could skew the sessions.

### AR-38 · Action input · Choose the move under the board, then click a cell
> branch: player-screen · scale: minor · parents: AR-35 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** Make it clear before the click what a use will do, and keep cards and popups off the board during play.
- **Act:** Swapped the cell card for a bar under the board where the player first picks Plan or Propose and an option. Pointing outlines what the use would reach, in red where it can't go; a click plans it, while a proposal waits for Propose or Cancel.
- **Observe:** Choosing before the click is back, as before AR-32, so `tool_select` is a mode switch again, a plan's `action_draft` opens and confirms in one click and `region_inspect` is no longer sent. Review kept the one-click placing, but the dotted outlines cluttered the board, so reach became lifted tiles (AR-44) and the choice moved to the action pool (AR-41).
- **Reflect:** Kept; read `tool_select`, `action_draft` and `region_inspect` by date in the analysis (DATA-TYPES).

![Before: clicking a cell opens its card, with "Plan here" and "Propose for the Water board".](images/cell-card.png)

![After: the move is chosen under the board (Plan, Run a campaign, along a row, Irrigate); pointing at B2 outlines row 2 and the line under the board says what a click does.](images/choose-point-place.png)

### AR-39 · Round forecast · Your own effect on the board, and where the pointed cell is heading
> branch: player-screen · scale: minor · parents: AR-38 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-68

- **Plan:** Show what the player's own uses do to the board without a sum to read in a card.
- **Act:** Dropped the sum. Each cell a use reaches gets a badge with the player's own effect (−1, +1, +1? for a campaign that may not be followed, ◆ for a purchase), plus hollow droplets for the levels it adds or takes. The line under the board says where the pointed cell is heading.
- **Observe:** In review the hollow droplets were confusing and went (AR-65). A design run then found that a tile mixed what the cell is now with what will happen to it, and showed only the player's own share of the change, so the forecast became a next-round strip at the foot of every tile (AR-68).
- **Reflect:** Superseded by AR-68; the forecast still applies the real round rules to the player's own uses and is never recorded.

![Before: the card for B2 adds up 3 now − 1 weather − 1 for the drain being planned ± ? for the other three powers.](images/cell-card-forecast.png)

![After: the planned campaign along row 2 shows filled +1 badges, the one under the pointer (row 5) outlined ones, and the line under the board where E5 is heading.](images/own-effect-badges.png)

### AR-40 · Others' badges · No badges for the other powers
> branch: player-screen · scale: minor · parents: AR-39 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-69

- **Plan:** Put less on each cell, so the player's own effect is the one badge to read.
- **Act:** Removed the "?" badge for each other power from every cell. The other players' proposals now show only as their dashed pieces.
- **Observe:** In review, with no mark for the others, players forgot that other people's uses change a cell too, so a grey ? came back in every next-round strip (AR-69): one on every tile rather than one per power.
- **Reflect:** Superseded by AR-69; the board still doesn't say which power can reach a cell, so working out whom to talk to is left to the players in both conditions.

![Before: a "?" per other power that can still reach each cell, hatched where a proposal lands.](images/others-badges.png)

![After: one badge per cell, the player's own effect; the other players' proposals are dashed pieces (the well at B1, the purchase at A5 and A6).](images/board-own-effect-only.png)

### AR-41 · Play screen layout · Shared information on top, the action pool at the left, the hand at the bottom
> branch: player-screen · scale: minor · parents: AR-40 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-93

- **Plan:** In review the board and the areas round it were crowded, with different kinds of information mixed together. Give each kind a fixed place at the table, so a player can tell what something is from where it sits, without a title.
- **Act:** Split the play screen into three areas: what everyone shares along the top, the far side of the table; the action pool in a rail left of the board; the player's hand along the bottom. The left column, the right-hand mat and the legend under the board are gone.
- **Observe:** The three places held through the next review, but the areas still took room from the board, so they were cut down to icons whose cards pull up over it (AR-42).
- **Reflect:** Kept; the information cards build on this layout (AR-42).

![Before: health and the players in a column at the left, the mat at the right, the hand and the legend under the board.](images/own-effect-badges.png)

![After: shared information along the top, the action pool in a rail left of the board, the player's hand along the bottom.](images/reach-lifts.png)

### AR-42 · Information cards · Only icons round the board; pointing pulls a card up over it
> branch: player-screen · scale: minor · parents: AR-41 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** Make the board bigger by keeping only icons round it, and show details when the player asks, like picking up an information card at a real table.
- **Act:** Every area round the board shows only tabs, an icon plus a number where it helps. Pointing at a tab slides its card out over the board and a click pins it. Knowledge, results and facilitator messages open by themselves. Cells grow by about an eighth.
- **Observe:** In playtesting players checked health and the others' state by pointing at the tabs, without being shown how.
- **Reflect:** Kept; opening a card still isn't recorded, so the analysis can't see who looked at what.

![The knowledge card pulled up by itself at the start of Setup 1, over the board's corner, with Got it.](images/knowledge-card-pulled-up.png)

![Pointing at the health tab drops its card over the board.](images/shared-health-card.png)

![Pointing at the Row tile in the action pool slides out what it does.](images/action-pool-card.png)

### AR-43 · Board look · Cells as tiles on an edge, water as droplet tokens
> branch: player-screen · scale: minor · parents: AR-42 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-53

- **Plan:** Make the board read as tiles with tokens on them, and take the empty outlines off every cell so there's less to read.
- **Act:** Each cell is a tile on a thin edge. Water shows only the droplets a cell has, one per level, with no outlines for the levels it lacks. Ghost droplets still show what the player's own uses add or take, and droplets lost between rounds linger as faint ghosts. Nothing on a tile is dashed any more.
- **Observe:** In review the tiles on an edge stayed, but a tile's information came in five different forms, some outside the tile, so every tile got the same slots (AR-53). The droplets later went back into five fixed slots, with a faint dot for an empty one, to show the good levels (AR-70).
- **Reflect:** Superseded by AR-53; the tiles and their edge remain.

![Before: five droplet slots per cell, empty ones outlined.](images/own-effect-badges.png)

![After: tiles on an edge carry only the droplets they have.](images/reach-lifts.png)

### AR-44 · Reach display · The tiles a use reaches lift and the rest of the board dims
> branch: player-screen · scale: minor · parents: AR-43 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** In review the dotted selection outlines made the board a mess. Show what a use would reach without drawing any outline.
- **Act:** Pointing lifts the tiles a use would reach on an edge in the power's colour and dims the rest; where it can't go, the tiles stay down, washed red, and the hand says why. This replaces AR-38's outlined reach.
- **Observe:** Later reviews kept the lift and built on it: chips lift with their tile (AR-54), and proposals open from small rings into chips when their tile lifts (AR-71).
- **Reflect:** Kept; lifting is how the board shows a use's reach and the proposals on a tile.

![Before: the reach of a campaign along row 5, outlined in teal over every cell.](images/own-effect-badges.png)

![After: the tiles of row 5 lift on a teal edge and the rest of the board dims.](images/reach-lifts.png)

![After: a third use cannot go anywhere: column A stays down, washed red, and the hand says why.](images/reach-blocked.png)

### AR-45 · Pieces · Proposals see-through, nothing dashed, no rings round a well's cells
> branch: player-screen · scale: minor · parents: AR-44 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-54

- **Plan:** Take the dashed lines and rings off the board while still telling a proposal from a planned use.
- **Act:** A proposal is now the same piece as a planned use, only see-through, thinner and not dashed, and planned fences are solid. A well no longer rings the cells it pumps from; pointing at its proposal lifts them (AR-44).
- **Observe:** In review a use's piece still sat on one tile, straddled two as a fence or sat as a pill beside the province, and the cells beside a well showed nothing of it. So every use became a chip on each tile it reaches (AR-54); proposals stayed see-through, as outlined chips.
- **Reflect:** Superseded by AR-54; nothing on the board is dashed.

![Before: dashed pieces for the others' proposals (the well at B1, the purchase at A5 and A6).](images/board-own-effect-only.png)

![After: the others' proposals as see-through pieces (the well at F2, the purchase of C2 and C3, the rule beside North-west), listed on the proposals card.](images/proposals-see-through.png)

### AR-46 · Trust layer display · Blocks framed by a faint ruled line instead of a dashed one
> branch: player-screen · scale: minor · parents: AR-45 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-50

- **Plan:** The trust layer drew a dashed box round each 2 × 2 block, which covered the board in dotted boxes for whoever holds it. Keep the blocks readable with less on the board.
- **Act:** Each block now has a faint solid frame in Kd's colour, with its level tag (H, M, L) at full strength in the centre as before. What the layer says is unchanged.
- **Observe:** The trust layer went with AR-48 before the frames could be tested, and the design review counted the tags across the gaps between tiles among the information sitting outside the tiles (AR-53).
- **Reflect:** Superseded by AR-50; the crop-yield layer is drawn inside the tiles instead.

![Before: dashed teal boxes round every 2 × 2 block.](images/own-effect-badges.png)

![After: faint ruled blocks with their level at the centre.](images/proposals-see-through.png)

### AR-47 · Power set · Farm advisory advises a wet or dry crop for a block instead of a row or column campaign
> branch: crop-advice · scale: major · parents: AR-32 · date: 2026-12-02 · evidence: playtest · status: superseded by AR-82

- **Plan:** The campaign was the hardest power to play: two choices before a click, an outcome hanging on whether farmers followed, a reach across three trust blocks. Give the advisory a power shaped like the others and expect it to be as easy to plan and propose as a well or a parcel.
- **Act:** The advisory picks a 2 × 2 block and a Wet or Dry crop; for that round the block's farms do well at 3–4 (wet) or 1–2 (dry) instead of 2–3, and the water doesn't change. Crops are resolution step 4 in `let-in` v2, and AR-23's "depends on people following" is gone (P2, P6).
- **Observe:** The crop use survived every later review, drawn first as tokens and then as chips on its block's farms (AR-51, AR-54). Playtesting found the good levels too narrow, so a wet crop now does well at 2–4, with dry still at 1–2 (AR-66).
- **Reflect:** Kept, with AR-66's crop levels; whether a crop use weighs about as much as a well (V2) is still for agent runs.

![Before: a campaign along row 5 lifts the whole row, nature cells included, and its line runs between the tiles.](images/reach-lifts.png)

![After: a wet crop pointed at block E1:F2 lifts only the block's three farms; each badge says whether the farm will do well on it.](images/crop-reach.png)

### AR-48 · Knowledge form · Farm advisory's layer is crop yield per block instead of trust
> branch: crop-yield · scale: major · parents: AR-47 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Trust was the only layer that decided whether a use worked at all; the others only set what a use is worth to its owner. Make Kd's layer work like the rest, so an advisory without it can still forecast its uses exactly, and the holder's advice is about where a crop pays.
- **Act:** The layer is now each 2 × 2 block's crop yield, Low, Medium or High (1–3), at AR-24's block resolution and drawn where trust was, so both boards hold about the same total yield (V7). Every player now gets the same forecast and the campaign's "+1?" is gone (K5).
- **Observe:** In let-in v6 agent runs, LLM holders of crop yield in the separated setup turned it into advice as readily as the other layers, and most proposals were played as proposed. But the advisory's best block pays only about half to two-thirds of what a well on a well site does, so yield is worth less than the well sites (V1).
- **Reflect:** Kept as the advisory's layer; the value gap between the layers goes to the power and knowledge balance work (V1).

![After: the crop-yield squares (one per point) on the farms of each block, seen by the advisory.](images/crop-tokens.png)

### AR-49 · Private score measures · Farm advisory scores the yield of advised farms that do well
> branch: crop-yield · scale: minor · parents: AR-48 · date: 2026-12-02 · evidence: desk analysis · status: superseded by AR-84

- **Plan:** Keep the advisory's score in its own terms (AR-25) now that its power is a crop and its layer is yield.
- **Act:** Each round the advisory earns the block's yield for every farm it advised that ends the round doing well on its crop, so two such farms on a yield-3 block earn 6. The resolution records the farms, which ones did well and the points of every crop use.
- **Observe:** Not tested yet.
- **Reflect:** Superseded by AR-84 before it was tested: AR-82 removed the crops, and the advisory now scores the yield of the intensely farmed block's farms at a good level; later agent runs test that score (AR-66, AR-96, AR-104).

### AR-50 · Crop yield display · One small square per point, on the farms of each block
> branch: crop-yield · scale: minor · parents: AR-49 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** Show the new Kd layer inside the tiles like the other layers, with nothing drawn between them.
- **Act:** The advisory sees one small square per point of yield in the knowledge corner of each farm in a block, in Kd's colour. Nature cells show none, since a crop never acts on them. The trust frames and tags that sat across the gaps (AR-46) went with the trust layer.
- **Observe:** In review every icon on the map became a chip or a round badge, so the yield squares now sit in a round badge ringed in Kd's colour (AR-61), and knowledge moved to the tile's top right (AR-68).
- **Reflect:** Kept; one square per point, inside the knowledge badge.

![Before: the trust layer, a faint frame round each block with its level on a tag across the gap.](images/proposals-see-through.png)

![After: crop yield as squares on the farms of each block.](images/crop-tokens.png)

### AR-51 · Pieces · A crop is a token on each farm of its block, and the farm shows its crop after the round
> branch: crop-advice · scale: minor · parents: AR-47 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-54

- **Plan:** Draw the new use on the tiles it acts on, like a well's pump, instead of the campaign's line in the gaps and token by the axis.
- **Act:** A crop use puts a token (▲ wet, ▼ dry) on each farm of its block: see-through when proposed, solid when planned, thick once locked in, with its slot number (AR-45). After the round each farm on a crop shows ▲ or ▼ under its land icon, in the advisory's colour, until the crop comes off.
- **Observe:** In review the token at the top of a tile covered the weather icon, so the crop became a chip in each farm's row (AR-54). The ▲ or ▼ after the round stayed, as a round badge (AR-61).
- **Reflect:** Superseded by AR-54.

![After: planned crops: dry on A5:B6, wet on E1:F2, a token on every farm.](images/crop-tokens.png)

![After: between rounds the farms show the crop they were on (▲, ▼ under the land icon).](images/crop-on-tiles.png)

### AR-52 · Round forecast · A crop's badge says whether the farm does well on it
> branch: crop-advice · scale: minor · parents: AR-51 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** A crop changes no water, so AR-39's +1 and −1 badges would show nothing for it. Show what the crop does for each farm instead.
- **Act:** On each farm a crop reaches, the badge reads ▲✓ or ▼✓ if the farm ends the round doing well on it, before the others act, and ▲✗ or ▼✗ if not. The campaign's "+1?" is gone (AR-48).
- **Observe:** The ✓ or ✗ stayed when the forecast moved into the next-round strip, where a crop shows ▲ or ▼ with whether the farm does well on it (AR-68).
- **Reflect:** Kept; it is how a crop's effect is forecast, since a crop changes no water.

### AR-53 · Board look · Every tile has the same slots and holds all it says
> branch: player-screen · scale: minor · parents: AR-46 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-68

- **Plan:** In review a tile's information came in five different forms, some of it outside the tile (trust tags between tiles, rule banners, a fence across two tiles). Give every tile the same fixed slots so each square holds everything about its cell.
- **Act:** Every tile has the same slots: land and its state (bought, advised crop) at top left, weather at top right, water in the middle, a row of chips for the uses on it (AR-54), knowledge at bottom left and the effect badge at bottom right. Nothing is drawn between tiles but the province frames and grid labels.
- **Observe:** The slots held through the next reviews (AR-61, AR-63) until a design run found a tile mixed what the cell is now with what will happen to it, so it was split into the cell now on top and the next round in a strip at its foot (AR-68).
- **Reflect:** Superseded by AR-68; each tile still holds everything about its cell.

![After: the water board's planned Drain of North-west (a chip on each of its tiles), its proposed Let in for South-east and the others' proposals (wells with arrows, a parcel, a crop), each on the tiles it acts on.](images/tile-chips-planned.png)

### AR-54 · Pieces · Every use is a chip on each tile it reaches
> branch: player-screen · scale: minor · parents: AR-53 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-71

- **Plan:** A use's piece sat on one tile over the weather icon, straddled two tiles as a fence or sat as a pill beside the province, and the cells beside a well showed nothing of the well pumping them. Show each use on every tile it acts on, in one form.
- **Act:** A use is a chip in the row of every tile it reaches: a rule on its province, a well on its cell and each neighbour, a parcel on both cells, a crop on its block's farms. Proposals are outlined and see-through, planned uses filled, locked-in ones ringed. This replaces AR-45's and AR-51's pieces.
- **Observe:** A design run found four chips overlapping on a busy tile, two of them only proposals, so on the play screen proposals became small rings (AR-71) and the player's own uses moved into the next-round strip (AR-68). The facilitator's maps keep every use as a chip.
- **Reflect:** Superseded by AR-71 on the play screen.

![After: after the round, locked-in uses are ringed chips: the drain on North-west, wells at B6 and D3 with arrows on their neighbours, the parcels A5 + B5 and E1 + E2 (◆ after the land), the crops on C1:D2 and C3:D4.](images/tile-chips-after-round.png)

### AR-55 · Standing rule display · A chip on each tile of the province instead of a banner
> branch: player-screen · scale: minor · parents: AR-54 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** The standing rule was a banner above or below the map, away from the tiles it acts on. Show it on each tile of its province like every other use.
- **Act:** A province's standing rule is a tinted chip, first in the row of each of its tiles (▼ Drain, ▲ Let in; Hold gets none). The banners are gone.
- **Observe:** The chip stayed on every tile of its province and moved into the next-round strip, tinted while the rule stands and filled when it's the player's own (AR-68).
- **Reflect:** Kept; no banner names a province's rule.

### AR-56 · Cell state · Six water levels, 0 to 5
> branch: crop-advice · scale: minor · parents: AR-52 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** The design review defined a dead cell as one with no water left, so the scale needs a level below Parched.
- **Act:** Water now runs from 0 (Dried out) to 5 (Flooded), and Parched moves up to 1. Changes stay within 0–5, a well takes nothing from a cell at 0, a cell at 0 shows no droplet, and board files may use the new range. Starting water is unchanged, so a cell must fall one level further than before to die.
- **Observe:** The new bottom level stayed, and with it playtesting found the farms' good levels (2–3) too narrow, so farms now do well at 1–3 and nature at 3–5 (AR-66).
- **Reflect:** Kept; the scale runs 0 to 5, with the good levels widened to fit it.

### AR-57 · Cell death · A cell dies when it is at 0 once the round's uses have acted
> branch: crop-advice · scale: minor · parents: AR-56 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** The design review wanted a cell to die from what the players did, at the start of the next round, and not from weather applied in the same resolution as their uses.
- **Act:** Resolution now runs the uses, counts the round's private points, kills every cell at 0 and only then applies the weather (AR-59), so a cell the weather takes to 0 has a round to be saved. A dead cell is lost for good. Rule set let-in v3.
- **Observe:** Playtesting showed that only nature could be lost, so farms now die the same way (AR-58). The next-round strip warns ahead: orange when a cell will reach 0 next round, solid red when it dies this round (AR-68).
- **Reflect:** Kept; a cell at 0 once the uses have acted is lost for good, farm or nature.

![After: round 2: the cells that died in round 1 (E2, C4, B5) fade under red hatching; the rain and sun badges are the forecast for the start of round 3.](images/board-dead-cells.png)

### AR-58 · Farm death · Farms die too
> branch: crop-advice · scale: minor · parents: AR-57 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Playtesting showed that only nature could be lost, so farms carried no risk of their own. Let every map area die.
- **Act:** A farm left at 0 after the uses dies like nature (AR-57). From then on the farms bar counts it as not doing well, the farm advisory can't advise a crop on it and the nature fund can't buy it.
- **Observe:** In let-in v6 bot runs, greedy play left about half the board dead, with farms or groundwater the lowest bar at the end, never nature. In the LLM games the water company passed whole rounds because "every well site now kills a farm at 1", and the farm advisory passed rather than farm a block to death.
- **Reflect:** Kept: farm deaths make wells and intensive farming a threat players weigh and talk about. They also push the farm advisory towards passing for 0 points, which the power balance work has to address.

### AR-59 · Weather · The forecast acts at the start of the next round, and the last round has none
> branch: crop-advice · scale: minor · parents: AR-58 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-85

- **Plan:** In the design review the weather should act before any player goes, so what players see during a round is a forecast for the start of the next.
- **Act:** Each round's weather draw (AR-31) shows while players plan and acts last, after the uses and deaths, so it opens the next round. A setup's last round has no forecast, so neither does the one-round practice.
- **Observe:** The forecast stayed a round ahead. It became a round badge at the top right of the tile (AR-61), then the last term before the result in the next-round strip (AR-68).
- **Reflect:** Kept; still to check whether a last round without weather makes a setup too easy to finish.

### AR-60 · Dead cell display · Faded under red hatching instead of a ✕
> branch: crop-advice · scale: minor · parents: AR-59 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the red ✕ across lost nature stood out more than anything else on the board.
- **Act:** A dead cell, farm or nature, fades with everything on it under thin red hatching; the ✕ is gone. The key shows a hatched swatch.
- **Observe:** In playtesting players noticed when a cell died and could still read the chips on a dead tile.
- **Reflect:** Kept.

### AR-61 · Tile icons · Round badges for what the map says, rounded-square chips for what players do
> branch: player-screen · scale: minor · parents: AR-55 · date: 2026-12-02 · evidence: feedback · status: kept

- **Plan:** In the design review every icon on the map should be either a rounded-square chip or a round badge, like the chips of AR-54.
- **Act:** Round badges show what the map says: the cell's state top left, the weather forecast top right and the player's knowledge bottom left. Uses, standing rules and the effect badge stay rounded-square chips.
- **Observe:** The badges and chips stayed, and the knowledge badge later moved to the top right (AR-68). Proposals are now small rings until their tile lifts (AR-71), so a round mark once again stands for something a player did.
- **Reflect:** Kept; check that the proposal rings are not read as something the map says.

### AR-62 · Land display · Land told by a stronger tint, no icon
> branch: player-screen · scale: minor · parents: AR-61 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the land icons could go if the farm and nature colours were stronger.
- **Act:** The farm and tree icons (and the abstract skin's F and N) are gone. Farms are a stronger wheat and nature a stronger green, also apart in lightness for colour-blind players; the hand names the pointed cell's land. Land is now the only thing on a tile shown by colour alone.
- **Observe:** In playtesting players told farms from nature at a glance by the tint alone.
- **Reflect:** Kept; confirm it with a colour-blind player if none has played yet.

### AR-63 · Board look · Rounded tiles with a firmer outline
> branch: player-screen · scale: minor · parents: AR-62 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the tiles should have rounded corners and a firmer outline, to match the chips inside them.
- **Act:** Tiles get rounded corners and a darker outline about as thick as a chip's; the province panels, the selection and the seat pointers are rounded to match.
- **Observe:** In playtesting the rounded tiles and their chips read as one set of pieces.
- **Reflect:** Kept.

### AR-64 · Province spacing · Provinces only a little further apart than cells
> branch: player-screen · scale: minor · parents: AR-63 · date: 2026-12-02 · evidence: playtest · status: kept

- **Plan:** In the design review the wide valleys between the provinces split the board.
- **Act:** Provinces are 18 units apart instead of 42 (tiles within a province, 8), each on a rounded panel with its name above or below.
- **Observe:** In playtesting players still saw the four provinces the water board's rules act on.
- **Reflect:** Kept.

### AR-65 · Water display · One droplet per level and nothing else
> branch: player-screen · scale: minor · parents: AR-64 · date: 2026-12-02 · evidence: feedback · status: superseded by AR-70

- **Plan:** In the design review the rings round droplets, the empty rings and the white droplets were confusing; show the water alone.
- **Act:** A tile's middle shows one droplet per level and nothing else. The ground type's ideal level moves into the water board's knowledge badge (P4: peat, ideal 4). The ghost droplets for own uses and last round's losses are gone; the effect badge says it instead.
- **Observe:** With droplets alone, the design run found you could only tell whether a cell was doing well by working it out from the rules. So the droplets went back into five fixed slots, with a faint dot for an empty one, on a band at the land's good levels (AR-70).
- **Reflect:** Superseded by AR-70; the ideal level stays in the water board's badge and the ghost droplets stay gone.

![After: round 1 with the water board's two rules planned: droplets for the water only, ground badges with their ideal level (P4, C3, S2), the cells' state and the weather forecast in round badges, tiles in their land's tint.](images/board-round-badges.png)

### Merge · player-screen · The table layout, the action pool, the lifting tiles and the tile badges and chips join the design
> date: 2026-12-02

### AR-66 · Good levels · Farms do well at 1–3 and nature at 3–5
> branch: crop-advice · scale: minor · parents: AR-60 · date: 2026-12-02 · evidence: agent run · status: kept

- **Plan:** Playtesting showed the good levels were too narrow to keep cells in; widen them.
- **Act:** Farms now do well at 1–3 instead of 2–3, nature at 3–5 instead of 3–4, so only 3 still suits both. A wet crop does well at 2–4 and a dry crop at 1–2; no crop's band reaches 0, where a cell dies. Rule set let-in version 4.
- **Observe:** In let-in v6 bot runs, farms were still the lowest bar at the end of most greedy runs. In the LLM games the advisory scored about half of what the water company did, or less.
- **Reflect:** Kept: the bands leave farms hard to keep. The advisory's low points are a scoring problem, not a band problem.

### AR-67 · Collapse line level · The collapse line at 30 % instead of 50 %
> branch: crop-advice · scale: minor · parents: AR-66 · date: 2026-12-02 · evidence: agent run · status: superseded by AR-120

- **Plan:** Playtesting showed the 50 % line was too hard to stay above; set the failure line at 30 %.
- **Act:** Everyone loses a setup that ends below 30 % health instead of 50 % (AR-13); the boards stay as they were, both starting a little under 60 %.
- **Observe:** On paper, three rounds of nobody acting still ended above the line, so the briefing dropped AR-29's "doing nothing loses". The bot runs overturned that: in let-in v6, with untended provinces drying (AR-86), nobody acting fell below 30 % after round 2 and collapsed every time. Greedy players collapsed in about two-thirds of runs on board A and half on board B; the cooperative oracle ended near three-quarters health and never collapsed.
- **Reflect:** Kept: the 30 % line separates passive and selfish play from cooperative play. The paper sum left out the drying; with it, doing nothing loses again, so the boards can start above the line and are not rebuilt to start below it (AR-29 stays dropped).

### AR-68 · Board look · Now over next: the cell now on top, the next round in a strip at its foot
> branch: now-next · scale: major · parents: AR-65 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** A design run on one tile found it mixed what the cell is now with what will happen to it, and showed only the player's own share of the change; the user chose its option A.
- **Act:** A tile's top shows the cell now: badges and droplets. A paper strip at its foot shows the next round: the province's rule, the player's own uses, the others (AR-69) and the weather, then → where the cell ends up (orange at 0, red if it dies). Between rounds the strip shows the last round's change.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players read the result first and use the strip to plan, and whether a strip on almost every tile is too much to take in.

![After: round 2 for the water board, with Drain on North-west and Let in on South-east planned: each tile's strip shows the rule, the ?, the weather and the result; red where a cell dies, orange where it reaches 0 next round.](images/tile-now-next.png)

![After: between rounds the strips show what the last round did (the weather and 4→3); unchanged tiles have none.](images/tile-last-round.png)

### AR-69 · Others' badges · A grey ? in every strip for the other players
> branch: now-next · scale: minor · parents: AR-68 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** In the design review players should be reminded that the others' uses also change a cell, before the weather acts.
- **Act:** Every next-round strip has a grey ? chip before the weather for what the others do, unknown until the round resolves and left out of the result. It brings back the mark for the others that AR-40 removed, now the same on every tile instead of one per power.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether the ? makes players ask the others what they plan, and whether they read the result as certain anyway.

### AR-70 · Good level display · A pale band behind the droplets at the land's good levels
> branch: now-next · scale: minor · parents: AR-69 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** The design run found you could only tell whether a cell was doing well by working it out from the rules.
- **Act:** Droplets sit in five fixed slots, with a faint dot where a cell has none, on a pale band at the land's good levels (for a farm with a crop, the crop's). The key explains the band.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players see at a glance which cells are in their good band, and whether the empty-slot dots bring back the clutter AR-65 removed.

### AR-71 · Pieces · Proposals as small rings until a tile lifts
> branch: now-next · scale: minor · parents: AR-70 · date: 2026-12-02 · evidence: feedback · status: open

- **Plan:** The design run found four overlapping chips on a busy tile, two of them only proposals.
- **Act:** On the play screen proposals are small rings in their power's colour at the top of a tile. When the tile lifts (pointed at, or in a use's reach) they open into outlined chips with their proposer, above the strip. Nothing is decided yet, so they never join the strip.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players still notice proposals made for them and can find what is proposed where.

### AR-72 · Score explanation · Every player is told how each power scores
> branch: share-prompt · scale: minor · parents: AR-37 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** A desk analysis found neither the briefing nor the role cards say how any power scores, so a separated player may not know what their points depend on until their layer's holder explains. State each power's points in one line, the same in both conditions.
- **Act:** Built as a tiny worked example: the role card and each seat on the other players' card show the score icon, what counts on a tile and → +1. The sentence sits only in the tip. Same in both conditions, with no layer's values.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test whether separated players ask for the right knowledge sooner and judge proposals made for them better, without the line acting as a prompt to share that only matters in one condition (compare AR-37).

### AR-73 · Round summary · Advisers see what the uses of the power they serve earned
> branch: plan-this · scale: minor · parents: AR-36 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** The same analysis found a separated adviser can never check their advice: the summary hides what another seat's use did (K7) and scores only show at the end of a setup, while an aligned holder sees the result of every use their layer serves. Give both the same feedback.
- **Act:** Built: the round summary shows the effect of every use by the power the seat's layer fits (its own when aligned, the seat it advises when separated), and the results card picks those uses out. Effect texts reveal no layer but the seat's own (K7), and no seat total is shown.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test whether separated advisers correct their advice across rounds (fidelity and timeliness of proposals), and whether it adds talk about past results rather than replacing it.

### AR-74 · Health forecast · The bars with your own plan
> branch: now-next · scale: minor · parents: AR-71 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Every seat's stake in health depends on the weakest bar, and players now work out their own effect on it in their heads. Show the bars as they would be with the player's own planned uses, as the tiles already do per cell (AR-68).
- **Act:** Built: each bar shows the dots it would gain or lose with the player's own plan and the use under the pointer, measured after the weather like the tiles' next level. Own uses only, never recorded, the same in both conditions.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test whether players avoid moves that pull the weakest bar down, and whether health then rises so much in both conditions that the gap between them shrinks.

### AR-75 · Proposal forecast · A proposal shows what it does and what it is worth to the proposer's layer
> branch: plan-this · scale: minor · parents: AR-73 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** To advise another power, a separated player has to model its rules and what its points depend on. Let the proposal show its effect and what the proposer's layer says it is worth, so advising means reading a number instead of learning a second power.
- **Act:** Built: proposals already showed their effect on the tiles. A value chip (score icon and +6) now shows the points the use adds to the power the player's layer fits, worked out on their own screen and never sent. Aligned players see it on their own planned uses too; separated players only on their proposals.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test whether proposal fidelity rises, and whether with Plan this (AR-36) advice shrinks to propose-and-click with little talk.

### AR-76 · Layer holders · Players are told who holds the layer their power needs
> branch: who-knows · scale: major · parents: AR-65 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With other seats' layers hidden (showOtherLabelsToPlayers off), a separated player first has to find out who holds the knowledge they need, an extra search at the start of every separated setup. Decide whether that search is part of what is measured or just load.
- **Act:** Built behind a new setting, showLayerHolder (on by default): the role card shows the knowledge icon with the holding seat's role badge, and that seat carries the knowledge mark among the other players. When aligned, that is the player themselves. No layer's contents are shown.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; players are told who holds the knowledge their power needs (showLayerHolder on), so finding the holder is not part of what is measured.

### AR-77 · Private score measures · Each power scores on its own uses only
> branch: crop-yield · scale: minor · parents: AR-50 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-84

- **Plan:** Private points depend on other seats' uses in the same round, so every player has to guess hidden plans and every adviser has to model them too. Count each seat's points with its own uses only (start-of-round map, standing rules), which is exactly its forecast.
- **Act:** Built in rule set version 5: each power's points come from a second pass of the resolution with only its own uses and the weather, while every use still changes the real map, the bars and health. This ends the shared attribution AR-25 accepted as a limitation and would supersede AR-25 if kept.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test with agent runs whether the powers stay balanced (V1, V2) and whether players still negotiate when only health ties their uses together.

### Merge · crop-yield · Crop yield per block, its squares on the farms and the advisory's score join the design
> date: 2026-12-15

### AR-78 · Knowledge form · Ground types and habitat value per 2 × 2 block
> branch: block-layers · scale: major · parents: AR-65 · date: 2026-12-06 · evidence: feedback · status: discarded

- **Plan:** Ground types and habitat value hold 36 facts each, against 4 for well sites and 9 for crop yield (AR-48). That is hard to say aloud and makes coverage hard to count, so give ground and habitat the block resolution crop yield already has.
- **Act:** Not built yet; one ground type and one habitat value per 2 × 2 block (9 each), so the four layers would hold 9, 4, 9 and 9 facts. Blocks in columns C–D and rows 3–4 still cross province borders, keeping the water board's trade-off inside a province (AR-28). The boards would be generated again.
- **Observe:** Not built. Reviewed by the designer on 2026-12-15: the per-cell layers have since been tuned and built on. Habitat values are placed so telling them pays (AR-103, AR-128) and weight the Nature bar (AR-133); ground types set each cell's ideal for the water board's score (AR-106, AR-136).
- **Reflect:** Discarded: blocks would undo that tuning and mean new boards. If separated players in the pilot can't pass the per-cell layers aloud, return to it.

### AR-79 · Uses per round · One use per player per round
> branch: crop-advice · scale: minor · parents: AR-67 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Two uses a round double the options to weigh, the advice to give and the effects to forecast. Try one; it is already a setting (quota.decide) and needs no code.
- **Act:** Built as the default with the one-round powers (AR-82): quota.decide is 1 for every seat and the hand shows a single use slot. It would supersede AR-10 if kept.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, pilot whether health still moves enough over three rounds on boards tuned for two uses, and whether halving the proposals and decisions per setup leaves the mediator measures too thin.

### AR-80 · Well sharing · A company's two wells may not reach the same cell
> branch: crop-advice · scale: minor · parents: AR-79 · date: 2026-12-06 · evidence: feedback · status: discarded

- **Plan:** When a cell can't give every well a level it splits what it has in fractions, which players and advisers have to work out. That only happens when the company's own two wells overlap, so forbid it.
- **Act:** Not built yet; the use check would refuse a second well whose reach shares a cell with the first, and fractional sharing would go. Spill-over to the side neighbours stays, since most of the advisory's dependence on wells comes from it and AR-77 would already take that out of scoring.
- **Observe:** Not built. Reviewed by the designer on 2026-12-15: with one use per player per round (AR-79) and every power acting only in its own round (AR-82), a company has one well at a time, so its wells never overlap.
- **Reflect:** Discarded as moot; reopen if players get two uses a round again.

### Merge · crop-advice · Crop advice, six water levels, dying cells and farms, the good levels and one use a round join the design
> date: 2026-12-15

### AR-81 · Others' badges · The other players' planned uses shown in place of the ?
> branch: others-plans · scale: major · parents: AR-69 · date: 2026-12-06 · evidence: desk analysis · status: open

- **Plan:** An alternative to AR-69: other seats' plans are the one thing no player can see or forecast, so show them instead of the same ? on every tile.
- **Act:** Not built yet; each next-round strip would show the other seats' planned (or at least locked-in) uses as chips, the same in both conditions.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether play turns sequential (late lockers reacting) and shifts who enacts decisions, and whether separated advisers then see if their advice was taken. With AR-77 kept, plans only matter for health and AR-74 may be enough.

### AR-82 · Power set · Every power acts only in the round it is used
> branch: one-round · scale: major · parents: AR-79 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Standing rules and permanent purchases keep acting in later rounds, so players have to track what was set rounds ago and the fund earns without acting. Make every use act only in its own round, with the levels it leaves as the only carry-over.
- **Act:** Built in rule set version 6. Water board: Drain −1 or Wet +1 on one province, or Shelter it from this round's weather; no standing or starting rules. Nature fund: protects a 2 × 2 block, +1, and no use may lower it this round; nothing is bought. Farm advisory: farms a 2 × 2 block intensely, −1, and no use may raise it; crops are gone. Water company unchanged, but a protected cell gives no water. The fund and the advisory on one block cancel out.
- **Observe:** Reviewed by the designer and kept; not piloted or run with agents yet.
- **Reflect:** Kept; next, test with agent runs and a pilot whether the four powers stay balanced (V1, V2) and whether the block clashes between the fund and the advisory, and the Shelter dilemma, make players talk. It would supersede AR-27, AR-28's starting rules and AR-47 if kept.

### AR-84 · Private score measures · Each power scores only on what its use reached this round
> branch: one-round · scale: minor · parents: AR-82 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With one-round powers, passive income (the board paid for the whole map at its ideal, the fund for its bought cells every round) no longer fits. Pay each power only for the cells its own use reached this round, still counted from a pass with only its own uses (AR-77).
- **Act:** Built: the board scores its province's live cells at their ideal; the company, water delivered; the fund, the habitat of the block's live nature at 3–5; the advisory, the yield per live farm at 1–3. Scoring precedes the weather, so Shelter pays only for cells already at their ideal.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, check with agent runs that the four powers earn about the same per use (V1) and whether anyone picks Shelter when it pays so little.

### AR-85 · Weather · Only at the start of setup rounds 3 and 5
> branch: one-round · scale: minor · parents: AR-84 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-98

- **Plan:** Weather every round is noise the water board can't plan for. Make it two known events per setup, so the forecast and Shelter have a moment that matters.
- **Act:** Built: the weather is drawn and forecast in setup rounds 2 and 4 and acts after those rounds' uses, so it hits at the start of rounds 3 and 5. Practice and every other round have none; as before, a third of the cells get wetter and a third drier.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, test whether two weather hits are enough to matter for health and whether players see them coming.

### AR-86 · Inaction pressure · A province no use reaches dries out by 1
> branch: one-round · scale: minor · parents: AR-85 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-99

- **Plan:** Without standing drains and starting rules nothing pushes health down, so doing nothing would be safe. Add one simple rule that punishes inaction and is beaten by spreading the uses out, which takes agreement.
- **Act:** Built: after the uses, every province no use reached loses 1 on all its cells, before deaths and weather. Any use tends every province it reaches, even one that changes nothing, and the forecast warns of drying where the player's own use doesn't reach.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, agent runs must show that a table where everyone passes collapses and one that spreads out stays safe. Check whether the centre block C3:D4, which reaches all four provinces, makes tending too easy.

### AR-87 · Session layout · A practice before each setup, and six rounds per setup
> branch: one-round · scale: minor · parents: AR-86 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** One use per round halves the actions in a setup. Give each condition six rounds and its own practice round, so players meet the separated pairing before it counts.
- **Act:** Built: 14 rounds, with a one-round practice before each six-round setup, in that setup's condition and labels, on the practice board and with no collapse check. Setup order stays counterbalanced; both practices show as Practice.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, pilot whether the session length is acceptable and whether the second practice gives away that the setups differ (C3).

### AR-88 · Round time limit · 120 seconds instead of 240
> branch: one-round · scale: minor · parents: AR-87 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With one use per round there's half as much to plan and agree, and 14 rounds at 240 s would mean up to 56 minutes of play.
- **Act:** Built: the default limit is 120 s, which caps play at 28 minutes.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, pilot whether 120 s leaves time to talk in the separated setup.

### AR-83 · Weather forecast holder · Only the holder of ground types sees the weather forecast
> branch: forecast-holder · scale: major · parents: AR-88 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With Shelter, the forecast is knowledge that serves the water board's lever. If the board saw it in both conditions, it would be acting on aligned knowledge in the separated one, so let the forecast travel with the ground-types layer (Ka).
- **Act:** Built: only the seat holding Ka sees the forecast (the water board when aligned, the seat that must warn it when separated). Everyone sees which rounds have weather, and the round summary shows what it did.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, test whether separated holders warn the board in time to shelter (timeliness of proposals) and whether the extra item tips the knowledge balance towards Ka (V1).

### AR-89 · Round sequence · Separated rounds open with a proposal part before the action part
> branch: propose-first · scale: major · parents: AR-88 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Proposals could come at any time or not at all, so advice often arrived after the served player had planned, or never. Open every separated round with a proposal part, so everyone advises before anyone acts.
- **Act:** Built: separated rounds open in Part A, propose, and move to Part B, act, once every active seat has a live proposal; aligned rounds open in Part B. One 120 s clock covers both parts, so if it runs out in Part A nobody acts. The facilitator can push a stalled round on.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, pilot whether Part A finishes well inside the clock, whether forced proposals carry the knowledge (fidelity) or become token moves, and whether the extra step alone changes how long separated players talk.

### AR-90 · Proposal quota · One proposal per seat per round, replaceable, no pass
> branch: propose-first · scale: minor · parents: AR-89 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** With a proposal part, each seat must give exactly one proposal. A second only replaces the first, so the part ends when everyone has said one thing.
- **Act:** Built: one live proposal per seat per round, and a new one replaces the old. There's no pass button, so a seat passes only by letting the clock run out. With the count fixed, the number of proposals stops being a measure.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, check that players replace proposals to correct advice, not to stall the switch.

### AR-91 · Pieces · Solid for what will act, hollow speech bubbles for suggestions
> branch: now-next · scale: minor · parents: AR-74 · date: 2026-12-06 · evidence: feedback · status: kept

- **Plan:** Planned uses and proposals looked alike on the board. Make "this will happen" and "this is a suggestion" easy to tell apart at a glance, without dashes (AR-45).
- **Act:** Built: in Part B tiles lift on a solid edge and a planned use is a filled chip. In Part A they lift on a hollow edge and a proposal is a speech bubble with the proposer's badge, the viewer's own tinted. The part sets the tool, so the Plan/Propose switch is gone.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, check in a pilot whether players can tell their own action, their proposal and a proposal for them apart without reading.

### AR-92 · Proposal display · A feed beside the board, the one for you pinned and highlighted
> branch: plan-this · scale: minor · parents: AR-75 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-112

- **Plan:** Proposals sat in a small card in the action pool that players had to open. A proposal made for someone should reach them without them looking for it.
- **Act:** Built: an always-open column right of the board lists the round's proposals. The one for the viewer is pinned at the top in their colour, with Plan this in Part B; in Part A the column's head shows who has proposed so far. Pointing at an entry lifts its tiles.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, check whether Plan this is used more often and sooner than with the card, and whether the feed pulls attention away from the board.

### Merge · plan-this · Plan this, the round summary for advisers, the proposal forecast and the proposal feed join the design
> date: 2026-12-15

### AR-93 · Play screen layout · Fixed-size hand, pool and feed so the board never rescales
> branch: now-next · scale: minor · parents: AR-91 · date: 2026-12-06 · evidence: feedback · status: superseded by AR-111

- **Plan:** The board took whatever space the hand and pool left, and both changed size with their text, so the whole map moved while a player pointed and clicked (on a small laptop screen the hint alone grew by more than half).
- **Act:** Built: the pool and feed are fixed-width columns and the hand has a fixed height, with the hint and cell readout cut to one line (full text in the tip). Measured on a large and a small screen, the map keeps its size through pointing, planning and proposing.
- **Observe:** Reviewed by the designer and kept; not piloted and no agent runs yet.
- **Reflect:** Kept; next, confirm on the session laptops that nothing moves and that no text players need is cut short.

### Merge · forecast-holder · The weather forecast with the ground types joins the design
> date: 2026-12-06

### Merge · propose-first · Propose, then act, joins the design
> date: 2026-12-06

### Merge · who-knows · Players told who holds their knowledge joins the design
> date: 2026-12-06

### AR-94 · Well yield · A well site delivers 2 per level pumped instead of 3
> branch: one-round · scale: minor · parents: AR-88 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** In the agent runs, the company's wells on well sites took over a third of every greedy table's points and topped nearly every LLM Setup 1 (V1). Halve the site's bonus, so the well-site layer still doubles a well's value but no longer dwarfs the other powers.
- **Act:** Built (rule set let-in v7): water delivered is levels pumped × 2 on a well site (was × 3) and × 1 elsewhere; the briefing, role card and well preview say × 2.
- **Observe:** Bot runs on v7, with AR-94 to AR-99 changed together: the company's greedy points per setup fell by about a third, to roughly a quarter of the table's. The well-site layer is still the most valuable, about one and a half times what a company guessing its sites earns.
- **Reflect:** Kept; the company sits within ±25 % of the mean power (target a, PASS) and its knowledge still pays most. The LLM batch should check that it no longer tops every Setup 1.

### AR-95 · Water board score · 2 for each cell at its ground's ideal, 1 for each moved closer
> branch: one-round · scale: minor · parents: AR-94 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-106

- **Plan:** The water board earned very little and came last in every agent game (V1). Pay it also for moving cells the right way, which only the ground types tell it, so its knowledge is worth more.
- **Act:** Built (v7): for each live cell of the province its use acted on, 2 points if it ends at its ground's ideal, 1 if the use left it closer to the ideal than at the start of the round, else 0 (was 1 per cell at the ideal). Still counted with only its own uses acting (AR-77).
- **Observe:** Bot runs on v7, with AR-94 to AR-99 changed together: the board's greedy points per setup roughly doubled, from about an eighth of the table's to over a quarter, level with the company. Knowing the ground types is now worth a quarter more than guessing.
- **Reflect:** Kept; the board is no longer last (target a, PASS). Watch that it doesn't become the top scorer on board B, where it already sits well above the mean.

### AR-96 · Intensive farming · The −1 spares farms already at 1
> branch: one-round · scale: minor · parents: AR-95 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** The farm advisory passed rather than farm blocks whose farms sat at 1, since the −1 killed them and scored nothing; the oracle passed Pd in about half the rounds. Let the use spare those farms so it is never self-destructive, while still lowering nature, so the clash with the nature fund stays.
- **Act:** Built (v7): intensive farming lowers each cell of its block by 1, except farms already at the lowest good farm level (1). Nature cells drop as before, and no use may raise any of the four cells that round.
- **Observe:** Bot runs on v7, with AR-94 to AR-99 changed together: the advisory's greedy points rose a little, and the oracle advisory on board A now passes about one round in six instead of half. It is still the weakest power, but inside the ±25 % target.
- **Reflect:** Kept; the use no longer hurts itself. The advisory stays the weakest power and the first candidate if balance needs another step.

### AR-97 · Repeat rule · No power may use the same target two rounds running
> branch: repeat-rule · scale: major · parents: AR-96 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** The nature fund protected E3:F4 in every greedy round, wells repeated on one site, and in LLM games rounds 4–6 repeated the same uses once each layer had been told once. Forbid a power the target it used last round, so the best use has to be worked out, and the knowledge told, every round.
- **Act:** Built (v7): a use or proposal naming the province, cell or block its power used in the previous round of the same setup is refused ("Your power acted on X last round"). The server, the lock-in, the player's tool (a toast on click) and the agents all apply it, and the briefing states it.
- **Observe:** Bot runs on v7 (AR-94 to AR-99 together): no greedy use comes up in over half the rounds (target b, PASS, just), so greedy powers alternate between two answers. In v15 Haiku games, separated holders named their layer in nearly every round 1 but just over half of rounds 5–6, like aligned players; served players followed proposals at least as often late as early, and few seats cycled A-B-A-B.
- **Reflect:** Kept: LLM players keep telling their layers and following proposals through rounds 4–6, without the bots' two-round cycle, so no longer gap is needed. The counts are layer words, not checked for new or right facts, and no v15 batch without the rule exists to compare.

### Merge · repeat-rule · The repeat rule joins the one-round game
> date: 2026-12-15

### AR-98 · Weather · Forecast in setup rounds 2–5, hitting rounds 3–6
> branch: one-round · scale: minor · parents: AR-96 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** In the LLM games the forecast was almost never passed on, and two ±1 hits barely moved health (AR-85). Make weather a regular event, so the forecast is worth telling more often.
- **Act:** Built (v7): weather is drawn and forecast in setup rounds 2 to 5 and acts after those rounds' uses, so it hits at the start of rounds 3 to 6 (a third of the cells wetter, a third drier, as before). Shelter is only possible in those rounds.
- **Observe:** Bot runs on v7, with AR-94 to AR-99 changed together: with four weather hits the oracle ended a little lower, around two thirds health; greedy stayed near 30 % and collapsed in about half its setups; idle play nearly wiped the map out and always collapsed.
- **Reflect:** Kept on the bot evidence, since four weather hits keep the gap between good and poor play (targets c and d, PASS); next, test with the LLM players whether the forecast now gets shared.

### AR-99 · Inaction pressure · A province counts as tended only when one use reaches 2 of its cells
> branch: one-round · scale: minor · parents: AR-98 · date: 2026-12-07 · evidence: agent run · status: kept

- **Plan:** One protection of the centre block C3:D4 reached a cell in every province and so tended all four, and the oracle leaned on it to beat the drying (AR-86). Require a real presence in a province.
- **Act:** Built (v7): after the uses, every province where no single use reached at least 2 of its cells loses 1 on all its cells. An edge block still tends both its provinces; C3:D4 now tends none.
- **Observe:** Bot runs on v7, with AR-94 to AR-99 changed together: idle still collapses in every setup and the oracle still ends above 60 % (target d, PASS). The oracle fund no longer has C3:D4 among its top uses, and greedy tables leave just under one province untended a round.
- **Reflect:** Kept; the centre shortcut is gone and the drying still punishes passive play.

### AR-100 · Dying warning · A live cell at 0 says it dies this round unless raised
> branch: one-round · scale: minor · parents: AR-99 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players asked whether a cell at 0 without a † is still alive and when it dies, so say it on the tile.
- **Act:** Built: a live cell at 0 shows a red pill "dies unless raised" in place of its droplets, and its card ends "dies this round unless raised".
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players still ask when a cell dies.

### AR-101 · Reach notes · The lifted tiles say what the use does there
> branch: one-round · scale: minor · parents: AR-100 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players misread well points, tried to pump protected or dead cells and wasted +1 on cells already at 5. Put the answer on the tiles a use lifts.
- **Act:** Built: a well's hint names the cells it pumps and the water it would deliver, the site's × 2 shown only to its holder. A reached cell the use would leave unchanged is greyed with the reason (dead, at 0, already at 5, protected and so on), and a disabled Shelter says when weather comes.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether these questions stop.

### AR-102 · Rules briefing · The briefing states tending, repeats, weather and proposals exactly
> branch: one-round · scale: minor · parents: AR-101 · date: 2026-12-07 · evidence: agent run · status: open

- **Plan:** LLM players were unsure what tends a province, tried Shelter with no weather coming and tried to propose a pass. State each rule in the briefing and on the role cards.
- **Act:** Built: the briefing and role cards spell out 2-cell tending, the repeat rule, the well's × 2, the board's 2 and 1, farms at 1 spared, the weather rounds, and that a proposal is always a use; the propose hint says a pass can't be proposed.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test with the LLM players and the next pilot whether these confusions are gone.

### AR-103 · Habitat layout · Habitat values on nature cells no longer follow how much nature a block has
> branch: layer-value · scale: major · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-128

- **Plan:** In the v7 bot runs, knowing the habitat values was worth barely more than guessing: every nature cell scored 1–3, so a block's value followed its count of nature cells, which anyone can see. Spread the values so the map misleads and the holder has something to tell.
- **Act:** Boards A and B (scenario let-in version 3): habitat 0–3 on nature cells, about a third at 0 and over half at 3, the same total on each board. Nature-heavy blocks, such as the four-nature E3:F4 on B, were made poor and some two-nature blocks rich.
- **Observe:** Bot runs on v7, over three rounds of tuning: habitat is now worth about one and a half times a guess on board A and nearly twice on B, where the first try went much further until the four-cell decoy was raised. The fund's greedy points stay within the ±25 % band.
- **Reflect:** Kept; the habitat layer now pays to be told, in line with the others (V2). Check with the LLM players whether the habitat holder now talks about it in the separated condition.

### AR-104 · Crop yield layout · The farmiest blocks are no longer the best-yielding ones
> branch: layer-value · scale: minor · parents: AR-103 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-125

- **Plan:** Knowing the crop yields was worth only a little more than guessing: on both boards the best block, E1:F2, was also one of the farmiest, so "farm the block with most farms" found it. Move the yields so the map is a poor guide, while keeping the advisory's points, already the lowest, inside the band.
- **Act:** Boards A and B (version 3), yield still per block, 1–3: the farmiest block gets yield 1 (A5:B6 on A, E1:F2 on B), two blocks with two farms get yield 3, and the best blocks stay worth 9 (E1:F2 and C1:D2 on A, C1:D2 on B).
- **Observe:** Bot runs on v7: knowing the crop yields now pays a bit more over a guess on both boards. The advisory's greedy points sit just inside the ±25 % band; the first try fell just outside, so board A got a second block worth 9. Board B's advisory earns clearly less than board A's.
- **Reflect:** Kept; next, even out the advisory between boards A and B if the LLM games show the gap, and keep the advisory as the first candidate if balance needs another step.

### AR-105 · Water board score · 1 for each cell at its ground's ideal or moved closer
> branch: one-round · scale: minor · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** On v7 the water board led the greedy table, about a sixth above the mean, and earned the most with the oracle too. Drop the bonus for landing exactly on the ideal, so every cell its use helps is worth the same.
- **Act:** Built as rule set let-in v8 (first try): 1 point for each live cell of the acted-on province at its ground's ideal or moved closer to it, else 0.
- **Observe:** Bot runs: the board fell well below the mean and became the weakest power, and the company rose above the band only because the mean fell (target a, FAIL). Knowing the ground types became worth barely more than a guess, far less than the other layers.
- **Reflect:** Discarded; it overshot and made the board's knowledge nearly worthless; try paying only for the ideal (AR-106).

### AR-106 · Water board score · 2 for each cell at its ground's ideal, nothing for moved closer
> branch: one-round · scale: minor · parents: AR-102 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-136

- **Plan:** Find a middle between v7 (2 and 1, too strong) and AR-105 (1 and 1, too weak) without adding a rule for the player; paying only for the ideal is one condition instead of two.
- **Act:** Built (rule set let-in v8): 2 points for each live cell of the acted-on province that ends at its ground's ideal, 0 otherwise (`score: { atIdeal: 2, toward: 0 }`). The role card drops its "moved closer" example, and the briefing, the agents' rules and GAME-RULES say 2 at the ideal.
- **Observe:** Bot runs, with AR-108: the board now earns right at the mean, between v7 and AR-105, and knowing the ground types is worth about one and a half times a guess, more than on either. Oracle health and greedy collapse held. A third rule (2 at the ideal, 1 for closer or kept there) scored like v7, with three cases to explain.
- **Reflect:** Kept; the board sits at the mean and its knowledge pays as much as the others'; confirm with a 1000-run batch and the LLM players.

### AR-107 · Farm advisory score · A farm at 1 counts double
> branch: one-round · scale: minor · parents: AR-106 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** The advisory was the weakest power on v7, well below the mean. Reward the risky play of keeping farms at 1, the lowest good level, where one level less kills them.
- **Act:** Built (first try): a farm doing well at level 1 scores twice its block's yield.
- **Observe:** Bot runs: the advisory jumped to about a third above the mean and became the strongest power, failing balance target a.
- **Reflect:** Discarded; far too strong. Try a flat bonus instead (AR-108).

### AR-108 · Farm advisory score · A farm at 1 scores 1 more
> branch: one-round · scale: minor · parents: AR-106 · date: 2026-12-07 · evidence: agent run · status: superseded by AR-124

- **Plan:** Keep the risky reward of AR-107, sized to lift the advisory up to the other powers without passing them.
- **Act:** Built (rule set let-in v8): a farm doing well at level 1 scores its block's yield + 1 (`lowFarmBonus`; the record lists those farms as `low`). The role card gets a second example (a farm at 1, +3 on a yield-2 block), and the briefing, the agents' rules and GAME-RULES say so.
- **Observe:** Bot runs, with AR-106: the advisory now sits just above the mean, up from well below it on v7, and every power is within about a tenth of the mean. Crop yield is still the least valuable of the four layers to know.
- **Reflect:** Kept; balance target a now holds with room to spare. Check in the LLM games whether players take the risk, and whether more farms die at 1.

### AR-109 · Habitat layout · Spread the nature fund's best block over two or three blocks
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** The fund protected its favourite block in about half of greedy rounds, as often as the repeat rule allows (AR-97). Spread the high habitat values, same total per board, so no single block is the obvious answer.
- **Act:** Two tries on boards A and B: first moving value out of the best block, then adding a second cluster as rich as the best one, taking the value from elsewhere.
- **Observe:** Bot runs: the first try cut the top block's share to about a third but sank the fund's points (failing target a on board A) and the layer's value. The second kept points level, but the fund took the new cluster half the time and the layer still lost value.
- **Reflect:** Discarded; neither try beat the version 3 boards. The repeat rule already caps any block near half the rounds, and the concentrated layout is what makes the habitat worth telling, so keep it (AR-103).

### AR-110 · Crop yield layout · Low yields on the farmiest blocks, then a wider spread
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-07 · evidence: agent run · status: discarded

- **Plan:** Crop yield is the least valuable layer to know (AR-108). Make the map a worse guide to it so the advisory has more reason to ask for it.
- **Act:** Two tries on boards A and B: first swapping the yield of a farm-dense block with that of a block with few farms, then turning every yield of 2 into 1 or 3.
- **Observe:** Bot runs: the swap made the layer worth less, lowered the advisory's points and made greedy play collapse more often. The wider spread left the layer's value unchanged (within noise) and raised greedy collapse a little.
- **Reflect:** Discarded; neither try made the layer worth more. Keep the version 3 yields (AR-104) and look for the advisory's knowledge value elsewhere, e.g. in what the LLM players ask for.

### AR-111 · Play screen layout · The role always open left of the board, health and scores always open right of it
> branch: one-round · scale: minor · parents: AR-108 · date: 2026-12-09 · evidence: feedback · status: kept

- **Plan:** In the practice round the role sat behind two buttons in the hand and system health behind a tab, so players had to open things to know who they were and how the map was doing. Show both all the time, each in one place.
- **Act:** Built: a fixed-width left column holds the role panel (how it scores, its actions, All rules a click away) and a right one holds system health with the collapse line and the scores. The Results, health and other-players tabs and the hand's role buttons are gone.
- **Observe:** Asked for by the designer after the practice round, reviewed in screenshots and merged; not yet piloted.
- **Reflect:** Kept; next, check on the session laptops that the narrower board stays readable and that players read the role panel before their first click.

### AR-112 · Proposal display · The proposals at the foot of the role panel, by role name
> branch: one-round · scale: minor · parents: AR-111 · date: 2026-12-09 · evidence: feedback · status: kept

- **Plan:** The proposal feed on the right took a column that health and scores now need, and its seat numbers meant nothing to players. Keep the separated condition's channel, next to the role it is for.
- **Act:** Built: the feed moved to the foot of the role panel, shown only in rounds with proposals. Entries name roles instead of seats, and the proposal for you stays pinned with Plan this (AR-36).
- **Observe:** Reviewed by the designer in screenshots and merged; not yet piloted.
- **Reflect:** Kept; next, check whether the proposal for you is still seen and used as often as in the right-hand feed (AR-92).

### AR-113 · Role labels · Roles named by what the player does, in the role panel only
> branch: one-round · scale: minor · parents: AR-112 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** Players mixed up their knowledge role and their power role. Name each by what they do (you advise the Farm advisory; you are the Water board), never as "knowledge" or "proposal", and say it in one place only.
- **Act:** Built: the role panel's cards read "You advise the …" (A) and "You are the …" (B). The top bar's steps drop the role badge and name (A: Propose · B: Act · C: Results), and the advise card's note and the Part A hint are cut down.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players can say, in Part A, whose use their click makes.

### AR-114 · Part mode display · The board's frame in the colour of the role a click plays as, hollow while advising
> branch: one-round · scale: minor · parents: AR-113 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** The part only showed in the role panel and the top bar's steps. Make the mode visible round the whole board, where the player looks, without words.
- **Act:** Built: during a round the board has a frame in the colour of the role a click plays as, hollow while advising in Part A and solid while acting in Part B, like an outlined and a filled badge. I left out a "your clicks are suggestions" banner, which would repeat the role panel in words.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players in Part A stop treating their clicks as their own uses.

### AR-115 · Part switch cue · Part B comes in where the role already shows
> branch: one-round · scale: minor · parents: AR-114 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** The switch from Part A to Part B was easy to miss. Mark it once, in the places that already show the role, rather than with a card over the board that would repeat it.
- **Act:** Built: when Part B starts, besides the top bar's wash, the role panel's B card comes in once from a wash of its colour with its badge popping in, and the board's frame turns solid in the player's own colour. It takes under a second, and there's no animation under reduced motion.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players plan their own use promptly after Part A ends, or still try to propose.

### AR-116 · Role guide note · Who helps whom, as a chain of icons
> branch: one-round · scale: minor · parents: AR-115 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** No screen shows both roles and the chain between players. Show it once, in the practice round's guide, rather than on screen all the time.
- **Act:** Built: in a separated round the guide's Your role note shows two chains of icons, knowledge → the badge of the role you advise (A) and your adviser's badge → your own (B). The Two parts note is now one line.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether players can name who advises them after the practice round.

### AR-117 · Advised points display · Points for the role you advise are hollow, and your own score greys while you advise
> branch: one-round · scale: minor · parents: AR-116 · date: 2026-12-09 · evidence: desk analysis · status: open

- **Plan:** In a separated round the point squares on the tiles show what the player's knowledge earns for the role they advise, drawn just like their own points. Make them visibly not theirs, without words.
- **Act:** Built: where the player's knowledge fits another role, its point squares, value chips and the guide's sample are hollow outlines in that role's colour. In Part A the Your score section greys out.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test in the next pilot whether advisers still expect the points they see to count for them.

### AR-118 · Groundwater bar · Measured against level 4, at most 100 %, instead of every cell flooded
> branch: one-round · scale: minor · parents: AR-117 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Perfect play stalls at about 70 % health. With the farms at their good levels the groundwater bar can't pass 80 %, which caps health near 83 %. Measure the bar against a full aquifer at level 4 so the top of the scale can be reached.
- **Act:** Groundwater is the total water ÷ (36 cells × 4), at most 100 % (rule set let-in v10); a map with every farm at 3 and all nature at 5 now counts as full.
- **Observe:** Bot runs on v9, with a new random bot that plays any allowed use: the oracle's final health rose by more than ten points, to just over 80 %, while greedy and random gained only a couple of points. Private points didn't change.
- **Reflect:** Kept. It lifts the ceiling, but on its own it also helps uncoordinated play a little, so it is paired with a rule only coordinated play can use (AR-119).

### AR-119 · Recharge · A province one use tends and no use lowers recharges its nature +1
> branch: one-round · scale: minor · parents: AR-118 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Too many uses take water away and too few add it. Reward a group for keeping the lowering uses (Drain, wells, intensive farming) together, so a coordinated table can rebuild the water while scattered play cannot.
- **Act:** After the weather, every province that a use tended (AR-99) and no player's use lowered this round gains +1 on its live nature cells. Farms aren't recharged, and it comes after the points, so it pays nobody (rule set let-in v10).
- **Observe:** Same bot runs: on its own the recharge lifted the oracle by several points, and with AR-118 it reached nearly 90 %, while greedy, blind and random gained a few points at most. Recharging the farms too helped greedy more than the oracle and was dropped. Greedy points per power barely moved.
- **Reflect:** Kept. With AR-118 the gap between coordinated and uncoordinated play grows from about 45 to about 60 points of health; whether players notice and use the recharge needs the LLM players and the pilot.

### AR-120 · Collapse line level · The collapse line at 35 % instead of 30 %
> branch: one-round · scale: minor · parents: AR-119 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-123

- **Plan:** With AR-118 and AR-119, random play collapsed less often (about two thirds of setups, down from four in five on v9). Raise the line so random and passive play still lose most setups.
- **Act:** Everyone loses a setup that ends below 35 % health (AR-13, AR-14).
- **Observe:** Recounted on the same runs, then new bot runs on v10 with the final boards: greedy, random and blind each collapse a little more often than with the 30 % line on v9, roughly four in five for greedy and nearly all for blind. Idle always collapses, the oracle never.
- **Reflect:** Kept for now: random and passive play lose as before. Greedy collapse is above the 40–70 % balance target (as it was on v9), so a line nearer 32 % is the next thing to try if selfish play should survive more often.

### AR-121 · Starting health · Boards A and B start at 63–65 %, every wet or flooded cell one level drier
> branch: one-round · scale: minor · parents: AR-120 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** Measured against level 4 (AR-118), both boards start at about 72 %, far above the line. Bring them back to 60–65 % so a setup still starts under pressure.
- **Act:** Boards version 4: every cell at 4 or 5 starts one level lower (a dozen or so per board, all in the wet provinces), so A starts at 64.6 % and B at 63.2 %, with groundwater the lowest bar. The practice board is unchanged and starts at 50 %.
- **Observe:** Bot runs on v10: the bots kept their order (oracle near 90 %, greedy and random about a quarter, blind lower, idle at zero), but greedy now did clearly worse on board A than on B, mostly through its farms. On A four of the lowered cells were farms.
- **Reflect:** Kept for both starting levels and for board B; board A's water is spread differently (AR-122).

### AR-122 · Board matching · Board A's wet nature gives up the water instead of its farms, and three dry farms start at 2
> branch: one-round · scale: minor · parents: AR-121 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-127

- **Plan:** After AR-121 greedy play lost more farms on board A than on B. Take A's lowering off its farms so the matched boards play alike again (V7), with the same total water.
- **Act:** On board A the farms keep their version 3 water and the wet provinces' nature gives up the 12 levels instead; the dry SW's farms C4, B5 and C5 start at 2 instead of 1. Start health stays 64.6 %.
- **Observe:** Bot runs: greedy on A did best with all three dry farms raised, though still a little behind B. Across every bot the oracle reached the high 80s on both boards, while greedy, random and blind stayed between about a fifth and a third. Every layer beat a guess.
- **Reflect:** Kept: greedy's gap between the boards halves and random leans slightly the other way, so on average the boards are level; rotating boards across groups balances the rest.

### AR-123 · Collapse line level · The collapse line at 33 % instead of 35 %
> branch: one-round · scale: minor · parents: AR-122 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-126

- **Plan:** At 35 % (AR-120) greedy play collapsed in about four of five setups, above the 40–70 % balance target. Lower the line a little so selfish play survives more often while random and passive play still lose most setups.
- **Act:** Everyone loses a setup that ends below 33 % health (AR-13, AR-14); nothing else changes.
- **Observe:** Bot runs on v10 with the final boards (the bots don't read the line, so the same seeds play the same games): greedy now collapses in 63 % of setups, more often on board A than on B. Random collapses in about 70 %, blind in nearly all, idle in all and the oracle in none.
- **Reflect:** Kept: greedy collapse is within the 40–70 % target for the first time since v8, and random, blind and idle play still lose most setups.

### AR-124 · Farm advisory score · A farm at 1 no longer scores 1 more
> branch: layer-value · scale: minor · parents: AR-104 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-139

- **Plan:** Knowing the crop yields was worth the least of the four layers. Farms doing well, and farms at 1, show on the public map, so a blind advisory earned the +1 as often as one who knows the yields. Drop it; v10 had made the advisory the strongest power, so its points can fall.
- **Act:** A farm doing well scores its block's yield, whatever its level (rule set let-in v11; AR-108's `lowFarmBonus` removed). The role card's second example now shows a farm on a yield-1 block.
- **Observe:** Bot runs on v10 rules and boards v4: without the bonus the advisory earns about a quarter fewer points and its layer is worth more against a guess. Every power sits within a few percent of the mean, and greedy collapse stays near 60 %.
- **Reflect:** Kept, with the 1-or-3 yields (AR-125). Keeping farms at 1 is no longer rewarded, so check in the LLM games whether the advisory's choices become dull.

### AR-125 · Crop yield layout · Yields of 1 or 3 only, three blocks at 3 on every board
> branch: layer-value · scale: minor · parents: AR-124 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** With three blocks each at 1, 2 and 3 a guess averages 2, so knowing the yields can add at most 1.5×. With only 1 or 3, and three blocks at 3, a guess averages 1.67 and the cap rises to 1.8×, without any block worth nothing.
- **Act:** Boards version 5: yields 1 or 3, with the 3s on blocks with two or three farms. The practice board keeps its three 3s and its other blocks become 1.
- **Observe:** Bot runs: while the +1 was still paid, three blocks at 3 barely raised the layer's value and two blocks lowered it. With AR-124, three blocks at 3 bring the yields up among the other layers, with advisory points a little below the mean, and on v11 every layer beats a guess.
- **Reflect:** Kept: crop yield is now in the range of the other layers, every power is within about a tenth of the mean, and greedy plays both boards alike. Check in the LLM games whether the advisory asks for the yields more often in the separated condition.


### AR-126 · Collapse line level · The collapse line at 45 % instead of 33 %
> branch: one-round · scale: minor · parents: AR-123 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-135

- **Plan:** Players should struggle a little to stay above the line. In bot runs on v11 at 33 %, only near-total selfishness collapsed and a table caring a little (w = 0.25) almost never did. Raise the line until that table is at real risk, with new targets: greedy collapses in at least 80 % of setups, caring a little in 20–40 %, the oracle never.
- **Act:** Everyone loses a setup that ends below 45 % health (AR-13, AR-14; rule set let-in v12); nothing else changes, so every board still starts above the line (63–65 %, AR-121).
- **Observe:** Bot runs on v12 (same games as on v11): greedy almost always collapses, a table caring a little in about 30 % of setups, far more on board A than B, the oracle never, and random, blind and idle nearly always. Points per role are unchanged.
- **Reflect:** Kept: all five targets hold over both boards, so a well-coordinated table is safe and half-hearted play often lost. Caring a little misses its target on each board alone (42 % on A, 15 % on B). Check in the LLM games and the pilot whether A plays harder and real players land in the risky middle.

### AR-127 · Board matching · Board B is a new map, matched to board A by bot play instead of by its starting bars
> branch: one-round · scale: minor · parents: AR-126 · date: 2026-12-09 · evidence: agent run · status: superseded by AR-140

- **Plan:** On v12 a table caring a little collapsed nearly three times as often on board A as on B (AR-126). Mirroring or turning A, swapping slots or weather, or tweaking A's water barely changed that, so the gap is the map. Replace B with a new map that plays like A, so the board no longer outweighs the condition (V7).
- **Act:** `scripts/playtest/boardSearch.ts` drew a couple of hundred maps with B's layout and A's water and habitat values, kept those passing its checks, and screened them with the caring table, then six bots, then unseen weather. Board B version 6 is candidate 95, which shares little with A or old B; A keeps its version 5 map (AR-122).
- **Observe:** Bot runs on v12 with boards v6: a caring table now collapses in 42 % of setups on both boards (before 42 % and 15 %); greedy nearly always collapses and the oracle never. The water board's layer is still worth more on A than B. The designer then set the caring target at 40–60 % instead of 20–40 %, so it is met (it would just miss the old one).
- **Reflect:** Kept: the boards now play alike for the caring table, and all five targets hold with caring a little at 40–60 %, so the line stays at 45 %. Check in the LLM games whether the two boards also play alike for language-model players.

### AR-128 · Habitat layout · Board B's habitat values placed so a guess no longer finds the best blocks
> branch: layer-value · scale: minor · parents: AR-125 · date: 2026-12-09 · evidence: agent run · status: kept

- **Plan:** On the new board B (AR-127) knowing the habitat values was worth much less than on A: most of its 3s lay on the north-east's wet nature, which a guessing fund would protect anyway. Move them where only the habitat holder would look, as AR-103 did, without cutting the fund's points.
- **Act:** Board B version 6 keeps A's habitat values. Hand placements putting the 3s in the drier west raised the layer's value a lot but cut the fund's greedy points by about a third, so the swap search of `boardSearch.ts habitat` started from the mildest and moved values back towards board A's balance.
- **Observe:** On weather the search never saw, the habitat layer is worth as much on B as on A, the fund's greedy points match A's, and the caring table collapses equally often on both. The fund's favourite block on B, E2:F3, is protected in exactly half its greedy rounds, at the limit of the top-move target.
- **Reflect:** Kept; the habitat layer pays to be told on both boards again. Watch E2:F3.

### Merge · layer-value · Layer layouts that a guess from the map can't match join the one-round game
> date: 2026-12-15

### AR-129 · Water company score · A well costs its company 2 points
> branch: one-round · scale: minor · parents: AR-127 · date: 2026-12-10 · evidence: agent run · status: kept

- **Plan:** In Haiku games on v12 the water company scored about a quarter above the mean, just outside the ±25 % target: its four well sites are easy to find and pay steadily. Take a fixed cost off every well, which lowers its points without changing what a well does to the map.
- **Act:** The company scores the water its wells deliver minus 2 for each well drilled (`well.cost`, rule set let-in v13), so drilling in dry land can lose points and passing can beat it. The role card, score line, hover text and LLM players' rules say so.
- **Observe:** Bots play the same moves as on v12, so health and collapse don't change; the company's greedy points drop to about a tenth below the mean (nearly a fifth on board B). In Haiku games every role now sits within a few per cent of the mean.
- **Reflect:** Kept: the role gap closes for language-model players and the bots' balance is untouched. The company is now the weakest greedy role on board B, so watch it there, and check in the pilot whether people find it fair that a well can lose points.

### AR-130 · Round sequence · Every round opens with a proposal part, aligned ones too, where each player announces their own plan
> branch: matched-parts · scale: major · parents: AR-129 · date: 2026-12-10 · evidence: agent run · status: open

- **Plan:** Up to rule set 13 only separated rounds had Part A (AR-89), so that condition also got more time before acting, a fixed moment to talk and four public statements a round. Give aligned rounds the same Part A, so the conditions differ only in who holds which knowledge.
- **Act:** Rule set let-in v14: every round, practices included, opens in Part A, where each player publicly proposes a use of the power their knowledge fits; when aligned that is their own plan, binding nobody. Part B starts once all four have proposed, under the same 120-second clock.
- **Observe:** In the v15 Haiku games every round opened with Part A in both conditions. Aligned players mostly played the use they had announced, more so when competitive; separated players followed the proposal made to them about as often when cooperative, less when competitive. With no clock for language-model players, Part A's time is untested.
- **Reflect:** Pending; language-model players mostly keep the plans they announce, so the table can count on an announcement. Test in the pilot whether Part A finishes well within the clock in both conditions and whether people keep their announcements as often.

### AR-131 · Proposal display · Proposals stay in the feed and show on the board only when pointed at
> branch: matched-parts · scale: minor · parents: AR-130 · date: 2026-12-10 · evidence: feedback · status: open

- **Plan:** With a proposal in every round of both conditions, four rings and bubbles a round would crowd the board beside the uses. Keep the board for what will act and let the feed carry the proposals.
- **Act:** The board shows a proposal only while its feed entry is pointed at or focused, and the player's own while they place it in Part A. The feed is unchanged: the proposal for the player stays pinned at the top in their colour.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether players still find and use the proposal for them (Plan this) as often without it on the board, and whether the board reads more clearly.

### AR-132 · Farms bar · Weighted by each farm's crop yield
> branch: layer-health · scale: major · parents: AR-131 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** Up to rule set 14 health came from the public map alone (apart from the weather forecast), so it barely differed by who knew what, and the power analysis found no effect we could detect. Farms was usually the lowest bar, so weight it by crop yield, which only its holder knows; expect health to depend on whether crop yield reaches the farm advisory.
- **Act:** Rule set let-in v15: the Farms bar is the crop yield of farms doing well over that of all farms, dead ones included, each counting its 2 × 2 block's yield (1 or 3). Health stays the lowest bar. The server sends only the weighted bars and a forecast weighs only by the holder's own layer, so no weight reaches a player who doesn't hold it (K7).
- **Observe:** In v15 bot runs (after the tuning of AR-135 to AR-137) a separated table sharing nothing ends well below the oracle, further than on v12, and the balance targets hold. In Haiku games health differs by condition for the first time, but separated tables end about 5 points higher and collapse far less; the gap isn't significant and comes almost all from board A.
- **Reflect:** Kept: health now depends on who knows what, for bots and language-model players alike, but in opposite directions: bots lose health when knowledge is separated and language-model players gain it, perhaps because a player holding their own layer uses it for their own points. Test on a larger batch and in the pilot before drawing on it.

### AR-133 · Nature bar · Weighted by each nature cell's habitat value
> branch: layer-health · scale: minor · parents: AR-132 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** Weight the Nature bar by habitat value, as AR-132 did Farms, so only the habitat holder knows which nature matters. Nature was never the lowest bar at the end of an LLM setup on v12 or v13, so expect little effect at first.
- **Act:** Rule set let-in v15: the Nature bar is the habitat value of live nature over that of all nature (0–3 per cell; a total of 0 counts as 100 %). As with Farms, the server sends only the weighted bar and only the holder's forecast weighs it.
- **Observe:** In the v15 bot runs and Haiku games (as AR-132) Nature was never the lowest bar for a language-model table, and only a handful of times for any bot (the blind one). Nothing in the runs separates its effect on health from AR-132's.
- **Reflect:** Kept for consistency with the Farms bar, though it doesn't move health yet; making health the mean of the bars, which would let it count, stays an open option for the designer.

### AR-134 · Well yield · A well on a well site pumps only its own cell and delivers 10 for that level
> branch: layer-health · scale: minor · parents: AR-133 · date: 2026-12-11 · evidence: agent run · status: superseded by AR-137

- **Plan:** The well sites told the company only where a well earns more (AR-94), not where it harms the land, since a site well pumped its neighbours too. Put the sites on deep water, so a site well pumps only its own cell, and raise its yield so it pays what it did.
- **Act:** Rule set let-in v15: a site well pumps one level from its own cell only and delivers 10, so it pays 8 after its cost of 2 (AR-129), as a full inner site well did. Off a site a well pumps as before. Only the holder of the well sites sees the one-cell reach; everyone else sees the off-site reach with a note.
- **Observe:** In the v15 bot runs (as AR-132), with the site well at 10 and the water board at 2 per cell, the company's greedy points were within target. The yield later rose to 12 with the board's 3 (AR-136, AR-137), and the well sites became the most valuable layer.
- **Reflect:** Superseded by AR-137, which keeps the one-cell site well and changes its yield.

### AR-135 · Collapse line level · The collapse line at 50 % instead of 45 %
> branch: layer-health · scale: minor · parents: AR-134 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** In the first bot run on v15 (AR-132 to AR-134) a table caring a little collapsed in only about a quarter of setups, under the 40–60 % target. No bot reads the line, so any line's effect shows in that run's final health. The designer wanted a round line, a multiple of 10, with the scoring doing the rest.
- **Act:** Rule set let-in v15 (tuned in place; no session had been played on it): everyone loses a setup that ends below 50 % health (45 % before). Many caring setups end at exactly 50 %, so at this line the caring table collapses in just under 40 %; the scoring does the rest (AR-136, AR-137).
- **Observe:** Bot runs on v15 with the 50 % line and the scores of AR-136 and AR-137: greedy and random collapse almost always, caring a little about half the time on both boards, the oracle never. One selfish seat never collapses a table, two rarely and three often.
- **Reflect:** Kept: every target holds at a round line. Watch whether players read "below 50 %" as "less than half" and whether a board starting about 15 points above the line gives them enough room.

### AR-136 · Water board score · 3 for each cell at its ground's ideal instead of 2
> branch: layer-health · scale: minor · parents: AR-135 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** At the 50 % line (AR-135) the caring table collapsed just under target. Raising the pay of a use that moves water should make it risk more of the land. Of single whole-number changes screened with caring and greedy bots, only the water board at 3 per cell brought it into the target.
- **Act:** Rule set let-in v15: the water board scores 3 (was 2) for each live cell of its province at its ground's ideal, and nothing for moved closer (as AR-106). The role card, score line, hover text and LLM players' rules take the number from the rules.
- **Observe:** In the screen the greedy water board rose past the ±25 % role target until the company was raised with it (AR-137). In the full run it is the strongest greedy role and the advisory the weakest, both at the edge of the target on board B.
- **Reflect:** Kept: the caring table now lands mid-target at a round line. With the water board and advisory at the edge of the role target on board B, watch the role gap in the LLM games and the pilot.

### AR-137 · Well yield · A well site delivers 12 instead of 10, so a site well pays 10 points
> branch: layer-health · scale: minor · parents: AR-136 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With the water board at 3 per cell (AR-136) its greedy points rose past the ±25 % role target. Raise the company beside it, without changing what any well does to the land, so the role gap stays within ±25 % and the site well pays a round number.
- **Act:** Rule set let-in v15: a site well still pumps only its own cell (AR-134) but delivers 12 for that level (10 before), so it pays 10 points after its cost of 2 (8 before); off a site a well still delivers 1 per level.
- **Observe:** Screened with the board's 3, the caring table collapses about half the time on both boards and every greedy role is within target; the full run agrees. In Haiku games on v15 (as AR-132) the company ends a quarter above the mean and the fund a quarter below, both at the edge of the target.
- **Reflect:** Kept for now: the bots' balance holds, but language-model players again put the company ahead and the fund behind, both at the edge of ±25 %. If the pilot shows the same, lower the site yield back towards 10 or raise the fund's pay.

### AR-138 · Nature fund score · 1 plus the habitat value for each cell doing well, instead of the habitat value alone
> branch: layer-health · scale: minor · parents: AR-137 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** In Haiku games on the tuned v15 (AR-137) the fund trailed the mean by a quarter: the company's site well pays 10 with no thought, while language-model funds found only about half of what a greedy fund finds. Pay the fund 1 more per nature cell doing well, so a weaker block still pays.
- **Act:** Rule set let-in v15: the fund scores 1 plus the habitat value for each live nature cell of its block at a good level (`perNature`). The designer chose it, together with AR-139, from three candidates screened with bots and with the last batch re-scored.
- **Observe:** Screened alone, the fund rose above the greedy mean and pushed the advisory to the edge of the target, so it went in with AR-139. With AR-139 and AR-140 every greedy role in the full bot run is within about a tenth of the mean, and in Haiku games the fund now sits a little below the mean (it was a quarter below), holding over more games.
- **Reflect:** Kept: every role is within ±10 % of the mean for language-model players and for bots. A nature cell of value 0 doing well now pays 1, so the habitat layer is worth a little less over a guess, and the judge still finds the company's site well a flat 10 a round regardless of health.

### AR-139 · Farm advisory score · 1 plus the yield for each farm doing well, instead of the yield alone
> branch: layer-health · scale: minor · parents: AR-138 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With the fund paid 1 more per cell (AR-138), the advisory, already the weakest greedy role and worst on board B, fell to the edge of the target. Pay it the same 1 per farm doing well, so the two block powers score alike and the bots' role gap closes too.
- **Act:** Rule set let-in v15: the advisory scores 1 plus its block's yield for each live farm at a good level (`perFarm`); the role card's two examples now show 4 and 2 squares.
- **Observe:** Screened with AR-138, every greedy role came within about a tenth of the mean, but a table caring a little collapsed far more often on B than on A, outside the boards' 15-point parity, mostly on the Farms bar (fixed by AR-140). In the full run and the Haiku games (as AR-138) the advisory now sits a little above the mean for language-model players (it was a little below) and a little below for greedy bots (it was nearly a fifth below).
- **Reflect:** Kept: both block powers now pay 1 per cell doing well plus their layer value.

### AR-140 · Board matching · Board B moves one level from the flooded farm B5 to the dry farm D5
> branch: layer-health · scale: minor · parents: AR-139 · date: 2026-12-11 · evidence: agent run · status: kept

- **Plan:** With AR-138 and AR-139 a table caring a little collapsed far more often on B than on A, mostly because B's farms failed. B has flooded farms at 4 and dry farms at 1, so move one level from a flooded farm to a dry one, keeping total water and start health, and expect B to fall back near A.
- **Act:** Board B version 7 (scenario version 7): B5 4 → 3, D5 1 → 2. Start health is unchanged (groundwater, 65.3 %); the Farms bar starts at 75 % instead of about 66 %.
- **Observe:** Screened, B5 → D5 brought B back within the target. In the full bot run caring a little collapses about half the time, greedy almost always, the oracle never. For language-model players the separated advantage over all games is small and not significant, showing only at all-competitive and newcomer tables; health falls with each competitive seat, and board B collapses in about half their setups, A in few.
- **Reflect:** Kept: the smallest move that brings B within the target; whether real players find the two boards alike is for the pilot.

### AR-141 · Health forecast · Counts the plans on the table, for the uses in play
> branch: table-forecast · scale: major · parents: AR-140 · date: 2026-12-14 · evidence: agent run · status: discarded

- **Plan:** The health forecast (AR-74) counts only the player's own use, ignoring what the table agreed in the proposal part (AR-130). Count the others' uses on the table too, say nobody has to follow them, and expect players to judge the plan better, competitive ones leaving it more often.
- **Act:** Tried with language-model players only, not built in the app. Before locking in, each seat saw its uses in play and passing, each with the health if the others do what is on the table, and said whether it followed the table's plan. Cooperative and competitive Haiku games on v15 with board B version 7, against the matching games of AR-140.
- **Observe:** Following the table's plan, health and collapses stayed about as before, and competitive players left the plan no more often than cooperative ones. But cooperative players passed more, and those passes cost more health than other moves: the forecast weighs only the player's own layer, so their own use can look harmful and passing safe. Separated cooperative tables ended several points below aligned ones.
- **Reflect:** Discarded: the plans on the table bring no gain in these games and invite costly passes that hit one condition harder, so the forecast stays the bars with your own plan (AR-74). For the pilot: do real players also pass when their own-layer forecast shows their use lowering health?
