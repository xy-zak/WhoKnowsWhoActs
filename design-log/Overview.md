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
  commit id: "AR-10 Uses per round" type: NORMAL
  commit id: "AR-11 Round sequence" type: NORMAL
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
  commit id: "AR-21 Weather" type: NORMAL
  commit id: "AR-22 Shared score" type: HIGHLIGHT
  checkout main
  merge single-action id: "merge-single-action"
  branch power-scales
  commit id: "AR-23 Power set" type: HIGHLIGHT tag: "MAJOR"
  checkout main
  merge power-scales id: "merge-power-scales"
  branch map-views
  commit id: "AR-24 Knowledge form" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-25 Private score measures" type: NORMAL
  commit id: "AR-26 Weather" type: REVERSE
  checkout main
  merge map-views id: "merge-map-views"
  branch let-in
  commit id: "AR-27 Power set" type: NORMAL tag: "MAJOR"
  commit id: "AR-28 Starting board" type: HIGHLIGHT
  commit id: "AR-29 Starting health" type: REVERSE
  commit id: "AR-30 Shared score" type: REVERSE
  commit id: "AR-31 Weather" type: HIGHLIGHT
  commit id: "AR-32 Action input" type: NORMAL
  checkout main
  merge let-in id: "merge-let-in"
  branch player-screen
  checkout main
  branch plan-this
  checkout main
  branch share-prompt
  checkout main
  branch crop-advice
  checkout player-screen
  commit id: "AR-33 Round forecast" type: NORMAL tag: "MAJOR"
  commit id: "AR-34 Others' badges" type: NORMAL
  commit id: "AR-35 Player identity" type: HIGHLIGHT
  checkout plan-this
  commit id: "AR-36 Proposal adoption" type: HIGHLIGHT tag: "MAJOR"
  checkout share-prompt
  commit id: "AR-37 Sharing prompt" type: NORMAL tag: "MAJOR · open"
  checkout player-screen
  commit id: "AR-38 Action input" type: HIGHLIGHT
  commit id: "AR-39 Round forecast" type: NORMAL
  commit id: "AR-40 Others' badges" type: NORMAL
  commit id: "AR-41 Play screen layout" type: NORMAL
  commit id: "AR-42 Information cards" type: HIGHLIGHT
  commit id: "AR-43 Board look" type: NORMAL
  commit id: "AR-44 Reach display" type: HIGHLIGHT
  commit id: "AR-45 Pieces" type: NORMAL
  commit id: "AR-46 Trust layer display" type: NORMAL
  checkout crop-advice
  commit id: "AR-47 Power set" type: NORMAL tag: "MAJOR"
  branch crop-yield
  commit id: "AR-48 Knowledge form" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-49 Private score measures" type: NORMAL
  commit id: "AR-50 Crop yield display" type: HIGHLIGHT
  checkout crop-advice
  commit id: "AR-51 Pieces" type: NORMAL
  commit id: "AR-52 Round forecast" type: HIGHLIGHT
  checkout player-screen
  commit id: "AR-53 Board look" type: NORMAL
  commit id: "AR-54 Pieces" type: NORMAL
  commit id: "AR-55 Standing rule display" type: HIGHLIGHT
  checkout crop-advice
  commit id: "AR-56 Cell state" type: HIGHLIGHT
  commit id: "AR-57 Cell death" type: HIGHLIGHT
  commit id: "AR-58 Farm death" type: HIGHLIGHT
  commit id: "AR-59 Weather" type: NORMAL
  commit id: "AR-60 Dead cell display" type: HIGHLIGHT
  checkout player-screen
  commit id: "AR-61 Tile icons" type: HIGHLIGHT
  commit id: "AR-62 Land display" type: HIGHLIGHT
  commit id: "AR-63 Board look" type: HIGHLIGHT
  commit id: "AR-64 Province spacing" type: HIGHLIGHT
  commit id: "AR-65 Water display" type: NORMAL
  checkout main
  merge player-screen id: "merge-player-screen"
  branch now-next
  checkout main
  branch who-knows
  checkout main
  branch block-layers
  checkout crop-advice
  commit id: "AR-66 Good levels" type: HIGHLIGHT
  commit id: "AR-67 Collapse line level" type: NORMAL
  checkout now-next
  commit id: "AR-68 Board look" type: NORMAL tag: "MAJOR · open"
  commit id: "AR-69 Others' badges" type: NORMAL tag: "open"
  branch others-plans
  checkout now-next
  commit id: "AR-70 Good level display" type: NORMAL tag: "open"
  commit id: "AR-71 Pieces" type: NORMAL tag: "open"
  checkout share-prompt
  commit id: "AR-72 Score explanation" type: HIGHLIGHT
  checkout plan-this
  commit id: "AR-73 Round summary" type: HIGHLIGHT
  checkout now-next
  commit id: "AR-74 Health forecast" type: HIGHLIGHT
  checkout plan-this
  commit id: "AR-75 Proposal forecast" type: HIGHLIGHT
  checkout who-knows
  commit id: "AR-76 Layer holders" type: HIGHLIGHT tag: "MAJOR"
  checkout crop-yield
  commit id: "AR-77 Private score measures" type: NORMAL
  checkout crop-advice
  merge crop-yield id: "merge-crop-yield"
  checkout block-layers
  commit id: "AR-78 Knowledge form" type: REVERSE tag: "MAJOR"
  checkout crop-advice
  commit id: "AR-79 Uses per round" type: HIGHLIGHT
  branch one-round
  checkout crop-advice
  commit id: "AR-80 Well sharing" type: REVERSE
  checkout main
  merge crop-advice id: "merge-crop-advice"
  checkout others-plans
  commit id: "AR-81 Others' badges" type: NORMAL tag: "MAJOR · open"
  checkout one-round
  commit id: "AR-82 Power set" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-84 Private score measures" type: HIGHLIGHT
  commit id: "AR-85 Weather" type: NORMAL
  commit id: "AR-86 Inaction pressure" type: NORMAL
  commit id: "AR-87 Session layout" type: HIGHLIGHT
  commit id: "AR-88 Round time limit" type: HIGHLIGHT
  branch forecast-holder
  checkout one-round
  branch propose-first
  checkout forecast-holder
  commit id: "AR-83 Weather forecast holder" type: HIGHLIGHT tag: "MAJOR"
  checkout propose-first
  commit id: "AR-89 Round sequence" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-90 Proposal quota" type: HIGHLIGHT
  checkout now-next
  commit id: "AR-91 Pieces" type: HIGHLIGHT
  checkout plan-this
  commit id: "AR-92 Proposal display" type: NORMAL
  checkout main
  merge plan-this id: "merge-plan-this"
  checkout now-next
  commit id: "AR-93 Play screen layout" type: NORMAL
  checkout one-round
  merge forecast-holder id: "merge-forecast-holder"
  merge propose-first id: "merge-propose-first"
  checkout main
  merge who-knows id: "merge-who-knows"
  checkout one-round
  commit id: "AR-94 Well yield" type: HIGHLIGHT
  commit id: "AR-95 Water board score" type: NORMAL
  commit id: "AR-96 Intensive farming" type: HIGHLIGHT
  branch repeat-rule
  commit id: "AR-97 Repeat rule" type: HIGHLIGHT tag: "MAJOR"
  checkout one-round
  merge repeat-rule id: "merge-repeat-rule"
  commit id: "AR-98 Weather" type: HIGHLIGHT
  commit id: "AR-99 Inaction pressure" type: HIGHLIGHT
  commit id: "AR-100 Dying warning" type: NORMAL tag: "open"
  commit id: "AR-101 Reach notes" type: NORMAL tag: "open"
  commit id: "AR-102 Rules briefing" type: NORMAL tag: "open"
  branch layer-value
  commit id: "AR-103 Habitat layout" type: NORMAL tag: "MAJOR"
  commit id: "AR-104 Crop yield layout" type: NORMAL
  checkout one-round
  commit id: "AR-105 Water board score" type: REVERSE
  commit id: "AR-106 Water board score" type: NORMAL
  commit id: "AR-107 Farm advisory score" type: REVERSE
  commit id: "AR-108 Farm advisory score" type: NORMAL
  checkout layer-value
  commit id: "AR-109 Habitat layout" type: REVERSE
  commit id: "AR-110 Crop yield layout" type: REVERSE
  checkout one-round
  commit id: "AR-111 Play screen layout" type: HIGHLIGHT
  commit id: "AR-112 Proposal display" type: HIGHLIGHT
  commit id: "AR-113 Role labels" type: NORMAL tag: "open"
  commit id: "AR-114 Part mode display" type: NORMAL tag: "open"
  commit id: "AR-115 Part switch cue" type: NORMAL tag: "open"
  commit id: "AR-116 Role guide note" type: NORMAL tag: "open"
  commit id: "AR-117 Advised points display" type: NORMAL tag: "open"
  commit id: "AR-118 Groundwater bar" type: HIGHLIGHT
  commit id: "AR-119 Recharge" type: HIGHLIGHT
  commit id: "AR-120 Collapse line level" type: NORMAL
  commit id: "AR-121 Starting health" type: HIGHLIGHT
  commit id: "AR-122 Board matching" type: NORMAL
  commit id: "AR-123 Collapse line level" type: NORMAL
  checkout layer-value
  commit id: "AR-124 Farm advisory score" type: NORMAL
  commit id: "AR-125 Crop yield layout" type: HIGHLIGHT
  checkout one-round
  commit id: "AR-126 Collapse line level" type: NORMAL
  commit id: "AR-127 Board matching" type: NORMAL
  checkout layer-value
  commit id: "AR-128 Habitat layout" type: HIGHLIGHT
  checkout one-round
  merge layer-value id: "merge-layer-value"
  commit id: "AR-129 Water company score" type: HIGHLIGHT
  branch matched-parts
  commit id: "AR-130 Round sequence" type: NORMAL tag: "MAJOR · open"
  commit id: "AR-131 Proposal display" type: NORMAL tag: "open"
  branch layer-health
  commit id: "AR-132 Farms bar" type: HIGHLIGHT tag: "MAJOR"
  commit id: "AR-133 Nature bar" type: HIGHLIGHT
  commit id: "AR-134 Well yield" type: NORMAL
  commit id: "AR-135 Collapse line level" type: HIGHLIGHT
  commit id: "AR-136 Water board score" type: HIGHLIGHT
  commit id: "AR-137 Well yield" type: HIGHLIGHT
  commit id: "AR-138 Nature fund score" type: HIGHLIGHT
  commit id: "AR-139 Farm advisory score" type: HIGHLIGHT
  commit id: "AR-140 Board matching" type: HIGHLIGHT
  checkout matched-parts
  merge layer-health id: "merge-layer-health"
  branch table-forecast
  commit id: "AR-141 Health forecast" type: REVERSE tag: "MAJOR"
