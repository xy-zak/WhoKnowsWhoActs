---
title: Game Description
as-of: AR-46
updated: 2026-12-02
---

# Who Knows, Who Acts? as it stands

Four players manage water on a shared 6 × 6 map. Each player has a different power and a different piece of knowledge. They play once with knowledge matched to their own power (aligned) and once with knowledge that fits someone else's power (separated). Each player tries to earn their own score without letting the shared map collapse.

This describes the kept design, then the steps still under test. It is rewritten with every step in the [[Game Design Changelog]].

## Setting and map

- **Theme:** water management in a fictional place (AR-03). The theme only changes names, art and colours, so the game can also be played as an abstract version.
- **Map:** 6 × 6 = 36 cells (AR-05), grouped into four provinces of 3 × 3 (AR-19).
- **Each cell** has (AR-20):
  - **a land use:** Farm or Nature;
  - **a water level:** from 1 (Parched) to 5 (Flooded).
- **Ideal water levels:**
  - Farms do well at levels 2–3.
  - Nature does well at levels 3–4.
  - Nature that reaches Parched is lost for good.
  - Only level 3 suits both, so most changes help one land use and hurt the other.
- **Weather** (AR-21): each province gets wetter, normal or drier weather each round, shown to everyone one round ahead.

## The four players

| Seat | Power, at its own scale (AR-23) | Knowledge layer, as its own kind of map (AR-24) | Private score (AR-25) |
| --- | --- | --- | --- |
| **Water board** (authority) | A standing rule on a whole province: Drain, Hold or Retain | Ground-type zones | Cells that match their ground's ideal |
| **Water company** (organisation) | A well that pumps, with spill-over into nearby cells | A few well sites | Water delivered |
| **Nature fund** (treasure) | Buys a two-cell parcel, which can't be undone | Habitat value per cell | Bought habitat still alive |
| **Farm advisory** (nodality) | A campaign along a row or column, which only works where farmers follow the advice | Trust per 2 × 2 block | Farms that followed the advice |

- **No action is simply good or bad** (AR-18). Each player has one action, and its effect depends on where it lands, the state of the map and what the others do. For example, draining saves flooded farms but dries out nature.
- **Aligned vs separated:**
  - In the aligned condition, each player holds the layer that fits their own power.
  - In the separated condition, each player holds a layer that fits someone else's power.
  - In the separated condition, a player has to turn what they know into advice for someone else (for example, from ground zones to "drain this province"). That conversation is what the study measures.

## A round

- Each condition has **3 rounds**, and each player gets **2 uses of their power per round**, so 6 per condition (AR-10).
- **Each round goes like this** (AR-11):
  1. Players talk and propose actions.
  2. Everyone locks in their actions.
  3. All actions resolve at once in a fixed order, and any shortfalls are shared equally.
  4. A summary screen records the map between rounds.

## Scores and losing

- **Private score:** only how well a player used their own power, with no shared bonus (AR-12). Private scores stay hidden until the condition ends.
- **Shared score:** system health is the **lowest of three bars** (AR-22): groundwater reserve, share of farms at a good water level, and share of nature alive. Because the weakest bar keeps changing, the same action can help in one round and hurt in the next.
- **Collapse:** if health ends below the collapse line, **everyone loses**, whatever their private score (AR-13). The line is checked once, at the end of the condition, so all three rounds are always played (AR-14).

## Under test

All open, on the `let-in` branch:

- **AR-27:** the water board's rule becomes **Drain, Hold or Let in**, where Let in brings river water into a province.
- **AR-28:** some provinces **start wet or flooded and others dry**, with dry-ground zones running through the wet ones.
- **AR-29:** system health **starts just below the collapse line**, so doing nothing loses.
- **AR-31:** weather becomes **random each round**: 12 cells get wetter, 12 drier and 12 stay the same. This means Let in is no longer the only source of water. If adopted, it replaces the province weather above.

### The player screen

Also open on the `let-in` branch. These steps change what players see and how they act, not the rules:

