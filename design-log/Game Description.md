---
title: Game Description
as-of: AR-93
updated: 2026-12-06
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
- **Drying:** a province no use reaches in a round loses 1 on all its cells (AR-86).
- **Weather:** only at the start of setup rounds 3 and 5: a third of the cells get wetter and a third drier (AR-31, AR-85).
- **Start:** some provinces start wet and others dry (AR-28). No province starts with a rule (AR-82).

## The players

Every use acts in its own round only; the levels it leaves are the only thing that carries over (AR-82).

| Role | Power, one use a round | Knowledge | Private score, from that use only (AR-84) |
| --- | --- | --- | --- |
| **Water board** | Drain −1 or Wet +1 a whole province, or Shelter one from the weather in a weather round | Ground types, each with an ideal level, and the weather forecast (AR-83) | Cells of its province at their ground's ideal |
| **Water company** | Drills a well that pumps its cell and the cells beside it | Well sites | Water delivered |
| **Nature fund** | Protects a 2 × 2 block: +1, and no player may lower it this round | Habitat value | Habitat of the block's live nature at a good level |
| **Farm advisory** | Farms a 2 × 2 block intensely: −1, and no player may raise it this round | Crop yield per block (AR-48) | Yield of the block's farms at a good level |

- **No use is simply good or bad.** Draining saves flooded farms but dries out nature (AR-18).
- **Clashes:** the fund and the advisory on the same block cancel each other out; a protected cell gives a well no water (AR-82).
- **Aligned:** each player holds the knowledge their own power needs.
- **Separated:** each player holds the knowledge someone else's power needs, and has to tell them. The weather forecast goes with the ground types, so its holder has to warn the water board (AR-83). That conversation is what the study measures.
- **Who knows:** every player is told who holds the knowledge their power needs (AR-76), and how each power scores, as a tiny example on the role card and for every seat (AR-72).

## A round

1. **Propose** (only where knowledge and powers are separated). Everyone proposes one use of the power their knowledge fits, and can replace it; when everyone has, the round moves on by itself (AR-89, AR-90).
2. **Plan.** Players talk and plan **one use** each, or take a proposal made for them with one click (AR-79, AR-36). One clock of up to **120 s** covers the whole round; if it runs out while proposing, nobody acts (AR-88, AR-89).
3. **Lock in.** Everyone commits their use (AR-11).
4. **Resolve.** All uses act at once: blocks, provinces, wells. Untended provinces dry, cells at 0 die, then any weather acts (AR-82, AR-86).

A session has **14 rounds**: a one-round practice in each condition before its setup of **6 rounds**, one setup aligned and one separated, on matched boards, in counterbalanced order (AR-87).

## Scores

- **Private score:** points from your own use only, counted as if the others' uses had not acted, and hidden until the setup ends (AR-12, AR-84).
- **After a round:** advisers also see what the uses of the power they serve did (AR-73).
- **System health:** the lowest of three bars, groundwater, farms doing well and nature alive (AR-22).
- **Collapse:** if health ends a setup below **30 %**, everyone loses (AR-13, AR-14, AR-67). Practices are not checked.

## The screen

- **Layout:** what everyone shares along the top, the action pool on the left, the proposal feed on the right, your own hand at the bottom, all fixed in size so the board never moves. Details pull up as cards (AR-42, AR-93).
- **Acting:** the round's part decides the tool: choose a move, point at the board to lift the tiles it reaches, click to place it (AR-38, AR-44, AR-91).
- **Acting vs proposing:** what will act is solid (a lifted tile on a solid edge, a filled chip); a suggestion is hollow (a hollow edge, a speech bubble) (AR-91).
- **Proposals:** a feed on the right of the board, the one for you pinned and highlighted, with Plan this (AR-92).
- **Forecasts:** the health bars show what your own plan does to them (AR-74), and a use shows what it is worth to whoever holds the knowledge for its power, on their screen only (AR-75).
- **Tiles:** the cell now on top. The strip below shows the next round: your use, a **?** for the others, a **−1?** where the province dries unless someone acts there, and the weather for its holder (AR-68, AR-69, AR-86).

## Under test

These are in the game now, but their steps are still open:

- **AR-36** (`plan-this`): one click plans a proposal made for you.
- **AR-37** (`share-prompt`): separated players are told to share what they know. Decide before the next pilot.
- **AR-58, AR-66, AR-67** (`crop-advice`): farms die too, the wider good levels, the 30 % line.
- **AR-48, AR-49** (`crop-yield`): crop yield as the advisory's knowledge, and its score.
- **AR-68 to AR-71** (`now-next`): the now-over-next tiles, the **?**, the good-level band and proposals as rings.

## Proposed, not built yet

- **Ground types and habitat value per 2 × 2 block**, like crop yield (AR-78, `block-layers`).
- **A company's two wells may not reach the same cell** (AR-80, `crop-advice`): moot while each player has one use.
- **The other players' plans shown** in place of the **?** (AR-81, `now-next`), an alternative to AR-69.

## Still open

- **Balance:** the boards were tuned for the old rules; with drying, three idle rounds end far below the line. Whether the four powers and the four kinds of knowledge are worth about the same (V1, V2) needs agent runs.
- **Tending:** a block or well that reaches two or four provinces tends them all, so a centre block may make the drying too easy to beat (AR-86).
- **Shelter:** it pays only for cells already at their ideal, so it may be chosen only for health (AR-84).
- **Starting health:** starting just below the line is dropped for now (AR-29).
- **Steps about crops:** AR-49 (open) and AR-52 (kept) describe crops, which AR-82 removed; they still need closing or superseding.
- **Evidence:** the steps kept on 2026-12-06 rest on the designer's review; none has been piloted or checked with agent runs yet.
