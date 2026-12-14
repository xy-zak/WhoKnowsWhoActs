"""Check the branch/merge rules on a tiny log. Run: python3 test_build.py"""
import build

def step(i, branch, scale, parent, state):
    return f"### AR-0{i} · V{i} · c{i}\n> branch: {branch} · scale: {scale} · parents: {parent} · date: 2026-01-0{i+1} · evidence: feedback · status: {state}\n\n- **Plan:** p\n"

log = "## Steps\n" + "".join([
    step(0, "main", "major", "—", "kept"),
    step(1, "a", "major", "AR-00", "kept"),       # opens branch a off the trunk
    step(2, "b", "major", "AR-01", "discarded"),  # a is settled -> a merges into main first
    step(3, "c", "major", "AR-01", "open"),       # a already merged -> c builds on that merge
    step(4, "d", "major", "AR-03", "open"),       # c still open -> d nests inside c
])
nodes, branches = build.build_graph(build.parse_steps(log))
ids = [n["id"] for n in nodes]
assert ids == ["AR-00", "AR-01", "merge-a", "AR-02", "AR-03", "AR-04"], ids
fork = {b["name"]: (b["fork"], b["base"], b["state"]) for b in branches}
assert fork == {"main": (None, None, "trunk"), "a": ("AR-00", "main", "merged"), "b": ("merge-a", "main", "abandoned"),
                "c": ("merge-a", "main", "open"), "d": ("AR-03", "c", "open")}, fork
assert "| V2 | *(dropped)* | — | — |" in build.current_table(build.parse_steps(log), "Log")

# an explicit merge: a settled branch rejoins the branch it forked from, and the next step builds on the merge
merged = "## Steps\n" + "".join([step(0, "main", "major", "—", "kept"), step(1, "a", "major", "AR-00", "kept"),
                                  step(2, "a", "minor", "AR-01", "kept")]) + "### Merge · a · A joins main\n> date: 2026-01-05\n\n" + step(3, "b", "major", "AR-02", "open")
nodes, branches = build.build_graph(build.parse_steps(merged))
assert [n["id"] for n in nodes] == ["AR-00", "AR-01", "AR-02", "merge-a", "AR-03"], [n["id"] for n in nodes]
m = nodes[3]
assert (m["from"], m["into"], m["trigger"], m["change"], m["date"]) == ("a", "main", None, "A joins main", "2026-01-05"), m
assert {b["name"]: (b["fork"], b["state"]) for b in branches}["b"] == ("merge-a", "open")
def fails(log):
    try: build.build_graph(build.parse_steps("## Steps\n" + log))
    except SystemExit: return True
    return False
assert fails(step(0, "main", "major", "—", "kept") + step(1, "a", "major", "AR-00", "open") + "### Merge · a\n> date: x\n")  # still open
assert fails(step(0, "main", "major", "—", "kept") + "### Merge · main\n> date: x\n")  # the trunk
assert fails(step(0, "main", "major", "—", "kept") + step(1, "a", "major", "AR-00", "kept") + "### Merge · a\n> date: x\n" + step(2, "a", "minor", "AR-01", "open"))  # no steps after a merge
# a branch whose base merged first merges into the branch its base joined
late = "## Steps\n" + "".join([step(0, "main", "major", "—", "kept"), step(1, "a", "major", "AR-00", "kept"), step(2, "b", "major", "AR-01", "kept"),
                                step(3, "a", "minor", "AR-01", "kept")]) + "### Merge · a\n> date: x\n\n### Merge · b\n> date: x\n"
nodes, branches = build.build_graph(build.parse_steps(late))
assert [(n["from"], n["into"]) for n in nodes if n["kind"] == "merge"] == [("a", "main"), ("b", "main")]

# a side shoot: AR-02 is dropped and AR-03 redoes it from AR-01, so AR-02 is drawn off the line; nothing may build on it
shoot = "## Steps\n" + "".join([step(0, "main", "major", "—", "kept"), step(1, "a", "major", "AR-00", "kept"),
                                 step(2, "a", "minor", "AR-01", "discarded"), step(3, "a", "minor", "AR-01", "kept")])
