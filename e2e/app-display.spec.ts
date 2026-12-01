import { expect, type Page, test } from "@playwright/test";

/**
 * One fixed display on every page: light colours, Allo (JetBrains Mono on the play screen), small
 * text, animations on. There are no display options to choose from.
 */
const root = (page: Page) =>
  page.evaluate(() => ({ ...document.documentElement.dataset }) as Record<string, string>);
const bodyStyle = (page: Page) =>
  page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    return { size: cs.fontSize, family: cs.fontFamily };
  });
const FIXED = { theme: "latte", font: "standard", scale: "small", crt: "on", ui: "log" };

test("facilitator: the fixed display, no display settings or their shortcuts", async ({ page }) => {
  await page.goto("/facilitator");
  await page.waitForSelector(".acc-step.current");
  expect(await root(page)).toMatchObject(FIXED);
  // the harness look: Allo on the design log's root size (16 px at this window size)
  expect(await bodyStyle(page)).toMatchObject({ size: "16px" });
  expect((await bodyStyle(page)).family).toContain("Allo");

  for (const key of ["d", "t", "f", "s", "a"]) await page.keyboard.press(key);
  expect(await root(page)).toMatchObject(FIXED);
  await expect(page.locator(".popup")).toHaveCount(0);
  await expect(page.getByText(/Display settings/)).toHaveCount(0);
});

test("facilitator: the title page sits above the setup and its button goes there", async ({ page }) => {
  await page.goto("/facilitator");
  await page.waitForSelector(".acc-step.current");
  const title = page.getByRole("heading", { level: 1, name: "Who Knows, Who Acts?" });
  await expect(title).toBeInViewport();
  await expect(page.locator(".wayfinder")).not.toBeInViewport();
  await page.getByRole("button", { name: "Go to session setup" }).click();
  await expect(title).not.toBeInViewport();
  await expect(page.locator(".wayfinder")).toBeInViewport();
});

test("welcome and player pages: the fixed display, no Display button", async ({ page }) => {
  await page.goto("/landing");
  await expect(page.getByRole("heading", { name: "Who Knows, Who Acts?" })).toBeVisible();
  expect(await root(page)).toMatchObject(FIXED);
  await expect(page.getByRole("button", { name: /Display/ })).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByText("Waiting for the facilitator to assign a seat")).toBeVisible();
  expect(await root(page)).toMatchObject(FIXED);
  await expect(page.getByRole("button", { name: /Display/ })).toHaveCount(0);
});
