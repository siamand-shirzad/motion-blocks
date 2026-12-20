import { expect, test, type Page } from "@playwright/test";

async function touchSwipe(page: Page, fromX: number, fromY: number, toX: number, toY: number) {
  const client = await page.context().newCDPSession(page);
  const steps = 6;
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: fromX, y: fromY, id: 1 }],
  });
  for (let step = 1; step <= steps; step++) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: fromX + ((toX - fromX) * step) / steps,
          y: fromY + ((toY - fromY) * step) / steps,
          id: 1,
        },
      ],
    });
    await page.waitForTimeout(16);
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.detach();
}

async function headingBox(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const heading = page.getByRole("heading", { level: 1, name: "Interfaces that feel alive." });
  await expect(heading).toBeVisible();
  const box = await heading.boundingBox();
  if (!box) throw new Error("Home heading is not visible");
  return box;
}

test("deep links restore category and search in the URL", async ({ page }) => {
  await page.goto("/#/?category=lists-gestures&q=swipe");
  await expect(page.getByRole("heading", { level: 2, name: "Lists & gestures" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Search blocks/ })).toHaveValue("swipe");
  await expect(page).toHaveURL(/category=lists-gestures/);
  await expect(page).toHaveURL(/q=swipe/);

  await page.getByRole("textbox", { name: /Search blocks/ }).fill("gesture-free text that matches nothing");
  await expect(page.locator("main").getByText("No blocks match your filters yet.")).toBeVisible();
  await expect(page).toHaveURL(/q=gesture-free/);
});

test("category sidebar works on desktop and the mobile rail is hidden", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop layout only");
  await page.goto("/#/");
  const sidebar = page.getByRole("complementary", { name: "Categories" });
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Category" })).toBeHidden();

  await sidebar.getByRole("button", { name: /Data & charts/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Data & charts" })).toBeVisible();
  await expect(page).toHaveURL(/category=data-charts/);
  await expect(sidebar.getByRole("button", { name: /Data & charts/ })).toHaveAttribute("aria-current", "true");
});

test("cards are revealed a page at a time", async ({ page }) => {
  await page.goto("/#/");
  await expect(page.getByRole("button", { name: "Show 36 more" })).toBeVisible();
  const cardsBefore = await page.locator("main a[href^='#/']").count();
  expect(cardsBefore).toBeGreaterThan(30);
  expect(cardsBefore).toBeLessThan(50);
  await page.getByRole("button", { name: "Show 36 more" }).click();
  await expect.poll(async () => page.locator("main a[href^='#/']").count()).toBeGreaterThan(cardsBefore + 20);
});

test("mobile category sheet lists every category and closes with Escape", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile layout only");
  await page.goto("/#/");
  await page.getByRole("button", { name: /Open all categories/ }).click();
  const dialog = page.getByRole("dialog", { name: "Categories" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Data & charts/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /AI interfaces/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: /Open all categories/ })).toBeFocused();

  await page.getByRole("button", { name: /Open all categories/ }).click();
  await dialog.getByRole("button", { name: /Data & charts/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: "Data & charts" })).toBeVisible();
  await expect(page).toHaveURL(/category=data-charts/);
  await expect(page.getByRole("tab", { name: "Data & charts" })).toHaveAttribute("aria-selected", "true");
});

