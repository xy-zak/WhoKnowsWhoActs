#!/usr/bin/env python3
"""Rebuild the design log page from the files next to this one. Guide.md says what each file holds and the format it
takes; the page shows that guide in its Guide tab.

Reads the steps in "Game Design Changelog.md", the research variables (Research Variables.md), the game as it stands
(Game Description.md) and the guide, then
  - writes Overview.md (the tree and the current design, generated: never edit it), and
  - rewrites the data block inside the HTML page named by `html:` in the log's frontmatter (index.html).
It stops, saying why, on anything the page can't show right (an unknown step, status or parent); smaller problems
(a missing image, an image nothing shows, a step the description names that isn't in the log) are printed as warnings.

It also holds the edits serve.py makes for the page's editor (edit_step, add_step, add_merge, delete_step, step_image),
so the log's format lives in this one file: the parser and the writer side by side.

Usage:  python3 build.py ["Game Design Changelog.md"]
"""
import datetime, json, os, re, sys
from pathlib import Path

NOTE = Path(__file__).with_name("Game Design Changelog.md")
DEFAULT_HTML = "index.html"
DEFAULT_VARIABLES = "Research Variables.md"  # relative to the log
DEFAULT_OVERVIEW = "Overview.md"  # relative to the log: generated
GUIDE = Path(__file__).with_name("Guide.md")
STATES = {"kept", "open", "superseded", "discarded"}
IMAGES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"}  # what a step's image may be
STEP_IMAGES = "images"  # the step images' folder, next to the log (assets/ is the page's own code)
# a variable's code on the page, from the heading of its group in Research Variables.md (DV1, DV2… when a group has several)
CODES = (("question", "RQ"), ("independent", "IV"), ("mediat", "M"), ("dependent", "DV"), ("moderat", "MOD"), ("control", "C"), ("covariate", "COV"))
LINK_RE = re.compile(r"(\]\()(?!https?:|mailto:|#|/)([^)\s]+)")  # relative markdown link/image targets
DATA_RE = re.compile(r'(<script type="application/json" id="data">)(.*?)(</script>)', re.S)
FIELDS = ("Plan", "Act", "Observe", "Reflect")  # a step's "- **Plan:** …" lines, in order


def save(path, text):
    """Write UTF-8 with \n line ends on every OS, and only if it changed (editors and git watching it stay quiet)."""
    if not path.exists() or path.read_text(encoding="utf-8") != text:
        path.write_bytes(text.encode("utf-8"))


def unquote(v):
    v = v.strip()
    return v[1:-1] if len(v) > 1 and v[0] == v[-1] and v[0] in "'\"" else v


def frontmatter(text):
    """The --- block at the top of a note: `key: value`, a list as `key: [a, b]`, or a list as indented `- a` lines
    under its key (how Obsidian's Properties panel writes one). Lists come back as lists, everything else as text."""
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not m:
        return {}
    out, last = {}, None
    for line in m.group(1).splitlines():
        item = re.match(r"\s*-\s+(.*)$", line)
        if item and last is not None:
            out[last] = (out[last] if isinstance(out[last], list) else []) + [unquote(item.group(1))]
            continue
        k, sep, v = line.partition(":")
        if sep and not line[:1].isspace():
            last, v = k.strip(), v.strip()
            out[last] = [unquote(x) for x in v[1:-1].split(",") if x.strip()] if v.startswith("[") and v.endswith("]") else unquote(v)
    return out


def listed(value):
    """A frontmatter list, in either form; '' or a missing key is []."""
    if isinstance(value, list):
        return [x.strip() for x in value if x.strip()]
    return [x.strip() for x in (value or "").strip("[]").split(",") if x.strip()]


def link_problems(text, folder):
    """Relative links and images in text that point at no file."""
    return [f"links to {t}, which isn't there" for _, t in LINK_RE.findall(text)
            if not (folder / re.sub(r"[#?].*", "", t).replace("%20", " ")).exists()]


