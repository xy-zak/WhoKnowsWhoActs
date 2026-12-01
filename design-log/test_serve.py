"""Check serve.py's calls on a scratch copy of the design log folder, with test_fixture.md as its log. Run: python3 test_serve.py"""
import json, shutil, tempfile, threading, urllib.error, urllib.request
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import serve

here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    root = Path(d) / "design-log"
    shutil.copytree(here, root, ignore=shutil.ignore_patterns("__pycache__", "images"))
    note = root / "Game Design Changelog.md"
    shutil.copy(here / "test_fixture.md", note)
    assert serve.rebuild(note) is None  # as serve.py does at start
    page = root / "index.html"
    handler = partial(type("H", (serve.Handler,), {"note": note}), directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_address[1]
    url = f"http://127.0.0.1:{port}"
    text = lambda p: p.read_text(encoding="utf-8")

    def call(path, body=None, **headers):
        headers = {"X-Changelog": "1", **headers}
        req = urllib.request.Request(url + path, data=None if body is None else json.dumps(body).encode(), headers={k: v for k, v in headers.items() if v})
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def load_page():
        with urllib.request.urlopen(url + "/") as r:
            assert r.status == 200

    assert call("/api/status", **{"X-Changelog": None})[0] == 403  # no custom header: refused
    assert call("/api/status") == (200, {"error": None})
    assert serve.running(port)
    step = {"parent": "AR-03", "scale": "minor", "variable": "Pit tempo", "change": "The piece speeds up", "evidence": "desk analysis",
            "status": "open", "plan": "p", "act": "a", "observe": "Not tested yet.", "reflect": "Pending.", "date": "2026-12-01"}
    add = {"op": "add", "step": step}
    assert call("/api/edit", add, Origin="https://evil.example")[0] == 403  # another site
    before = text(note)
    assert call("/api/edit", add) == (200, {"go": "AR-04", "label": "add AR-04"})
    assert "### AR-04 · Pit tempo" in text(note) and '"id": "AR-04"' in text(page)
    code, r = call("/api/edit", {"op": "edit", "id": "AR-04", "fields": {"plan": "faster\nstill", "status": "kept"}})
    assert code == 200 and r["label"] == "AR-04 plan, status → kept" and "- **Plan:** faster still" in text(note), r
    # undo puts the note back as it was before each edit; redo brings it back; both rebuild the page
    assert call("/api/undo", {})[0] == 200 and "- **Plan:** p" in text(note)
    assert call("/api/undo", {})[0] == 200 and text(note) == before and '"id": "AR-04"' not in text(page)
    assert call("/api/undo", {})[0] == 409  # nothing older
    code, r = call("/api/redo", {})
    assert code == 200 and r["go"] == "AR-04" and '"id": "AR-04"' in text(page), r
    # merge marks the branch's open steps kept
    code, r = call("/api/edit", {"op": "merge", "branch": "side", "what": "The pit joins main"})
    assert code == 200 and r["go"] == "merge-side" and "### Merge · side · The pit joins main" in text(note) and '"id": "merge-side"' in text(page), r
    assert "parents: AR-03 · date: 2026-12-01 · evidence: desk analysis · status: kept" in text(note)
    # delete: refused while a step builds on it; allowed for a tip, and undone like any edit
    assert "builds on AR-02" in call("/api/edit", {"op": "delete", "id": "AR-02"})[1]["error"]
    assert call("/api/edit", {"op": "delete", "id": "AR-04"}) == (200, {"go": "AR-03", "label": "delete AR-04"})
    assert "### AR-04" not in text(note) and '"id": "AR-04"' not in text(page)
    assert call("/api/undo", {})[0] == 200 and "### AR-04" in text(note)
    # an edit build.py rejects is put back; a malformed one is refused
    before = text(note)
    code, err = call("/api/edit", {"op": "edit", "id": "AR-01", "fields": {"status": "maybe"}})
    assert code == 400 and "status must be" in err["error"], err
    assert text(note) == before
    for bad in ({"op": "edit", "id": "AR-01"}, {"op": "edit", "id": "AR-01", "fields": {"plan": 5}}, {"op": "x"}, [1]):
        assert call("/api/edit", bad)[0] == 400, bad
    import base64
    png = base64.b64encode(b"\x89PNG\r\n\x1a\n fake").decode()
    # a step's image: uploaded into images/, named by its caption (never over another file), captioned, taken off and put back; undo follows
    imgs = root / "images"
    code, r = call("/api/edit", {"op": "image-add", "step": "AR-02", "caption": "The Main Hall!", "file": {"name": "x.PNG", "data": png}})
    shot = imgs / "the-main-hall.png"
    assert (code, r) == (200, {"go": "AR-02", "label": "add image the-main-hall.png to AR-02"}), r
    assert shot.read_bytes().startswith(b"\x89PNG") and "![The Main Hall!](images/the-main-hall.png)" in text(note)
    assert '"src": "images/the-main-hall.png"' in text(page)
    code, r = call("/api/edit", {"op": "image-add", "step": "AR-03", "caption": "", "file": {"name": "Main Hall.png", "data": png}})
    assert code == 200 and "add image main-hall.png" in r["label"], r
    code, r = call("/api/edit", {"op": "image-add", "step": "AR-02", "caption": "The main hall", "file": {"name": "z.png", "data": png}})
    assert code == 200 and (imgs / "the-main-hall-2.png").exists(), r
    for bad in ({"name": "x.exe", "data": png}, {"name": "x.png", "data": "not base64!"}, {"name": "x.png", "data": ""}):
        assert call("/api/edit", {"op": "image-add", "step": "AR-02", "caption": "c", "file": bad})[0] == 400, bad
    assert call("/api/edit", {"op": "image-add", "step": "AR-99", "caption": "c", "file": {"name": "x.png", "data": png}})[0] == 400
    assert sorted(p.name for p in imgs.glob("*hall*.png")) == ["main-hall.png", "the-main-hall-2.png", "the-main-hall.png"]  # nothing left by the refused ones
    code, r = call("/api/edit", {"op": "image-caption", "step": "AR-02", "src": "images/the-main-hall.png", "caption": "Hall [new]"})
    assert code == 200 and "![Hall new](images/the-main-hall.png)" in text(note), r
    assert call("/api/edit", {"op": "image-unassign", "step": "AR-02", "src": "images/the-main-hall.png"})[0] == 200
    assert "the-main-hall.png)" not in text(note) and shot.exists()  # the file stays, so undo can bring it back
    assert "not on AR-02" in call("/api/edit", {"op": "image-unassign", "step": "AR-02", "src": "images/the-main-hall.png"})[1]["error"]
    assert call("/api/edit", {"op": "image-assign", "step": "AR-01", "src": "../serve.py", "caption": "x"})[0] == 400
    assert call("/api/undo", {})[0] == 200 and "![Hall new](images/the-main-hall.png)" in text(note)
    for _ in range(4):
        assert call("/api/undo", {})[0] == 200
    assert "main-hall" not in text(note)
    # open on this computer: files and folders of the log's folder only, never a script or anything outside it
    opened, serve.open_here = [], lambda p: opened.append(p)
    assert call("/api/open", {"path": "images/"}) == (200, {}) and call("/api/open", {"path": "Game Design Changelog.md"}) == (200, {})
    assert [x.name for x in opened] == ["images", "Game Design Changelog.md"]
    for bad in ("../", "serve.py", "images/missing.png", "Edit Design Log (Linux).sh", ".git", "/etc/passwd"):
        assert call("/api/open", {"path": bad})[0] == 400, bad
    assert call("/api/open", {"path": "images/"}, **{"X-Changelog": None})[0] == 403
    # no note calls any more
    assert call("/api/edit", {"op": "assign", "note": "Guide.md", "step": "AR-01"})[0] == 400
    assert call("/api/note?path=Guide.md")[0] == 404
    # the markdown edited directly (by hand or an AI): loading the page rebuilds it, and undo won't overwrite that edit
    note.write_text(text(note).replace("- **Plan:** p1", "- **Plan:** typed in the note"), encoding="utf-8")
    load_page()
    assert "typed in the note" in text(page)
    assert call("/api/undo", {})[0] == 409
    note.write_text(text(note).replace("status: kept", "status: maybe", 1), encoding="utf-8")  # a broken note
    load_page()
    assert "status must be" in call("/api/status")[1]["error"]
    server.shutdown()
print("serve ok")
