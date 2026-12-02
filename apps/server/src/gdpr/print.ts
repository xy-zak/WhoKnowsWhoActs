import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type GameState, reduceEvents, type StudyConfig } from "@wkwa/shared";
import PDFDocument from "pdfkit";
import type { Store } from "../db/store";

/* Printables use the app's font (Allo) and its look, in black & white for printing (docs/UI-RULES.md § 3).
   Allo is a variable font and PDFKit embeds only a font's default outlines, so the server keeps two
   static instances of it, at the app's resting roundness: assets/fonts/README.md says how they were made. */

const FONT_DIR = fileURLToPath(new URL("../../assets/fonts/", import.meta.url));
const FONT_FILES = {
  regular: `${FONT_DIR}Allo-Regular.ttf`,
  strong: `${FONT_DIR}Allo-SemiBold.ttf`,
};
let fontCss: string | null = null;
/** @font-face rules with the font embedded, so the page works offline and from a blob: URL. */
function embeddedFontCss(): string {
  if (fontCss) return fontCss;
  const b64 = (f: string) => readFileSync(f).toString("base64");
  fontCss = `
  @font-face { font-family: "Allo"; font-weight: 400; src: url(data:font/ttf;base64,${b64(FONT_FILES.regular)}) format("truetype"); }
  @font-face { font-family: "Allo"; font-weight: 600; src: url(data:font/ttf;base64,${b64(FONT_FILES.strong)}) format("truetype"); }`;
  return fontCss;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

function seats(state: GameState) {
  return Object.values(state.seats)
    .filter((s) => s.participantCode)
    .sort((a, b) => a.seat - b.seat);
}

/* ─────────────────────────── Key sheet (HTML, printed) ─────────────────────────── */

const KEYSHEET_CSS = `
  * { box-sizing: border-box; }
  body { font-family: "Allo", sans-serif; font-size: 12px; line-height: 1.4; margin: 24px; color: #111; background: #fff; }
  .noprint { margin-bottom: 16px; display: flex; gap: 12px; align-items: center; }
  .noprint button { font-family: inherit; font-size: inherit; font-weight: 600; padding: 6px 14px; border: 1px solid #111; background: #111; color: #fff; cursor: pointer; }
  @media print { .noprint { display: none; } body { margin: 0; } }
  .label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #444; margin: 0 0 4px; }
  h1 { font-size: 20px; font-weight: 400; margin: 0 0 4px; }
  .meta { color: #444; margin: 0 0 16px; font-variant-numeric: tabular-nums; }
  .warn { border-left: 3px solid #111; padding: 8px 12px; margin: 0 0 18px; background: #f2f2f2; }
  .warn strong { font-weight: 600; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #bbb; padding: 12px 8px; text-align: left; vertical-align: bottom; }
  th { border-bottom: 1px solid #111; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #444; }
  td.code { font-weight: 600; font-size: 14px; letter-spacing: .04em; white-space: nowrap; font-variant-numeric: tabular-nums slashed-zero; }
  td.write { border-bottom: 1px solid #111; }
  .foot { color: #444; font-size: 10px; margin-top: 14px; }
`;

/**
 * Key sheet: the ONLY place where a participant code meets a name — and the
 * name is written by hand on paper. Keep it physically separate from the data.
 */
export function keySheetHtml(store: Store, sessionId: string, study: StudyConfig): string {
  const row = store.requireSession(sessionId);
  const state = reduceEvents(store.listEvents(sessionId));
  // fake players (test clients the server created) are listed so the sheet covers every seat, but get no name
  const shown = Object.values(state.seats)
    .filter((s) => s.participantCode || (s.bound && s.fake))
    .sort((a, b) => a.seat - b.seat);
  const lines = shown
    .map((s) =>
      s.fake
        ? `<tr><td>${s.seat}</td><td>${esc(s.terminal)}</td><td class="code">FAKE PLAYER</td><td colspan="2">— test client created by the server: no participant, no name —</td></tr>`
        : `<tr><td>${s.seat}</td><td>${esc(s.terminal)}</td><td class="code">${esc(s.participantCode)}</td><td class="write" style="width:38%"></td><td class="write" style="width:22%"></td></tr>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Key sheet ${esc(sessionId)}</title><style>${embeddedFontCss()}${KEYSHEET_CSS}</style></head><body>
  <div class="noprint"><button onclick="print()">Print</button><span>Print this page, fill in the names by hand, then close it. Do not save it as a file.</span></div>
  <p class="label">Key sheet</p>
  <h1>${esc(study.title)}</h1>
  <p class="meta">Session ${esc(sessionId)} · ${esc(row.created_wall.slice(0, 10))} · scenario ${esc(row.scenario_id)} v${esc(row.scenario_version)}</p>
  <div class="warn"><strong>CONFIDENTIAL</strong>: links participant codes to names. Store separately from all research data (e.g. a locked drawer).<br>
  Destroy (shred) on: ____________________ &nbsp; Destroyed on: ____________________ by: __________</div>
  <table><thead><tr><th>Seat</th><th>Client</th><th>Participant code</th><th>Name (handwritten)</th><th>Notes</th></tr></thead>
  <tbody>${lines || `<tr><td colspan="5">No seats bound yet.</td></tr>`}</tbody></table>
  <p class="foot">${esc(study.retention)}</p>
  </body></html>`;
}

/* ─────────────────────────── Takedown card (one PDF per seat) ─────────────────────────── */

/** Seats of a session that have a participant code (cards can be made for them). */
export function cardSeats(store: Store, sessionId: string): number[] {
  store.requireSession(sessionId);
  return seats(reduceEvents(store.listEvents(sessionId))).map((s) => s.seat);
}

/**
 * One takedown card as an A6 landscape PDF, in Allo, black on white: a ruled frame, a small
 * uppercase label over the title, the code in a dashed box, then how to withdraw.
 */
export function takedownCardPdf(
  store: Store,
  sessionId: string,
  seat: number,
  study: StudyConfig,
): Promise<Buffer> {
  const row = store.requireSession(sessionId);
  const s = seats(reduceEvents(store.listEvents(sessionId))).find((x) => x.seat === seat);
  if (!s?.participantCode) throw new Error(`Seat ${seat} has no participant code`);

  const doc = new PDFDocument({
    size: "A6",
    layout: "landscape",
    margin: 0,
    info: { Title: `Takedown card · ${study.title}`, Subject: "Participant code for data withdrawal" },
  });
  doc.registerFont("text", FONT_FILES.regular);
  doc.registerFont("strong", FONT_FILES.strong);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));

  const W = doc.page.width;
  const H = doc.page.height;
  const m = 18;
  const x = m + 14;
  const inner = W - 2 * x;
  const ink = "#111111";
  const grey = "#555555";

  doc
    .lineWidth(1)
    .strokeColor(ink)
    .rect(m, m, W - 2 * m, H - 2 * m)
    .stroke();

  // a small uppercase label, with the seat at the right, over the study's title
  let y = m + 12;
  doc.font("strong").fontSize(6.5).fillColor(grey);
  doc.text("TAKEDOWN CARD", x, y, { characterSpacing: 0.6, lineBreak: false });
  const seatLabel = `SEAT ${seat}`;
  const sw = doc.widthOfString(seatLabel, { characterSpacing: 0.6 });
  doc.text(seatLabel, W - x - sw, y, { characterSpacing: 0.6, lineBreak: false });
  y += 12;
  doc.font("text").fontSize(11).fillColor(ink).text(study.title, x, y, { width: inner });
  y = doc.y + 10;
  doc
    .font("strong")
    .fontSize(6.5)
    .fillColor(grey)
    .text("YOUR PARTICIPANT CODE", x, y, { characterSpacing: 0.6 });
  y = doc.y + 4;
  // the code in a dashed box
  doc.font("strong").fontSize(20);
  const code = s.participantCode;
  const codeText: PDFKit.Mixins.TextOptions = { characterSpacing: 1.5, features: ["tnum", "zero"] }; // as in the app: a slashed zero
  const cw = doc.widthOfString(code, codeText);
  doc
    .dash(3, { space: 2 })
    .strokeColor(ink)
    .rect(x, y, cw + 20, 34)
    .stroke()
    .undash();
  doc.fillColor(ink).text(code, x + 10, y + 8, { ...codeText, lineBreak: false });
  y += 34 + 10;
  doc
    .font("text")
    .fontSize(7.5)
    .fillColor(ink)
    .text(study.takedownInstructions, x, y, { width: inner, lineGap: 1.5 });
  y = doc.y + 8;
  doc
    .font("strong")
    .fontSize(7.5)
    .text("Contact: ", x, y, { continued: true })
    .font("text")
    .text(`${study.researcher}, ${study.contactEmail}`, { width: inner });
  doc
    .font("text")
    .fontSize(6.5)
    .fillColor(grey)
    .text(`Session ${sessionId} · ${row.created_wall.slice(0, 10)} · keep this card`, x, H - m - 14, {
      width: inner,
      lineBreak: false,
    });
  doc.end();
  return new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}