- **AR-41:** the screen is **laid out like a table**, so where a thing sits says what it is. Along the top, the far side of the table, is what everyone shares: the round and its steps, the timer, system health, the other players, the round's results, messages and the key to the board. Left of the board is the **action pool**: plan or propose, the power's options and the proposals on the table. Along the bottom is the player's **own hand**: their role, their knowledge, their score, what a click does, their two uses and Lock in.
- **AR-42:** round the board **only icons show**. Pointing at one pulls its **card up over the board**, and a click pins it open. The knowledge card opens by itself at the start of a part, the results between rounds, and a new message from the facilitator, each until the player puts it back. The board takes the space the side columns used to fill.
- **AR-38:** the move is **chosen in the action pool, then placed with a click**: Plan (a use of your own power) or Propose for (a use of the power your layer fits), then the power's options. A click plans the use straight into your next empty use; a proposal waits in the hand until you confirm it, because everyone sees it.
- **AR-43:** cells are **tiles on an edge**, and a cell's water is **one droplet token per level it has**, with no outlines for the levels it does not have.
- **AR-44:** pointing at a cell **lifts the tiles the use would reach**, on an edge in the power's colour, and **dims the rest of the board**. Where the use cannot go, the tiles stay down, washed red, and the hand says why. Pointing at a proposal or at one of your uses lifts its tiles the same way. Nothing is outlined.
- **AR-39:** the cells a use reaches show **your own effect as a badge** (+1, −1, "+1?" where a campaign may not be followed, ◆ for a purchase), outlined while you are only pointing and filled once planned. The line in the hand says **where the pointed cell is heading**: the weather, the standing rule and your own uses, before the others act. It uses the real round rules and only your own uses, is the same in both conditions and is not recorded.
- **AR-40:** there are **no badges for the other powers**. A cell shows only your own effect.
- **AR-45:** the other players' **proposals are see-through pieces**, and nothing on the board is dashed. A well no longer rings the cells it pumps from.
- **AR-46:** the trust layer frames each 2 × 2 block with a **faint ruled line**, not a dashed one, with its level at the centre.
- **AR-35:** players are shown **by their power's colour and icon**, not by a seat colour.
- **AR-36:** a proposal made for you has a **Plan this** button, on the proposals card, that puts it into your next empty use in one click.

On its own branch, `share-prompt`, also open:

- **AR-37:** when a player's layer fits someone else's role, the role card and the start-of-setup message tell them to **"tell them, and propose uses for them"**. This only happens in the separated condition.

## Still undecided or unchecked

- **Weather (AR-31):** how much wetter or drier a cell gets, whether players see the draw before acting, and whether every group gets comparable weather (V7).
- **Balance:** whether one use of each power carries similar weight (V2), and whether each knowledge layer is worth about the same (V1). Agent runs are meant to check both.
- **Uses per round:** whether two province-wide rules per round makes the water board too strong (AR-10).
- **Last round:** it may turn into "how much can we still take", which affects both conditions equally (AR-14).
- **Click events (AR-38):** `tool_select` is a mode switch in the action pool again, `action_draft` opens and confirms in one click for a plan, and `region_inspect` is no longer sent. The analysis must read these events by date.
- **Adoption (AR-36):** Plan this makes acting on a proposal cheaper than planning by hand, so it may raise adoption rates.
- **Sharing prompt (AR-37):** an instruction to communicate that only the separated condition gets. It may stay, be worded neutrally, or get an equal instruction in the aligned condition.
- **Forecast (AR-39):** whether players still plan with where a cell is heading now that it shows only for the cell under the pointer, and whether it makes it easier for one player to plan everyone's moves (AR-29).
- **Whom to talk to (AR-40):** without a badge per power, whether players still know who can change a cell.
- **Cards (AR-42):** whether players still check health and the others' state now that it takes pointing at a tab. Opening a card is not recorded, so the data cannot show who looked at what.
- **Reading the board (AR-43 to AR-46):** whether players still read a cell's level from its tokens alone, can tell what a click reaches from lifted tiles as quickly as from outlines, still see what they need under the dimming, and still tell proposals from plans without dashes.
- **Water board's private score:** it also moves with other players' actions. This is accepted and will be reported as a limitation (AR-25).
