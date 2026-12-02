import { table } from "@wkwa/shared";
import { GLYPHS, ICON_TABLE, type IconName } from "./icons";
import { CONTRAST_PAIRS, contrast, TOKEN_DOCS, TOKENS } from "./tokens";

/** Generated blocks for docs/UI-RULES.md (pure data, no DOM). */
export const UI_BLOCKS: Record<string, () => string> = {
  "ui-tokens": () =>
    table(
      ["Token", "Role", "Value (source)"],
      TOKEN_DOCS.map((d) => [`\`${d.token}\``, d.role, `\`${d.value}\``]),
    ),
  "ui-contrast": () =>
    table(
      ["Foreground", "Background", "Minimum", "Ratio"],
      CONTRAST_PAIRS.map(([fg, bg, min]) => [
        `\`--${fg}\``,
        `\`--${bg}\``,
        `${min}:1`,
        `${contrast(TOKENS[fg]!, TOKENS[bg]!).toFixed(2)}:1`,
      ]),
    ),
  "ui-icons": () =>
    table(
      ["Name (`<Icon name>`)", "Glyph", "Line icon (Iconoir: play screen, board controls)", "Used for"],
      Object.entries(ICON_TABLE).map(([k, v]) => [
        `\`${k}\``,
        GLYPHS[k as IconName] ? `\`${GLYPHS[k as IconName]}\`` : "—",
        `\`${v.iconoir}\``,
        v.meaning,
      ]),
    ),
};