```

## Current design

| Variable | Current design | Step | Under test |
| --- | --- | --- | --- |
| Base game | Design from scratch | [[Game Design Changelog#AR-02 · Base game · Design from scratch\|AR-02]] | — |
| Requirements | Minimum requirements before any rule | [[Game Design Changelog#AR-01 · Requirements · Minimum requirements before any rule\|AR-01]] | — |
| Theme | Water management in a fictional place | [[Game Design Changelog#AR-03 · Theme · Water management in a fictional place\|AR-03]] | — |
| Knowledge form | Farm advisory's layer is crop yield per block instead of trust | [[Game Design Changelog#AR-48 · Knowledge form · Farm advisory's layer is crop yield per block instead of trust\|AR-48]] | — |
| Map size | 6 × 6 cells | [[Game Design Changelog#AR-05 · Map size · 6 × 6 cells\|AR-05]] | — |
| Cell state | Six water levels, 0 to 5 | [[Game Design Changelog#AR-56 · Cell state · Six water levels, 0 to 5\|AR-56]] | — |
| Shared score | System health is the weakest of three bars | [[Game Design Changelog#AR-22 · Shared score · System health is the weakest of three bars\|AR-22]] | — |
| Power set | Every power acts only in the round it is used | [[Game Design Changelog#AR-82 · Power set · Every power acts only in the round it is used\|AR-82]] | — |
| Private score basis | Only the effectiveness of one's own power | [[Game Design Changelog#AR-12 · Private score basis · Only the effectiveness of one's own power\|AR-12]] | — |
| Uses per round | One use per player per round | [[Game Design Changelog#AR-79 · Uses per round · One use per player per round\|AR-79]] | — |
| Round sequence | Separated rounds open with a proposal part before the action part | [[Game Design Changelog#AR-89 · Round sequence · Separated rounds open with a proposal part before the action part\|AR-89]] | [[Game Design Changelog#AR-130 · Round sequence · Every round opens with a proposal part, aligned ones too, where each player announces their own plan\|AR-130]] Every round opens with a proposal part, aligned ones too, where each player announces their own plan |
| Loss condition | Collapse line on the shared score | [[Game Design Changelog#AR-13 · Loss condition · Collapse line on the shared score\|AR-13]] | — |
| Collapse check | Once, at the end of the condition | [[Game Design Changelog#AR-14 · Collapse check · Once, at the end of the condition\|AR-14]] | — |
| Action modes | One action per power, effect set by context | [[Game Design Changelog#AR-18 · Action modes · One action per power, effect set by context\|AR-18]] | — |
| Treasure budget | *(dropped)* | — | — |
| Map grouping | Four provinces of 3 × 3 | [[Game Design Changelog#AR-19 · Map grouping · Four provinces of 3 × 3\|AR-19]] | — |
| Weather | Forecast in setup rounds 2–5, hitting rounds 3–6 | [[Game Design Changelog#AR-98 · Weather · Forecast in setup rounds 2–5, hitting rounds 3–6\|AR-98]] | — |
| Private score measures | Each power scores only on what its use reached this round | [[Game Design Changelog#AR-84 · Private score measures · Each power scores only on what its use reached this round\|AR-84]] | — |
| Starting board | Wet and dry provinces at the start | [[Game Design Changelog#AR-28 · Starting board · Wet and dry provinces at the start\|AR-28]] | — |
| Starting health | Boards A and B start at 63–65 %, every wet or flooded cell one level drier | [[Game Design Changelog#AR-121 · Starting health · Boards A and B start at 63–65 %, every wet or flooded cell one level drier\|AR-121]] | — |
| Action input | Choose the move under the board, then click a cell | [[Game Design Changelog#AR-38 · Action input · Choose the move under the board, then click a cell\|AR-38]] | — |
| Round forecast | A crop's badge says whether the farm does well on it | [[Game Design Changelog#AR-52 · Round forecast · A crop's badge says whether the farm does well on it\|AR-52]] | — |
| Others' badges | *(new, under test)* | — | [[Game Design Changelog#AR-69 · Others' badges · A grey ? in every strip for the other players\|AR-69]] A grey ? in every strip for the other players; [[Game Design Changelog#AR-81 · Others' badges · The other players' planned uses shown in place of the ?\|AR-81]] The other players' planned uses shown in place of the ? |
| Player identity | Players shown by their power's colour and icon | [[Game Design Changelog#AR-35 · Player identity · Players shown by their power's colour and icon\|AR-35]] | — |
| Proposal adoption | One click to plan a proposal made for you | [[Game Design Changelog#AR-36 · Proposal adoption · One click to plan a proposal made for you\|AR-36]] | — |
| Sharing prompt | *(new, under test)* | — | [[Game Design Changelog#AR-37 · Sharing prompt · Separated players told to share what they know\|AR-37]] Separated players told to share what they know |
| Play screen layout | The role always open left of the board, health and scores always open right of it | [[Game Design Changelog#AR-111 · Play screen layout · The role always open left of the board, health and scores always open right of it\|AR-111]] | — |
| Information cards | Only icons round the board; pointing pulls a card up over it | [[Game Design Changelog#AR-42 · Information cards · Only icons round the board; pointing pulls a card up over it\|AR-42]] | — |
| Board look | Rounded tiles with a firmer outline | [[Game Design Changelog#AR-63 · Board look · Rounded tiles with a firmer outline\|AR-63]] | [[Game Design Changelog#AR-68 · Board look · Now over next: the cell now on top, the next round in a strip at its foot\|AR-68]] Now over next: the cell now on top, the next round in a strip at its foot |
| Reach display | The tiles a use reaches lift and the rest of the board dims | [[Game Design Changelog#AR-44 · Reach display · The tiles a use reaches lift and the rest of the board dims\|AR-44]] | — |
| Pieces | Solid for what will act, hollow speech bubbles for suggestions | [[Game Design Changelog#AR-91 · Pieces · Solid for what will act, hollow speech bubbles for suggestions\|AR-91]] | [[Game Design Changelog#AR-71 · Pieces · Proposals as small rings until a tile lifts\|AR-71]] Proposals as small rings until a tile lifts |
| Trust layer display | *(dropped)* | — | — |
| Crop yield display | One small square per point, on the farms of each block | [[Game Design Changelog#AR-50 · Crop yield display · One small square per point, on the farms of each block\|AR-50]] | — |
| Standing rule display | A chip on each tile of the province instead of a banner | [[Game Design Changelog#AR-55 · Standing rule display · A chip on each tile of the province instead of a banner\|AR-55]] | — |
| Cell death | A cell dies when it is at 0 once the round's uses have acted | [[Game Design Changelog#AR-57 · Cell death · A cell dies when it is at 0 once the round's uses have acted\|AR-57]] | — |
| Farm death | Farms die too | [[Game Design Changelog#AR-58 · Farm death · Farms die too\|AR-58]] | — |
| Dead cell display | Faded under red hatching instead of a ✕ | [[Game Design Changelog#AR-60 · Dead cell display · Faded under red hatching instead of a ✕\|AR-60]] | — |
| Tile icons | Round badges for what the map says, rounded-square chips for what players do | [[Game Design Changelog#AR-61 · Tile icons · Round badges for what the map says, rounded-square chips for what players do\|AR-61]] | — |
| Land display | Land told by a stronger tint, no icon | [[Game Design Changelog#AR-62 · Land display · Land told by a stronger tint, no icon\|AR-62]] | — |
| Province spacing | Provinces only a little further apart than cells | [[Game Design Changelog#AR-64 · Province spacing · Provinces only a little further apart than cells\|AR-64]] | — |
| Water display | *(dropped)* | — | — |
| Good levels | Farms do well at 1–3 and nature at 3–5 | [[Game Design Changelog#AR-66 · Good levels · Farms do well at 1–3 and nature at 3–5\|AR-66]] | — |
| Collapse line level | The collapse line at 50 % instead of 45 % | [[Game Design Changelog#AR-135 · Collapse line level · The collapse line at 50 % instead of 45 %\|AR-135]] | — |
| Good level display | *(new, under test)* | — | [[Game Design Changelog#AR-70 · Good level display · A pale band behind the droplets at the land's good levels\|AR-70]] A pale band behind the droplets at the land's good levels |
| Score explanation | Every player is told how each power scores | [[Game Design Changelog#AR-72 · Score explanation · Every player is told how each power scores\|AR-72]] | — |
| Round summary | Advisers see what the uses of the power they serve earned | [[Game Design Changelog#AR-73 · Round summary · Advisers see what the uses of the power they serve earned\|AR-73]] | — |
| Health forecast | The bars with your own plan | [[Game Design Changelog#AR-74 · Health forecast · The bars with your own plan\|AR-74]] | — |
| Proposal forecast | A proposal shows what it does and what it is worth to the proposer's layer | [[Game Design Changelog#AR-75 · Proposal forecast · A proposal shows what it does and what it is worth to the proposer's layer\|AR-75]] | — |
| Layer holders | Players are told who holds the layer their power needs | [[Game Design Changelog#AR-76 · Layer holders · Players are told who holds the layer their power needs\|AR-76]] | — |
| Well sharing | *(dropped)* | — | — |
| Inaction pressure | A province counts as tended only when one use reaches 2 of its cells | [[Game Design Changelog#AR-99 · Inaction pressure · A province counts as tended only when one use reaches 2 of its cells\|AR-99]] | — |
| Session layout | A practice before each setup, and six rounds per setup | [[Game Design Changelog#AR-87 · Session layout · A practice before each setup, and six rounds per setup\|AR-87]] | — |
| Round time limit | 120 seconds instead of 240 | [[Game Design Changelog#AR-88 · Round time limit · 120 seconds instead of 240\|AR-88]] | — |
| Weather forecast holder | Only the holder of ground types sees the weather forecast | [[Game Design Changelog#AR-83 · Weather forecast holder · Only the holder of ground types sees the weather forecast\|AR-83]] | — |
| Proposal quota | One proposal per seat per round, replaceable, no pass | [[Game Design Changelog#AR-90 · Proposal quota · One proposal per seat per round, replaceable, no pass\|AR-90]] | — |
| Proposal display | The proposals at the foot of the role panel, by role name | [[Game Design Changelog#AR-112 · Proposal display · The proposals at the foot of the role panel, by role name\|AR-112]] | [[Game Design Changelog#AR-131 · Proposal display · Proposals stay in the feed and show on the board only when pointed at\|AR-131]] Proposals stay in the feed and show on the board only when pointed at |
| Well yield | A well site delivers 12 instead of 10, so a site well pays 10 points | [[Game Design Changelog#AR-137 · Well yield · A well site delivers 12 instead of 10, so a site well pays 10 points\|AR-137]] | — |
| Water board score | 3 for each cell at its ground's ideal instead of 2 | [[Game Design Changelog#AR-136 · Water board score · 3 for each cell at its ground's ideal instead of 2\|AR-136]] | — |
| Intensive farming | The −1 spares farms already at 1 | [[Game Design Changelog#AR-96 · Intensive farming · The −1 spares farms already at 1\|AR-96]] | — |
| Repeat rule | No power may use the same target two rounds running | [[Game Design Changelog#AR-97 · Repeat rule · No power may use the same target two rounds running\|AR-97]] | — |
| Dying warning | *(new, under test)* | — | [[Game Design Changelog#AR-100 · Dying warning · A live cell at 0 says it dies this round unless raised\|AR-100]] A live cell at 0 says it dies this round unless raised |
| Reach notes | *(new, under test)* | — | [[Game Design Changelog#AR-101 · Reach notes · The lifted tiles say what the use does there\|AR-101]] The lifted tiles say what the use does there |
| Rules briefing | *(new, under test)* | — | [[Game Design Changelog#AR-102 · Rules briefing · The briefing states tending, repeats, weather and proposals exactly\|AR-102]] The briefing states tending, repeats, weather and proposals exactly |
| Habitat layout | Board B's habitat values placed so a guess no longer finds the best blocks | [[Game Design Changelog#AR-128 · Habitat layout · Board B's habitat values placed so a guess no longer finds the best blocks\|AR-128]] | — |
| Crop yield layout | Yields of 1 or 3 only, three blocks at 3 on every board | [[Game Design Changelog#AR-125 · Crop yield layout · Yields of 1 or 3 only, three blocks at 3 on every board\|AR-125]] | — |
| Farm advisory score | 1 plus the yield for each farm doing well, instead of the yield alone | [[Game Design Changelog#AR-139 · Farm advisory score · 1 plus the yield for each farm doing well, instead of the yield alone\|AR-139]] | — |
| Role labels | *(new, under test)* | — | [[Game Design Changelog#AR-113 · Role labels · Roles named by what the player does, in the role panel only\|AR-113]] Roles named by what the player does, in the role panel only |
| Part mode display | *(new, under test)* | — | [[Game Design Changelog#AR-114 · Part mode display · The board's frame in the colour of the role a click plays as, hollow while advising\|AR-114]] The board's frame in the colour of the role a click plays as, hollow while advising |
| Part switch cue | *(new, under test)* | — | [[Game Design Changelog#AR-115 · Part switch cue · Part B comes in where the role already shows\|AR-115]] Part B comes in where the role already shows |
| Role guide note | *(new, under test)* | — | [[Game Design Changelog#AR-116 · Role guide note · Who helps whom, as a chain of icons\|AR-116]] Who helps whom, as a chain of icons |
| Advised points display | *(new, under test)* | — | [[Game Design Changelog#AR-117 · Advised points display · Points for the role you advise are hollow, and your own score greys while you advise\|AR-117]] Points for the role you advise are hollow, and your own score greys while you advise |
| Groundwater bar | Measured against level 4, at most 100 %, instead of every cell flooded | [[Game Design Changelog#AR-118 · Groundwater bar · Measured against level 4, at most 100 %, instead of every cell flooded\|AR-118]] | — |
| Recharge | A province one use tends and no use lowers recharges its nature +1 | [[Game Design Changelog#AR-119 · Recharge · A province one use tends and no use lowers recharges its nature +1\|AR-119]] | — |
| Board matching | Board B moves one level from the flooded farm B5 to the dry farm D5 | [[Game Design Changelog#AR-140 · Board matching · Board B moves one level from the flooded farm B5 to the dry farm D5\|AR-140]] | — |
| Water company score | A well costs its company 2 points | [[Game Design Changelog#AR-129 · Water company score · A well costs its company 2 points\|AR-129]] | — |
| Farms bar | Weighted by each farm's crop yield | [[Game Design Changelog#AR-132 · Farms bar · Weighted by each farm's crop yield\|AR-132]] | — |
| Nature bar | Weighted by each nature cell's habitat value | [[Game Design Changelog#AR-133 · Nature bar · Weighted by each nature cell's habitat value\|AR-133]] | — |
| Nature fund score | 1 plus the habitat value for each cell doing well, instead of the habitat value alone | [[Game Design Changelog#AR-138 · Nature fund score · 1 plus the habitat value for each cell doing well, instead of the habitat value alone\|AR-138]] | — |