def targets(text, folder):
    """The files text's relative links and images point at."""
    return {(folder / re.sub(r"[#?].*", "", t).replace("%20", " ")).resolve() for _, t in LINK_RE.findall(text)}


def parse_meta(lines):
    """The '> key: value · key: value' line among a step's lines, as a dict ({} if there is none)."""
    line = next((l for l in lines if l.startswith(">")), None)
    if line is None:
        return None
    return {k.strip(): v.strip() for k, v in (p.split(":", 1) for p in line[1:].split(" · ") if ":" in p)}


def only_steps(entries):
    return [e for e in entries if e["kind"] == "step"]


def parse_variables(path):
    """The research variables from Research Variables.md: each `## Group` heading (Independent variable, Mediator,
    Dependent variables, Moderators…) holds one `### Name` per variable, with its text under it. A group with no `###`
    is one entry of its own (the research question, or the moderators as one list). Each gets a code from its group
    (IV, M, DV1…). [] if the file is missing."""
    if not path.exists():
        return []
    text = re.sub(r"\A---\n.*?\n---\n", "", path.read_text(encoding="utf-8"), count=1, flags=re.S)
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    out = []
    for group in re.split(r"^## ", text, flags=re.M)[1:]:
        head, _, body = group.partition("\n")
        head = head.strip()
        code = next((c for k, c in CODES if k in head.lower()), "".join(w[0] for w in head.split()).upper())
        parts = re.split(r"^### (.+)$", body, flags=re.M)
        items = [(n.strip(), t.strip()) for n, t in zip(parts[1::2], parts[2::2])] or [(head, parts[0].strip())]
        for i, (name, b) in enumerate(items):
            out.append({"code": code + (str(i + 1) if len(items) > 1 else ""), "group": head, "name": name, "body": b})
    return out


def parse_description(path):
    """Game Description.md: the game as it stands, rewritten with every step. Its frontmatter's as-of names the latest
    step it covers; its # title is left out (the page's tab has its own)."""
    if not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    fm = frontmatter(text)
    body = re.sub(r"\A---\n.*?\n---\n", "", text, count=1, flags=re.S).lstrip()
    body = re.sub(r"\A# .*\n+", "", body)
    return {"as_of": fm.get("as-of", ""), "updated": fm.get("updated", ""), "body": body}


def parse_steps(text):
    body = text.split("\n## Steps", 1)[-1]
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)  # the copy-me template lives in a comment
    steps = []
    for chunk in re.split(r"\n(?=### )", body)[1:]:
        head, *rest = chunk.strip().splitlines()
        parts = [p.strip() for p in head[4:].split(" · ", 2)]
        if parts[0].lower() == "merge":  # ### Merge · <branch> · <what it brings>, then > date: …
            meta = parse_meta(rest) or {}
            if len(parts) < 2 or not parts[1]:
                sys.exit(f"Merge heading needs 'Merge · branch · what it brings': {head!r}")
            steps.append({"kind": "merge", "from": parts[1], "change": parts[2] if len(parts) > 2 else "", "date": meta.get("date", "")})
            continue
        if len(parts) != 3:
            sys.exit(f"Step heading needs 'ID · Variable · Change': {head!r}")
        meta = parse_meta(rest)
        if meta is None:
            sys.exit(f"{parts[0]}: missing the '> branch: … · status: …' line")
        status = meta.get("status", "").split()
        field = lambda name: next((l.split(":**", 1)[1].strip() for l in rest
                                   if l.startswith(f"- **{name}:**")), "")
        step = {
            "kind": "step", "id": parts[0], "variable": parts[1], "change": parts[2],
            "branch": meta.get("branch", ""), "scale": meta.get("scale", ""),
            "parents": [p.strip() for p in meta.get("parents", "—").split(",") if p.strip() not in ("", "—", "-")],
            "date": meta.get("date", ""), "evidence": meta.get("evidence", ""),
            "state": status[0] if status else "",
            "by": status[2] if len(status) == 3 and status[1] == "by" else None,
            **{f.lower(): field(f) for f in FIELDS},
            "images": [{"caption": c, "src": s} for c, s in re.findall(r"^!\[(.*?)\]\((.*?)\)\s*$", chunk, re.M)],
        }
        if step["state"] not in STATES:
            sys.exit(f"{step['id']}: status must be one of {sorted(STATES)}")
        if step["scale"] not in ("major", "minor"):
            sys.exit(f"{step['id']}: scale must be major or minor")
        if not step["branch"]:
            sys.exit(f"{step['id']}: missing branch")
        steps.append(step)
    if not steps:
        sys.exit("No steps found under '## Steps'.")
    return steps


