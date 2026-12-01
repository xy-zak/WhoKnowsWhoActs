"""Check build.py's note edits (what serve.py does for the page's editor) on test_fixture.md, then parse the result back.
Run: python3 test_edit.py"""
from pathlib import Path
import build

note = Path(__file__).with_name("test_fixture.md").read_text(encoding="utf-8")


def fails(fn, *args, match=""):
    try:
        fn(*args)
    except ValueError as e:
        return match in str(e)
    return False


# edit: only the named fields change, and the copy-me template (an AR-01 inside a comment) is left alone
md = build.edit_step(note, "AR-01", {"observe": "Seen\nin review.", "status": "kept", "evidence": "feedback"})
assert "- **Observe:** Seen in review." in md
assert "> branch: main · scale: minor · parents: AR-00 · date: 2026-11-29 · evidence: desk analysis · status: open" in md, "template untouched"
assert len(md.split("\n")) == len(note.split("\n"))
assert fails(build.edit_step, note, "AR-99", {"plan": "x"}, match="not in the log")
assert fails(build.edit_step, note, "AR-01", {"variable": "A · B"}, match="can't contain")
assert fails(build.edit_step, note, "AR-01", {"branch": "x"}, match="editable fields")

# add: a minor step takes its parent's branch, a major step needs a new, well-formed branch name
base = dict(variable="Pit tempo", change="The piece speeds up", evidence="prototype", status="open", plan="p", act="a",
            observe="Not tested yet.", reflect="Pending.", date="2026-12-01")
md, sid, branch = build.add_step(md, {**base, "parent": "AR-03", "scale": "minor"})
assert (sid, branch) == ("AR-04", "side")
md = build.edit_step(md, "AR-03", {"status": "superseded by AR-04"})
md, sid, _ = build.add_step(md, {**base, "variable": "Throw feel", "parent": "AR-01", "scale": "major", "branch": "verb-feel"})
assert sid == "AR-05"
assert fails(build.add_step, md, {**base, "parent": "AR-05", "scale": "major", "branch": "verb-feel"}, match="already exists")
assert fails(build.add_step, md, {**base, "parent": "AR-05", "scale": "major", "branch": "Verb Feel"}, match="lowercase")
assert fails(build.add_step, md, {**base, "parent": "AR-77", "scale": "minor"}, match="not in the log")
assert fails(build.add_step, md, {**base, "variable": "", "parent": "AR-05", "scale": "minor"}, match="Name the variable")

# merge: once per branch (side is settled once AR-04 is kept)
md = build.add_merge(build.edit_step(md, "AR-04", {"status": "kept"}), "side", "The pit joins main", "2026-12-02")
assert fails(build.add_merge, md, "side", match="already merged")

# delete: not while another step builds on it or names it as its replacement
assert fails(build.delete_step, md, "AR-03", match="AR-04 builds on AR-03")
assert fails(build.delete_step, md, "AR-04", match="AR-03 says it was superseded by AR-04")
assert fails(build.delete_step, md, "AR-42", match="not in the log")
gone = build.delete_step(md, "AR-05")
assert "### AR-05" not in gone and "\n\n\n" not in gone and gone.count("### AR-04 · ") == 1
assert [s["id"] for s in build.only_steps(build.parse_steps(gone))] == ["AR-00", "AR-01", "AR-02", "AR-03", "AR-04"]
last = build.delete_step(note, "AR-03")  # the last block in the note
assert last.endswith("- **Reflect:** r2\n") and "AR-03" not in last.split("-->")[-1], last[-80:]

# build.py reads it all back
entries = build.parse_steps(md)
nodes, _ = build.build_graph(entries)
assert [n["id"] for n in nodes[-3:]] == ["AR-04", "AR-05", "merge-side"], [n["id"] for n in nodes]
assert next(e for e in entries if e.get("id") == "AR-03")["by"] == "AR-04"
print("edit ok")
