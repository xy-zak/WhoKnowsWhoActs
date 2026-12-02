# How to play

You and three other players look after the water in a fictional place. You share one map of 36 cells in four provinces. Every cell is **{{skin.land.farm}}** or **{{skin.land.nature}}** land and holds water from 0 ({{skin.levels.0}}) to 5 ({{skin.levels.5}}).

- {{skin.land.farm}} cells do well at levels **{{numbers.good.farm.min}}–{{numbers.good.farm.max}}**, {{skin.land.nature}} cells at **{{numbers.good.nature.min}}–{{numbers.good.nature.max}}**. A cell that is at 0 once everyone's uses have happened is {{skin.terms.lost}} for good, {{skin.land.farm}} or {{skin.land.nature}}.
- The weather makes some cells {{skin.terms.wetter}} (▲) and some {{skin.terms.drier}} (▼) at the start of the next round, after everyone's uses. You see this forecast on the map while you plan. The last round of a part has none.

## Your role

Each of you has one role for the whole session:

- **{{skin.powers.Pa.name}}**: {{skin.powers.Pa.description}}
- **{{skin.powers.Pb.name}}**: {{skin.powers.Pb.description}}
- **{{skin.powers.Pc.name}}**: {{skin.powers.Pc.description}}
- **{{skin.powers.Pd.name}}**: {{skin.powers.Pd.description}}

You also see **one layer of information** on the map that the others do not see. Each layer is made for one of the roles; the screen tells you which. Your layer may be made for your own role or for someone else's, and it can change between the parts of the game.

## A round

1. **Talk** with the others: you may say anything you like.
2. **Plan** your {{config.defaultRound.quota.decide}} uses of your role with *Plan use*. You can change them until you lock in. With *Propose* you can show everyone a suggestion for the role your layer is made for; a proposal changes nothing on the map.
3. **Lock in** when you are sure. Once everyone has locked in, or the time is up (then what you planned counts), all uses happen at the same time.
4. A **summary** shows what everyone did and how the map changed.

## Scores

- **Your own score** comes only from how well you use your own role. You see your own score; everyone's is shown at the end of each part.
- **{{skin.bars.health}}** is shared: it is the lowest of three bars, **{{skin.bars.groundwater}}**, **{{skin.bars.food}}** and **{{skin.bars.nature}}**. If it ends a part below the {{skin.terms.collapse}} ({{numbers.collapseLine}} %), **everyone loses that part**, whatever their own score.

## The parts of the game

After a short practice (if your session has one) come **{{skin.stages.setup1}}** and **{{skin.stages.setup2}}** of {{config.game.roundsPerCondition}} rounds each, each on a new map. Keys: <kbd>D</kbd> plan, <kbd>P</kbd> propose, <kbd>Enter</kbd> confirm, <kbd>Esc</kbd> cancel.
