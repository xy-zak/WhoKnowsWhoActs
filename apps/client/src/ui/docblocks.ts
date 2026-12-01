import { table } from "@wkwa/shared";
import { GLYPHS, ICON_TABLE, type IconName } from "./icons";
import {
  CONTRAST_PAIRS,
  contrast,
  LOG_CONTRAST_PAIRS,
  LOG_THEMES,
  LOG_TOKEN_DOCS,
  THEMES,
  TOKEN_DOCS,
} from "./tokens";

/** Generated blocks for docs/AESTHETIC-RULES.md (pure data, no DOM). */
export const AESTHETIC_BLOCKS: Record<string, () => string> = {
  "aesthetic-log-tokens": () =>
    table(
      ["Token", "Role", "Light", "Dark", "High contrast"],
      LOG_TOKEN_DOCS.map((d) => [
        `\`${d.token}\``,
        d.role,
        `\`${d.latte}\``,
        `\`${d.mocha}\``,
        `\`${d.contrast}\``,
      ]),
    ),
  "aesthetic-log-contrast": () =>
    table(
      ["Foreground", "Background", "Minimum", "Light", "Dark", "High contrast"],
      [...CONTRAST_PAIRS, ...LOG_CONTRAST_PAIRS]
        .filter(([fg]) => !fg.startsWith("k-"))
        .map(([fg, bg, min]) => [
          `\`--${fg}\``,
          `\`--${bg}\``,
          `${min}:1`,
          ...(["latte", "mocha", "contrast"] as const).map(
            (t) => `${contrast(LOG_THEMES[t][fg]!, LOG_THEMES[t][bg]!).toFixed(2)}:1`,
          ),
        ]),
    ),
  "aesthetic-tokens": () =>
    table(
      ["Token", "Role", "Latte (light)", "Mocha (dark)", "High contrast"],
      TOKEN_DOCS.map((d) => [
        `\`${d.token}\``,
        d.role,
        `\`${d.latte}\``,
        `\`${d.mocha}\``,
        `\`${d.contrast}\``,
      ]),
    ),
  "aesthetic-contrast": () =>
    table(
      ["Foreground", "Background", "Minimum", "Latte", "Mocha", "High contrast"],
      CONTRAST_PAIRS.map(([fg, bg, min]) => [
        `\`--${fg}\``,
        `\`--${bg}\``,
        `${min}:1`,
        `${contrast(THEMES.latte[fg]!, THEMES.latte[bg]!).toFixed(2)}:1`,
        `${contrast(THEMES.mocha[fg]!, THEMES.mocha[bg]!).toFixed(2)}:1`,
        `${contrast(THEMES.contrast[fg]!, THEMES.contrast[bg]!).toFixed(2)}:1`,
      ]),
    ),
  "aesthetic-icons": () =>
    table(
      ["Name (`<Icon name>`)", "Glyph (harness)", "Iconoir icon (play screen)", "Used for"],
      Object.entries(ICON_TABLE).map(([k, v]) => [
        `\`${k}\``,
        GLYPHS[k as IconName] ? `\`${GLYPHS[k as IconName]}\`` : "—",
        `\`${v.iconoir}\``,
        v.meaning,
      ]),
    ),
};
