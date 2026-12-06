import { getGameRules, parseSessionConfig } from "@wkwa/shared";
import { describe, expect, it } from "vitest";
import { loadOnboardingContent } from "../src/content";
import { CONFIG_DIR, SKINS } from "./direct";

/** The shipped briefing (config/briefing.md) composes for every skin, as the hub composes it. */
describe("briefing", () => {
  const config = parseSessionConfig({
    game: { roundsPerCondition: 4 },
    defaultRound: { quota: { decide: 3 } },
  });
  const { skins, problems } = SKINS.list();
  it("finds both shipped skins", () => {
    expect(problems).toEqual([]);
    expect(skins.map((s) => s.id).sort()).toEqual(["abstract", "water"]);
  });
  for (const skin of skins) {
    it(`composes with the ${skin.id} skin and the session's settings`, () => {
      const { briefing } = loadOnboardingContent(CONFIG_DIR, {
        skin,
        numbers: getGameRules(config.rules)?.numbers,
        config,
      });
      expect(briefing.markdown).not.toMatch(/\{\{/);
      expect(briefing.markdown).toContain(skin.powers.Pa.name);
      expect(briefing.markdown).toContain("Plan** your use (3 per round)");
    });
  }

  it("names a missing setting instead of showing a placeholder", () => {
    expect(() => loadOnboardingContent(CONFIG_DIR, { skin: SKINS.load("water") })).toThrow(/config\./);
  });
});
