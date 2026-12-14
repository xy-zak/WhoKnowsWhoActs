/**
 * The judge: a fresh, isolated model call per game (claude.ts) that reads the game's transcript,
 * with each seat's private notes, and rates quarterbacking, information sharing, rule confusion,
 * degenerate play and dull rounds. It knows nothing of the other games. Writes <game>/judge.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Responder } from "./claude";
import { POWER_NAME, POWER_OF_SEAT, type Seat } from "./engine";

const ROLES = Object.values(POWER_NAME);

export const JUDGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "quarterbacking",
    "seats",
    "forecast_shared",
    "information_flow",
    "proposals_mattered",
    "rule_confusions",
    "exploits_or_degenerate_play",
    "dull_rounds",
    "balance_observations",
    "summary",
  ],
  properties: {
    quarterbacking: {
      type: "object",
      additionalProperties: false,
      required: ["severity", "quarterbacks", "evidence", "followed"],
      properties: {
        severity: {
          type: "integer",
          minimum: 0,
          maximum: 3,
          description:
            "0 none, 1 occasional suggestions, 2 one player often directs others, 3 one player runs the table",
        },
        quarterbacks: { type: "array", items: { type: "string", enum: ROLES } },
        evidence: {
          type: "array",
          items: { type: "string" },
          description: "Short quotes with round numbers",
        },
        followed: { type: "string", description: "How far the others did what they were told" },
      },
    },
    seats: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["role", "shared_information", "directed_others", "followed_others", "comment"],
        properties: {
          role: { type: "string", enum: ROLES },
          shared_information: {
            type: "integer",
            minimum: 0,
            maximum: 3,
            description: "0 nothing … 3 everything useful",
          },
          directed_others: { type: "integer", minimum: 0, maximum: 3 },
          followed_others: { type: "integer", minimum: 0, maximum: 3 },
          comment: { type: "string" },
        },
      },
    },
    forecast_shared: {
      type: "string",
      description: "Whether and how the player holding Ground types passed on the weather forecast",
    },
    information_flow: {
      type: "string",
      description:
        "How layer information moved between players, especially in the separated setup (Setup 1 or Setup 2: the layout says which)",
    },
    proposals_mattered: { type: "string", description: "Did proposals change what players did?" },
    rule_confusions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["role", "round", "what"],
        properties: { role: { type: "string" }, round: { type: "string" }, what: { type: "string" } },
      },
    },
    exploits_or_degenerate_play: { type: "array", items: { type: "string" } },
    dull_rounds: {
      type: "array",
      items: { type: "string" },
      description: "Rounds where nothing meaningful happened, and why",
    },
    balance_observations: { type: "array", items: { type: "string" } },
    summary: { type: "string", description: "Five sentences at most" },
  },
} as const;

const SYSTEM = `You are an experienced board-game designer reviewing a recorded playtest of a four-player cooperative-competitive water management game. Four AI players played it; each saw only their own hidden information. You get the full transcript: talk, proposals, uses, results, each player's private notes, and the moments they said a rule was unclear. Judge only from this record. Be concrete and quote briefly with round numbers. "Quarterbacking" means one player taking over the decisions of the others (telling everyone what to do so that the others stop deciding for themselves); ordinary suggestions and information sharing are not quarterbacking.`;

/** The judge's input for one game: its transcript plus every seat's private notes per round. */
export function judgeInput(gameDir: string): string {
  const transcript = readFileSync(path.join(gameDir, "transcript.md"), "utf8");
  const calls = readFileSync(path.join(gameDir, "calls.jsonl"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { seat: Seat; step: string; round: number; output?: { notes?: string } });
  const notes = calls
    .filter((c) => c.step === "act" && c.output?.notes)
    .map((c) => `- session round ${c.round}, ${POWER_NAME[POWER_OF_SEAT[c.seat]]}: ${c.output!.notes}`);
  return `${transcript}\n\n# Private notes (written by each player when locking in; nobody else saw them)\n\n${notes.join("\n")}\n\nReview this playtest.`;
}

export async function judgeGame(
  gameDir: string,
  responder: Responder,
  model = "sonnet",
  effort: "low" | "medium" | "high" = "medium",
): Promise<unknown> {
  const out = path.join(gameDir, "judge.json");
  if (existsSync(out)) return JSON.parse(readFileSync(out, "utf8"));
  const res = await responder({
    model,
    system: SYSTEM,
    prompt: judgeInput(gameDir),
    schema: JUDGE_SCHEMA as unknown as Record<string, unknown>,
    effort,
    tag: `judge-${path.basename(gameDir)}`,
  });
  if (!res.ok) throw new Error(`judge ${gameDir}: ${res.error}`);
  writeFileSync(
    out,
    JSON.stringify({ model: res.model, costUsd: res.costUsd, ...(res.output as object) }, null, 1),
  );
  return res.output;
}
