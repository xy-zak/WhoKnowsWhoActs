#!/usr/bin/env python3
"""Open the design log page with its editor on.

    python3 serve.py [port]        (or double-click one of the "Edit Design Log" launchers in this folder)

Serves this folder at http://127.0.0.1:<port>/ (this machine only) and opens the page. Loading the page rebuilds it first,
so edits made straight in the markdown (by hand or by an AI) always show. The page's editor:
  GET  /api/status       is serve.py there, and does the log build? ({"error": reason or null})
  POST /api/edit         one edit (edit, add, merge or delete), e.g. {"op": "edit", "id": "AR-05", "fields": {"plan": "…"}};
                         see apply(). A step's image: {"op": "image-assign", "step", "src": "images/x.png", "caption"},
                         "image-unassign" (step, src), "image-caption" (step, src, caption), or "image-add" (step, caption,
                         "file": {"name", "data": base64}), which first copies the file into images/ (see upload()).
                         It is made to the log as it is on disk, which is written, rebuilt and, if build.py rejects it,
                         put back. Answers {"go": the point to show, "label": what changed}.
  POST /api/open         {"path": "Guide.md" or "images/"}: opens a file or folder of this folder in this computer's own app.
  POST /api/undo, /redo  step back and forth through the edits made while serve.py runs.
If serve.py is already running, starting it again just opens the page. Nothing here touches git.
"""
import base64, hashlib, json, os, re, subprocess, sys, threading, urllib.parse, urllib.request, webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import build

HERE = Path(__file__).resolve().parent
MAX_BYTES = 32 * 1024 * 1024  # an image upload, as base64
LOCK = threading.Lock()  # one write + build at a time
HISTORY = {"undo": [], "redo": []}  # {"files": {file: (text before, digest after)}, "label", "go"}, newest last; lives as long as serve.py runs
OPENS = {".md", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"}  # what /api/open opens besides folders: never a script or launcher
PAGES = {"/", "/index.html"}  # the page, which a load rebuilds first


def digest(text):
    """None for a file that isn't there (a note made, then undone)."""
    return None if text is None else hashlib.sha256(text.encode("utf-8")).hexdigest()


def rebuild(note):
    """Run build.py in its own process (as on the command line); None if it built, else the reason it gave."""
    built = subprocess.run([sys.executable, str(HERE / "build.py"), str(note)], capture_output=True, encoding="utf-8",
                           cwd=note.parent, env={**os.environ, "PYTHONUTF8": "1"})  # UTF-8 output on Windows too
    return None if built.returncode == 0 else (built.stderr.strip().splitlines() or ["build.py failed."])[-1]


def apply(md, req):
    """The page's edits, as build.py's note edits. Returns (new note, point to show, label for the undo history)."""
    op = req.get("op")
    if op == "edit":  # {"id", "fields": {field: value}}
        sid, f = req["id"], req["fields"]
        label = f"{sid} " + ", ".join(f"{k} → {v}" if k in ("status", "evidence") else k for k, v in f.items())
        return build.edit_step(md, sid, f), sid, label
    if op == "add":  # {"step": {parent, scale, branch, variable, …}, "supersedes": an id or ""}
        new, sid, branch = build.add_step(md, req["step"])
        if req.get("supersedes"):
            new = build.edit_step(new, req["supersedes"], {"status": f"superseded by {sid}"})
        return new, sid, f"add {sid}" + (f" (opens {branch})" if req["step"]["scale"] == "major" else "")
    if op == "merge":  # {"branch", "what"}: merging confirms the branch, so its open steps are marked kept
        branch = req["branch"]
        for s in build.only_steps(build.parse_steps(md)):
            if s["branch"] == branch and s["state"] == "open":
                md = build.edit_step(md, s["id"], {"status": "kept"})
        return build.add_merge(md, branch, req.get("what", "")), f"merge-{branch}", f"merge {branch}"
    if op in ("image-assign", "image-unassign", "image-caption"):  # {"step", "src", "caption"}
        sid, src = req["step"], req["src"]
        if op != "image-unassign" and not isinstance(req.get("caption", ""), str):
            raise ValueError("The caption was malformed.")
        verb = {"image-assign": "add image {} to", "image-unassign": "take image {} off", "image-caption": "caption image {} on"}[op]
        return build.step_image(md, sid, src, None if op == "image-unassign" else req.get("caption", "")), sid, f"{verb.format(src[7:])} {sid}"
    if op == "delete":  # {"id"}: afterwards the page shows the step it came after
        sid = req["id"]
        parent = next((s["parents"][:1] for s in build.only_steps(build.parse_steps(md)) if s["id"] == sid), [])
        return build.delete_step(md, sid), (parent or [""])[0], f"delete {sid}"
    raise ValueError("Unknown edit.")


def upload(folder, f, name):
    """f, {"name": "hall.JPG", "data": base64}: the image written to folder as <name, as a slug>.<ext>, never over another
    file (main-hall.jpg, main-hall-2.jpg…). Named by what it shows, not by a step, so it stays right when it moves. Returns its path."""
    ext = Path(str(f["name"])).suffix.lower()
    if ext not in build.IMAGES:
        raise ValueError(f"An image is {', '.join(sorted(build.IMAGES))}, not {ext or 'a file without one'}.")
    try:
        data = base64.b64decode(f["data"], validate=True)
    except (ValueError, TypeError):
        raise ValueError("The image didn't arrive whole.")
    if not data:
        raise ValueError("The image is empty.")
    stem = re.sub(r"[^a-z0-9]+", "-", str(name).lower()).strip("-")[:40].strip("-") or "image"
    path, n = folder / f"{stem}{ext}", 1
    while path.exists():
        n += 1
        path = folder / f"{stem}-{n}{ext}"
    folder.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def repo_path(root, rel):
    """A file or folder the page names, for /api/open: in the log's folder but not a hidden one, and no program."""
    p = (root / str(rel)).resolve()
    try:
        parts = p.relative_to(root.resolve()).parts
    except ValueError:
        parts = (".",)
    if any(x.startswith(".") for x in parts) or not p.exists() or not (p.is_dir() or p.suffix.lower() in OPENS):
        raise ValueError(f"{rel} is not a file or folder the page can open.")
    return p


def open_here(p):
    """Open p in this computer's own app for it: a folder in the file manager, a note in the markdown editor."""
    if os.name == "nt":
        os.startfile(p)  # noqa: only on Windows
    else:
        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(p)], stdin=subprocess.DEVNULL,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