def merge_node(b, tip, date, branches, trigger=None, change=""):
    """Merge branch b back into the branch it forked from, or, if that has merged meanwhile, into the one it joined."""
    into = b["base"]
    while branches[into].get("merge"):
        into = branches[into]["base"]
    m = {"kind": "merge", "id": f"merge-{b['name']}", "branch": into, "gparents": [tip[into], b["last"]],
         "from": b["name"], "into": into, "first": b["first"], "last": b["last"], "trigger": trigger,
         "change": change, "date": date}
    tip[into] = b["merge"] = m["id"]
    b["base"] = into
    return m


def build_graph(entries):
    """Lay the steps out as branches and merges, following the rules in the note."""
    steps = only_steps(entries)
    by_id, nodes, branches, tip = {}, [], {}, {}  # tip: last node (step or merge) on each branch
    final = {s["branch"]: s["id"] for s in steps}  # each branch's last step in the whole log: only a step built on it merges the branch
    for s in entries:
        if s["kind"] == "merge":  # an explicit merge: the branch's design is confirmed and joins its base
            b = branches.get(s["from"]) or sys.exit(f"Merge · {s['from']}: no such branch above it")
            if b["base"] is None:
                sys.exit(f"Merge · {s['from']}: the trunk has nothing to merge into")
            if b.get("merge"):
                sys.exit(f"Merge · {s['from']}: already merged")
            if not settled(b, steps):
                sys.exit(f"Merge · {s['from']}: settle it first (no open steps, and its major step not discarded)")
            nodes.append(merge_node(b, tip, s["date"], branches, change=s["change"]))
            continue
        if s["id"] in by_id:
            sys.exit(f"{s['id']}: duplicate step id")
        if not s["parents"]:
            fork, base = None, None
        else:
            p = by_id.get(s["parents"][0]) or sys.exit(f"{s['id']}: unknown parent {s['parents'][0]}")
            pb = branches[p["branch"]]
            if s["scale"] == "minor":
                if pb.get("merge"):
                    sys.exit(f"{s['id']}: branch {p['branch']} is merged; build on it with a major step")
                if s["branch"] != p["branch"]:
                    sys.exit(f"{s['id']}: a minor step stays on its parent's branch ({p['branch']})")
                fork = None
            elif pb.get("merge") and pb["last"] == p["id"]:  # already merged: build on the merge
                fork, base = pb["merge"], pb["base"]
            elif pb["base"] is not None and final[p["branch"]] == p["id"] and settled(pb, steps):  # settled, not merged yet: merge it now
                m = merge_node(pb, tip, s["date"], branches, trigger=s["id"])
                nodes.append(m)
                fork, base = m["id"], pb["base"]
            else:  # parent's branch is the trunk, abandoned or still open: nest inside it
                fork, base = p["id"], p["branch"]
        if s["scale"] == "major" or not s["parents"]:
            if s["branch"] in branches:
                sys.exit(f"{s['id']}: branch {s['branch']!r} already exists; a major step opens a new one")
            branches[s["branch"]] = {"name": s["branch"], "base": base, "major": s["id"],
                                     "first": s["id"], "last": s["id"], "fork": fork}
        branches[s["branch"]]["last"] = s["id"]
        node = {**s, "kind": "step", "gparents": [fork] if fork else list(s["parents"][:1])}
        nodes.append(node)
        by_id[s["id"]] = node
        tip[s["branch"]] = s["id"]
    # a side shoot: a minor step whose parent a later minor step builds on too (a try dropped and done again another way);
    # the branch's line runs on from the parent to the later step, and the shoot is drawn off it
    kids = {}
    for n in nodes:
        if n["kind"] == "step" and n["scale"] == "minor" and n["parents"]:
            kids.setdefault(n["parents"][0], []).append(n)
    for ks in kids.values():
        for k in ks[:-1]:
            if k["id"] in kids:
                sys.exit(f"{k['id']}: {ks[-1]['id']} builds on the same step, so {k['id']} is a side shoot and nothing can build on it")
            k["side"] = True
    for b in branches.values():
        b["state"] = ("trunk" if b["base"] is None else "merged" if b.get("merge")
                      else "abandoned" if by_id[b["major"]]["state"] == "discarded" else "open")
    out = [{k: b[k] for k in ("name", "base", "major", "state", "first", "last", "fork")} for b in branches.values()]
    return nodes, out


