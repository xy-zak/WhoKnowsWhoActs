---
title: Design overview
generated: by build.py from the changelog; edit the steps there, not this file
---

# Design overview

Written by `build.py` from [[Game Design Changelog]] on every build, so any edit here is lost. Where everything lives: [Guide](Guide.md).

## Tree

```mermaid
%%{init: {'gitGraph': {'mainBranchName': 'main', 'showCommitLabel': true}} }%%
gitGraph TB:
  commit id: "AR-00 Base game" type: NORMAL tag: "MAJOR"
  commit id: "AR-01 Requirements" type: HIGHLIGHT
  branch from-scratch
  commit id: "AR-02 Base game" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-03 Theme" type: HIGHLIGHT
  checkout main
  merge from-scratch id: "merge-from-scratch"
  branch effect-layers
  commit id: "AR-04 Knowledge form" type: NORMAL tag: "MAJOR"
  commit id: "AR-05 Map size" type: HIGHLIGHT
  commit id: "AR-06 Cell state" type: NORMAL
  commit id: "AR-07 Shared score" type: NORMAL
  checkout main
  merge effect-layers id: "merge-effect-layers"
  branch hood-tools
  commit id: "AR-08 Power set" type: NORMAL tag: "MAJOR"
  commit id: "AR-09 Private score basis" type: REVERSE
  commit id: "AR-10 Uses per round" type: HIGHLIGHT
  commit id: "AR-11 Round sequence" type: HIGHLIGHT
  commit id: "AR-12 Private score basis" type: HIGHLIGHT
  commit id: "AR-13 Loss condition" type: HIGHLIGHT
  commit id: "AR-14 Collapse check" type: HIGHLIGHT
  checkout main
  merge hood-tools id: "merge-hood-tools"
  branch two-modes
  checkout main
  branch single-action
  checkout two-modes
  commit id: "AR-15 Action modes" type: REVERSE tag: "MAJOR"
  branch payoff-layers
  commit id: "AR-16 Knowledge form" type: REVERSE tag: "MAJOR"
  branch treasure-budget
  commit id: "AR-17 Treasure budget" type: REVERSE tag: "MAJOR"
  checkout single-action
  commit id: "AR-18 Action modes" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-19 Map grouping" type: HIGHLIGHT
  commit id: "AR-20 Cell state" type: NORMAL
  commit id: "AR-21 Weather" type: HIGHLIGHT
  commit id: "AR-22 Shared score" type: HIGHLIGHT
  checkout main
  merge single-action id: "merge-single-action"
  branch power-scales
  commit id: "AR-23 Power set" type: HIGHLIGHT tag: "MAJOR"
  checkout main
  merge power-scales id: "merge-power-scales"
  branch map-views
  commit id: "AR-24 Knowledge form" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-25 Private score measures" type: HIGHLIGHT
  commit id: "AR-26 Weather" type: REVERSE
  checkout main
  merge map-views id: "merge-map-views"
  branch let-in
  commit id: "AR-27 Power set" type: NORMAL tag: "MAJOR · open"
  commit id: "AR-28 Starting board" type: NORMAL tag: "open"
  commit id: "AR-29 Starting health" type: NORMAL tag: "open"
  commit id: "AR-30 Shared score" type: REVERSE
  commit id: "AR-31 Weather" type: NORMAL tag: "open"
  commit id: "AR-32 Action input" type: NORMAL
  commit id: "AR-33 Round forecast" type: NORMAL
  commit id: "AR-34 Others' badges" type: NORMAL
  commit id: "AR-35 Player identity" type: NORMAL tag: "open"
  commit id: "AR-36 Proposal adoption" type: NORMAL tag: "open"
  branch share-prompt
  commit id: "AR-37 Sharing prompt" type: NORMAL tag: "MAJOR · open"
  checkout let-in
  commit id: "AR-38 Action input" type: NORMAL tag: "open"
  commit id: "AR-39 Round forecast" type: NORMAL tag: "open"
  commit id: "AR-40 Others' badges" type: NORMAL tag: "open"
  commit id: "AR-41 Play screen layout" type: NORMAL tag: "open"
  commit id: "AR-42 Information cards" type: NORMAL tag: "open"
  commit id: "AR-43 Board look" type: NORMAL tag: "open"
  commit id: "AR-44 Reach display" type: NORMAL tag: "open"
  commit id: "AR-45 Pieces" type: NORMAL tag: "open"
  commit id: "AR-46 Trust layer display" type: NORMAL
  branch crop-advice
  commit id: "AR-47 Power set" type: NORMAL tag: "MAJOR · open"
  branch crop-yield
  commit id: "AR-48 Knowledge form" type: NORMAL tag: "MAJOR · open"
  commit id: "AR-49 Private score measures" type: NORMAL tag: "open"
  commit id: "AR-50 Crop yield display" type: NORMAL tag: "open"
  checkout crop-advice
  commit id: "AR-51 Pieces" type: NORMAL tag: "open"
  commit id: "AR-52 Round forecast" type: NORMAL tag: "open"
  commit id: "AR-53 Board look" type: NORMAL tag: "open"
  commit id: "AR-54 Pieces" type: NORMAL tag: "open"
  commit id: "AR-55 Standing rule display" type: NORMAL tag: "open"
  commit id: "AR-56 Cell state" type: NORMAL tag: "open"
  commit id: "AR-57 Cell death" type: NORMAL tag: "open"
  commit id: "AR-58 Farm death" type: NORMAL tag: "open"
  commit id: "AR-59 Weather" type: NORMAL tag: "open"
  commit id: "AR-60 Dead cell display" type: NORMAL tag: "open"
  commit id: "AR-61 Tile icons" type: NORMAL tag: "open"
  commit id: "AR-62 Land display" type: NORMAL tag: "open"
  commit id: "AR-63 Board look" type: NORMAL tag: "open"
  commit id: "AR-64 Province spacing" type: NORMAL tag: "open"
  commit id: "AR-65 Water display" type: NORMAL tag: "open"
  commit id: "AR-66 Good levels" type: NORMAL tag: "open"
  commit id: "AR-67 Collapse line level" type: NORMAL tag: "open"
  commit id: "AR-68 Board look" type: NORMAL tag: "open"
  commit id: "AR-69 Others' badges" type: NORMAL tag: "open"
  commit id: "AR-70 Good level display" type: NORMAL tag: "open"
  commit id: "AR-71 Pieces" type: NORMAL tag: "open"
```

