---
title: Game Description
as-of: AR-71
updated: 2026-12-02
---

# Who Knows, Who Acts? as it stands

Four players manage water on a shared 6 × 6 map. Each player has a different power and a different piece of knowledge. They play once with knowledge matched to their own power (aligned) and once with knowledge that fits someone else's power (separated). Each player tries to earn their own score without letting the shared map collapse.

This describes the kept design, then the steps still under test. It is rewritten with every step in the [[Game Design Changelog]].

## Setting and map

- **Theme:** water management in a fictional place (AR-03). The theme only changes names, art and colours, so the game can also be played as an abstract version.
- **Map:** 6 × 6 = 36 cells (AR-05), grouped into four provinces of 3 × 3 (AR-19).
- **Starting board** (AR-28): some provinces start wet or flooded and others dry, with dry-ground zones running through the wet ones, so draining and letting in both have a purpose from the first round.
- **Each cell** has:
  - **a land use:** Farm or Nature (AR-20);
  - **a water level:** from 0 (Dried out) to 5 (Flooded), with Parched at 1 (AR-56). Every change stays within 0–5, and a well takes nothing from a cell at 0.
- **Ideal water levels:**
  - Farms do well at levels 2–3.
  - Nature does well at levels 3–4.
  - Only level 3 suits both, so most changes help one land use and hurt the other.
  - Under test: farms at 1–3 and nature at 3–5 (AR-66).
- **Dying:** a cell that is at 0 once the round's uses have acted dies for good (AR-57). Its water still changes, but it never counts as alive or doing well again, cannot be bought and takes no crop. A cell the weather takes to 0 is still alive and has the next round to be saved. On the board a dead cell fades under red hatching (AR-60). Under test: farms die the same way (AR-58).
- **Weather** (AR-31): each round a new random draw makes 12 of the 36 cells wetter, 12 drier and leaves 12 the same. It is shown while the players plan, as a **forecast for the start of the next round**, and acts after the uses and the deaths (AR-59). The last round of a setup has no weather, so the one-round practice has none.

## The four players

| Seat | Power, at its own scale (AR-23) | Knowledge layer, as its own kind of map (AR-24) | Private score (AR-25) |
| --- | --- | --- | --- |
| **Water board** (authority) | A standing rule on a whole province: Drain, Hold or Let in, which brings river water in (AR-27) | Ground-type zones | Cells that match their ground's ideal |
| **Water company** (organisation) | A well that pumps, with spill-over into nearby cells | A few well sites | Water delivered |
| **Nature fund** (treasure) | Buys a two-cell parcel, which can't be undone | Habitat value per cell | Bought habitat still alive |
| **Farm advisory** (nodality) | A Wet or a Dry crop for a 2 × 2 block (AR-47) | Trust per 2 × 2 block (under test: crop yield, AR-48) | Farms that followed the advice (under test: yield of farms doing well, AR-49) |

- **No action is simply good or bad** (AR-18). Each player has one action, and its effect depends on where it lands, the state of the map and what the others do. For example, draining saves flooded farms but dries out nature.
- **Crops** (AR-47): for one round the block's farms do well at 3–4 on a wet crop or at 1–2 on a dry crop instead of 2–3, and the water does not change. The crop comes off at the next resolution unless the block is advised again. The advisory's two uses in a round must be for different blocks, and only farms take a crop. Under test: a wet crop at 2–4 (AR-66).
- **Aligned vs separated:**
  - In the aligned condition, each player holds the layer that fits their own power.
  - In the separated condition, each player holds a layer that fits someone else's power.
  - In the separated condition, a player has to turn what they know into advice for someone else (for example, from ground zones to "drain this province"). That conversation is what the study measures.

## A round

- Each condition has **3 rounds**, and each player gets **2 uses of their power per round**, so 6 per condition (AR-10).
- **Each round goes like this** (AR-11):
  1. Players talk and propose actions.
  2. Everyone locks in their actions.
  3. All actions resolve at once in a fixed order: parcels, rules, crops and wells, then the round's private points, then every cell at 0 dies, then the weather (AR-57, AR-59). Any shortfalls are shared equally.
  4. A summary screen records the map between rounds.

## Scores and losing

- **Private score:** only how well a player used their own power, with no shared bonus (AR-12). Private scores stay hidden until the condition ends.
- **Shared score:** system health is the **lowest of three bars** (AR-22): groundwater reserve, share of farms at a good water level, and share of nature alive. Because the weakest bar keeps changing, the same action can help in one round and hurt in the next.
- **Collapse:** if health ends below the collapse line, **everyone loses**, whatever their private score (AR-13). The line is checked once, at the end of the condition, so all three rounds are always played (AR-14). Under test: the line at 30 % instead of 50 % (AR-67).

## The player screen

These change what players see and how they act, not the rules:

- **Players** (AR-35): every player, proposal and piece is shown by its power's colour and icon, not by a seat colour, so players are known by their role first.