def settled(b, steps):
    mine = [s for s in steps if s["branch"] == b["name"]]
    return all(s["state"] != "open" for s in mine) and next(s for s in mine if s["id"] == b["major"])["state"] != "discarded"


def mermaid(nodes, branches):
    lines = ["```mermaid", "%%{init: {'gitGraph': {'mainBranchName': 'main', 'showCommitLabel': true}} }%%", "gitGraph TB:"]
    cur = "main"
    for n in nodes:
        if n["branch"] != cur:
            lines.append(f"  checkout {n['branch']}")
            cur = n["branch"]
        if n["kind"] == "merge":
            lines.append(f'  merge {n["from"]} id: "{n["id"]}"')
        else:
            kind = {"kept": "HIGHLIGHT", "discarded": "REVERSE"}.get(n["state"], "NORMAL")
            tag = " · ".join(t for t, on in (("MAJOR", n["scale"] == "major"), ("open", n["state"] == "open")) if on)
            label = f'{n["id"]} {n["variable"]}'.replace('"', "'")
            lines.append(f'  commit id: "{label}" type: {kind}' + (f' tag: "{tag}"' if tag else ""))
        for i, b in enumerate(b for b in branches if b["fork"] == n["id"]):
            if i:
                lines.append(f"  checkout {n['branch']}")
            lines.append(f"  branch {b['name']}")
            cur = b["name"]
    return "\n".join(lines + ["```"])


def current_table(steps, note_name):
    link = lambda s: f"[[{note_name}#{s['id']} · {s['variable']} · {s['change']}\\|{s['id']}]]"
    rows = ["| Variable | Current design | Step | Under test |", "| --- | --- | --- | --- |"]
    steps = only_steps(steps)
    for v in dict.fromkeys(s["variable"] for s in steps):
        mine = [s for s in steps if s["variable"] == v]
        kept = [s for s in mine if s["state"] == "kept"]
        kept = kept[-1] if kept else None
        opn = [s for s in mine if s["state"] == "open"]
        cur = kept["change"] if kept else "*(new, under test)*" if opn else "*(dropped)*"
        test = "; ".join(f"{link(o)} {o['change']}" for o in opn) or "—"
        rows.append(f"| {v} | {cur} | {link(kept) if kept else '—'} | {test} |")
    return "\n".join(rows)


