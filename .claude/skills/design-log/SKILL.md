---
name: design-log
description: Log game design changes for Who Knows, Who Acts? in design-log/Game Design Changelog.md, rewrite design-log/Game Description.md to match, and rebuild the design log page (design-log/index.html). Breaks a change into one-variable Action Research steps (Plan, Act, Observe, Reflect), picks major/minor against the independent variable, opens and merges branches, and closes or supersedes earlier steps. Use whenever the user describes a game design change, playtest or pilot result, agent run, feedback or decision to record, or says "log this", "add a step", "update the design log", "close AR-xx", "action research" or "rebuild the design tree".
---

# Updating the design log

The design log is a rapid Action Research log of the game design. Each step is one short cycle on **one variable**:
- **Plan** says what changes, why, and what we expect to see.
- **Act** says what was done, with numbers where they exist and requirement IDs in brackets (S9, V10).
- **Observe** records the evidence, and who saw it when it was feedback.
- **Reflect** gives the decision and the next test.

Cycles stay small and quick, and the cheapest evidence that can settle a step is enough. Nothing is rewritten: a step is closed, superseded or discarded, never erased. The log is part of the thesis methodology, so never mark a step as reconstructed or back-filled, and never present desk analysis as an empirical result.

`design-log/Guide.md` holds the rules for the user, and the page shows it in its Guide tab. This skill follows it. If you change a rule, change it in both files, and keep the Guide short.

Everything lives in `design-log/` (self-contained: Python 3, no packages):

| File | What it is |
| --- | --- |
| `Game Design Changelog.md` | every step and merge: the source of truth |
| `Game Description.md` | the game as it stands, rewritten with every step |
| `Research Variables.md` | the research question, IV, mediator, DVs and moderators, shown beside the title |
| `images/` | the steps' images, named after what they show |
| `Overview.md`, the data block in `index.html` | written by `build.py`: never edit them |

## 1. Read only what the change needs

Don't read the whole log: most of it has nothing to do with one change. Instead:

```bash
cd design-log
sed -n '/^## Current design/,$p' Overview.md                    # every variable, its current design, open tests
grep -nA1 '^### ' "Game Design Changelog.md" | grep -v '^--$'  # every step and merge: heading + meta line
grep -n '^## \|^### ' "Research Variables.md"                    # the research variables
```

- The step index gives you the highest `AR-` number, each step's branch, scale, parent and status, and the merges. Skip the two template headings inside the `<!-- -->` comment at the top.
- Then read in full only the steps you will close, supersede or build on, using `sed -n '<line>,+8p'` from the index.
- Open `Overview.md`'s tree only if the branch layout is unclear from the index.
- Read `Research Variables.md` in full only when deciding major or minor is close.

## 2. Split the change into one-variable steps

- **Test:** could one part be kept while another is reverted? Then they are separate steps.
- A variable is one nameable design element: a rule, a number, a power, a knowledge layer, a score, a screen. "Rework the water board" is not one variable. "Water board rule" is.
- **Reuse names:** if the variable is in the Current design table, use its exact name, so its history stays in one row.
- Order the steps by dependency. A parent comes above its child, and new steps go below the last step.
- One piece of evidence can cover several steps. Each step still gets its own Observe and Reflect about its own variable.
- Don't log changes to the harness infrastructure, the thesis text or the requirements wording, unless they change a design variable.

Show the user the split in one short list: ID, variable, change, major/minor, branch, parent. Ask only when the facts are unclear. Otherwise go ahead.

## 3. Major or minor, parent and branch

- **major**: it changes how the independent variable, the knowledge-lever pairing (IV), shows up in play: what a player knows, what a lever does, or how knowledge and levers are paired across the aligned and separated conditions. A major step always opens a **new** branch.
- **minor**: anything else (map, numbers, scores, rounds, weather, theme, interface). It stays on its parent's branch. If you can't tie the change to the IV, it's minor.
- **Departing from an earlier step** (an alternative to the latest work) is a major step whose `parents:` names that earlier step.

`parents:` is one step ID, and `build.py` draws forks and merges from it:

