import { test, expect } from "@playwright/test";
test("walk and pause", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await page.screenshot({ path: "test-results/menu.jpg" });
  await page.getByText("開始新遊戲").click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/dog.jpg" });
  await page.keyboard.press("m");
  await expect(page.locator(".map")).toBeVisible();
  await page.keyboard.press("m");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await page.waitForTimeout(350);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await page.screenshot({ path: "test-results/street.jpg" });
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "暫停", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
