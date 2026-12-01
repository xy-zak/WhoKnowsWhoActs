export interface ToastMsg {
  text: string;
  kind: "ok" | "warn" | "error" | "info";
}

/** The harness look's glyph for each level (the play screen keeps the bracketed word). */
const GLYPH: Record<ToastMsg["kind"], string> = { ok: "✓", warn: "⚠", error: "✗", info: "→" };

const LEVEL: Record<ToastMsg["kind"], string> = {
  ok: "[ OK ]",
  warn: "[WARN]",
  error: "[FAIL]",
  info: "[INFO]",
};

/** A notification (bottom right in the terminal look, bottom left in the harness look). One at a time; auto-dismissed by the owner (3 s, errors 6 s). */
export function ToastView({ toast }: { toast: ToastMsg | null }) {
  if (!toast) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      <div className={`toast ${toast.kind}`}>
        <span className="lvl only-game">{LEVEL[toast.kind]}</span>
        <span className="lvl only-log" aria-hidden="true">
          {GLYPH[toast.kind]}
        </span>
        {toast.text}
      </div>
    </div>
  );
}
