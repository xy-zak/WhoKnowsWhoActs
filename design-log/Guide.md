---
title: Guide
---

# How the design log works

The log is rapid Action Research: each step changes one thing, tests it, records what happened and decides what's next. It has three levels: **branches** hold **steps**, and **images** show what a step changed.

### The main files

There's one of each in `design-log/`, and the page depends on them.

| File | What it is | Where it shows |
| --- | --- | --- |
| `Game Design Changelog.md` | every branch, step and merge, oldest first | the tree, Current design, Next tests |
| `Research Variables.md` | the research question and its variables: independent, mediator, dependent, moderators | beside the title |
| `Game Description.md` | the game as it stands, rewritten with every step | The game tab |
| `Guide.md` | this guide | the Guide tab |
| `Overview.md` | the tree and current design, written by the build: don't edit | the repo only |

### The folders

| Folder | What goes in it | Where it shows |
| --- | --- | --- |
| `images/` | screenshots, sketches and photos, named after what they show | on the steps they're listed under |
| `assets/` | the page's own code, styles and font: no images here | the page itself |

### Ways to edit

- **On the page:** double-click the `Edit Design Log` launcher for your system in `design-log/` (it needs Python 3). Type into a step; it saves when you leave the field. What grows from a step (`+ Step`, `+ Branch`, `Merge`) is at the foot of its panel, with `− Delete step` at the far right. Ctrl+Z undoes. **Open file** and **Open folder** open what you're looking at on your computer.
- **In the markdown:** edit the files by hand or in Obsidian, then run `python3 design-log/build.py`, or reload the page while the editor runs.
- **With an AI:** ask Claude Code to "log this" or "close AR-xx". Its `design-log` skill follows this guide, and rewrites `Game Description.md` with every step.
- **To publish:** commit and push to `main`, and GitHub rebuilds the public page. Nothing on the page touches git.

### Search and keys

- **Branches** start folded: each shows only its first step, with its name and the count of its other steps beside it, and its merge. The name stays at the first step when the branch is open. Click that first step to open the branch at its newest step; on an open branch it selects that step. Clicking off the branch (empty tree space or a point on another branch) folds it. One branch is open at a time: opening another folds the first. A link, `←` `→` or a search result opens a folded branch by itself. The small tree under the title shows only the first steps and the merges.
- **Search** the whole log with `/` or the Search button: steps, branches and variables, with the tree fading what doesn't match. In an open tab, `/` searches that tab. In a long menu, just type.
- **Keys:** `?` lists them all. `1`–`4` open the tabs, `←` `→` step through the tree, `Esc` closes the top-most thing. In the editor: `S` + Step, `B` + Branch, `M` Merge, `G` assign an image, `Delete` deletes (it asks first), `Ctrl Enter` saves a form.
- **Colours:** teal `+` puts something into the log, red `−` and `×` take it out. A step is shown everywhere by its point from the tree, a branch by its line.

## 1. Branches: split and merge

A branch is one design direction; `main` is the trunk.

- **Split:** a **major** step opens a new branch. A step is major when it changes how the independent variable (IV, beside the title) shows up in play: what a player knows, what a lever does, or how knowledge and levers are paired. Anything else (map, scores, rounds, theme, interface) is **minor** and stays on its parent's branch.
- **Side shoot:** a minor step names the step it builds on. When a try is dropped and done again another way, the redo names the same parent as the try, and the try is drawn as a short shoot off the branch's line. Nothing builds on a side shoot.
- **Nest:** a major step built on a branch that still has open steps sits inside that branch.
- **Merge:** once none of a branch's steps are open, it merges back into the branch it came from (or, if that has merged meanwhile, into the branch it joined). Either add a merge entry under its last step, or build the next major step on that last step.
- **End:** a merged branch takes no more steps. A branch whose major step is discarded is abandoned.
- **Name** it in short lowercase words joined by hyphens, e.g. `share-prompt`, and never reuse a name.

A merge entry, under the branch's last step:

```
### Merge · let-in · Let in joins the water board's rule
> date: 2026-12-01
```

## 2. Steps: add, close and change

A step changes **one variable**: one design element you can name, like a rule, a number, a power or a screen. If one part could be kept while another is reverted, they are two steps.

- **Add** it below the last step, with the next ID. `parents` is the step it follows: for a minor step, the latest step on its branch; for a major step, the step it builds on.
- **While it's open**, Observe reads `Not tested yet.` and Reflect is the test to run, `Pending; test whether …`. The Next tests tab lists it.
- **Close** it when evidence comes in: fill in Observe and Reflect, then set `evidence` and set `status` to `kept` or `discarded`.
- **Change it again** with a new step under the same variable name, and set the old step to `superseded by AR-xx`.
- **Keep** every step that was tried, even a failed one: close it instead. Delete only a mistake.
- **Rewrite** `Game Description.md` with every step, and set its `as-of` to the step's ID.

A new step:

```
### AR-38 · Weather strength · One level wetter or drier per round
> branch: let-in · scale: minor · parents: AR-36 · date: 2026-12-01 · evidence: desk analysis · status: open

- **Plan:** What to change, why, and what you expect to see.
- **Act:** What was changed.
- **Observe:** Not tested yet.
- **Reflect:** Pending; test whether groups still reach the collapse line.
![A caption](images/weather-draw.png)
```

- Each field is **one line**. Neither the variable nor the change may contain ` · `.
- `evidence` is the strongest the step rests on: `desk analysis` (reasoning, paper playtests), `feedback` (a design review), `agent run` (simulated players), `pilot` (a trial session) or `playtest` (played by participants).
- `status` is `open`, `kept`, `discarded` or `superseded by AR-xx`.

## 3. Images: add and caption

An image shows what a step changed: a screenshot of the game, a sketch, a photo of a paper test. It lives in `images/` and is listed under its step.

- **Add** one in the editor with **+ Assign image** on a step: pick one already in `images/`, or **+ New image** (first in that menu, or a file dropped on the step) copies one in from your computer, made smaller if it's a big photo and named after its caption.
- **Caption** it in the enlarged image: click the thumbnail and type. It saves when you leave the field.
- **Take it off** with **×** on its thumbnail. The file stays, and the build warns until it's used or deleted.
- **By hand:** put the file in `images/`, named after what it shows (`cell-card.png`, not after a step), and add its `![caption](images/file)` line under the step.
- **Before and after:** two images on one step, each caption starting `Before:` or `After:`.

***

## Troubleshooting

When the build stops, it says why in the terminal. On the page, the edit is undone and the error shows.

- **It stops** on:
  - a bad status or scale;
  - an unknown parent;
  - a minor step on a different branch from its parent;
  - a major step reusing a branch name;
  - a step added to a merged branch;
  - a merge of a branch with open steps.
- **It warns** about missing images, images in `images/` that no step shows, and steps named in `Game Description.md` that aren't in the log.
- **A variable is missing beside the title:** each `## Group` in `Research Variables.md` needs its variables as `### Name` headings under it (or text of its own, as the research question has).
- **Delete is refused** while another step builds on the step or names it as its replacement. Change those first.
- **The editor won't start:** it needs Python 3. If another program holds its port, run `python3 design-log/serve.py 8125`.
