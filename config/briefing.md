# How to play

You and three other players look after the water of one shared map: 36 cells in four provinces. Every cell is **{{skin.land.farm}}** or **{{skin.land.nature}}** and holds water from 0 ({{skin.levels.0}}) to 5 ({{skin.levels.5}}).

- {{skin.land.farm}} does well at **{{numbers.good.farm.min}}–{{numbers.good.farm.max}}**, {{skin.land.nature}} at **{{numbers.good.nature.min}}–{{numbers.good.nature.max}}**. A cell at 0 after everyone's uses is {{skin.terms.lost}} for good: a live cell at 0 is **{{skin.terms.lost}} when the round ends unless a use raises it** (the board says "dies unless raised").
- **Land nobody tends dries out:** a province loses one level on every cell at the end of a round unless **one use reaches at least {{numbers.tendCells}} of its cells**. Two uses that reach one cell each do not add up. A province's own use tends it; a 2 × 2 {{skin.terms.block}} at the edge between two provinces tends both; the {{skin.terms.block}} in the centre (C3:D4) has one cell in each of four provinces and tends none; a {{skin.terms.well}} tends a province that holds {{numbers.tendCells}} or more of the 5 cells it reaches.
- **Weather** comes in rounds 2 to 5 of each setup (a cloud on the round counter) and hits at the end of the round, so rounds 3 to 6 each start with it. {{skin.rules.shelter}} is possible only in those rounds. Only the player who knows {{skin.layers.Ka.name}} sees where it hits.

## Your role

You keep one role all session. **Every use acts in this round only.**

- **{{skin.powers.Pa.name}}**: {{skin.powers.Pa.description}}
- **{{skin.powers.Pb.name}}**: {{skin.powers.Pb.description}}
- **{{skin.powers.Pc.name}}**: {{skin.powers.Pc.description}}
- **{{skin.powers.Pd.name}}**: {{skin.powers.Pd.description}}

In detail:

- **{{skin.powers.Pa.name}}** scores after all the uses of the round, for every live cell of the province it acted on: **{{numbers.score.atIdeal}} points** if the cell is at the ideal level of its ground type, **{{numbers.score.toward}} point** if its use moved the cell closer to that ideal, otherwise 0.
- **{{skin.powers.Pb.name}}**: a {{skin.terms.well}} pumps **{{numbers.well.pump}} level** from its cell and from each side neighbour (up to 5 cells), but not from cells at 0 or {{skin.terms.lost}} cells, nor from cells protected this round. The {{skin.terms.water}} delivered is the levels pumped **× {{numbers.well.yieldAtSite}} at a {{skin.terms.wellSite}}, × {{numbers.well.yieldElsewhere}} elsewhere**. A cell that several wells reach is shared between them.
- **{{skin.powers.Pd.name}}**: to {{skin.terms.intensive}} lowers the {{skin.land.nature}} cells of its {{skin.terms.block}} by one level, but not {{skin.land.farm}} cells that are already at {{numbers.good.farm.min}}, the lowest good level for a {{skin.land.farm}}.
- A raise by one level has no effect on a cell that is already at 5.
- **No repeats:** a role may not use the same target (province, cell or {{skin.terms.block}}) that it used in the previous round of the same setup. The screen tells you which one it was.

You also see **one layer of information** the others do not. It is made for one role: yours, or someone else's, who then needs you to tell them. It can change between parts.

## A round

1. **Talk** freely. One clock runs for the whole round.
2. **Propose**, when your information is made for someone else's role: everyone first proposes one use for that role. A proposal is always a use: you cannot propose a pass. You can change yours until the last player has proposed; then the round moves on by itself. If the time runs out first, nobody acts this round.
3. **Plan** your use ({{config.defaultRound.quota.decide}} per round), or take a proposal made for you with **Plan this**.
4. **Lock in.** When everyone has, or the time is up, all uses happen at once.
5. The **results** show what everyone did.

## Scores

- **Your score** comes only from what your own use reached that round.
- **{{skin.bars.health}}** is shared: the lowest of {{skin.bars.groundwater}}, {{skin.bars.food}} and {{skin.bars.nature}}. Below the {{skin.terms.collapse}} ({{numbers.collapseLine}} %) at the end of a setup, **everyone loses** that setup.

## The parts

**{{skin.stages.setup1}}** and **{{skin.stages.setup2}}**, {{config.game.roundsPerCondition}} rounds each, each on a new map and after a practice round if your session has one. Keys: <kbd>Enter</kbd> confirm, <kbd>Esc</kbd> cancel.
