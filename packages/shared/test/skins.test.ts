import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { composeBriefing, describeUse, LET_IN, parseSessionConfig, SkinSchema } from "../src";

const CONFIG = path.resolve(__dirname, "../../../config");
const skins = readdirSync(path.join(CONFIG, "skins"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({
    file: f,
    skin: SkinSchema.parse(JSON.parse(readFileSync(path.join(CONFIG, "skins", f), "utf8"))),
  }));

describe("skins (config/skins)", () => {
  it("has the water theme and the abstract version, each in a file named after its id", () => {
    expect(skins.map((s) => s.skin.id).sort()).toEqual(["abstract", "water"]);
    for (const s of skins) expect(s.file).toBe(`${s.skin.id}.json`);
  });

  it("holds no numbers of the rules (requirement T1: a skin is names only)", () => {
    for (const { skin } of skins) {
      const text = JSON.stringify({ ...skin, levels: {}, layers: {} });
      expect(text).not.toMatch(/\d\s*%|[+−-]\d/);
    }
  });

  it("names every use in the skin's words", () => {
    const water = skins.find((s) => s.skin.id === "water")!.skin;
    expect(describeUse(water, { power: "rule", province: "NW", rule: "wet" })).toBe("Wet North-west");
    expect(describeUse(water, { power: "rule", province: "SE", rule: "shelter" })).toBe("Shelter South-east");
    expect(describeUse(water, { power: "protect", block: "C3:D4" })).toBe("Protect block C3:D4");
    expect(describeUse(water, { power: "intensive", block: "C3:D4" })).toBe("Farm intensely block C3:D4");
    const abstract = skins.find((s) => s.skin.id === "abstract")!.skin;
    expect(describeUse(abstract, { power: "protect", block: "A1:B2" })).toBe("Lock block A1:B2");
  });

  it("composes the briefing with every skin, leaving no placeholder", () => {
    const md = readFileSync(path.join(CONFIG, "briefing.md"), "utf8");
    const config = parseSessionConfig({});
    for (const { skin } of skins) {
      const out = composeBriefing(md, skin, LET_IN, config);
      expect(out).not.toContain("{{");
      expect(out).toContain(skin.powers.Pa.name);
      expect(out).toContain(`(${LET_IN.collapseLine} %)`);
    }
    expect(() => composeBriefing("{{skin.powers.Px.name}}", skins[0]!.skin)).toThrow(/names nothing/);
  });
});
