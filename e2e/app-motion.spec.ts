import { expect, type Page, test } from "@playwright/test";

/**
 * Motion (docs/AESTHETIC-RULES.md § 9). The facilitator is in the harness look: screens and popups
 * fade in, hovered things round off (Allo's ROND axis), and there are no CRT effects (no scanlines,
 * glow or CRT keyframes). With reduced motion, nothing animates or transitions at all.
 */
const scanlines = (page: Page) => page.evaluate(() => getComputedStyle(document.body, "::after").content);
const style = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        animation: cs.animationName,
        transition: cs.transitionProperty,
        font: cs.fontVariationSettings,
      };
    });

test("with motion allowed: the harness look fades screens and popups in, without CRT effects", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/facilitator");
  await page.waitForSelector(".acc-step.current");
  const root = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  expect(root).toMatchObject({ crt: "on", ui: "log" });
  expect(await scanlines(page)).toBe("none");
  expect((await style(page, "main.screen-switch")).animation).toBe("log-in");
  const glow = await page.locator(".tab.active").evaluate((el) => getComputedStyle(el).textShadow);
  expect(glow).toBe("none");
  // roundness is the motion: a hovered tab rounds off, and the change is a transition
  const tab = await style(page, ".tab:not(.active)");
  expect(tab.transition).toContain("--rond");
  await page.locator(".tab:not(.active)").first().hover();
  await expect
    .poll(() =>
      page
        .locator(".tab:not(.active)")
        .first()
        .evaluate((el) => getComputedStyle(el).fontVariationSettings),
    )
    .toContain('"ROND" 100');
  await page.keyboard.press("?");
  await page.waitForSelector(".popup");
  expect((await style(page, ".popup")).animation).toBe("log-pop");
});

test("reduced motion disables every animation and transition", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/facilitator");
  await page.waitForSelector(".acc-step.current");
  expect((await style(page, "main.screen-switch")).animation).toBe("none");
  expect((await style(page, ".acc-body")).animation).toBe("none");
  expect((await style(page, ".tab")).transition).toBe("none");
  await page.keyboard.press("?");
  await page.waitForSelector(".popup");
  expect((await style(page, ".popup")).animation).toBe("none");
});
