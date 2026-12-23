import { test, expect } from "@playwright/test";
test("memory only", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("[data-session]");
  await expect(root).toContainText("牠不是牠");
  const seed = await root.getAttribute("data-session");
  await page.reload();
  await expect(root).toBeVisible();
  expect(await root.getAttribute("data-session")).not.toBe(seed);
});
