/**
 * One model call through the Claude Code CLI (`claude -p`), on the user's subscription.
 *
 * Every call is a FRESH, isolated conversation, so no call knows anything the runner did not put
 * in its prompt:
 *   --no-session-persistence   nothing is saved, nothing can be resumed
 *   --safe-mode                no CLAUDE.md, memory, skills, plugins, hooks or MCP servers
 *   --strict-mcp-config        no MCP servers (none are passed)
 *   --tools ""                 no tools: it cannot read files or the web
 *   --system-prompt            replaces Claude Code's own system prompt with the seat's
 *   --json-schema              the answer must match the schema (read from structured_output)
 * and it runs in an empty folder of its own, outside the repository.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

export interface ModelCall {
  /** "haiku", "sonnet" or a full model id. */
  model: string;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  /** For the log: which game, seat and step this call is for. */
  tag: string;
}

export interface ModelResult {
  ok: boolean;
  output?: unknown;
  error?: string;
  ms: number;
  costUsd?: number;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
}

export type Responder = (call: ModelCall) => Promise<ModelResult>;

const SANDBOX_ROOT = "/tmp/claude-1000/wkwa-seats";
const TIMEOUT_MS = 240_000;

/** Run one `claude -p` call (no retry: the caller decides). */
function runOnce(call: ModelCall, cwd: string): Promise<ModelResult> {
  const args = [
    "-p",
    "--safe-mode",
    "--tools",
    "",
    "--strict-mcp-config",
    "--no-session-persistence",
    "--model",
    call.model,
    "--output-format",
    "json",
    "--system-prompt",
    call.system,
    "--json-schema",
    JSON.stringify(call.schema),
  ];
  if (call.effort) args.push("--effort", call.effort);
  const t0 = Date.now();
  return new Promise((resolve) => {
    const child = spawn("claude", args, { cwd, stdio: ["pipe", "pipe", "pipe"] });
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
      let d: Record<string, unknown>;
      try {
        d = JSON.parse(out);
      } catch {
        resolve({ ok: false, error: `exit ${code}; not JSON: ${(err || out).slice(0, 300)}`, ms });
        return;
      }
      const usage = (d.usage ?? {}) as Record<string, number>;
      const models = Object.keys((d.modelUsage ?? {}) as object);
      const base = {
        ms,
        costUsd: d.total_cost_usd as number | undefined,
        model: models.join(","),
        inputTokens: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
        outputTokens: usage.output_tokens,
        cacheReadTokens: usage.cache_read_input_tokens,
      };
      if (d.is_error || d.structured_output === undefined || d.structured_output === null)
        resolve({
          ok: false,
          error: `no structured output (${d.subtype ?? "?"}): ${String(d.result ?? "").slice(0, 300)}`,
          ...base,
        });
      else resolve({ ok: true, output: d.structured_output, ...base });
    });
    child.stdin.end(call.prompt);
  });
}

/** A refusal because the account's usage or spend limit is used up (not the seat's answer). */
const LIMIT_RE = /hit your .{0,40}limit|usage limit|spend limit|rate limit/i;
const LIMIT_WAIT_MS = 10 * 60_000;
const LIMIT_GIVE_UP_MS = 8 * 3600_000;

/** Run one call; while the account's limit is used up, wait and try again (up to 8 h), then throw,
 * so a game is never played on with every seat passing for want of answers. */
async function runPatient(call: ModelCall, cwd: string): Promise<ModelResult> {
  const t0 = Date.now();
  for (;;) {
    const r = await runOnce(call, cwd);
    if (r.ok || !LIMIT_RE.test(r.error ?? "")) return r;
    if (Date.now() - t0 > LIMIT_GIVE_UP_MS)
      throw new Error(`Usage limit still hit after 8 h (${call.tag}): ${r.error}`);
    console.error(`${new Date().toISOString()} usage limit hit (${call.tag}); waiting 10 min`);
    await new Promise((res) => setTimeout(res, LIMIT_WAIT_MS));
  }
}

/** The real responder: `claude -p`, retried once on a failed call. */
export function claudeResponder(): Responder {
  return async (call) => {
    const cwd = path.join(SANDBOX_ROOT, call.tag.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60));
    mkdirSync(cwd, { recursive: true });
    const first = await runPatient(call, cwd);
    if (first.ok) return first;
    const second = await runPatient(call, cwd);
    return second.ok ? second : { ...second, error: `${first.error} | retry: ${second.error}` };
  };
}
