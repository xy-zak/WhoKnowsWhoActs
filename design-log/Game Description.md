---
title: Game Description
as-of: AR-71
updated: 2026-12-02
---

# Who Knows, Who Acts? as it stands

Four players manage water on a shared map. Each has one power and one piece of knowledge, and earns their own score without letting the shared map collapse.

![The board in round 2, as the water board sees it](images/tile-now-next.png)
*The board in round 2, as the water board sees it: four provinces of farms (wheat) and nature (green). Each tile shows the cell now, with the next round in the strip below it.*

## The map

- **36 cells**, 6 × 6, in four provinces of 3 × 3 (AR-05, AR-19).
- **Each cell** is a farm or nature, with water from 0 (dried out) to 5 (flooded) (AR-20, AR-56).
- **Good levels:** farms 1–3, nature 3–5. Only 3 suits both (AR-66).
- **Dying:** a cell at 0 once the players' uses have acted dies for good, farm or nature (AR-57, AR-58).
- **Weather:** each round a third of the cells get wetter and a third drier. It shows as a forecast and acts at the start of the next round (AR-31, AR-59).
- **Start:** some provinces start wet and others dry (AR-28).

## The players

| Role | Power | Knowledge | Private score |
| --- | --- | --- | --- |
| **Water board** | Sets a province's rule: Drain, Hold or Let in (AR-27) | Ground types, each with an ideal level | Cells at their ground's ideal |
| **Water company** | Drills a well that pumps its cell and the cells beside it | Well sites | Water delivered |
| **Nature fund** | Buys two cells for good; a bought farm turns into nature | Habitat value | Habitat of bought cells still alive |
| **Farm advisory** | Advises a wet crop (farms do well at 2–4) or a dry crop (1–2) for a 2 × 2 block (AR-47, AR-66) | Crop yield per block (AR-48) | Yield of advised farms that do well (AR-49) |

- **No use is simply good or bad.** Draining saves flooded farms but dries out nature (AR-18).
- **Aligned:** each player holds the knowledge their own power needs.
- **Separated:** each player holds the knowledge someone else's power needs, and has to tell them. That conversation is what the study measures.

## A round

1. **Plan.** Players see the forecast, talk, and plan **two uses** each. They can also propose uses for the power their knowledge fits (AR-10, AR-38).
2. **Lock in.** Everyone commits their uses (AR-11).
3. **Resolve.** All uses act at once: parcels, rules, crops, wells. Then cells at 0 die, then the weather acts (AR-57, AR-59).

A session has a one-round practice, then two setups of **3 rounds**: one aligned, one separated, on matched boards. The last round of a setup has no weather (AR-59).

## Scores

- **Private score:** points from your own power only, hidden until the setup ends (AR-12).
- **System health:** the lowest of three bars, groundwater, farms doing well and nature alive (AR-22).
- **Collapse:** if health ends a setup below **30 %**, everyone loses (AR-13, AR-14, AR-67).

## The screen

- **Layout:** what everyone shares along the top, the action pool on the left, your own hand at the bottom. Details pull up as cards (AR-41, AR-42).
- **Acting:** choose a move, point at the board to lift the tiles it reaches, click to plan it (AR-38, AR-44).
- **Tiles:** the cell now on top. The strip below shows the next round: the rule, your uses, a **?** for the others, the weather and the result (AR-68, AR-69).

## Under test

These are in the game now, but their steps are still open:

- **AR-36** (`plan-this`): one click plans a proposal made for you.
- **AR-37** (`share-prompt`): separated players are told to share what they know. Decide before the next pilot.
- **AR-58, AR-66, AR-67** (`crop-advice`): farms die too, the wider good levels, the 30 % line.
- **AR-48, AR-49** (`crop-yield`): crop yield as the advisory's knowledge, and its score.
- **AR-68 to AR-71** (`now-next`): the now-over-next tiles, the **?**, the good-level band and proposals as rings.

## Still open

- **Starting health:** starting just below the line is dropped for now (AR-29). The boards start at about 58 %, so doing nothing does not lose.
- **Balance:** whether the four powers and the four kinds of knowledge are worth about the same (V1, V2). Agent runs are to check it.
- **Water board's score:** it also moves with the others' uses, which will be reported as a limitation (AR-25).
