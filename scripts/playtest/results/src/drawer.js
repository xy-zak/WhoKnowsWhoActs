/* The drawer: one setup, round by round (opened from a dot or a row of the raw table). */
import { roundsChart } from "./charts/rounds.js";
import { D, VERS } from "./data.js";
import { $, swatch } from "./dom.js";
import { esc, f1 } from "./stats.js";
import { ARCH, COND, INK, ODD_KIND, POL, POW, POWERS, SHARE_KIND } from "./traits.js";

/** Who played a bot setup: the policy, or the mixed table and its odd seat. */
const botName = (r) =>
  r.kind
    ? `${ODD_KIND[r.kind].label}: ${POW[r.p].label}`
    : r.share
      ? SHARE_KIND[r.share].label
      : r.sel
        ? `Selfish: ${r.sel.map((p) => POW[p].label).join(" + ")}`
        : Number.isFinite(r.w)
          ? `${r.team ? "Team" : "Pro-social"}, w = ${r.w}`
          : POL[r.pol].label;

/** A setup in a tooltip: who played it, where, and how it ended. */
export function setupTip(r) {
  const who = r.src === "bot" ? `${botName(r)} · run ${r.run}` : r.game;
  return `<b>${esc(who)}</b><br><span class="faint">${esc(VERS[r.v].label)} · setup ${r.st} · board ${r.b}${r.cond ? ` · ${esc(COND[r.cond].label)}` : ""}</span><br>Final health <b>${f1(r.h)} %</b>${r.col ? " · collapsed" : ""}<br><span class="faint">click for round by round</span>`;
}

export function openSetup(r) {
  const drawer = $("drawer");
  const isBot = r.src === "bot";
  const g = isBot ? null : D.games[r.g];
  const title = isBot ? `${botName(r)} · run ${r.run}` : g.id;
  const sub = `${VERS[r.v].label} · ${r.st === 0 ? "practice" : `setup ${r.st}`} · board ${r.b}${isBot ? "" : ` · ${COND[r.cond]?.label} · ${ARCH[r.arch]?.label ?? r.arch}`}`;
  drawer.innerHTML = `<div style="display:flex;align-items:baseline;gap:1rem"><h3>${esc(title)}</h3><span class="spacer"></span><button class="quiet" id="dclose" type="button">Close</button></div>
    <p class="muted">${esc(sub)}</p>
    <p>Health ${f1(r.h0)} % → <b>${f1(r.h)} %</b>${r.col ? ' <span class="fail">collapsed</span>' : ""} · dead cells ${r.dead} · points ${POWERS.map((p, i) => `${swatch(p.color)} ${r.pts[i]}`).join(" ")}</p>
    <section id="dline"></section>
    <section><div class="label">Round by round</div><div class="tablewrap" style="max-height:none"><table class="grid"><thead><tr><th class="n">Round</th><th></th><th class="n">Health</th>${POWERS.map((p) => `<th>${p.label}</th>`).join("")}<th class="n">Untended</th><th class="n">Lost</th></tr></thead><tbody>
    ${r.hr.map((hh, i) => `<tr><td class="n">${i + 1}</td><td>${r.wx[i] ? "☁" : ""}</td><td class="n">${f1(hh)}</td>${POWERS.map((_, k) => `<td>${esc(D.uses[r.uses[i][k]] ?? "pass")} <span class="faint">+${r.pr[i][k]}</span></td>`).join("")}<td class="n">${r.dry[i]}</td><td class="n">${r.lost[i]}</td></tr>`).join("")}
    </tbody></table></div></section>
    ${g?.judge ? `<section><div class="label">The judge</div><p>${esc(g.judge.summary)}</p><p class="muted"><b>Information flow:</b> ${esc(g.judge.flow)}</p>${g.judge.seats.map((s) => `<p class="small">${esc(s.role)}: shared ${esc(s.shared)}, directed ${esc(s.directed)}, followed ${esc(s.followed)}</p>`).join("")}</section>` : ""}`;
  drawer.classList.add("open");
  $("dclose").onclick = () => drawer.classList.remove("open");
  roundsChart($("dline"), {
    series: [{ key: "h", label: "Health", color: INK, pts: [r.h0, ...r.hr] }],
    line: VERS[r.v].line,
    height: 180,
    dots: false,
  });
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("drawer").classList.remove("open");
});
