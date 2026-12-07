/**
 * A fake model for dry runs: answers every call from its schema with seeded random choices, so a
 * whole game can be played without any model. It also misbehaves on purpose, to exercise the
 * runner's error paths: about 1 call in 25 fails, and the water board often picks Shelter (refused
 * in rounds without weather).
 */
import type { Responder } from "./claude";
import { rng } from "./engine";

type Schema = {
  type?: string;
  properties?: Record<string, Schema>;
  enum?: string[];
  items?: Schema;
  minItems?: number;
  minimum?: number;
  maximum?: number;
};

function fill(schema: Schema, rand: () => number, key = ""): unknown {
  if (schema.enum) {
    // the water board's rule: Shelter half the time, to provoke refusals
    if (key === "rule" && rand() < 0.5) return "shelter";
    return schema.enum[Math.floor(rand() * schema.enum.length)];
  }
  if (schema.type === "object")
    return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k, s]) => [k, fill(s, rand, k)]));
  if (schema.type === "boolean") return rand() < 0.05;
  if (schema.type === "integer")
    return (schema.minimum ?? 0) + Math.floor(rand() * ((schema.maximum ?? 3) - (schema.minimum ?? 0) + 1));
  if (schema.type === "array")
    return Array.from({ length: schema.minItems ?? 1 }, () => fill(schema.items ?? {}, rand, key));
  if (schema.type === "string") {
    if (key === "say") return rand() < 0.3 ? "" : `fake remark ${Math.floor(rand() * 1000)}`;
    if (key === "unclear") return rand() < 0.05 ? "fake confusion" : "";
    return `fake ${key}`;
  }
  return null;
}

export function fakeResponder(seed: string): Responder {
  return async (call) => {
    const rand = rng(`${seed}:${call.tag}:${call.prompt.length}`);
    if (rand() < 0.04) return { ok: false, error: "fake failure", ms: 1 };
    return { ok: true, output: fill(call.schema as Schema, rand), ms: 1, costUsd: 0, model: "fake" };
  };
}
