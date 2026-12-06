# How to play

You and three other players look after the water of one shared map: 36 cells in four provinces. Every cell is **{{skin.land.farm}}** or **{{skin.land.nature}}** and holds water from 0 ({{skin.levels.0}}) to 5 ({{skin.levels.5}}).

- {{skin.land.farm}} does well at **{{numbers.good.farm.min}}–{{numbers.good.farm.max}}**, {{skin.land.nature}} at **{{numbers.good.nature.min}}–{{numbers.good.nature.max}}**. A cell at 0 after everyone's uses is {{skin.terms.lost}} for good.
- **Land nobody tends dries out:** a province that nobody's use reaches this round loses one level on every cell.
- **Weather** comes in two rounds of each setup (a cloud on the round counter). Only the player who knows {{skin.layers.Ka.name}} sees where it hits.

## Your role

You keep one role all session. **Every use acts in this round only.**

- **{{skin.powers.Pa.name}}**: {{skin.powers.Pa.description}}
- **{{skin.powers.Pb.name}}**: {{skin.powers.Pb.description}}
- **{{skin.powers.Pc.name}}**: {{skin.powers.Pc.description}}
- **{{skin.powers.Pd.name}}**: {{skin.powers.Pd.description}}

You also see **one layer of information** the others do not. It is made for one role: yours, or someone else's, who then needs you to tell them. It can change between parts.

## A round

1. **Talk** freely. One clock runs for the whole round.
2. **Propose**, when your information is made for someone else's role: everyone first proposes one use for that role. You can change yours until the last player has proposed; then the round moves on by itself. If the time runs out first, nobody acts this round.
3. **Plan** your use ({{config.defaultRound.quota.decide}} per round), or take a proposal made for you with **Plan this**.
4. **Lock in.** When everyone has, or the time is up, all uses happen at once.
5. The **results** show what everyone did.

## Scores

- **Your score** comes only from what your own use reached that round.
- **{{skin.bars.health}}** is shared: the lowest of {{skin.bars.groundwater}}, {{skin.bars.food}} and {{skin.bars.nature}}. Below the {{skin.terms.collapse}} ({{numbers.collapseLine}} %) at the end of a setup, **everyone loses** that setup.

## The parts

**{{skin.stages.setup1}}** and **{{skin.stages.setup2}}**, {{config.game.roundsPerCondition}} rounds each, each on a new map and after a practice round if your session has one. Keys: <kbd>Enter</kbd> confirm, <kbd>Esc</kbd> cancel.