## Current design

| Variable | Current design | Step | Under test |
| --- | --- | --- | --- |
| Base game | Design from scratch | [[Game Design Changelog#AR-02 · Base game · Design from scratch\|AR-02]] | — |
| Requirements | Minimum requirements before any rule | [[Game Design Changelog#AR-01 · Requirements · Minimum requirements before any rule\|AR-01]] | — |
| Theme | Water management in a fictional place | [[Game Design Changelog#AR-03 · Theme · Water management in a fictional place\|AR-03]] | — |
| Knowledge form | Each layer is a different view of the map | [[Game Design Changelog#AR-24 · Knowledge form · Each layer is a different view of the map\|AR-24]] | [[Game Design Changelog#AR-48 · Knowledge form · Farm advisory's layer is crop yield per block instead of trust\|AR-48]] Farm advisory's layer is crop yield per block instead of trust |
| Map size | 6 × 6 cells | [[Game Design Changelog#AR-05 · Map size · 6 × 6 cells\|AR-05]] | — |
| Cell state | *(new, under test)* | — | [[Game Design Changelog#AR-56 · Cell state · Six water levels, 0 to 5\|AR-56]] Six water levels, 0 to 5 |
| Shared score | System health is the weakest of three bars | [[Game Design Changelog#AR-22 · Shared score · System health is the weakest of three bars\|AR-22]] | — |
| Power set | Each power acts at its own scale | [[Game Design Changelog#AR-23 · Power set · Each power acts at its own scale\|AR-23]] | [[Game Design Changelog#AR-27 · Power set · Water board rule becomes Drain, Hold or Let in\|AR-27]] Water board rule becomes Drain, Hold or Let in; [[Game Design Changelog#AR-47 · Power set · Farm advisory advises a wet or dry crop for a block instead of a row or column campaign\|AR-47]] Farm advisory advises a wet or dry crop for a block instead of a row or column campaign |
| Private score basis | Only the effectiveness of one's own power | [[Game Design Changelog#AR-12 · Private score basis · Only the effectiveness of one's own power\|AR-12]] | — |
| Uses per round | Two actions per player per round | [[Game Design Changelog#AR-10 · Uses per round · Two actions per player per round\|AR-10]] | — |
| Round sequence | Talk, lock in, resolve together | [[Game Design Changelog#AR-11 · Round sequence · Talk, lock in, resolve together\|AR-11]] | — |
| Loss condition | Collapse line on the shared score | [[Game Design Changelog#AR-13 · Loss condition · Collapse line on the shared score\|AR-13]] | — |
| Collapse check | Once, at the end of the condition | [[Game Design Changelog#AR-14 · Collapse check · Once, at the end of the condition\|AR-14]] | — |
| Action modes | One action per power, effect set by context | [[Game Design Changelog#AR-18 · Action modes · One action per power, effect set by context\|AR-18]] | — |
| Treasure budget | *(dropped)* | — | — |
| Map grouping | Four provinces of 3 × 3 | [[Game Design Changelog#AR-19 · Map grouping · Four provinces of 3 × 3\|AR-19]] | — |
| Weather | Per province per round, forecast a round ahead | [[Game Design Changelog#AR-21 · Weather · Per province per round, forecast a round ahead\|AR-21]] | [[Game Design Changelog#AR-31 · Weather · A random third wetter, a third drier each round\|AR-31]] A random third wetter, a third drier each round; [[Game Design Changelog#AR-59 · Weather · The forecast acts at the start of the next round, and the last round has none\|AR-59]] The forecast acts at the start of the next round, and the last round has none |
| Private score measures | One measure per power, in its own terms | [[Game Design Changelog#AR-25 · Private score measures · One measure per power, in its own terms\|AR-25]] | [[Game Design Changelog#AR-49 · Private score measures · Farm advisory scores the yield of advised farms that do well\|AR-49]] Farm advisory scores the yield of advised farms that do well |
| Starting board | *(new, under test)* | — | [[Game Design Changelog#AR-28 · Starting board · Wet and dry provinces at the start\|AR-28]] Wet and dry provinces at the start |
| Starting health | *(new, under test)* | — | [[Game Design Changelog#AR-29 · Starting health · Just below the collapse line\|AR-29]] Just below the collapse line |
| Action input | *(new, under test)* | — | [[Game Design Changelog#AR-38 · Action input · Choose the move under the board, then click a cell\|AR-38]] Choose the move under the board, then click a cell |
| Round forecast | *(new, under test)* | — | [[Game Design Changelog#AR-39 · Round forecast · Your own effect on the board, and where the pointed cell is heading\|AR-39]] Your own effect on the board, and where the pointed cell is heading; [[Game Design Changelog#AR-52 · Round forecast · A crop's badge says whether the farm does well on it\|AR-52]] A crop's badge says whether the farm does well on it |
| Others' badges | *(new, under test)* | — | [[Game Design Changelog#AR-40 · Others' badges · No badges for the other powers\|AR-40]] No badges for the other powers; [[Game Design Changelog#AR-69 · Others' badges · A grey ? in every strip for the other players\|AR-69]] A grey ? in every strip for the other players |
| Player identity | *(new, under test)* | — | [[Game Design Changelog#AR-35 · Player identity · Players shown by their power's colour and icon\|AR-35]] Players shown by their power's colour and icon |
| Proposal adoption | *(new, under test)* | — | [[Game Design Changelog#AR-36 · Proposal adoption · One click to plan a proposal made for you\|AR-36]] One click to plan a proposal made for you |
| Sharing prompt | *(new, under test)* | — | [[Game Design Changelog#AR-37 · Sharing prompt · Separated players told to share what they know\|AR-37]] Separated players told to share what they know |
| Play screen layout | *(new, under test)* | — | [[Game Design Changelog#AR-41 · Play screen layout · Shared information on top, the action pool at the left, the hand at the bottom\|AR-41]] Shared information on top, the action pool at the left, the hand at the bottom |
| Information cards | *(new, under test)* | — | [[Game Design Changelog#AR-42 · Information cards · Only icons round the board; pointing pulls a card up over it\|AR-42]] Only icons round the board; pointing pulls a card up over it |
| Board look | *(new, under test)* | — | [[Game Design Changelog#AR-43 · Board look · Cells as tiles on an edge, water as droplet tokens\|AR-43]] Cells as tiles on an edge, water as droplet tokens; [[Game Design Changelog#AR-53 · Board look · Every tile has the same slots and holds all it says\|AR-53]] Every tile has the same slots and holds all it says; [[Game Design Changelog#AR-63 · Board look · Rounded tiles with a firmer outline\|AR-63]] Rounded tiles with a firmer outline; [[Game Design Changelog#AR-68 · Board look · Now over next: the cell now on top, the next round in a strip at its foot\|AR-68]] Now over next: the cell now on top, the next round in a strip at its foot |
| Reach display | *(new, under test)* | — | [[Game Design Changelog#AR-44 · Reach display · The tiles a use reaches lift and the rest of the board dims\|AR-44]] The tiles a use reaches lift and the rest of the board dims |
| Pieces | *(new, under test)* | — | [[Game Design Changelog#AR-45 · Pieces · Proposals see-through, nothing dashed, no rings round a well's cells\|AR-45]] Proposals see-through, nothing dashed, no rings round a well's cells; [[Game Design Changelog#AR-51 · Pieces · A crop is a token on each farm of its block, and the farm shows its crop after the round\|AR-51]] A crop is a token on each farm of its block, and the farm shows its crop after the round; [[Game Design Changelog#AR-54 · Pieces · Every use is a chip on each tile it reaches\|AR-54]] Every use is a chip on each tile it reaches; [[Game Design Changelog#AR-71 · Pieces · Proposals as small rings until a tile lifts\|AR-71]] Proposals as small rings until a tile lifts |
| Trust layer display | *(dropped)* | — | — |
| Crop yield display | *(new, under test)* | — | [[Game Design Changelog#AR-50 · Crop yield display · One small square per point, on the farms of each block\|AR-50]] One small square per point, on the farms of each block |
| Standing rule display | *(new, under test)* | — | [[Game Design Changelog#AR-55 · Standing rule display · A chip on each tile of the province instead of a banner\|AR-55]] A chip on each tile of the province instead of a banner |
| Cell death | *(new, under test)* | — | [[Game Design Changelog#AR-57 · Cell death · A cell dies when it is at 0 once the round's uses have acted\|AR-57]] A cell dies when it is at 0 once the round's uses have acted |
| Farm death | *(new, under test)* | — | [[Game Design Changelog#AR-58 · Farm death · Farms die too\|AR-58]] Farms die too |
| Dead cell display | *(new, under test)* | — | [[Game Design Changelog#AR-60 · Dead cell display · Faded under red hatching instead of a ✕\|AR-60]] Faded under red hatching instead of a ✕ |
| Tile icons | *(new, under test)* | — | [[Game Design Changelog#AR-61 · Tile icons · Round badges for what the map says, rounded-square chips for what players do\|AR-61]] Round badges for what the map says, rounded-square chips for what players do |
| Land display | *(new, under test)* | — | [[Game Design Changelog#AR-62 · Land display · Land told by a stronger tint, no icon\|AR-62]] Land told by a stronger tint, no icon |
| Province spacing | *(new, under test)* | — | [[Game Design Changelog#AR-64 · Province spacing · Provinces only a little further apart than cells\|AR-64]] Provinces only a little further apart than cells |
| Water display | *(new, under test)* | — | [[Game Design Changelog#AR-65 · Water display · One droplet per level and nothing else\|AR-65]] One droplet per level and nothing else |
| Good levels | *(new, under test)* | — | [[Game Design Changelog#AR-66 · Good levels · Farms do well at 1–3 and nature at 3–5\|AR-66]] Farms do well at 1–3 and nature at 3–5 |
| Collapse line level | *(new, under test)* | — | [[Game Design Changelog#AR-67 · Collapse line level · The collapse line at 30 % instead of 50 %\|AR-67]] The collapse line at 30 % instead of 50 % |
| Good level display | *(new, under test)* | — | [[Game Design Changelog#AR-70 · Good level display · A pale band behind the droplets at the land's good levels\|AR-70]] A pale band behind the droplets at the land's good levels |