def overview(note, nodes, branches, steps):
    """Overview.md: the tree and the current design, for reading in the repo (the page draws its own)."""
    return "\n".join([
        "---", "title: Design overview", "generated: by build.py from the changelog; edit the steps there, not this file", "---", "",
        "# Design overview", "",
        f"Written by `build.py` from [[{note.stem}]] on every build, so any edit here is lost. Where everything lives: [Guide](Guide.md).", "",
        "## Tree", "", mermaid(nodes, branches), "", "## Current design", "", current_table(steps, note.stem), ""])


# ── editing the log: what serve.py does for the page's editor. Markdown in, markdown out, in exactly the format
#    parse_steps reads. Bad input raises ValueError with a message for the page. ──

EDITABLE = {"variable", "change", "status", "evidence", *(f.lower() for f in FIELDS)}
BRANCH_RE = re.compile(r"^> branch: ([^·\n]+?) ·", re.M)  # a step's meta line, capturing its branch


def one_line(s):
    """The parser reads one line per field."""
    return re.sub(r"\s*\n\s*", " ", str(s or "")).strip()


def live(md, pattern):
    """Matches of pattern that aren't inside a <!-- comment --> (the copy-me template is one)."""
    spans = [m.span() for m in re.finditer(r"<!--.*?-->", md, re.S)]
    return [m for m in re.finditer(pattern, md, re.M) if not any(a <= m.start() < b for a, b in spans)]


def step_span(md, sid):
    """Where step sid's block starts and ends."""
    hit = next(iter(live(md, rf"^### {re.escape(sid)} · .*$")), None)
    if not hit:
        raise ValueError(f"{sid} is not in the log.")
    end = md.find("\n### ", hit.start() + 1)
    return hit.start(), len(md) if end < 0 else end


def step_ids(md):
    return [m.group(1) for m in live(md, r"^### (AR-\d+) · ")]


def next_id(md):
    return f"AR-{max((int(i[3:]) for i in step_ids(md)), default=-1) + 1:02d}"


def meta_line(meta):
    return "> " + " · ".join(f"{k}: {v}" for k, v in meta.items())


def check(f):
    if "variable" in f:
        if not one_line(f["variable"]):
            raise ValueError("Name the variable.")
        if "·" in str(f["variable"]):
            raise ValueError("The variable can't contain ·.")
    if "change" in f and not one_line(f["change"]):
        raise ValueError("Say what changes.")


def edit_step(md, sid, f):
    """Change some of a step's fields (any of EDITABLE); everything else stays as it is."""
    if not isinstance(f, dict) or not f.keys() <= EDITABLE or not all(isinstance(v, str) for v in f.values()):
        raise ValueError(f"A step's editable fields are {', '.join(sorted(EDITABLE))}.")
    check(f)
    a, b = step_span(md, sid)
    lines = md[a:b].split("\n")
    head = lines[0][4:].split(" · ")
    lines[0] = f"### {sid} · {one_line(f['variable']) if 'variable' in f else head[1]} · {one_line(f['change']) if 'change' in f else ' · '.join(head[2:])}"
    mi = next((i for i, l in enumerate(lines) if l.startswith(">")), None)
    if mi is None:
        raise ValueError(f"{sid} has no meta line.")
    meta = parse_meta(lines)
    meta.update({k: one_line(f[k]) for k in ("evidence", "status") if k in f})
    lines[mi] = meta_line(meta)
    for name in FIELDS:
        if name.lower() in f:
            i = next((i for i, l in enumerate(lines) if l.startswith(f"- **{name}:**")), None)
            if i is None:
                raise ValueError(f"{sid} has no {name} line; edit it in the log file.")
            lines[i] = f"- **{name}:** {one_line(f[name.lower()])}"
    return md[:a] + "\n".join(lines) + md[b:]


def append(md, block):
    return md.rstrip() + "\n\n" + block + "\n"


