export interface ToastMsg {
  text: string;
  kind: "ok" | "warn" | "error" | "info";
}

/** The glyph that leads each level. */
const GLYPH: Record<ToastMsg["kind"], string> = { ok: "✓", warn: "⚠", error: "✗", info: "→" };

/** A notification at the bottom left. One at a time; auto-dismissed by the owner (3 s, errors 6 s). */
export function ToastView({ toast }: { toast: ToastMsg | null }) {
  if (!toast) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      <div className={`toast ${toast.kind}`}>
        <span className="lvl" aria-hidden="true">
          {GLYPH[toast.kind]}
        </span>
        {toast.text}
      </div>
    </div>
  );
}