def put(path, text):
    if text is None:
        path.unlink(missing_ok=True)
    else:
        build.save(path, text)


class Handler(SimpleHTTPRequestHandler):
    note = build.NOTE.resolve()  # the one file the editor may write
    broken = None  # why the note last failed to build on a page load, if it did
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,  # Windows' registry can map these wrongly
                      ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2"}

    def read(self, path=None):
        """The file's text (the changelog unless told), or None if it isn't there."""
        path = path or self.note
        return path.read_text(encoding="utf-8") if path.exists() else None

    def write(self, changes):
        """Write each file of changes ({file: text, or None to remove it}) and rebuild; if build.py rejects that, put back
        what was there. Returns build.py's reason, or None."""
        old = {path: self.read(path) for path in changes}
        for path, text in changes.items():
            put(path, text)
        why = rebuild(self.note)
        if why:
            for path, text in old.items():
                put(path, text)
        return why

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # a reload always shows the rebuilt page
        super().end_headers()

    def log_message(self, *args):
        pass  # quiet: edits print their own line

    def allowed(self):
        """Only this page may use the API: a local Host (no DNS rebinding), no foreign Origin, and a custom header,
        which another site's form or script can't send without a CORS preflight this server never grants."""
        port = self.server.server_address[1]
        hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        origin = self.headers.get("Origin")
        return (self.headers.get("Host") in hosts and self.headers.get("X-Changelog") == "1"
                and (origin is None or origin in {"http://" + h for h in hosts}))

    def reply(self, code, body):
        data = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/status":
            if not self.allowed():
                return self.reply(403, {"error": "Not allowed."})
            return self.reply(200, {"error": Handler.broken})
        if path.startswith("/api/"):
            return self.reply(404, {"error": "No such call."})
        if path in PAGES:
            with LOCK:  # the markdown may have changed since the last build: show what is on disk now
                Handler.broken = rebuild(self.note)
            if Handler.broken:
                print("not rebuilt:", Handler.broken)
        super().do_GET()

    def do_POST(self):
        if self.path not in ("/api/edit", "/api/undo", "/api/redo", "/api/open"):
            return self.reply(404, {"error": "No such call."})
        if not self.allowed():
            return self.reply(403, {"error": "Not allowed."})
        if self.path in ("/api/undo", "/api/redo"):
            return self.travel(*(("undo", "redo") if self.path == "/api/undo" else ("redo", "undo")))
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BYTES:
                raise ValueError
            req = json.loads(self.rfile.read(size))
            if not isinstance(req, dict):
                raise ValueError
        except ValueError:
            return self.reply(400, {"error": "The edit request was malformed."})
        if self.path == "/api/open":
            try:
                open_here(repo_path(self.note.parent, req.get("path", "")))
            except ValueError as e:
                return self.reply(400, {"error": str(e)})
            except OSError as e:
                return self.reply(500, {"error": f"This computer couldn't open it: {e}"})
            return self.reply(200, {})
        root = self.note.parent
        with LOCK:
            made = None
            try:
                path = self.note
                if req.get("op") == "image-add":
                    if str(req.get("step")) not in build.step_ids(self.read()):
                        raise ValueError(f"{req.get('step')} is not in the log.")
                    made = upload(root / build.STEP_IMAGES, req["file"], req.get("caption") or Path(str(req["file"]["name"])).stem)
                    req = {**req, "op": "image-assign", "src": f"{build.STEP_IMAGES}/{made.name}"}
                text, go, label = apply(self.read(), req)
                changes = {path: text}
                old = {p: self.read(p) for p in changes}
                why = self.write(changes)
            except ValueError as e:
                why = str(e) or "The edit request was malformed."
            except (KeyError, TypeError, AttributeError):
                why = "The edit request was malformed."
            except SystemExit as e:  # parse_steps on a note that doesn't parse
                why = f"Not saved: {e}"
            else:
                why = why and "Not saved: " + why
            if why:
                if made:
                    made.unlink(missing_ok=True)  # the upload the edit or the build refused
                return self.reply(400, {"error": why})
            Handler.broken = None
            HISTORY["undo"].append({"files": {p: (old[p], digest(self.read(p))) for p in changes}, "label": label, "go": go})
            del HISTORY["undo"][:-100]
            HISTORY["redo"].clear()
        print("saved:", label)
        return self.reply(200, {"go": go, "label": label})

    def travel(self, frm, to):
        """Undo (or redo) the newest edit: put its files back as they were before it, if nothing else has changed them since."""
        with LOCK:
            if not HISTORY[frm]:
                return self.reply(409, {"error": f"Nothing to {frm}."})
            entry = HISTORY[frm][-1]
            now = {p: self.read(p) for p in entry["files"]}
            moved = [p.name for p, (_, after) in entry["files"].items() if digest(now[p]) != after]
            if moved:
                HISTORY["undo"].clear(); HISTORY["redo"].clear()
                return self.reply(409, {"error": f"{moved[0]} was changed outside the page, so earlier edits can't be undone from here."})
            why = self.write({p: before for p, (before, _) in entry["files"].items()})
            if why:
                return self.reply(400, {"error": f"Can't {frm}: {why}"})
            HISTORY[frm].pop()
            HISTORY[to].append({**entry, "files": {p: (now[p], digest(self.read(p))) for p in entry["files"]}})
        print(f"{frm}:", entry["label"])
        return self.reply(200, {"label": entry["label"], "go": entry["go"]})


def running(port):
    """Is serve.py already answering on this port?"""
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{port}/api/status", headers={"X-Changelog": "1"})
        with urllib.request.urlopen(req, timeout=2) as r:
            return r.status == 200
    except OSError:
        return False


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8124
    note = Handler.note
    url = f"http://127.0.0.1:{port}/"
    if running(port):
        print(f"The design log editor is already running: {url}")
        return webbrowser.open(url)
    ThreadingHTTPServer.allow_reuse_address = os.name != "nt"  # on Windows it would share a port another program holds
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(HERE)))
    except OSError:
        sys.exit(f"Port {port} is taken by another program. Try another: python3 serve.py {port + 1}")
    why = rebuild(note)  # start from a page that matches the note
    if why:
        print("The log doesn't build yet (the page shows the last build that did):", why)
    print(f"Design log editor: {url}\nPress Ctrl+C (or close this window) to stop.")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
