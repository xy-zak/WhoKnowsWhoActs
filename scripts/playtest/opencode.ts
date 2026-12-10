/**
 * One model call through the OpenCode CLI (`opencode run`), for models OpenCode is connected to (for
 * example `subq/subq-savant-1.4#low`: provider/model#variant). The same contract as claude.ts:
 *
 *   --archived       the session stays out of OpenCode's session lists
 *   --format json    the answer comes back as events; the text parts are joined and parsed
 * and it runs in an empty folder of its own, outside the repository, so there is nothing to read.
 *
 * OpenCode has no option to force a JSON schema or to replace its own system prompt, so the seat's
 * system prompt opens the message, the schema follows the prompt, and the answer is checked here: it
 * must parse as a JSON object holding every field the schema requires (a code fence or prose around
 * it is dropped). A call that fails that check is retried once, as with claude.ts.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { ModelCall, ModelResult, Responder } from "./claude";

const SANDBOX_ROOT = "/tmp/claude-1000/wkwa-seats-opencode";
const TIMEOUT_MS = 240_000;

/** The message OpenCode gets: the seat's system prompt, the turn, and the answer format. */
function message(call: ModelCall): string {
  return `${call.system}

You are playing a board game in a text interface: do not use any tools, do not read or write files, and do not run commands. Answer from the text below only.

${call.prompt}

=== ANSWER FORMAT ===
Reply with ONE JSON object and nothing else (no prose, no code fence). It must match this JSON schema, with every required field present:
${JSON.stringify(call.schema)}`;
}

/** The JSON object in a model's text: the whole text, or its outermost braces. */
export function parseAnswer(text: string, schema: Record<string, unknown>): Record<string, unknown> | null {
  const t = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "");
  const tries = [t];
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) tries.push(t.slice(a, b + 1));
  for (const s of tries) {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === "object" && !Array.isArray(v)) {
        const required = (schema.required as string[] | undefined) ?? [];
        if (required.every((k) => k in v)) return v as Record<string, unknown>;
      }
    } catch {}
  }
  return null;
}

function runOnce(call: ModelCall, cwd: string): Promise<ModelResult> {
  const args = ["run", "--archived", "--model", call.model, "--format", "json", message(call)];
  const t0 = Date.now();
  return new Promise((resolve) => {
    const child = spawn("opencode", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), TIMEOUT_MS);
    child.stdout.on("data", (d) => {
      out += d;
    });
    child.stderr.on("data", (d) => {
      err += d;
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ ok: false, error: `spawn: ${e.message}`, ms: Date.now() - t0 });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const ms = Date.now() - t0;
      let text = "";
      let costUsd = 0;
      let inputTokens = 0;
      let outputTokens = 0;
      let cacheReadTokens = 0;
      for (const line of out.split("\n")) {
        if (!line.trim()) continue;
        try {
          const e = JSON.parse(line) as { type?: string; part?: Record<string, unknown> };
          if (e.type === "text" && typeof e.part?.text === "string") text += e.part.text;
          if (e.type === "step_finish") {
            const tk = (e.part?.tokens ?? {}) as {
              input?: number;
              output?: number;
              cache?: { read?: number };
            };
            costUsd += Number(e.part?.cost ?? 0);
            inputTokens += tk.input ?? 0;
            outputTokens += tk.output ?? 0;
            cacheReadTokens += tk.cache?.read ?? 0;
          }
        } catch {}
      }
      const base = { ms, costUsd, model: call.model, inputTokens, outputTokens, cacheReadTokens };
      const output = parseAnswer(text, call.schema);
      if (output) resolve({ ok: true, output, ...base });
      else
        resolve({
          ok: false,
          error: `exit ${code}; no valid JSON answer: ${(text || err).slice(0, 300)}`,
          ...base,
        });
    });
  });
}

/** The OpenCode responder: `opencode run`, retried once on a failed call. */
export function opencodeResponder(): Responder {
  return async (call) => {
    const cwd = path.join(SANDBOX_ROOT, call.tag.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60));
    mkdirSync(cwd, { recursive: true });
    const first = await runOnce(call, cwd);
    if (first.ok) return first;
    const second = await runOnce(call, cwd);
    return second.ok ? second : { ...second, error: `${first.error} | retry: ${second.error}` };
  };
}

/** A model OpenCode serves: provider/model, optionally #variant (Claude's are "haiku", "sonnet" or ids). */
export const isOpencodeModel = (model: string) => model.includes("/");