def add_step(md, s):
    """A new step after s["parent"]: a minor one stays on the parent's branch, a major one opens s["branch"].
    s also has variable, change, evidence, status, plan, act, observe, reflect and maybe date. Returns (md, id, branch)."""
    check({"variable": s.get("variable", ""), "change": s.get("change", "")})
    parent = one_line(s.get("parent"))
    if parent not in step_ids(md):
        raise ValueError(f"Parent {parent} is not in the log.")
    if s.get("scale") == "minor":
        m = BRANCH_RE.search(md, step_span(md, parent)[0])
        if not m:
            raise ValueError(f"{parent} has no branch.")
        branch = m.group(1).strip()
    elif s.get("scale") == "major":
        branch = one_line(s.get("branch"))
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", branch):
            raise ValueError("Name the new branch in lowercase words joined by hyphens, e.g. rope-verbs.")
        if branch in {m.group(1).strip() for m in live(md, BRANCH_RE.pattern)}:
            raise ValueError(f"Branch {branch} already exists; a major step opens a new one.")
    else:
        raise ValueError("Scale must be major or minor.")
    sid = next_id(md)
    meta = {"branch": branch, "scale": s["scale"], "parents": parent, "date": one_line(s.get("date")) or datetime.date.today().isoformat(),
            "evidence": one_line(s.get("evidence")), "status": one_line(s.get("status"))}
    block = "\n".join([f"### {sid} · {one_line(s.get('variable'))} · {one_line(s.get('change'))}", meta_line(meta), ""]
                      + [f"- **{name}:** {one_line(s.get(name.lower()))}" for name in FIELDS])
    return append(md, block), sid, branch


def add_merge(md, branch, what="", date=None):
    """Merge branch back into the branch it came from (build_graph checks it is settled)."""
    branch, what = one_line(branch), one_line(what)
    if live(md, rf"^### Merge · {re.escape(branch)}( · .*)?$"):
        raise ValueError(f"{branch} is already merged.")
    return append(md, f"### Merge · {branch}" + (f" · {what}" if what else "") + f"\n> date: {date or datetime.date.today().isoformat()}")


def delete_step(md, sid):
    """Take a step out of the log, unless another step builds on it or names it as what replaced it."""
    steps = only_steps(parse_steps(md))
    if sid not in {s["id"] for s in steps}:
        raise ValueError(f"{sid} is not in the log.")
    after = [s["id"] for s in steps if sid in s["parents"]]
    if after:
        raise ValueError(f"{', '.join(after)} {'builds' if len(after) == 1 else 'build'} on {sid}. Delete {'it' if len(after) == 1 else 'them'} first.")
    replaced = [s["id"] for s in steps if s["by"] == sid]
    if replaced:
        raise ValueError(f"{', '.join(replaced)} {'says it was' if len(replaced) == 1 else 'say they were'} superseded by {sid}. Change that status first.")
    a, b = step_span(md, sid)
    return md[:a].rstrip("\n") + ("\n" + md[b:] if b < len(md) else "\n")


def step_image(md, sid, src, caption):
    """Step sid with image src (from the log's folder, e.g. images/cell-card.png) put on it, its caption changed, or,
    with caption None, taken off it. A new one goes on a line of its own after the step's last line."""
    src = one_line(src)
    if not re.fullmatch(r"[^\s()\[\]]+", src) or Path(src).suffix.lower() not in IMAGES:
        raise ValueError(f"{src} is not an image the page can show.")
    a, b = step_span(md, sid)
    block = md[a:b]
    hit = re.search(rf"^!\[.*?\]\({re.escape(src)}\)[ \t]*\n?", block, re.M)
    if caption is None:
        if not hit:
            raise ValueError(f"{src} is not on {sid}.")
        block = block[:hit.start()] + block[hit.end():]
    else:
        caption = re.sub(r"[\[\]]", "", one_line(caption))  # a ] would end the caption early
        line = f"![{caption}]({src})"
        if hit:
            block = block[:hit.start()] + line + "\n" + block[hit.end():]
        else:
            body = block.rstrip("\n")
            block = body + "\n" + line + block[len(body):] if b < len(md) else body + "\n" + line + "\n"
    return md[:a] + block + md[b:]


