import { expect, type Page, test } from "@playwright/test";

/**
 * One look on every page (docs/UI-RULES.md): light colours, Allo on the design log's root size,
 * no display settings and no switches on <html>.
 */
const root = (page: Page) =>
  page.evaluate(() => ({ ...document.documentElement.dataset }) as Record<string, string>);
const bodyStyle = (page: Page) =>
  page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    return { size: cs.fontSize, family: cs.fontFamily, background: cs.backgroundColor };
  });

async function expectTheLook(page: Page) {
  expect(await root(page)).toEqual({});
  const body = await bodyStyle(page);
  // Allo on the design log's root size (16 px at this window size), on the white page
  expect(body).toMatchObject({ size: "16px", background: "rgb(255, 255, 255)" });
  expect(body.family).toContain("Allo");
}

test("facilitator: the one look, no display settings or their shortcuts", async ({ page }) => {
  await page.goto("/facilitator");
  await page.waitForSelector(".acc-step.current");
  await expectTheLook(page);
  for (const key of ["d", "t", "f", "s", "a"]) await page.keyboard.press(key);
  expect(await root(page)).toEqual({});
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

test("welcome and player pages: the one look, no Display button", async ({ page }) => {
  await page.goto("/landing");
  await expect(page.getByRole("heading", { name: "Who Knows, Who Acts?" })).toBeVisible();
  await expectTheLook(page);
  await expect(page.getByRole("button", { name: /Display/ })).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByText("Waiting for the facilitator to assign a seat")).toBeVisible();
  await expectTheLook(page);
  await expect(page.getByRole("button", { name: /Display/ })).toHaveCount(0);
});