- **Layout** (AR-41): the screen is laid out like a table, so where a thing sits says what it is. Along the top, the far side of the table, is what everyone shares: the round and its steps, the timer, system health, the other players, the round's results, messages and the key to the board. Left of the board is the **action pool**: plan or propose, the power's options and the proposals on the table. Along the bottom is the player's **own hand**: their role, their knowledge, their score, what a click does, their two uses and Lock in.
- **Cards** (AR-42): round the board only icons show. Pointing at one pulls its card up over the board, and a click pins it open. The knowledge card opens by itself at the start of a part, the results between rounds, and a new message from the facilitator, each until the player puts it back.
- **Acting** (AR-38): the move is chosen in the action pool, then placed with a click: Plan (a use of your own power) or Propose for (a use of the power your layer fits), then the power's options. A click plans the use straight into your next empty use; a proposal waits in the hand until you confirm it, because everyone sees it.
- **Reach** (AR-44): pointing at a cell lifts the tiles the use would reach, on an edge in the power's colour, and dims the rest of the board. Where the use cannot go, the tiles stay down, washed red, and the hand says why. Pointing at a proposal or at one of your uses lifts its tiles the same way. Nothing is outlined.
- **Tiles** (AR-62 to AR-64): farms and nature are told by a stronger tint (wheat and lighter, green and darker), with no land icon; tiles have rounded corners and a firmer outline, matching their chips; and provinces sit only a little further apart than cells.
- **Standing rules** (AR-55): a province's rule is a tinted chip on each of its tiles (▼ Drain, ▲ Let in; Hold has none), with no banner beside the map.
- **Icons** (AR-61): what the map says is a round badge (a cell's state, ◆ bought or ▲ ▼ its crop; the weather forecast; the player's knowledge), and what players do is a rounded-square chip (uses, standing rules, the effect).
- **A crop's effect** (AR-52): a crop changes no water, so its forecast says whether the farm will do well on it (▲✓, ▼✗).
- **Crop yield** (AR-50): the advisory sees one small square per point of yield in its knowledge badge on every farm of a block (the layer itself is under test, AR-48).

## Under test

### On the `plan-this` branch

- **AR-36:** a proposal made for you has a **Plan this** button, on the proposals card, that puts it into your next empty use in one click.

### On the `share-prompt` branch

- **AR-37:** when a player's layer fits someone else's role, the role card and the start-of-setup message tell them to **"tell them, and propose uses for them"**. This only happens in the separated condition, so it is to be decided before the next pilot.

### On the `crop-advice` branch

- **AR-58:** **farms die too**, in the same way as nature.
- **AR-66:** **farms do well at 1–3 and nature at 3–5**; a wet crop at 2–4, a dry crop at 1–2. If adopted, it replaces the good levels above.
- **AR-67:** the **collapse line is at 30 %**. On the boards health then starts around 58 % and three idle rounds stay above the line, so doing nothing does not lose.

### On the `crop-yield` branch, nested in `crop-advice`

- **AR-48:** the advisory's layer is **crop yield per 2 × 2 block**, 1–3: what a farm there that does well is worth. No layer decides any more whether a use works; each only sets what it is worth to its owner, so every player can forecast every use exactly.
- **AR-49:** the advisory scores **the yield of every advised farm that ends the round doing well**.

### On the `now-next` branch

- **AR-68:** on the play screen a tile reads **now over next**: the cell now on top (state badges, the player's knowledge, the droplets), and at its foot a strip for the next round: the province's rule, your own uses with what they do, the others, the weather forecast, and where the cell ends up (orange at 0 next round, red if it dies). Between rounds the strip shows the change. The facilitator's maps keep every use as a chip on each tile it reaches.
- **AR-69:** every strip has a **grey ? for the other players**, whose uses are hidden and left out of the result.
- **AR-70:** the droplets sit in five fixed slots, with a faint dot for an empty one, on a **pale band at the land's good levels**.
- **AR-71:** **proposals are small rings** at the top of a tile until it lifts, then outlined chips with their proposer.

## Still undecided or unchecked

- **Starting health (AR-29, AR-67):** starting just below the collapse line is dropped for now; with the line at 30 % the boards start at about 58 %, so doing nothing does not lose. It may come back if the boards are rebuilt.
- **Weather (AR-31, AR-59):** how much wetter or drier a cell gets, whether every group gets comparable weather (V7), and whether a setup's last round without weather makes the end too easy; the practice has no weather at all.
- **Dying cells (AR-56 to AR-58):** whether farms dying makes the farms bar fall too fast, and whether the board-generation checks still hold in play; the boards were kept as they were.
- **Land by colour (AR-62):** land is the one thing on a tile shown by colour alone; it still needs checking with a colour-blind player if none has played yet.
- **Reading the tile (AR-68 to AR-71):** whether a strip on almost every tile is too much, whether players read the result as certain despite the ?, whether the empty-slot dots bring back clutter, and whether the proposal rings are read as something the map says (AR-61).
- **Balance:** whether one use of each power carries similar weight (V2), and whether each knowledge layer is worth about the same (V1). Agent runs are meant to check both.
- **Crop advice (AR-47 to AR-49):** whether a crop use weighs about as much as a well or a parcel (V2), whether crop yield is worth about as much as the other layers (V1), and whether the advisory's points are of the same order as the others'. Board A's farms hold 36 points of yield and board B's 34. The campaign's "depends on people following" kind of power (AR-23) is gone. Sessions recorded before the change cannot be replayed with the new rules.
- **Uses per round:** whether two province-wide rules per round makes the water board too strong (AR-10).
- **Last round:** it may turn into "how much can we still take", which affects both conditions equally (AR-14).
- **Click events (AR-38):** `tool_select` is a mode switch in the action pool again, `action_draft` opens and confirms in one click for a plan, and `region_inspect` is no longer sent. The analysis must read these events by date.
- **Adoption (AR-36):** Plan this makes acting on a proposal cheaper than planning by hand, so it may raise adoption rates.
- **Sharing prompt (AR-37):** an instruction to communicate that only the separated condition gets, so it could skew the sessions. Before the next pilot: keep it, word it neutrally, or give the aligned condition an equal instruction.
- **Cards (AR-42):** opening a card is not recorded, so the data cannot show who looked at what.
- **Water board's private score:** it also moves with other players' actions. This is accepted and will be reported as a limitation (AR-25).
