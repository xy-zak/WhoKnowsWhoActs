import { expect, test } from "@playwright/test";
import {
  type Bot,
  bind,
  bindBots,
  lockIn,
  newPlayer,
  onboard,
  PARTICIPANT_CODE,
  type Player,
  planUse,
  proposeUse,
  setupSession,
  startRound,
  tab,
  wrapUp,
} from "./flows";

/**
 * The game end to end through the real UI. What the server already proves over sockets
 * (apps/server/test: quotas, filtered views, reconnects, exports) is not repeated here: these
 * tests prove that the screens drive it.
 */
test.setTimeout(180_000);
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => console.log("facilitator page error:", e.message));
});

test("full session: setup → one player browser + three bots → both setups → wrap-up → DATABASE → REPLAY", async ({
  page: fac,
  browser,
}) => {
  let player: Player | undefined;
  const bots: Bot[] = [];
  // the welcome page, opened before there is a session: title and welcome, no button yet
  const welcome = await (await browser.newContext()).newPage();
  await welcome.goto("/landing");
  await expect(welcome.getByRole("heading", { name: "Who Knows, Who Acts?" })).toBeVisible();
  await expect(welcome.getByText("The session has not started yet")).toBeVisible();
  await expect(welcome.getByRole("button", { name: "Join live session" })).toHaveCount(0);
  try {
    await setupSession(fac, {
      tags: "e2e, pilot",
      rounds: { uses: 2 },
      labels: "order",
      connect: async () => {
        // the session exists: the welcome page offers it (plain HTTP here: no certificate warning)
        const join = welcome.getByRole("button", { name: "Join live session" });
        await expect(join).toBeVisible({ timeout: 10_000 });
        await expect(welcome.getByText(/security warning/)).toHaveCount(0);
        await join.click();
        await expect(welcome.getByText("Waiting for the facilitator to assign a seat")).toBeVisible();
        await welcome.context().close();
        player = await newPlayer(browser);
        await bind(fac, 1, player);
        bots.push(...(await bindBots(fac, [2, 3, 4])));
      },
    });
    const p = player!.page;

    await onboard(p);
    // Setup 1 (aligned): seat 1 is the water board and sees the ground types, the layer of its own power
    await startRound(fac);
    await expect(p.getByTestId("stage")).toHaveText("Setup 1 · round 1 of 1");
    await expect(p.getByTestId("stage-notice")).toContainText("Ground types");
    // an aligned round is only Part B (act): no proposals, the click plans at once
    await expect(p.getByTestId("round-part")).not.toContainText("Propose");
    await planUse(p, "B2", { rule: "Drain" });
    await planUse(p, "E5", { rule: "Wet" });
    await expect(p.getByTestId("slot-1")).toContainText("Drain North-west");
    await expect(p.getByTestId("slot-2")).toContainText("Wet South-east");
    await lockIn(p);
    // the bots lock in too: the round resolves and the mat shows its results, with the end of Setup 1
    await expect(p.getByText("Round 1 results")).toBeVisible({ timeout: 30_000 });
    // the part is over: every player's score is revealed in the side panel (no "?" left)
    await expect(p.getByTestId("scores")).not.toContainText("?");
    await expect(fac.getByText(/Result of Setup 1/)).toBeVisible();

    // Setup 2 (separated): a fresh map, and seat 1 now sees another layer
    await startRound(fac);
    await expect(p.getByTestId("stage")).toHaveText("Setup 2 · round 1 of 1");
    await expect(p.getByTestId("stage-notice")).not.toContainText("Ground types");
    // separated: Part A first, every seat proposes for the power its knowledge fits; then Part B
    await proposeUse(p, "C3");
    await planUse(p, "C3", { rule: "Wet" });
    await lockIn(p);
    await expect(p.getByText(PARTICIPANT_CODE)).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("scores")).not.toContainText("?");

    await wrapUp(fac, true);

    // DATABASE lists it with its tags; REPLAY reproduces the end state
    await tab(fac, 3);
    await expect(fac.locator(".chip", { hasText: "pilot" }).first()).toBeVisible();
    await fac
      .locator("table")
      .getByRole("button", { name: /Replay/ })
      .first()
      .click();
    const slider = fac.getByRole("slider", { name: "Replay position" });
    await slider.fill((await slider.getAttribute("max")) ?? "0");
    await expect(fac.locator(".panel").getByText("SessionClosed").first()).toBeVisible(); // its last event
  } finally {
    for (const b of bots) b.stop();
  }
});

test("simulated players: agents play LIVE → export → simulation database", async ({ page: fac }) => {
  await setupSession(fac, {
    rounds: { uses: 1, propose: 2 },
    simulated: { pace: "quick", seed: "E2ESEED" },
    // agents need no onboarding and no key sheet: the wayfinder shows them skipped (–); once the
    // session exists, steps 01–05 are locked (■) instead
    onStep: async (key) => {
      const skipped = fac.locator(".wayfinder-strip button.skipped");
      if (key === "tags") await expect(skipped).toHaveText(/– .*Onboarding/);
      if (key === "start") await expect(skipped).toHaveText(/– .*Key sheet/);
    },
  });
  await expect(fac.locator(".live-indicator")).toContainText("SIM-");

  // the agents play Setup 1 by themselves; the facilitator starts Setup 2
  await startRound(fac, /^Start Setup 2/);
  await expect(fac.getByText("Simulation complete")).toBeVisible({ timeout: 30_000 });
  await wrapUp(fac, false);

  // DATABASE opens on the simulation database: no key sheet, nothing to erase; not among participants
  await tab(fac, 3);
  await expect(fac.locator("nav.subtabs .tab.active")).toContainText("Simulations");
  const row = fac.locator("table tr", { hasText: /SIM-\d{8}/ }).first();
  await expect(row).toBeVisible();
  await expect(row.getByRole("button", { name: /Key sheet/ })).toHaveCount(0);
  await fac
    .locator("nav.subtabs")
    .getByRole("button", { name: /Participants/ })
    .click();
  await expect(fac.locator("table tr", { hasText: /SIM-\d{8}/ })).toHaveCount(0);
});
