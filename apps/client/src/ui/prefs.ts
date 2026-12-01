import { useEffect } from "react";
import { safeStorage } from "../net/storage";
import { Store, useStore } from "../net/store";
import { THEME_NAMES, type ThemeName } from "./tokens";

/*
 * Display settings (accessibility): colour theme, font, text size, animations.
 * Every screen — each player PC and the facilitator — chooses its own. They are
 * kept in that browser only and are deliberately NOT sent to the server or
 * logged: a choice like "high contrast" or "OpenDyslexic" could hint at a
 * visual impairment or dyslexia (health data).
 */

/**
 * Which look a screen uses (docs/AESTHETIC-RULES.md): "log", the harness look, on every screen but
 * the play screen, which uses "game", the terminal look. Set as data-ui on <html>; the pages start
 * as "log" (their HTML), and the player app switches to "game" while the play screen shows.
 */
export type UiLook = "log" | "game";
export const uiLook = new Store<UiLook>("log");
export function setUiLook(look: UiLook) {
  if (typeof document !== "undefined") document.documentElement.dataset.ui = look;
  if (uiLook.get() !== look) uiLook.set(look);
}

/** The standard font is the look's own ("jetbrains" is its stored name): Allo, or JetBrains Mono on the play screen. */
export const FONT_NAMES = ["jetbrains", "dyslexic", "system"] as const;
export type FontName = (typeof FONT_NAMES)[number];
export const FONT_LABEL: Record<FontName, string> = {
  jetbrains: "Allo",
  dyslexic: "OpenDyslexic",
  system: "System font",
};
/** A font's name in a look (the standard font differs). */
export const fontLabel = (f: FontName, look: UiLook): string =>
  f === "jetbrains" && look === "game" ? "JetBrains Mono" : FONT_LABEL[f];

export const SCALE_NAMES = ["small", "large"] as const;
export type ScaleName = (typeof SCALE_NAMES)[number];
export const SCALE_LABEL: Record<ScaleName, string> = { small: "Small", large: "Large" };

export interface DisplayPrefs {
  theme: ThemeName;
  font: FontName;
  scale: ScaleName;
  animations: boolean;
}

/** Apply display settings to <html> (both apps). */
export function applyAppearance(p: DisplayPrefs) {
  const root = document.documentElement;
  root.dataset.theme = p.theme;
  root.dataset.font = p.font;
  root.dataset.scale = p.scale;
  root.dataset.crt = p.animations ? "on" : "off"; // animations (CRT-style on the play screen)
}

/** Whether things may move: the Animations setting is on and the OS does not ask for reduced motion. */
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return (
    document.documentElement.dataset.crt === "on" &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/** Theme the OS asks for: high contrast if "more contrast" is requested, else dark/light. */
export function osTheme(): ThemeName {
  if (typeof window === "undefined" || !window.matchMedia) return "mocha";
  if (
    window.matchMedia("(prefers-contrast: more)").matches ||
    window.matchMedia("(forced-colors: active)").matches
  )
    return "contrast";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "mocha" : "latte";
}

const isTheme = (t: unknown): t is ThemeName => THEME_NAMES.includes(t as ThemeName);
const isFont = (f: unknown): f is FontName => FONT_NAMES.includes(f as FontName);
const isScale = (s: unknown): s is ScaleName => SCALE_NAMES.includes(s as ScaleName);

const cycle = <T>(list: readonly T[], cur: T): T => list[(list.indexOf(cur) + 1) % list.length]!;
/** Next theme in the cycle Latte → Mocha → High contrast. */
export const nextTheme = (t: ThemeName): ThemeName => cycle(THEME_NAMES, t);
export const nextFont = (f: FontName): FontName => cycle(FONT_NAMES, f);
export const nextScale = (s: ScaleName): ScaleName => cycle(SCALE_NAMES, s);

export function defaultPrefs(): DisplayPrefs {
  return { theme: osTheme(), font: "jetbrains", scale: "small", animations: true };
}

/** Parse stored settings; unknown or missing values fall back to the defaults. */
export function parsePrefs(raw: unknown, fallback: DisplayPrefs = defaultPrefs()): DisplayPrefs {
  const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    theme: isTheme(p.theme) ? p.theme : fallback.theme,
    font: isFont(p.font) ? p.font : fallback.font,
    scale: isScale(p.scale) ? p.scale : fallback.scale,
    animations:
      typeof p.animations === "boolean"
        ? p.animations
        : typeof p.crt === "boolean" // legacy facilitator key
          ? p.crt
          : fallback.animations,
  };
}

const storage = safeStorage(() => localStorage);

function load(key: string, legacyThemeKey?: string): DisplayPrefs {
  const fallback = defaultPrefs();
  const raw = storage.getItem(key);
  if (raw) {
    try {
      return parsePrefs(JSON.parse(raw), fallback);
    } catch {
      return fallback;
    }
  }
  const legacy = legacyThemeKey ? storage.getItem(legacyThemeKey) : null;
  return isTheme(legacy) ? { ...fallback, theme: legacy } : fallback;
}

export interface PrefsHandle {
  store: Store<DisplayPrefs>;
  set: (patch: Partial<DisplayPrefs>) => void;
}

function makePrefs(key: string, legacyThemeKey?: string): PrefsHandle {
  const store = new Store<DisplayPrefs>(load(key, legacyThemeKey));
  return {
    store,
    set(patch) {
      store.set((p) => ({ ...p, ...patch }));
      storage.setItem(key, JSON.stringify(store.get()));
    },
  };
}

/** The participant's own settings on a player PC (not logged). */
export const playerPrefs = makePrefs("wkwa.player.display", "wkwa.player.theme");
/** The facilitator's own settings (not research data). */
export const facilitatorPrefs = makePrefs("wkwa.facilitator.prefs");

/** Keep <html> in sync with a settings store; returns the current settings. */
export function useDisplayPrefs(h: PrefsHandle): DisplayPrefs {
  const p = useStore(h.store);
  useEffect(() => applyAppearance(p), [p]);
  return p;
}
