import { describe, expect, it } from "vitest";
import { CONTRAST_PAIRS, contrast, TOKENS, themeCss } from "../src/ui/tokens";

describe("design tokens", () => {
  it("every contrast pair meets its minimum", () => {
    const failing = CONTRAST_PAIRS.flatMap(([fg, bg, min]) => {
      const a = TOKENS[fg];
      const b = TOKENS[bg];
      if (a === undefined || b === undefined) return [`--${fg} on --${bg}: missing token`];
      const ratio = contrast(a, b);
      return ratio >= min ? [] : [`--${fg} on --${bg}: ${ratio.toFixed(2)} < ${min}`];
    });
    expect(failing).toEqual([]);
  });

  it("emits one :root block with every token", () => {
    const css = themeCss();
    expect(css.startsWith(":root{")).toBe(true);
    for (const k of Object.keys(TOKENS)) expect(css).toContain(`--${k}:`);
  });
});