def main(note_path):
    note = Path(note_path)
    root = note.parent  # the log's folder holds everything the page shows
    text = note.read_text(encoding="utf-8")
    fm = frontmatter(text)
    entries = parse_steps(text)
    steps = only_steps(entries)
    nodes, branches = build_graph(entries)
    ids = {s["id"] for s in steps}
    warnings = []
    rel = lambda p: Path(os.path.relpath(p.resolve(), root.resolve())).as_posix()

    vars_path = root / fm.get("variables", DEFAULT_VARIABLES)
    variables = parse_variables(vars_path)
    if not variables:
        warnings.append(f"{rel(vars_path)}: no research variables found (## Group and ### Name headings)")
    desc_path = root / fm.get("description", "Game Description.md")
    description = parse_description(desc_path)
    if description is None:
        warnings.append(f"{rel(desc_path)} is missing, so the page has no The game tab")
    else:
        if description["as_of"] and description["as_of"] not in ids:
            warnings.append(f"{rel(desc_path)}: as-of {description['as_of']} is no step")
        elif description["as_of"] != steps[-1]["id"]:
            warnings.append(f"{rel(desc_path)}: as-of {description['as_of'] or '(none)'} is behind the log ({steps[-1]['id']}): rewrite it for the newer steps")
        warnings += [f"{rel(desc_path)}: names {x}, which is no step" for x in dict.fromkeys(re.findall(r"\bAR-\d+\b", description["body"])) if x not in ids]
    shown = "".join(f"![]({i['src']})" for s in steps for i in s["images"])
    warnings += [f"{rel(note)}: {s['id']} {w}" for s in steps for w in link_problems("".join(f"![]({i['src']})" for i in s["images"]), root)]
    used = targets(shown, root)
    warnings += [f"{rel(p)}: no step shows it (delete it, or put it back on one)" for p in sorted((root / STEP_IMAGES).rglob("*"))
                 if p.suffix.lower() in IMAGES and p.resolve() not in used]

    over = root / fm.get("overview", DEFAULT_OVERVIEW)
    save(over, overview(note, nodes, branches, steps))
    guide = GUIDE.read_text(encoding="utf-8") if GUIDE.exists() else ""
    if not guide:
        warnings.append(f"{GUIDE.name} is missing, so the Guide tab is empty")
    for w in warnings:
        print("warning:", w, file=sys.stderr)

    data = {k: fm.get(k, "") for k in ("title", "heading", "project", "short", "intro", "major", "minor")}
    files = {"changelog": rel(note), "variables": rel(vars_path), "guide": rel(GUIDE), "images": STEP_IMAGES + "/"}  # from the log's folder, for the editor's Open buttons
    if description is not None:
        files["description"] = rel(desc_path)
    images = sorted(f"{STEP_IMAGES}/{p.name}" for p in (root / STEP_IMAGES).glob("*") if p.suffix.lower() in IMAGES)  # for the editor's + Assign image
    data.update(files=files, images=images, nodes=nodes, branches=branches, variables=variables, description=description,
                guide=re.sub(r"\A---\n.*?\n---\n", "", guide, count=1, flags=re.S))
    html_path = root / fm.get("html", DEFAULT_HTML)
    html = html_path.read_text(encoding="utf-8")
    if not DATA_RE.search(html):
        sys.exit(f"{html_path.name} has no <script id=\"data\"> block to fill.")
    blob = json.dumps(data, indent=1, ensure_ascii=False).replace("</", "<\\/")
    save(html_path, DATA_RE.sub(lambda m: m.group(1) + blob + m.group(3), html, count=1))
    print(f"{len(steps)} steps, {len(branches)} branches, {len(variables)} variables, {len(warnings)} warnings → {over.name}, {html_path.name}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else NOTE)