nodes, _ = build.build_graph(build.parse_steps(shoot))
assert [n["id"] for n in nodes if n.get("side")] == ["AR-02"]
assert fails(step(0, "main", "major", "—", "kept") + step(1, "a", "major", "AR-00", "kept") + step(2, "a", "minor", "AR-01", "discarded")
             + step(3, "a", "minor", "AR-01", "kept") + step(4, "a", "minor", "AR-02", "kept"))  # a step on a side shoot
print("ok")

# frontmatter: lists written either way (Obsidian's Properties panel writes the indented form), quotes taken off
fm = build.frontmatter('---\ntitle: "A: b"\nsteps:\n  - AR-01\n  - "AR-03"\npillars: [chaos, teamwork]\nempty: []\nsource: "[[X]] #1"\n---\nbody\n')
assert fm == {"title": "A: b", "steps": ["AR-01", "AR-03"], "pillars": ["chaos", "teamwork"], "empty": [], "source": "[[X]] #1"}, fm
assert build.listed(fm["steps"]) == ["AR-01", "AR-03"] and build.listed("[AR-01, AR-03]") == ["AR-01", "AR-03"] and build.listed(None) == []

# the research variables: a ## group holds ### variables, each coded from its group; a group with no ### is one entry
import tempfile
from pathlib import Path
with tempfile.TemporaryDirectory() as d:
    V = Path(d) / "V.md"
    V.write_text("---\ntitle: x\n---\n<!-- ## Not a group -->\n## Research question\n\n> Why?\n\n## Independent variable\n\n### Pairing\n\nAligned vs separated.\n\n"
                 "## Dependent variables\n\n### Health\n\nh\n\n### Scores\n\ns\n\n## Moderators\n\n- a\n- b\n")
    got = [(v["code"], v["group"], v["name"], v["body"]) for v in build.parse_variables(V)]
    assert got == [("RQ", "Research question", "Research question", "> Why?"), ("IV", "Independent variable", "Pairing", "Aligned vs separated."),
                   ("DV1", "Dependent variables", "Health", "h"), ("DV2", "Dependent variables", "Scores", "s"),
                   ("MOD", "Moderators", "Moderators", "- a\n- b")], got
    assert build.parse_variables(Path(d) / "missing.md") == []
    # the game as it stands: its as-of and date from the frontmatter, its # title left out
    G = Path(d) / "G.md"
    G.write_text("---\ntitle: Game Description\nas-of: AR-02\nupdated: 2026-12-01\n---\n\n# The game as it stands\n\nFour players (AR-01).\n")
    assert build.parse_description(G) == {"as_of": "AR-02", "updated": "2026-12-01", "body": "Four players (AR-01).\n"}, build.parse_description(G)
    assert build.parse_description(Path(d) / "missing.md") is None

# the whole build on a scratch copy of the real log: it builds, and fills the page's data block
import io, json, re, shutil, contextlib
here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    root = Path(d) / "log"
    shutil.copytree(here, root, ignore=shutil.ignore_patterns("__pycache__", "images"))
    (root / "images").mkdir()
    (root / "images" / "unused.png").write_bytes(b"")
    err = io.StringIO()
    with contextlib.redirect_stderr(err), contextlib.redirect_stdout(io.StringIO()):
        build.main(root / "Game Design Changelog.md")
    data = json.loads(re.search(r'id="data">(.*?)</script>', (root / "index.html").read_text(encoding="utf-8"), re.S).group(1).replace("<\\/", "</"))
    assert [v["code"] for v in data["variables"]][:3] == ["RQ", "IV", "M"] and data["description"]["as_of"].startswith("AR-")
    assert data["files"]["variables"] == "Research Variables.md" and data["images"] == ["images/unused.png"]
    assert "images/unused.png: no step shows it" in err.getvalue() and "isn't there" in err.getvalue()  # the real steps' images are missing here
print("variables ok")
