/* Traits: what each bot policy and LLM player type does on the board, and what it stands for. */
import { D } from "../data.js";
import { h, swatch } from "../dom.js";
import { sections } from "../section.js";
import { esc } from "../stats.js";
import {
  ARCHS,
  BOT_INTRO,
  CONDS,
  GRADIENTS,
  INK,
  LLM_INTRO,
  ODD_KINDS,
  POLICIES,
  SHARE_KINDS,
} from "../traits.js";

const entry = (host, name, mark, rows) =>
  h(
    "div",
    "trait",
    `<h3>${mark}${esc(name)}</h3><dl>${rows.map(([dt, dd]) => `<dt>${esc(dt)}</dt><dd>${dd}</dd>`).join("")}</dl>`,
    host,
  );
const quote = (id) =>
  `<blockquote><b>${esc(id[0].toUpperCase() + id.slice(1))}:</b> “${esc(D.personas[id] ?? "")}”</blockquote>`;

export function traitsView(main) {
  const { add, list } = sections(main, "traits");
  add({
    id: "bots",
    title: "Bot policies",
    sub: "Scripted players: one use per seat per round, no talk. The colour is the policy's on every chart.",
    draw: (body) => {
      h("p", "intro", esc(BOT_INTRO), body);
      for (const p of POLICIES)
        entry(body, p.label, swatch(p.color), [
          ["On the board", esc(p.does)],
          ["Stands for", esc(p.stands)],
        ]);
    },
  });
  add({
    id: "odd",
    title: "Mixed tables",
    sub: "Three seats play together (the oracle's planner, working around the fourth) and one odd seat out, in each of the four roles in turn; and cooperative tables that share less.",
    draw: (body) => {
      for (const k of [...ODD_KINDS, ...SHARE_KINDS])
        entry(body, k.label, swatch(k.color, k.hollow), [
          ["On the board", esc(k.does)],
          ["Stands for", esc(k.stands)],
        ]);
    },
  });
  add({
    id: "gradients",
    title: "From cooperative to selfish",
    sub: "Three ways to walk from the oracle (everyone plays for the group) to greedy (everyone plays for themselves).",
    draw: (body) => {
      for (const g of GRADIENTS)
        entry(body, g.label, swatch(g.color), [
          ["On the board", esc(g.does)],
          ["Stands for", esc(g.stands)],
        ]);
    },
  });
  add({
    id: "llm",
    title: "LLM player types",
    sub: "Claude Haiku, one call per seat: only a short personality line in each seat's prompt differs.",
    draw: (body) => {
      h("p", "intro", esc(LLM_INTRO), body);
      for (const a of ARCHS)
        entry(body, a.label, "", [
          ["Seats", esc(a.seats)],
          ["Personality", a.personas.map(quote).join("")],
          ["Stands for", esc(a.stands)],
        ]);
    },
  });
  add({
    id: "conditions",
    title: "Conditions",
    sub: "Who holds which knowledge layer. Charts mark aligned filled and separated hollow.",
    draw: (body) => {
      for (const c of CONDS) entry(body, c.label, swatch(INK, c.hollow), [["Layers", esc(c.does)]]);
    },
  });
  return list;
}