| Step | parent | Result |
| --- | --- | --- |
| minor | the latest step on the branch it refines (`main` if none) | continues that branch |
| minor, redoing a dropped try another way | the step the try was built on | the try becomes a side shoot off the line; nothing may build on it |
| major, on a **settled** branch (no `open` steps, its major step not `discarded`) | that branch's **last** step | build merges the branch into its base, then forks the new branch off the merge |
| major, on a branch with `open` steps | a step on that branch | nests inside it, no merge |
| major, on a trunk step or an abandoned branch | that step | forks off it |
| major, fresh | the latest step on `main` | forks off main |

- **Merging:** when the user confirms a settled branch is integrated, add a merge entry below its last step. If the branch it forked from has merged meanwhile, it merges into the branch that one joined. The build stops if the branch still has open steps, was abandoned, or is already merged.
  ```markdown
  ### Merge · let-in · Let in joins the water board's rule
  > date: 2026-12-01
  ```
- A merged branch takes no more steps. Further work on it is a major step on its last step.
- **Branch names:** short, lowercase, hyphenated, and they name the idea. Never reuse one.

## 4. Write or close the step

The format is in the Guide's "2. Steps" section. The parser is strict:
- The heading is `### AR-NN · Variable · Change`.
- The meta line goes in this order: `branch · scale · parents · date (today) · evidence · status`.
- Plan, Act, Observe and Reflect take **one line each**, with no sub-bullets.
- Neither the variable nor any field may contain ` · `.

Evidence is the strongest the step rests on, from a fixed list: `desk analysis` (reasoning, paper playtests), `feedback` (design review, supervisor, readers), `agent run` (simulated players), `pilot` (a trial session) or `playtest` (played by participants).

Statuses:
- **New step:** `open`, unless the user already has evidence that settles it. With no evidence, write `Observe: Not tested yet.` and `Reflect: Pending; test whether …` (the Next tests tab lists that line). Never invent observations.
- **Results for an open step:** fill in its Observe and Reflect, and set `evidence:` and `status:` to `kept` or `discarded`. Add a step only if the results lead to a new change.
- **A later step changes a kept variable again:** set the old step to `superseded by AR-xx` in the same edit.
- **Don't delete steps** unless the user asks.
- **Images:** a step's go in `design-log/images/`, named after what they show (`cell-card.png`, not after a step), listed under the step as `![caption](images/file)`. For before and after, two images with captions starting `Before:` and `After:`. Never put images in `assets/` (the page's code). Scale big photos to about 2000px first. Screenshots of the game can come from the `screenshot-app` skill's captures.
- Never edit `Overview.md` or the HTML data block: `build.py` writes both.

## 5. Rewrite the game description

`Game Description.md` describes the game as it stands, in plain language: the kept design first, then *Under test* (the open steps), then *Still undecided or unchecked*. Every logged step, and every status change, rewrites the parts it touches, so a reader who knows nothing of the log can understand the game from it.

- Move adopted steps into the kept sections, drop rejected ones, add new open steps under *Under test*, and update *Still undecided or unchecked*.
- Cite the step behind each rule in brackets (AR-20); the page turns them into links to the tree.
- Describe only what the log says. Never add a rule or a number that no step contains; put gaps under *Still undecided or unchecked*.
- Set its frontmatter `as-of:` to the latest step and `updated:` to today. The build warns while `as-of:` is behind the log.
- The implemented rules live in `docs/GAME-RULES.md`. When a step changes the code, say so to the user: that document (and its change log, through the `update-docs` skill) needs the same change.

## 6. Rebuild and check

```bash
cd design-log && python3 build.py
```

- It prints `N steps, M branches, K variables, W warnings`. Fix any error it stops on, and any warning.
- Check the result with the step index from step 1 and the Current design table in `Overview.md`: each new step is on the intended branch, any `merge-<branch>` is where you meant it, and the current design and open tests are right.
- If you changed `build.py` or `serve.py`, also run `python3 test_build.py`, `python3 test_edit.py` and `python3 test_serve.py`.

The page is published by pushing to `main`, through `.github/workflows/design-log.yml` (GitHub Pages). Commit and push only when the user asks.

## 7. Report

Report briefly:
- the steps added or closed (ID, variable, status);
- any branch opened, merged or abandoned;
- what changed in the game description;
- that the page was rebuilt.

Flag any step left `open` for lack of evidence.