test("mobile swipe changes category, ignores vertical drags and lets live previews keep their gestures", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile layout only");
  await page.goto("/#/?category=lists-gestures");
  await expect(page.getByRole("heading", { level: 2, name: "Lists & gestures" })).toBeVisible();

  const box = await headingBox(page);
  const y = box.y + box.height / 2;
  // Swipe left = next category in LTR.
  await touchSwipe(page, box.x + box.width - 20, y, box.x + 20, y);
  await expect(page.getByRole("heading", { level: 2, name: "Feedback & status" })).toBeVisible();
  await expect(page).toHaveURL(/category=feedback-status/);

  // Swipe right = previous category in LTR.
  const boxAgain = await headingBox(page);
  const yAgain = boxAgain.y + boxAgain.height / 2;
  await touchSwipe(page, boxAgain.x + 20, yAgain, boxAgain.x + boxAgain.width - 20, yAgain);
  await expect(page.getByRole("heading", { level: 2, name: "Lists & gestures" })).toBeVisible();
  await expect(page).toHaveURL(/category=lists-gestures/);

  // A vertical drag on the heading must scroll, never switch category.
  const boxForVertical = await headingBox(page);
  await touchSwipe(page, boxForVertical.x + 150, boxForVertical.y + 10, boxForVertical.x + 160, boxForVertical.y + 150);
  await expect(page).toHaveURL(/category=lists-gestures/);

  // A horizontal drag that starts inside a live preview belongs to the block.
  const stage = page.locator("[data-card-stage]").first();
  await stage.scrollIntoViewIfNeeded();
  const stageBox = await stage.boundingBox();
  if (!stageBox) throw new Error("Preview stage is not visible");
  const stageY = stageBox.y + Math.min(stageBox.height / 2, 180);
  await touchSwipe(page, stageBox.x + stageBox.width - 24, stageY, stageBox.x + 24, stageY);
  await expect(page).toHaveURL(/category=lists-gestures/);
});

test("swipe direction mirrors in RTL", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile layout only");
  await page.goto("/#/?category=lists-gestures");
  await page.getByRole("button", { name: "Switch to RTL" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const box = await headingBox(page);
  const y = box.y + box.height / 2;
  // In RTL, swiping right moves to the next category.
  await touchSwipe(page, box.x + 20, y, box.x + box.width - 20, y);
  await expect(page.getByRole("heading", { level: 2, name: "Feedback & status" })).toBeVisible();
  await expect(page).toHaveURL(/category=feedback-status/);
});

test("a block remembers the filtered listing for Back", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "One viewport is enough");
  await page.goto("/#/?category=data-charts");
  await expect(page.getByRole("heading", { level: 2, name: "Data & charts" })).toBeVisible();
  const card = page.locator("main a[href^='#/']").first();
  const href = await card.getAttribute("href");
  await card.click();
  await expect(page).toHaveURL(new RegExp(`${href?.replace("#/", "")}$`));
  await page.getByRole("link", { name: "Back to Data & charts" }).first().click();
  await expect(page).toHaveURL(/category=data-charts/);
  await expect(page.getByRole("heading", { level: 2, name: "Data & charts" })).toBeVisible();
});

test("every block can preview common widths and load its source lazily", async ({ page }) => {
  await page.goto("/#/ai-autocomplete");
  await expect(page.getByRole("heading", { level: 1, name: "AI autocomplete" })).toBeVisible();

  await page.getByRole("radio", { name: "Phone width, 390 pixels" }).click();
  await expect(page.locator('[data-detail-stage] div[style*="width: 390px"]').first()).toBeVisible();

  await page.getByRole("radio", { name: "Tablet width, 834 pixels" }).click();
  await expect(page.locator('[data-detail-stage] div[style*="width: 834px"]').first()).toBeVisible();

  await page.getByRole("button", { name: "code", exact: true }).click();
  await expect(page.locator("pre code")).toContainText("export function AiAutocomplete", { timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Copy" })).toBeEnabled();
});

test("screen blocks keep their real viewport frames", async ({ page }) => {
  await page.goto("/#/screen-dashboard-analytics");
  await expect(page.getByRole("heading", { level: 1, name: "Analytics dashboard" })).toBeVisible();
  await page.getByRole("radio", { name: "Phone width, 390 pixels" }).click();
  await expect(page.locator('[data-detail-stage] div[style*="width: 390px"]').first()).toBeVisible();
  await expect(page.getByText(/Width preview only/)).toBeVisible();
});
