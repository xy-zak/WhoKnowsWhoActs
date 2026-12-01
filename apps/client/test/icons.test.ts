import * as Iconoir from "iconoir-react";
import { describe, expect, it } from "vitest";
import { ICONS } from "../src/ui/Icon";
import { GLYPHS, ICON_TABLE, type IconName, STATE_GLYPHS } from "../src/ui/icons";

describe("semantic icon table", () => {
  it("maps every semantic name to the Iconoir icon documented in ICON_TABLE", () => {
    for (const [name, def] of Object.entries(ICON_TABLE) as Array<[IconName, { iconoir: string }]>) {
      const expected = (Iconoir as unknown as Record<string, unknown>)[def.iconoir];
      expect(expected, `iconoir-react has no ${def.iconoir}`).toBeDefined();
      expect(ICONS[name], `ICONS.${name}`).toBe(expected);
    }
  });

  it("gives glyphs only from Allo's own symbols (the harness look's font has no others)", () => {
    // the symbols of apps/client/src/ui/fonts/AlloVariable.woff2 outside the letters (fc-query charset)
    const allo = new Set([..."+−#×→←↑↓↖↗↘↙↔↕↩↺↻⇥⌕⌫⏎■□▲▶▸▼◀◆○●★♥⚠✓✕✗‹›"]);
    for (const [name, glyph] of Object.entries(GLYPHS))
      expect(allo.has(glyph), `${name}: ${glyph}`).toBe(true);
    for (const name of STATE_GLYPHS) expect(GLYPHS[name], name).toMatch(/^[●○]$/);
  });
});
