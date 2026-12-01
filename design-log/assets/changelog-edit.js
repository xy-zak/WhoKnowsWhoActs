/* The changelog page's editor: on when the page is served by serve.py (localhost), otherwise it does nothing.
   Builds on window.ChangelogPage (changelog.js). serve.py makes the edits to the markdown (see build.py's edit_step). */
(function () {
  "use strict";
  /* ── editing: on whenever the page is opened through serve.py, which writes the log on this computer and runs build.py.
     A step's fields are typed into in place and save when you leave them; adding a step, a branch or a merge opens a short
     form in the panel. The page reloads when the tree itself changes. Nothing here talks to git. ── */
  var P = window.ChangelogPage;
  if (!P) return;
  var el = P.el, box = P.box, treeSec = P.treeSec, N = P.N, S = P.S, B = P.B, at = P.at, STATUS = P.STATUS, EVID = P.EVID, PAOR = P.PAOR, lastOwn = P.lastOwn;
  var editable = false, form = null, saving = Promise.resolve();
  P.ext.form = function () { return form; };
  P.ext.decorate = function (n, meta) { if (editable && n.kind === "step") { makeEditable(n, meta); imageTools(n); } };
  function button(text, fn, cls) { var b = el("button", cls || "bk", text); b.type = "button"; b.addEventListener("click", fn); return b; }  /* cls: see the control rules in changelog.css */
  function keyed(b, key, tip) { b.dataset.key = key; b.dataset.tip = tip + " · " + (key.length > 1 ? key.charAt(0).toUpperCase() + key.slice(1) : key.toUpperCase()); return b; }  /* the step panel's keys (changelog.js presses them) */
  var stepOpt = function (s) { return [s.id, s.id + " " + s.variable, function () { return P.point(s); }]; };  /* a step in a menu: its point, ID and variable */
  P.keys.push(["Step panel (editor)", "E", "Edit the step's title"], ["Step panel (editor)", "S", "+ Step after it"], ["Step panel (editor)", "B", "+ Branch from it"],
    ["Step panel (editor)", "M", "Merge its branch into its base"], ["Step panel (editor)", "G", "Assign an image to it, or + New image (or drop one on the step)"], ["Step panel (editor)", "Delete", "Delete the step (it asks first)"],
    ["Forms", "Ctrl Enter", "Save the form"], ["Forms", "Esc", "Leave the field, then cancel the form"], ["Saves", "Ctrl Z  Ctrl Shift Z", "Undo or redo the last save"]);
  function rerender() { var n = P.current(); if (n) P.reopen(n); }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) local("/api/status").then(function (st) {
    editable = true;
    document.documentElement.classList.add("local");  /* shows the Open file / Open folder buttons */
    rerender();
    var said = null; try { said = sessionStorage.getItem(TOAST); sessionStorage.removeItem(TOAST); } catch (e) {}
    if (st.error) toast("The log doesn't build, so this page shows its last good build. " + st.error);
    else if (said) toast(said);
  }, function () {});  /* any other server, e.g. GitHub Pages: read-only */
  box.addEventListener("focusin", function () { var n = P.current(); if (n && n !== P.pinned() && !form) P.pin(n); });  /* typing into a previewed step pins it */

  var TOAST = "wkwa-design-log-toast", toastEl = el("div", "toast label"), toastT;
  toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl);
  function toast(text) { toastEl.textContent = text; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 4500); }
  function later(text) { try { sessionStorage.setItem(TOAST, text); } catch (e) {} }  /* shown after the reload */
  /* [ Open file ] / [ Open folder ] (changelog.js puts them wherever a file or folder is shown): serve.py opens it in this computer's own app */
  document.addEventListener("click", function (e) {
    var b = editable && e.target.closest && e.target.closest("[data-open]");
    if (b) local("/api/open", { path: b.dataset.open }).then(function () { toast("Opened " + b.dataset.open); }, function (err) { toast(err.message); });
  });
  /* Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y): inside a text field the browser undoes typing; anywhere else it steps through the saves */
  document.addEventListener("keydown", function (e) {
    if (!editable || form || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k !== "z" && k !== "y") return;
    if (e.target.closest && e.target.closest("input, textarea, [contenteditable]")) return;
    e.preventDefault();
    var redo = k === "y" || e.shiftKey;
    P.blurPanel();
    saving = saving.then(function () { return local(redo ? "/api/redo" : "/api/undo", {}); }).then(function (r) {
      var n = P.current();
      later((redo ? "Redone: " : "Undone: ") + r.label + (redo ? "" : " · Ctrl+Shift+Z redoes it"));
      reloadAt(r.go || (n && n.id));
    }, function (err) { toast(err.message); });
  });
  function reloadAt(go) { history.replaceState(null, "", go ? "#" + go : location.pathname + location.search); location.reload(); }
  function line(s) { return String(s).replace(/\s*\n\s*/g, " ").trim(); }  /* as the log stores it */
  function saveField(n, f, state, reload) {  /* one save at a time */
    state.className = "s-save"; state.textContent = "Saving…";
    saving = saving.then(function () { return edit({ op: "edit", id: n.id, fields: f }); }).then(function (r) {
      if (reload) { later("Saved " + r.label + " · Ctrl+Z undoes it"); return reloadAt(n.id); }
      Object.keys(f).forEach(function (k) { n[k] = line(f[k]); });
      state.textContent = "Saved"; toast("Saved " + r.label + " · Ctrl+Z undoes it");
    }, function (e) { state.className = "s-save err"; state.textContent = e.message; });
  }
  var PROMPT = { variable: "Variable", change: "What changes", plan: "What to change and why", act: "What was changed", observe: "What the evidence showed", reflect: "What it means for the design" };
  function grow(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; }
  function makeEditable(n, meta) {
    var state = el("span", "s-save"), t = box.querySelector(".s-title");
    function text(k, value, cls, multi) {
      var c = el(multi ? "textarea" : "input", "ed-inline " + cls);
      if (!multi) c.type = "text";
      c.value = value || ""; c.setAttribute("aria-label", k.charAt(0).toUpperCase() + k.slice(1)); c.spellcheck = true;
      c.placeholder = PROMPT[k] || "";  /* an empty field still says it can be typed into */
      c.addEventListener("change", function () { var f = {}; f[k] = c.value; saveField(n, f, state, false); });
      if (multi) { c.rows = 1; c.addEventListener("input", function () { grow(c); }); requestAnimationFrame(function () { grow(c); }); }
      else { c.addEventListener("keydown", function (e) { if (e.key === "Enter" && menuFor !== c) { e.preventDefault(); c.blur(); } }); }
      return c;
    }
    function choice(opts, value, label) { return dropdown(opts, value, "ed-inline prop-dd", label); }
    /* the title: variable and change */
    t.innerHTML = ""; t.classList.add("editable");
    var vIn = text("variable", n.variable, "ed-var"), cIn = text("change", n.change, "ed-change");
    suggest(vIn); vIn.size = Math.max(6, n.variable.length + 1); vIn.dataset.key = "e";
    vIn.addEventListener("input", function () { vIn.size = Math.max(6, vIn.value.length + 1); });
    t.appendChild(vIn); t.appendChild(cIn);
    /* status (and what replaced it) and evidence: they change the point, so the page reloads */
    var st = meta.querySelector(".s-st"), later = S.filter(function (s) { return at[s.id] > at[n.id]; }).map(stepOpt);
    var sSel = choice(P.STATES.map(function (x) { return [x, STATUS[x][0], function () { return P.point(n, x); }]; }), n.state, "Status"), bySel = choice([["", "replaced by…"]].concat(later), n.by || "", "Replaced by");
    var stv = st.querySelector(".prop-v"); stv.innerHTML = ""; stv.appendChild(P.point(n)); stv.appendChild(sSel);
    var oldBy = meta.querySelector(".s-by"); if (oldBy) oldBy.remove();
    var by = el("div", "prop s-by"), byv = el("span", "prop-v");
    by.appendChild(el("span", "prop-k label faint", "Replaced by")); byv.appendChild(bySel); by.appendChild(byv); by.hidden = n.state !== "superseded";
    st.parentNode.insertBefore(by, st.nextSibling);
    function saveStatus() {
      if (sSel.value === "superseded" && !bySel.value) { by.hidden = false; bySel.focus(); return; }  /* wait for which step replaced it */
      saveField(n, { status: sSel.value === "superseded" ? "superseded by " + bySel.value : sSel.value }, state, true);
    }
    sSel.addEventListener("change", saveStatus); bySel.addEventListener("change", saveStatus);
    var ev = meta.querySelector(".s-ev"), eSel = choice(evidenceOpts(n.evidence), n.evidence || "desk analysis", "Evidence");
    var evv = ev.querySelector(".prop-v"); evv.textContent = ""; evv.appendChild(eSel);
    eSel.addEventListener("change", function () { saveField(n, { evidence: eSel.value }, state, true); });
    /* Plan, Act, Observe, Reflect */
    var dds = box.querySelectorAll(".paor dd");
    PAOR.forEach(function (p, i) { dds[i].textContent = ""; dds[i].appendChild(text(p[0], n[p[0]], "", true)); });
    /* the foot: what grows from this step on the left, the save state, and taking it out on the far right */
    var b = B[n.branch], foot = el("div", "s-foot"), growRow = el("div", "s-grow");
    if (!b.outs.length) growRow.appendChild(keyed(button("+ Step", function () { addForm(n, "minor"); }, "do add"), "s", "Add a minor step after " + n.id + " on " + n.branch));
    growRow.appendChild(keyed(button("+ Branch", function () { addForm(n, "major"); }, "do add"), "b", "Open a new branch from " + n.id + " with a major step"));
    if (b.base != null && b.state === "open" && !b.outs.length) growRow.appendChild(keyed(button("Merge into " + b.base, function () { mergeForm(b); }, "do"), "m", "Merge " + b.name + " back into " + b.base));
    foot.appendChild(growRow); foot.appendChild(state);
    foot.appendChild(keyed(button("\u2212 Delete step", function () { deleteStep(n); }, "do del"), "delete", "Delete " + n.id + " (it asks first)"));
    box.appendChild(foot);
  }

  /* serve.py's calls (see its docstring) */
  function local(path, body) {
    var o = { headers: { "X-Changelog": "1" } };
    if (body) { o.method = "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "serve.py answered " + r.status + "."); return j; });
    }, function () { throw new Error("Can't reach serve.py. Is it still running?"); });
  }
  function edit(req) { return local("/api/edit", req); }  /* answers { go: the point to show, label: what changed } */

  /* a form takes over the step panel until it is saved or cancelled */
  function showForm(id, title, fill, save, pick, commit) {  /* commit: [label, class] of the button that saves it */
    form = { pick: pick };
    box.innerHTML = "";
    var head = el("div", "s-head"), t = el("span", "s-title"), foot = el("div", "s-foot"), msg = el("p", "ed-msg label faint"), body = el("div");
    head.appendChild(el("span", "s-id", id)); t.appendChild(el("b", null, title)); head.appendChild(t);
    var ok = button(commit[0], function () {
      ok.disabled = true; msg.classList.remove("err"); msg.textContent = "Saving…";
      Promise.resolve().then(save).then(function (r) {  /* saved and rebuilt: reload on the changed point */
        msg.textContent = "Saved. Reloading…"; later("Saved " + r.label + " · Ctrl+Z undoes it"); reloadAt(r.go);
      }, function (e) { ok.disabled = false; msg.classList.add("err"); msg.textContent = e.message; });
    }, commit[1]);
    ok.dataset.tip = "Save · Ctrl Enter";
    var no = button("Cancel", endForm); no.dataset.tip = "Cancel · Esc";
    foot.appendChild(msg); foot.appendChild(no); foot.appendChild(ok);
    box.appendChild(head); fill(body); box.appendChild(body); box.appendChild(foot);
    box.onkeydown = function (e) {  /* Ctrl+Enter saves; Esc leaves the field first, then cancels */
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!ok.disabled) ok.click(); }
      else if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); if (e.target.closest("input, textarea")) e.target.blur(); else endForm(); }
    };
    treeSec.classList.add("has-step", "form");
    P.swapIn();
  }
  function endForm() { form = null; box.onkeydown = null; treeSec.classList.remove("form"); P.reopen(P.pinned()); }
  function fld(parent, label, ctl, cls) { var f = el("label", "ed-f" + (cls ? " " + cls : "")); f.appendChild(el("span", "label faint", label)); f.appendChild(ctl); parent.appendChild(f); return ctl; }
  function inp(v) { var i = el("input"); i.type = "text"; i.value = v || ""; return i; }
  function sel(opts, v) { return dropdown(opts, v, "ed-dd"); }
  function show(ctl, on) { ctl.parentNode.hidden = !on; }
  var statusOpts = P.STATES.map(function (s) { return [s, STATUS[s][0]]; });
  function evidenceOpts(v) { var o = EVID.map(function (x) { return [x[0], x[0]]; }); if (v && !o.some(function (x) { return x[0] === v; })) o.push([v, v]); return o; }
  function paorFields(body, f, n) {
    var dl = el("dl", "paor");
    PAOR.forEach(function (p) {
      var g = el("div"), dd = el("dd"), ta = el("textarea");
      ta.value = n[p[0]] || ""; ta.setAttribute("aria-label", p[1]); f[p[0]] = ta;
      ta.addEventListener("input", function () { grow(ta); }); requestAnimationFrame(function () { grow(ta); });
      g.appendChild(el("dt", "label faint", p[1])); dd.appendChild(ta); g.appendChild(dd); dl.appendChild(g);
    });
    body.appendChild(dl);
  }
  var PENDING = "Pending; test whether ";
  var VARS = S.map(function (s) { return s.variable; }).filter(function (x, i, all) { return all.indexOf(x) === i; });  /* reuse a variable's exact name so its history stays in one row */
  function val(f, k) { return f[k].type === "checkbox" ? f[k].checked : f[k].value; }

  function addForm(start, scale) {  /* a new step after start: minor stays on its branch, major opens a branch */
    var f = {}, info;
    showForm("New", scale === "major" ? "New branch" : "New step", function (body) {
      var row = el("div", "ed-row");
      f.parent = fld(row, "After · or click a point", sel(S.map(stepOpt), start.id));
      f.scale = fld(row, "Scale", sel([["minor", "Minor: stays on its branch"], ["major", "Major: opens a branch"]], scale));
      f.branch = fld(row, "New branch", inp("")); f.branch.placeholder = "e.g. share-prompt";
      info = el("span", "ed-f label faint"); row.appendChild(info);
      f.variable = fld(row, "Variable", inp("")); suggest(f.variable);
      f.change = fld(row, "Change", inp(""), "wide");
      f.evidence = fld(row, "Evidence", sel(evidenceOpts(), "desk analysis"));
      f.status = fld(row, "Status", sel(statusOpts.filter(function (o) { return o[0] !== "superseded"; }), "open"));
      f.sup = el("input"); f.sup.type = "checkbox"; fld(row, "", f.sup, "check");
      function sync() {
        var major = f.scale.value === "major", p = N[at[f.parent.value]], b = B[p.branch];
        show(f.branch, major); info.hidden = major;
        info.textContent = b.outs.length ? p.branch + " is merged: make it major" : "Stays on " + p.branch;
        var old = S.filter(function (s) { return s.variable === f.variable.value.trim() && s.state === "kept"; }).pop();
        f.sup.dataset.id = old ? old.id : ""; f.sup.checked = f.sup.checked && !!old; show(f.sup, !!old);
        if (old) f.sup.parentNode.firstChild.textContent = "This replaces " + old.id + ": mark it superseded";
      }
      [f.parent, f.scale, f.variable].forEach(function (c) { c.addEventListener("input", sync); c.addEventListener("change", sync); });
      f.sync = sync; sync();
      body.appendChild(row); paorFields(body, f, { observe: "Not tested yet.", reflect: PENDING });  /* the Guide: an open step's Reflect is the test to run */
    }, function () {
      var p = N[at[val(f, "parent")]], major = val(f, "scale") === "major";
      if (!major && B[p.branch].outs.length) throw new Error(p.branch + " is merged, so a minor step can't continue it. Make it major.");
      if (!val(f, "plan").trim()) throw new Error("Write the Plan: what to change and why.");
      if (val(f, "status") === "open" && val(f, "reflect").trim() === PENDING.trim()) throw new Error("Finish the Reflect: what test would settle this step?");
      return edit({ op: "add", supersedes: val(f, "sup") ? f.sup.dataset.id : "", step: { parent: p.id, scale: val(f, "scale"), branch: major ? val(f, "branch") : "",
        variable: val(f, "variable"), change: val(f, "change"), evidence: val(f, "evidence"), status: val(f, "status"),
        plan: val(f, "plan"), act: val(f, "act"), observe: val(f, "observe"), reflect: val(f, "reflect") } });
    }, function (n) { if (n.kind === "step") { f.parent.value = n.id; f.sync(); } }, [scale === "major" ? "+ Add branch" : "+ Add step", "do add"]);
  }

  /* ── the page's own controls, so nothing in the editor is the browser's: a dropdown, type-ahead, and a confirmation ──
     One list serves every dropdown and every type-ahead: it opens under its owner, focus stays on the owner, and
     ↑ ↓ Enter Esc work as in a <select>. */
  var menuEl = el("div", "menu"), menuFor = null, menuItems = [], menuAt = -1, menuN = 0;
  menuEl.setAttribute("role", "listbox"); menuEl.setAttribute("popover", "manual"); menuEl.id = "ed-menu"; document.body.appendChild(menuEl);
  var menuAll = [], menuPick = null, menuQ = "";
  function menuOpen(owner, opts, pick) {  /* opts: [[value, text, icon(), class]]; pick(value) once one is chosen */
    if (!opts.length) return menuClose();
    if (menuFor && menuFor !== owner) menuClose();
    if (menuFor !== owner) menuQ = "";
    menuFor = owner; menuAll = opts; menuPick = pick;
    menuEl.className = "menu" + (owner.classList.contains("label") ? " label" : "");
    if (!menuEl.matches(":popover-open")) menuEl.showPopover();
    owner.setAttribute("aria-expanded", "true"); owner.setAttribute("aria-controls", menuEl.id);
    menuRender();
  }
  function searchable() { return menuAll.length > 7 && menuFor.tagName !== "INPUT"; }  /* a long list filters as you type (a type-ahead field filters itself) */
  function menuRender() {
    var owner = menuFor, q = menuQ.toLowerCase(), shown = menuAll.filter(function (o) { return !q || o[1].toLowerCase().indexOf(q) >= 0 || String(o[0]).toLowerCase().indexOf(q) >= 0; });
    menuEl.innerHTML = "";
    if (searchable()) menuEl.appendChild(el("div", "m-q" + (q ? "" : " faint"), q ? menuQ : "Type to search"));
    if (!shown.length) menuEl.appendChild(el("div", "m-none faint", "Nothing matches"));
    menuItems = shown.map(function (o, i) {
      var it = el("div", "mi" + (o[3] ? " " + o[3] : ""));
      if (o[2]) it.appendChild(o[2]());
      it.appendChild(el("span", null, o[1]));
      it.id = "mi-" + (++menuN); it.setAttribute("role", "option"); it.setAttribute("aria-selected", String(o[0] === owner.value));
      it.addEventListener("pointerdown", function (e) { e.preventDefault(); });  /* focus stays on the owner */
      it.addEventListener("pointermove", function () { menuMove(i); });
      it.addEventListener("click", function () { menuClose(); menuPick(o[0]); });
      menuEl.appendChild(it); return it;
    });
    var r = owner.getBoundingClientRect(), below = window.innerHeight - r.bottom - 12;
    menuEl.style.maxHeight = ""; menuEl.style.minWidth = Math.max(r.width, 120) + "px";
    menuEl.style.left = Math.max(8, Math.min(r.left, window.innerWidth - menuEl.offsetWidth - 8)) + "px";
    var up = below < Math.min(menuEl.offsetHeight, 240) && r.top > below;  /* flip above when there's no room under it */
    menuEl.style.maxHeight = Math.max(120, (up ? r.top : window.innerHeight - r.bottom) - 16) + "px";
    menuEl.style.top = (up ? r.top - 4 - menuEl.offsetHeight : r.bottom + 4) + "px";
    menuAt = -1;
    menuMove(Math.max(0, shown.findIndex(function (o) { return o[0] === owner.value; })));
  }
  function menuMove(i) {
    if (menuItems[menuAt]) menuItems[menuAt].classList.remove("act");
    menuAt = i; var it = menuItems[i]; if (!it) return;
    it.classList.add("act"); it.scrollIntoView({ block: "nearest" }); menuFor.setAttribute("aria-activedescendant", it.id);
  }
  function menuClose() {
    if (!menuFor) return;
    if (menuEl.matches(":popover-open")) menuEl.hidePopover();
    menuFor.setAttribute("aria-expanded", "false"); menuFor.removeAttribute("aria-activedescendant");
    menuFor = null; menuItems = []; menuAt = -1;
  }
  function menuKey(e, owner) {  /* the open list's keys; true if the key was its */
    if (menuFor !== owner) return false;
    var k = e.key, n = menuItems.length;
    if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); menuMove((menuAt + (k === "ArrowDown" ? 1 : n - 1)) % n); return true; }
    if (k === "Enter" && menuItems[menuAt]) { e.preventDefault(); menuItems[menuAt].click(); return true; }
    if (k === "Escape") { e.preventDefault(); e.stopPropagation(); menuClose(); return true; }  /* closes the list, not the step */
    if (k === "Tab") menuClose();
    if (searchable() && !e.ctrlKey && !e.metaKey && !e.altKey && (k.length === 1 || k === "Backspace")) {  /* type to filter */
      e.preventDefault(); menuQ = k === "Backspace" ? menuQ.slice(0, -1) : menuQ + k; menuRender(); return true;
    }
    return false;
  }
  document.addEventListener("pointerdown", function (e) { if (menuFor && !menuEl.contains(e.target) && !menuFor.contains(e.target)) menuClose(); });
  window.addEventListener("resize", menuClose);
  window.addEventListener("scroll", function (e) { if (e.target !== menuEl) menuClose(); }, { passive: true, capture: true });

  function dropdown(opts, value, cls, name) {  /* stands in for a <select>: .value, and "input" / "change" events when picked */
    var b = el("button", "dd " + (cls || "")), shown = el("span", "dd-v"), cur = value;
    b.type = "button"; b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false");
    b.appendChild(shown); b.appendChild(el("span", "dd-c", "\u2304"));  /* ⌄, Allo's own */
    function show() {
      var o = opts.filter(function (x) { return x[0] === cur; })[0], text = o ? o[1] : cur;
      shown.textContent = text; if (name) b.setAttribute("aria-label", name + ": " + text);
    }
    function pick(v) { if (v === cur) return; cur = v; show(); b.dispatchEvent(new Event("input")); b.dispatchEvent(new Event("change")); }
    Object.defineProperty(b, "value", { get: function () { return cur; }, set: function (v) { cur = v; show(); } });
    var listed = opts.filter(function (o) { return o[0] !== ""; });  /* a "" option is only the button's label, e.g. + Assign image: never listed */
    b.addEventListener("click", function () { if (menuFor === b) menuClose(); else menuOpen(b, listed, pick); });
    b.addEventListener("keydown", function (e) {
      if (menuKey(e, b)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); menuOpen(b, listed, pick); }
      else if (listed.length > 7 && e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) { menuOpen(b, listed, pick); menuKey(e, b); }  /* typing on a long list opens it, filtered */
    });
    b.addEventListener("blur", menuClose);
    show(); return b;
  }
  function suggest(input, list) {  /* type-ahead from the variables named so far (or list) */
    input.setAttribute("autocomplete", "off");
    function open() {
      var q = input.value.trim().toLowerCase();
      menuOpen(input, (list || VARS).filter(function (v) { return v.toLowerCase().indexOf(q) >= 0 && v !== input.value; }).slice(0, 8).map(function (v) { return [v, v]; }),
        function (v) { input.value = v; input.dispatchEvent(new Event("input")); input.dispatchEvent(new Event("change")); });
    }
    input.addEventListener("input", function (e) { if (e.isTrusted) open(); });
    input.addEventListener("keydown", function (e) { if (!menuKey(e, input) && e.key === "ArrowDown") { e.preventDefault(); open(); } });
    input.addEventListener("blur", menuClose);
  }
  function ask(title, text, yes, cls) { return choose(title, text, yes ? [[yes, cls || "do", true]] : []); }  /* the page's confirmation: resolves true only if yes is chosen; with no yes it just informs */
  function choose(title, text, picks, field, no) {  /* the page's own dialog: picks [[label, class, value]] after Cancel (or no); resolves the value picked, else false. Enter in field picks the first */
    return new Promise(function (done) {
      var d = el("dialog", "ask"), row = el("div", "ask-row"), said = false;
      d.setAttribute("aria-label", title);
      d.appendChild(el("h2", "label", title)); d.appendChild(el("p", null, text));
      if (field) d.appendChild(field);
      no = button(no || (picks.length ? "Cancel" : "Close"), function () { d.close(); });
      row.appendChild(no);
      picks.forEach(function (x) { row.appendChild(button(x[0], function () { said = x[2]; d.close(); }, x[1])); });
      d.appendChild(row);
      d.addEventListener("keydown", function (e) {
        if (e.key === "Escape") e.stopPropagation();  /* Esc closes this, not the step under it */
        if (e.key === "Enter" && field && e.target.matches("input[type=text]") && field.contains(e.target)) { e.preventDefault(); said = picks[0][2]; d.close(); }
      });
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });  /* a click on the veil around it */
      d.addEventListener("close", function () { d.remove(); done(said); });
      document.body.appendChild(d); d.showModal(); ((field && (field.matches("input") ? field : field.querySelector("input[type=text]"))) || no).focus();
    });
  }

  function deleteStep(n) {  /* asks first; refuses, with the reason, while anything still depends on the step */
    var after = S.filter(function (s) { return s.parents.indexOf(n.id) >= 0; }).map(function (s) { return s.id; });
    var replaced = S.filter(function (s) { return s.by === n.id; }).map(function (s) { return s.id; });
    var why = after.length ? after.join(", ") + (after.length > 1 ? " build" : " builds") + " on " + n.id + ". Delete " + (after.length > 1 ? "them" : "it") + " first."
      : replaced.length ? replaced.join(", ") + " " + (replaced.length > 1 ? "say they were" : "says it was") + " superseded by " + n.id + ". Change that status first." : "";
    if (why) return ask("Can't delete " + n.id + " yet", why);
    ask("Delete " + n.id + "?", n.variable + ": " + n.change + ". The step comes out of the log, with its Plan, Act, Observe and Reflect. Ctrl+Z brings it back.", "\u2212 Delete step", "do del").then(function (yes) {
      if (!yes) return;
      P.blurPanel();
      saving = saving.then(function () { return edit({ op: "delete", id: n.id }); }).then(function (r) {
        later("Deleted " + n.id + " · Ctrl+Z undoes it"); reloadAt(r.go);
      }, function (e) { toast(e.message); });
    });
  }

  /* a step's images: × takes one off (its file stays in images/, so Ctrl+Z can put it back), + Assign image picks one already
     in images/, + New image (or a file dropped on the step) copies one in from this computer. The caption is typed in place in the
     enlarged image. serve.py writes the step's ![caption](images/…) lines. */
  var ASSETS = P.data.images || [], USED = {}, NEW = "\u0000new";  /* NEW: the + New image option of the + Assign image menu, never a file */
  var imageIc = function () { return el("span", "n-ic glyph", "\u25A1"); };  /* □, the tree's image */
  S.forEach(function (s) { (s.images || []).forEach(function (im) { USED[im.src] = USED[im.src] || im.caption; }); });
  function fileName(src) { return src.replace(/^.*\//, ""); }
  var MAXPX = 2000;  /* an image's longest side once added: enough for any screen, and keeps git and the page small */
  function shrink(file) {  /* the image as it is sent: a big photo scaled down and saved as WebP (or as it was, if the browser can't); SVG and GIF untouched */
    function send(blob, name) {
      return new Promise(function (ok, no) {
        if (blob.size > 24 * 1024 * 1024) return no(new Error(file.name + " is over 24 MB even made smaller: make it smaller first."));
        var rd = new FileReader();
        rd.onload = function () { ok({ name: name, data: String(rd.result).split(",")[1] || "" }); };
        rd.onerror = function () { no(new Error("Couldn't read " + file.name + ".")); };
        rd.readAsDataURL(blob);
      });
    }
    if (!/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(file.type)) return Promise.reject(new Error(file.name + " isn't an image the page can show (png, jpg, gif, webp, svg)."));
    if (/gif|svg/.test(file.type) || !window.createImageBitmap) return send(file, file.name);
    return createImageBitmap(file).then(function (bm) {
      var k = Math.min(1, MAXPX / Math.max(bm.width, bm.height));
      if (k === 1 && file.size < 1024 * 1024) { bm.close(); return send(file, file.name); }  /* small already */
      var c = document.createElement("canvas"); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
      c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); bm.close();
      return new Promise(function (ok) { c.toBlob(ok, "image/webp", 0.85); }).then(function (b) {
        if (!b || b.type !== "image/webp" || (k === 1 && b.size >= file.size)) return send(file, file.name);  /* no WebP here, or no gain */
        return send(b, file.name.replace(/\.[^.]*$/, "") + ".webp");
      });
    }, function () { return send(file, file.name); });
  }
  function imageEdit(req, done) {
    P.blurPanel();
    saving = saving.then(function () { return edit(req); }).then(function (r) { later(done + " · Ctrl+Z undoes it"); reloadAt(r.go); }, function (e) { toast(e.message); });
  }
  function imageTools(n) {
    var row = box.querySelector(".s-row");
    if (!row) return;
    var side = row.querySelector(".s-side") || row.appendChild(el("div", "s-side")), ims = side.querySelector(".ims");
    if (!ims) { ims = el("div", "ims"); ims.appendChild(el("div", "label faint", "Images")); side.appendChild(ims); }
    ims.querySelectorAll(".thumbs a").forEach(function (a) {
      var w = el("span", "th-w"), src = a.dataset.src;
      a.parentNode.insertBefore(w, a); w.appendChild(a);
      var x = button("×", function () { imageEdit({ op: "image-unassign", step: n.id, src: src }, "Took " + fileName(src) + " off " + n.id); }, "inl n-x");
      x.dataset.tip = "Take it off " + n.id + " (the file stays)"; x.setAttribute("aria-label", "Take " + fileName(src) + " off " + n.id); w.appendChild(x);
    });
    var on = (n.images || []).map(function (im) { return im.src; }), tools = ims.appendChild(el("div", "n-tools"));
    var free = ASSETS.filter(function (src) { return on.indexOf(src) < 0; })
      .sort(function (a, b) { return (USED[a] != null) - (USED[b] != null) || a.localeCompare(b); })  /* ones no step shows yet first */
      .map(function (src) { return [src, fileName(src) + (USED[src] != null ? "" : " · not used"), function () { var i = el("img", "mi-img"); i.src = src; i.alt = ""; return i; }]; });
    var pick = el("input"); pick.type = "file"; pick.accept = "image/png,image/jpeg,image/gif,image/webp,image/svg+xml"; pick.hidden = true;
    pick.addEventListener("change", function () { if (pick.files[0]) addImage(n, pick.files[0]); pick.value = ""; });
    var dd = keyed(dropdown([["", "+ Assign image"], [NEW, "+ New image", imageIc, "add"]].concat(free), "", "do add", "Assign an image to " + n.id), "g", "Assign an image to " + n.id);
    dd.addEventListener("change", function () {
      var v = dd.value; dd.value = "";
      if (v === NEW) pick.click();  /* this computer's file picker (or drop a file on the step) */
      else if (v) imageEdit({ op: "image-assign", step: n.id, src: v, caption: USED[v] || "" }, "Added " + fileName(v) + " to " + n.id);
    });
    tools.appendChild(pick); tools.appendChild(dd);
  }
  function addImage(n, file) {  /* the file picked or dropped: a preview and its caption, then serve.py copies it into images/, named by its caption */
    if (!/^image\//.test(file.type)) return toast(file.name + " isn't an image.");
    var url = URL.createObjectURL(file), f = el("div", "im-add"), img = el("img"), cap = el("input", "ask-in");
    img.src = url; img.alt = ""; cap.type = "text"; cap.placeholder = "Caption, e.g. Meeting other players"; cap.setAttribute("aria-label", "Caption");
    f.appendChild(img); f.appendChild(cap);
    choose("Add an image to " + n.id, file.name + " is copied into design-log/images/ (a big photo made smaller) and shown on the step.", [["+ Add image", "do add", true]], f).then(function (yes) {
      URL.revokeObjectURL(url);
      if (!yes) return;
      shrink(file).then(function (sent) { imageEdit({ op: "image-add", step: n.id, caption: cap.value, file: sent }, "Added an image to " + n.id); }, function (e) { toast(e.message); });
    });
  }
  /* an image file dropped anywhere on an open step */
  function files(e) { return editable && !form && P.current() && P.current().kind === "step" && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") >= 0; }
  box.addEventListener("dragover", function (e) { if (files(e)) { e.preventDefault(); box.classList.add("drop"); } });
  box.addEventListener("dragleave", function (e) { if (!box.contains(e.relatedTarget)) box.classList.remove("drop"); });
  box.addEventListener("drop", function (e) {
    box.classList.remove("drop");
    if (!files(e)) return;
    e.preventDefault();
    if (e.dataTransfer.files[0]) addImage(P.current(), e.dataTransfer.files[0]);
  });
  /* the enlarged image: its caption typed in place, saved when you leave it (or on Enter), like a step's fields */
  var capEd = null;
  P.ext.image = function (im) {
    capEd = null;
    if (!editable || !im.step) return;
    var f = el("input", "ed-inline lb-keep"); f.type = "text"; f.value = im.caption; f.placeholder = "Caption"; f.setAttribute("aria-label", "Caption");
    P.lbCap.textContent = ""; P.lbCap.appendChild(f);
    var sent = im.caption, ed = capEd = { save: save };  /* sent: the caption last saved, so leaving and closing save it once */
    function save() {
      if (f.value === sent) return;
      var v = sent = f.value;
      saving = saving.then(function () { return edit({ op: "image-caption", step: im.step, src: im.src, caption: v }); }).then(function (r) {
        im.caption = v.replace(/[\[\]]/g, ""); toast("Saved " + r.label + " · Ctrl+Z undoes it");
        var n = P.current(); if (n && n.id === im.step) P.reopen(n);  /* the thumbnail's tooltip */
      }, function (e) { toast(e.message); });
    }
    f.addEventListener("change", save);
    f.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); f.blur(); } });
  };

  P.ext.leave = function () { if (capEd) { capEd.save(); capEd = null; } return true; };  /* a caption saves as you leave it, closing included */

  function mergeForm(b) {  /* merging says the branch's design is confirmed: its open steps are marked kept on the way */
    var what, still = S.filter(function (s) { return s.branch === b.name && s.state === "open"; }).map(function (s) { return s.id; });
    showForm("Merge", b.name + " into " + b.base, function (body) {
      body.appendChild(el("p", "ed-note", b.name + " (" + N[b.rows[0]].id + "–" + N[lastOwn(b)].id + ") rejoins " + b.base + ", the branch it came from, and takes no more steps after this." +
        (still.length ? " Its open steps (" + still.join(", ") + ") will be marked kept; set any that didn't work out to discarded first." : "")));
      var row = el("div", "ed-row"); what = fld(row, "What it brings back", inp(""), "wide"); body.appendChild(row);
    }, function () {
      return edit({ op: "merge", branch: b.name, what: what.value });
    }, null, ["Merge into " + b.base, "do"]);
  }
})();
