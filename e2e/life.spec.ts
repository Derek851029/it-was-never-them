import { test, expect } from "@playwright/test";
test("shop, meal and observations", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const key = (s: string) => page.keyboard.press(s);
  await page.goto("/?seed=42");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  await page.evaluate(() => {
    const g = window.fog.g;
    Object.assign(g.p, g.blocks[8].door);
  });
  await key("e");
  await key("e");
  await page.getByRole("button", { name: /狗飼料/ }).click();
  await expect(page.locator("article")).toContainText("408");
  await key("Escape");
  await key("q");
  await page.evaluate(() => {
    const g = window.fog.g;
    Object.assign(g.p, {
      x: g.pets[0].x,
      z: g.pets[0].z - 2,
      yaw: 0,
      pitch: 0.42,
    });
  });
  await key("r");
  await key("g");
  await page.waitForTimeout(350);
  await page.screenshot({ path: "test-results/eat.jpg" });
  expect(await page.evaluate(() => window.fog.g.pets[0].trust)).toBeGreaterThan(
    0,
  );
  expect(await page.evaluate(() => window.fog.g.pack.bag[0])).toBe(0);
  await key("Tab");
  await expect(page.getByRole("heading", { name: "背包" })).toBeVisible();
  await page.screenshot({ path: "test-results/bag.jpg" });
  await key("Tab");
  await key("j");
  await expect(page.locator("article")).toContainText("動物圖鑑");
  expect(errors).toEqual([]);
});
